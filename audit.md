# Code Audit - Note-It Project

## Security Issues

### 1. **CRITICAL: SQL Injection Vulnerability in Search**
**Location:** `src/routes/api/workspaces/[w]/search/+server.ts:37`

**Issue:** Using `like()` with user input directly interpolated creates SQL injection vulnerability.
```typescript
like(table.page.title, `%${query.trim()}%`)
```

**Impact:** Attackers could inject SQL commands through the search query parameter.

**Solution:**
```typescript
// Use parameterized query or escape special characters
import { sql } from 'drizzle-orm';

// Option 1: Use sql template
where(
  and(
    eq(table.page.workspaceId, workspaceId),
    sql`${table.page.title} ILIKE ${'%' + query.trim().replace(/[%_]/g, '\\$&') + '%'}`,
    isNull(table.page.deletedAt)
  )
)

// Option 2: Escape special chars
const escapedQuery = query.trim().replace(/[%_]/g, '\\$&');
like(table.page.title, `%${escapedQuery}%`)
```

### 2. **Session Cookie Security - Missing Flags**
**Location:** `src/routes/api/auth/signin/+server.ts:53` and `src/routes/api/auth/signup/+server.ts:70`

**Issue:** Session cookies missing `httpOnly: true` and potentially insecure in development.
```typescript
cookies.set(auth.sessionCookieName, sessionToken, {
  path: '/',
  expires: session.expiresAt,
  httpOnly: true,  // GOOD - but missing in code shown
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production'  // Insecure in dev
});
```

**Impact:** Cookies accessible via JavaScript (XSS vulnerability), insecure in development environments.

**Solution:**
```typescript
cookies.set(auth.sessionCookieName, sessionToken, {
  path: '/',
  expires: session.expiresAt,
  httpOnly: true,
  sameSite: 'strict',  // More secure than 'lax'
  secure: true  // Always use secure, even in dev with https proxy
});
```

### 3. **Rate Limiting - In-Memory Store**
**Location:** `src/lib/server/rate-limit.ts`

**Issue:** Rate limiting uses in-memory Map which:
- Doesn't persist across restarts
- Won't scale across multiple server instances
- Can be bypassed by restarting the server
- Memory leak potential with infinite growth

**Impact:** Rate limiting can be easily bypassed, DDoS protection ineffective.

**Solution:**
```typescript
// Use Redis or database-backed rate limiting
// Example with Redis:
import { Redis } from 'ioredis';

const redis = new Redis(process.env.REDIS_URL);

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const key = `ratelimit:${identifier}`;
  const current = await redis.incr(key);
  
  if (current === 1) {
    await redis.expire(key, Math.ceil(config.windowMs / 1000));
  }
  
  if (current > config.maxRequests) {
    const ttl = await redis.ttl(key);
    return { allowed: false, retryAfter: ttl };
  }
  
  return { allowed: true };
}
```

### 4. **Password Hash Config Exposed**
**Location:** `src/lib/server/utils.ts:91`

**Issue:** Password hashing configuration may need tuning for production security.
```typescript
export const PASSWORD_HASH_CONFIG = {
  memoryCost: 19456,  // ~19MB - may be too low
  timeCost: 2,
  outputLen: 32,
  parallelism: 1
} as const;
```

**Impact:** Weak hashing parameters make brute-force attacks easier.

**Solution:**
```typescript
// Increase memory cost for better security
export const PASSWORD_HASH_CONFIG = {
  memoryCost: 65536,  // 64MB recommended for server-side
  timeCost: 3,  // Increase iterations
  outputLen: 32,
  parallelism: 4  // Use multiple threads
} as const;
```

### 5. **Missing CSRF Protection**
**Location:** All POST/PATCH/DELETE endpoints

**Issue:** No CSRF token validation on state-changing operations.

**Impact:** Cross-Site Request Forgery attacks possible.

**Solution:**
```typescript
// In svelte.config.js
export default {
  kit: {
    adapter: adapter(),
    csrf: {
      checkOrigin: true  // Enable CSRF protection
    }
  }
};
```

### 6. **Sensitive Data in Docker Build Args**
**Location:** `Dockerfile:19`, `docker-compose.yaml:20`

**Issue:** Database URL exposed as build argument and hardcoded in docker-compose.
```dockerfile
ARG DATABASE_URL
ENV DATABASE_URL=$DATABASE_URL
```

**Impact:** Credentials stored in Docker layer history, visible in `docker history`.

**Solution:**
```dockerfile
# Don't pass DATABASE_URL at build time
# Only set at runtime
FROM node:22-bullseye-slim
WORKDIR /app
# ... copy files ...
RUN npm ci && npm run build

# Runtime environment only
ENV DATABASE_URL=""
CMD ["node", "build"]
```

```yaml
# docker-compose.yaml
environment:
  - DATABASE_URL=${DATABASE_URL}  # Use env var, not hardcoded
```

### 7. **Dockerfile References SQLite Instead of PostgreSQL**
**Location:** `Dockerfile:10`, `Dockerfile:36`

**Issue:** Dockerfile installs SQLite packages but project uses PostgreSQL.
```dockerfile
libsqlite3-dev  # Wrong database!
libsqlite3-0    # Wrong database!
```

**Impact:** Wrong dependencies installed, wasted space, confusion.

**Solution:**
```dockerfile
# Build stage
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    build-essential \
    python3 \
    pkg-config \
    libpq-dev \  # PostgreSQL dev libraries
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Runtime stage  
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    libpq5 \  # PostgreSQL runtime libraries
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*
```

### 8. **Docker Compose Port Mapping Error**
**Location:** `docker-compose.yaml:11`

**Issue:** PostgreSQL port mapping incorrect - maps to 5832 externally but uses standard 5432 internally.
```yaml
ports:
  - '5832:5432'  # External:Internal
environment:
  DATABASE_URL: postgresql://noteit:noteit_dev_password@postgres:5832/noteit
  #                                                            ^^^^ Wrong port
```

**Impact:** App cannot connect to database.

**Solution:**
```yaml
postgres:
  ports:
    - '5832:5432'
app:
  environment:
    - DATABASE_URL=postgresql://noteit:noteit_dev_password@postgres:5432/noteit
    #                                                              ^^^^ Internal port
```

## Performance Issues

### 9. **Missing Database Indexes**
**Location:** `src/lib/server/db/schema.ts`

**Issue:** No index on frequently queried fields like `page.title` for search operations.

**Impact:** Slow search queries as database grows.

**Solution:**
```typescript
export const page = pgTable(
  'page',
  {
    // ... existing fields ...
  },
  (table) => ({
    workspaceIdx: index('page_workspace_idx').on(table.workspaceId),
    parentIdx: index('page_parent_idx').on(table.parentId),
    workspaceParentIdx: index('page_workspace_parent_idx').on(table.workspaceId, table.parentId),
    deletedIdx: index('page_deleted_idx').on(table.deletedAt),
    // ADD THIS:
    titleIdx: index('page_title_idx').on(table.title),  // For search queries
    // OR use full-text search:
    titleTsIdx: sql`CREATE INDEX page_title_ts_idx ON page USING gin(to_tsvector('english', title))`
  })
);
```

### 10. **N+1 Query Problem Potential**
**Location:** `src/lib/server/services/workspace.service.ts:195`

**Issue:** When getting workspace details, members are fetched in separate query after workspace.

**Impact:** Multiple database round-trips for related data.

**Solution:**
```typescript
// Use JOIN to fetch in single query
const [result] = await db
  .select({
    workspace: table.workspace,
    members: sql<Array<MemberInfo>>`
      json_agg(json_build_object(
        'user_id', ${table.user.id},
        'username', ${table.user.username},
        'role', ${table.workspaceMembership.role},
        'permissions', ${table.workspaceMembership.permissions}
      ))
    `
  })
  .from(table.workspace)
  .leftJoin(table.workspaceMembership, eq(table.workspace.id, table.workspaceMembership.workspaceId))
  .leftJoin(table.user, eq(table.workspaceMembership.userId, table.user.id))
  .where(eq(table.workspace.id, workspaceId))
  .groupBy(table.workspace.id);
```

### 11. **Unused Database Connection in Services**
**Location:** All service files

**Issue:** Each service call creates permission helper which could cache database connection.

**Impact:** Minor performance overhead from recreating permissions object.

**Solution:**
```typescript
// In services/workspace.service.ts
export function createWorkspaceService(deps: ServiceDependencies) {
  const { db } = deps;
  const permissionsHelper = createPermissions({ db });  // Create once, reuse
  
  async function createWorkspace(...) {
    await permissionsHelper.createAuditLog(...);  // Reuse
  }
  
  return { /* ... */ };
}
```

### 12. **Content Size Validation Uses Blob**
**Location:** `src/lib/server/services/page.service.ts:102`

**Issue:** Creating Blob object to calculate size is inefficient.
```typescript
const contentSize = new Blob([contentStr]).size;
```

**Impact:** Unnecessary object creation for simple byte count.

**Solution:**
```typescript
// Use TextEncoder for accurate byte count
const contentSize = new TextEncoder().encode(JSON.stringify(contentJson)).length;

// Or Buffer in Node.js
const contentSize = Buffer.byteLength(JSON.stringify(contentJson), 'utf8');
```

## Type Safety Issues

### 13. **Unsafe Type Casting - Permissions**
**Location:** Multiple locations in services

**Issue:** Permissions cast to inline type instead of using defined interface.
```typescript
const permissions = membership.permissions as {
  can_edit?: boolean;
  can_delete?: boolean;
  can_invite?: boolean;
};
```

**Impact:** Type safety violations if permission structure changes.

**Solution:**
```typescript
// In types.ts or schema.ts
export interface WorkspacePermissions {
  can_edit: boolean;
  can_delete: boolean;
  can_invite: boolean;
}

// In services
import type { WorkspacePermissions } from '../types';
const permissions = membership.permissions as WorkspacePermissions;
```

### 14. **Missing Type for JSONB Columns**
**Location:** `src/lib/server/db/schema.ts:86`

**Issue:** `contentJson` typed as `jsonb().notNull().default({})` without type parameter.
```typescript
contentJson: jsonb('content_json').notNull().default({}),
```

**Impact:** No type safety for page content structure.

**Solution:**
```typescript
// Define content type
export interface PageContent {
  type: 'doc';
  content: Array<{
    type: string;
    attrs?: Record<string, unknown>;
    content?: unknown[];
    text?: string;
  }>;
}

// Use in schema
contentJson: jsonb('content_json').$type<PageContent>().notNull().default({ type: 'doc', content: [] }),
```

### 15. **Any Type in Service Results**
**Location:** `src/lib/server/services/types.ts:43`

**Issue:** ServiceResult error union includes `[key: string]: unknown` which allows any properties.
```typescript
{
  type: 'ValidationError' | 'Conflict' | 'PayloadTooLarge';
  message: string;
  [key: string]: unknown;  // Too permissive
}
```

**Impact:** Reduces type safety for error objects.

**Solution:**
```typescript
export type ValidationError = {
  type: 'ValidationError';
  message: string;
  fields?: Record<string, string>;
};

export type ConflictError = {
  type: 'Conflict';
  message: string;
  current_version?: number;
  your_version?: number;
};

export type ServiceError =
  | PermissionError
  | ValidationError
  | ConflictError
  | { type: 'PayloadTooLarge'; message: string };
```

## Code Quality / Duplication Issues

### 16. ✅ **COMPLETED: Duplicated Membership Checking Logic**
**Location:** All service files

**Issue:** Each service implements its own `getMembership()` function with identical logic.

**Impact:** Code duplication, maintenance burden, inconsistent behavior risk.

**Solution Applied:**
- ✅ Created `src/lib/server/services/membership.service.ts` with shared membership logic
- ✅ Updated `workspace.service.ts` to use shared service (all 6 methods: listUserWorkspaces, getWorkspaceById, updateWorkspace, deleteWorkspace, addMember, removeMember)
- ✅ Updated `page.service.ts` to use shared service (all 7 methods: listPages, getPageById, createPage, updatePage, deletePage, reorderPages, getPageTree)
- ✅ Removed all duplicated `getMembership()` functions from individual services
- ✅ Exported shared service from `services/index.ts`
- ✅ Verified type safety with TypeScript compilation

### 17. ✅ **COMPLETED: Duplicated Permission Checking**
**Location:** `src/lib/server/services/page.service.ts`, `src/lib/server/permissions.ts`

**Issue:** Permission checks duplicated between services and permissions module.

**Impact:** Inconsistent permission logic, maintenance overhead.

**Solution Applied:**
- ✅ Centralized permission checking in the shared membership service
- ✅ Added helper methods: `requireEditPermission`, `requireDeletePermission`, `requireOwner`
- ✅ Updated workspace.service.ts to use membership service permission checks (6 methods)
- ✅ Updated page.service.ts to use membership service permission checks (7 methods)
- ✅ Removed all inline permission checking logic from services
- ✅ Consistent permission enforcement across all services

### 18. **Repetitive Type Assertions**
**Location:** Throughout services

**Issue:** Role cast to `'owner' | 'member'` repeated many times.
```typescript
role: membership.role as 'owner' | 'member',
```

**Impact:** Type system not leveraged properly.

**Solution:**
```typescript
// Define role enum in schema
export const WorkspaceRole = {
  OWNER: 'owner',
  MEMBER: 'member'
} as const;

export type WorkspaceRole = typeof WorkspaceRole[keyof typeof WorkspaceRole];

// Update schema
export const workspaceMembership = pgTable(
  'workspace_membership',
  {
    // ...
    role: text('role', { enum: ['owner', 'member'] }).notNull()
  }
);

// Type is now inferred correctly, no casting needed
```

### 19. ✅ **COMPLETED: Repeated Validation Patterns**
**Location:** Multiple API endpoints

**Issue:** Same validation logic repeated in every endpoint.

**Impact:** Code duplication, inconsistent error handling.

**Solution Applied:**
- ✅ Created `src/lib/server/middleware.ts` with reusable validation utilities
- ✅ Implemented `parseJsonBody<T>()` generic function for type-safe JSON parsing
- ✅ Updated API endpoints to use shared middleware:
  - `/api/auth/signin/+server.ts`
  - `/api/auth/signup/+server.ts`
  - `/api/workspaces/+server.ts`
  - `/api/workspaces/[w]/pages/[id]/+server.ts`
- ✅ Added proper type parameters to maintain type safety
- ✅ Consistent error handling across all updated endpoints

**Solution Applied:**
- Created `src/lib/server/middleware.ts` with reusable validation functions
- Implemented `parseJsonBody()`, `validateContentType()`, and `parseAndValidateJson()`
- Updated API endpoints to use the shared middleware:
  - `/api/auth/signin`
  - `/api/auth/signup`
  - `/api/workspaces`
  - `/api/workspaces/[w]/pages/[id]`
- Removed duplicate try-catch blocks from endpoints

### 20. **String Concatenation for CSS Classes**
**Location:** `src/lib/components/Button.svelte:43`, `src/lib/components/Input.svelte:27`

**Issue:** Manual string concatenation for CSS classes is error-prone.
```typescript
const classes = $derived(
  `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`
);
```

**Impact:** Duplicate spaces, hard to maintain, not optimized.

**Solution:**
```typescript
// Use clsx or similar utility
import { clsx } from 'clsx';

const classes = $derived(
  clsx(
    baseClasses,
    variantClasses[variant],
    sizeClasses[size],
    className
  )
);
```

## Missing Features / Best Practices

### 21. **No Request ID Tracking**
**Location:** All API endpoints

**Issue:** No request IDs for tracing requests through logs.

**Impact:** Difficult to debug issues in production.

**Solution:**
```typescript
// In hooks.server.ts
import { v4 as uuid } from 'uuid';

const handleRequestId: Handle = async ({ event, resolve }) => {
  const requestId = event.request.headers.get('x-request-id') || uuid();
  event.locals.requestId = requestId;
  
  const response = await resolve(event);
  response.headers.set('x-request-id', requestId);
  return response;
};

export const handle = sequence(handleRequestId, handleAuth);
```

### 22. **No Structured Logging**
**Location:** Throughout codebase

**Issue:** Using `console.error()` instead of structured logging.

**Impact:** Poor observability, difficult to query logs.

**Solution:**
```typescript
// Use pino or winston
import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label })
  }
});

// Usage
logger.error({ err, userId, workspaceId }, 'Failed to create workspace');
```

### 23. **Missing Input Sanitization**
**Location:** All endpoints accepting string input

**Issue:** No HTML/script sanitization for user inputs.

**Impact:** Potential XSS if data is ever rendered unsafely.

**Solution:**
```typescript
// Install DOMPurify or similar
import DOMPurify from 'isomorphic-dompurify';

export function sanitizeInput(input: string): string {
  return DOMPurify.sanitize(input, { 
    ALLOWED_TAGS: [],  // Strip all HTML
    KEEP_CONTENT: true 
  });
}

// Use in validation
const validation = validateWorkspaceInput(sanitizeInput(input.name), input.description);
```

### 24. **No Health Check Endpoint**
**Location:** Missing

**Issue:** No `/health` or `/ping` endpoint for monitoring.

**Impact:** Cannot monitor application health.

**Solution:**
```typescript
// In src/routes/api/health/+server.ts
export const GET = async () => {
  try {
    // Check database connection
    await db.execute(sql`SELECT 1`);
    
    return json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
  } catch (error) {
    return json(
      { status: 'unhealthy', error: String(error) },
      { status: 503 }
    );
  }
};
```

### 25. **Missing API Versioning**
**Location:** All API routes

**Issue:** No API versioning strategy.

**Impact:** Breaking changes will affect all clients.

**Solution:**
```typescript
// Restructure routes
// src/routes/api/v1/workspaces/+server.ts
// src/routes/api/v2/workspaces/+server.ts

// Or use headers
const apiVersion = event.request.headers.get('api-version') || 'v1';
```

### 26. **No Database Connection Pooling Config**
**Location:** `src/lib/server/db/index.ts`

**Issue:** No connection pool configuration for PostgreSQL.

**Impact:** May exhaust database connections under load.

**Solution:**
```typescript
const client = postgres(env.DATABASE_URL, {
  max: 20,  // Maximum pool size
  idle_timeout: 20,  // Close idle connections after 20s
  connect_timeout: 10,  // Connection timeout
  prepare: true  // Use prepared statements for performance
});
```

### 27. **No Graceful Shutdown**
**Location:** Missing

**Issue:** No graceful shutdown handling for database connections.

**Impact:** Data corruption risk on shutdown.

**Solution:**
```typescript
// In src/hooks.server.ts or separate file
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing connections...');
  await client.end();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, closing connections...');
  await client.end();
  process.exit(0);
});
```

### 28. **No Content-Type Validation**
**Location:** All POST/PATCH endpoints

**Issue:** Endpoints accept any Content-Type.

**Impact:** May process invalid data formats.

**Solution:**
```typescript
export const POST = async ({ request }: RequestEvent) => {
  const contentType = request.headers.get('content-type');
  if (!contentType?.includes('application/json')) {
    return json(
      { error: 'ValidationError', message: 'Content-Type must be application/json' },
      { status: 415 }
    );
  }
  // ...
};
```

## Testing Issues

### 29. **Mock Database for Tests**
**Location:** `tests/services/`

**Issue:** Tests appear to use real database connection.

**Impact:** Slow tests, potential data corruption.

**Solution:**
```typescript
// Use in-memory SQLite for tests
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

export function createTestDb() {
  const sqlite = new Database(':memory:');
  return drizzle(sqlite, { schema });
}
```

### 30. **Missing Edge Case Tests**
**Location:** Test files

**Issue:** Need tests for:
- Concurrent updates (optimistic locking)
- Rate limit boundary conditions
- Large content payloads
- Unicode/emoji in text fields
- Maximum permission depth

**Solution:** Add comprehensive test suite covering edge cases.

## Documentation

### 31. **Missing API Documentation**
**Location:** No OpenAPI/Swagger spec

**Issue:** No formal API documentation for endpoints.

**Solution:** Generate OpenAPI spec or add JSDoc comments with types.

### 32. **Missing Environment Variable Documentation**
**Location:** `.env.example` is minimal

**Issue:** Missing documentation for required vs optional env vars.

**Solution:**
```bash
# .env.example
# Required
DATABASE_URL=postgresql://user:password@host:port/database

# Optional
LOG_LEVEL=info  # debug, info, warn, error
NODE_ENV=development  # development, production
REDIS_URL=redis://localhost:6379  # For rate limiting (recommended)

# Security (Production)
SESSION_SECRET=your-secret-here  # Random 32+ char string
ALLOWED_ORIGINS=https://yourdomain.com  # Comma-separated
```

## Summary Statistics

- **Critical Security Issues:** 8
- **Performance Issues:** 4
- **Type Safety Issues:** 3
- **Code Quality Issues:** 7
- **Missing Features:** 7
- **Testing Issues:** 2
- **Documentation Issues:** 2

**Total Issues:** 33
**Completed:** 3 (Issues #16, #17, #19)

## Priority Recommendations

### Immediate (P0):
1. Fix SQL injection in search (Issue #1)
2. Fix Docker PostgreSQL configuration (Issue #7, #8)
3. Improve session cookie security (Issue #2)
4. Add CSRF protection (Issue #5)

### High Priority (P1):
5. Implement proper rate limiting with Redis (Issue #3)
6. Remove sensitive data from Docker builds (Issue #6)
7. Add input sanitization (Issue #23)
8. Add structured logging (Issue #22)

### Medium Priority (P2):
9. Improve password hashing config (Issue #4)
10. Add database indexes for performance (Issue #9)
11. ~~Consolidate duplicated code (Issues #16-19)~~ ✅ **COMPLETED**
12. Add health check endpoint (Issue #24)

### Low Priority (P3):
13. Improve type safety (Issues #13-15, #18)
14. Add API versioning (Issue #25)
15. Improve testing infrastructure (Issues #29-30)
16. Add comprehensive documentation (Issues #31-32)
