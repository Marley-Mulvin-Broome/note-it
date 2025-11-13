# Notion Clone — Product Requirements Document (PRD)

**Date:** 2025-11-12  
**Version:** 2.0 (Revised with enhanced security, concurrency, and architecture)

## Purpose

This PRD describes a minimal, implementation-focused Notion-like application built with SvelteKit, TailwindCSS, Lucia for username/password auth (reuse demo at `src/routes/demo/lucia`), Drizzle for database access, and TipTap for rich-text editing.

The document is intentionally explicit: it contains DB schemas, API contracts, example requests/responses, UI component descriptions, security requirements, and an implementation checklist so an LLM or developer can implement the MVP with production-grade quality.

## Key Improvements in v2.0

This revision addresses critical gaps in the original PRD:

**Database & Data Integrity:**

- Added proper indexes on all foreign keys and frequently queried columns
- Explicit cascade delete rules to prevent orphaned data
- Unique constraints (workspace_memberships) to prevent duplicates
- Soft deletes with `deleted_at` for recovery capabilities
- Version tracking on pages for optimistic locking
- Audit logging table for security and compliance
- Page versions table for history/undo functionality

**Security Enhancements:**

- Mandatory rate limiting on auth endpoints (prevent brute force)
- Comprehensive input validation with size limits
- IDOR prevention patterns and validation checks
- CSRF protection guidelines
- Content Security Policy recommendations
- Secure error handling (no information leakage)

**Concurrency Control:**

- Mandatory optimistic locking using version numbers (not optional)
- 409 Conflict response with detailed resolution options
- User-friendly conflict resolution UI
- Autosave with proper conflict handling

**API Improvements:**

- Added `GET /api/auth/me` for session checks
- Added `PATCH /api/workspaces/:id` for updates
- Added `GET /api/workspaces/:w/pages/tree` for efficient navigation
- Added `GET /api/workspaces/:w/pages/:id/versions` for history
- Added `GET /api/workspaces/:w/pages/:id/backlinks` for link tracking
- Added `POST /api/workspaces/:w/pages/:id/move` for restructuring
- Added `GET /api/workspaces/:w/search` for content search
- Changed to PATCH (partial updates) instead of PUT where appropriate
- All responses include version numbers for optimistic locking

**Frontend Architecture:**

- Complete route structure with auth and app layout groups
- Detailed component hierarchy
- State management patterns with Svelte stores
- TipTap integration with custom internal link extension
- Keyboard shortcuts and UX patterns
- Save indicators and conflict resolution UI

**Testing & Quality:**

- Comprehensive test coverage requirements
- Security-focused test scenarios
- Performance and stress testing guidelines
- E2E critical flow testing

**Implementation Guidance:**

- 4-week phased implementation plan
- Detailed task breakdown by week
- Priority order for features
- Post-MVP roadmap with clear priorities

## Project constraints (MVP)

- Username/password authentication via Lucia (reuse demo).
- Each user can create multiple workspaces.
- Each workspace contains pages; pages can have child pages (tree structure).
- Each page is a TipTap document stored as JSON (JSONB column recommended).
- Pages can link to other pages inside the same workspace (internal links reference pageId).
- Users can add other users to a workspace (owner + member roles).
- No concurrent editing support (last writer wins). The UI should warn about potential overwrites.

## High-level data model

Recommended DB: Postgres. Use Drizzle ORM and migrations.

SQL-like schema (Postgres / Drizzle mapping)

users

- id: uuid (pk)
- username: text unique not null
- email: text unique null
- created_at: timestamptz not null default now()
- lucia fields: (password hash / whatever Lucia needs)

workspaces

- id: uuid (pk)
- name: text not null
- description: text null
- owner_id: uuid references users(id) not null on delete cascade
- created_at: timestamptz not null default now()
- deleted_at: timestamptz null
- indexes: (owner_id), (deleted_at)

workspace_memberships

- id: uuid (pk)
- workspace_id: uuid references workspaces(id) not null on delete cascade
- user_id: uuid references users(id) not null on delete cascade
- role: text not null check (role in ('owner', 'member'))
- permissions: jsonb not null default '{"can_edit": true, "can_delete": true, "can_invite": false}'
- created_at: timestamptz not null default now()
- unique constraint: (workspace_id, user_id)
- indexes: (workspace_id), (user_id), (workspace_id, user_id)

pages

- id: uuid (pk)
- workspace_id: uuid references workspaces(id) not null on delete cascade
- title: text not null
- content_json: jsonb not null default '{}'
- content_length: integer not null default 0
- parent_id: uuid references pages(id) null on delete set null
- created_by: uuid references users(id) not null
- created_at: timestamptz not null default now()
- updated_at: timestamptz not null default now()
- version: integer not null default 1
- deleted_at: timestamptz null
- indexes: (workspace_id), (parent_id), (workspace_id, parent_id), (deleted_at), (workspace_id, deleted_at)

page_versions

- id: uuid (pk)
- page_id: uuid references pages(id) not null on delete cascade
- title: text not null
- content_json: jsonb not null
- version: integer not null
- created_by: uuid references users(id) not null
- created_at: timestamptz not null default now()
- indexes: (page_id, version), (page_id, created_at desc)

page_links

- id: uuid (pk)
- page_id: uuid references pages(id) not null on delete cascade -- source
- target_page_id: uuid references pages(id) not null on delete cascade -- destination
- workspace_id: uuid references workspaces(id) not null on delete cascade
- anchor_text: text null
- created_at: timestamptz not null default now()
- indexes: (page_id), (target_page_id), (workspace_id)

audit_logs

- id: uuid (pk)
- user_id: uuid references users(id) not null
- workspace_id: uuid references workspaces(id) null on delete set null
- action: text not null -- 'create_page', 'update_page', 'delete_page', 'add_member', etc.
- resource_type: text not null -- 'workspace', 'page', 'membership'
- resource_id: uuid not null
- metadata: jsonb not null default '{}'
- created_at: timestamptz not null default now()
- indexes: (user_id, created_at desc), (workspace_id, created_at desc), (resource_type, resource_id)

Notes

- TipTap content is stored verbatim as JSON in `content_json`.
- `content_length` tracks the byte size of `content_json` for validation and performance monitoring.
- Keep `content_json` limited to 1MB (enforced server-side with 413 Payload Too Large).
- `version` increments on each save and is used for optimistic locking (mandatory).
- Soft deletes: `deleted_at` is set instead of removing rows (allows recovery and maintains referential integrity).
- `page_versions` stores history for undo/recovery (limit to last 50 versions per page).
- `audit_logs` track all significant actions for security and debugging.
- parent/children form a tree. UI will enforce a soft limit of ~100 direct children per parent to keep the tree usable.
- All cascade delete rules are explicit to prevent orphaned data.

## API Contract (HTTP/JSON)

### Authentication

**POST /api/auth/signup**

Request:

```json
{
	"username": "alice",
	"password": "S0meStr0ngP@ss"
}
```

Response 201:

```json
{
	"user": { "id": "...", "username": "alice" }
}
```

**POST /api/auth/signin**

Request:

```json
{
	"username": "alice",
	"password": "..."
}
```

Response 200:

```json
{ "user": { "id": "...", "username": "alice" } }
```

Session cookie (httpOnly) must be set.

**POST /api/auth/signout**

Response 204

**GET /api/auth/me**

Returns current session user or 401 if not authenticated.

Response 200:

```json
{ "user": { "id": "...", "username": "alice" } }
```

**Middleware:** All API endpoints below require session validation. Reuse Lucia session helper from the demo code.

**Rate Limiting:** Auth endpoints limited to 5 requests/minute per IP to prevent brute force attacks.

### Workspaces

**GET /api/workspaces**

Returns the list of workspaces where current user is a member (excludes soft-deleted).

Response 200:

```json
[{ "id": "..", "name": "Personal", "owner_id": "...", "role": "owner", "created_at": "..." }]
```

**POST /api/workspaces**

Request:

```json
{ "name": "Team Notes", "description": "..." }
```

Response 201:

```json
{ "id": "..", "name": "Team Notes", "owner_id": "{currentUserId}" }
```

**GET /api/workspaces/:id**

Returns workspace details and members (if member).

Response 200:

```json
{
  "id": "..",
  "name": "..",
  "description": "...",
  "members": [
    {"user_id": "..", "username": "alice", "role": "owner", "permissions": {...}},
    {"user_id": "..", "username": "bob", "role": "member", "permissions": {...}}
  ]
}
```

**PATCH /api/workspaces/:id**

Owner only. Update workspace name/description.

Request:

```json
{ "name": "Updated Name", "description": "New description" }
```

Response 200:

```json
{ "id": "..", "name": "Updated Name", "updated_at": "..." }
```

**POST /api/workspaces/:id/members**

Owner only. Add member to workspace.

Request:

```json
{ "username": "bob" }
```

Response 201:

```json
{ "user_id": "..", "username": "bob", "role": "member" }
```

Behavior: Find user by username and add to memberships with role 'member'. Return 404 if user not found.

**DELETE /api/workspaces/:id/members/:userId**

Owner only. Removes membership (cannot remove owner).

Response 204

**DELETE /api/workspaces/:id**

Owner only. Soft-deletes workspace (sets deleted_at).

Response 204

### Pages

**GET /api/workspaces/:w/pages**

Query params:

- `?parentId={id}` - list children of parent
- `?depth={1-3}` - depth of tree to fetch (default: 1)
- omit parentId to get root pages

Response 200:

```json
[
	{
		"id": "..",
		"title": "Home",
		"parent_id": null,
		"version": 1,
		"updated_at": "...",
		"children": [] // included if depth > 1
	}
]
```

**GET /api/workspaces/:w/pages/tree**

Returns full page hierarchy for workspace in one request (for navigation).

Response 200:

```json
{
	"workspace_id": "...",
	"pages": [
		{
			"id": "..",
			"title": "Home",
			"parent_id": null,
			"children": [{ "id": "..", "title": "Sub-page", "parent_id": "...", "children": [] }]
		}
	]
}
```

**GET /api/workspaces/:w/pages/:id**

Returns page payload with TipTap JSON and version for optimistic locking.

Response 200:

```json
{
  "id": "..",
  "title": "Page title",
  "content_json": { "type": "doc", "content": [...] },
  "parent_id": null,
  "created_by": "..",
  "version": 3,
  "updated_at": "2025-11-12T10:00:00Z"
}
```

**GET /api/workspaces/:w/pages/:id/versions**

Returns page history (last 50 versions).

Response 200:

```json
[
	{
		"id": "..",
		"version": 3,
		"title": "Page title",
		"created_by": "..",
		"created_at": "2025-11-12T10:00:00Z"
	}
]
```

**GET /api/workspaces/:w/pages/:id/backlinks**

Returns pages that link to this page.

Response 200:

```json
[
	{
		"page_id": "..",
		"title": "Source Page",
		"anchor_text": "See this"
	}
]
```

**POST /api/workspaces/:w/pages**

Create new page.

Request:

```json
{ "title": "New page", "parent_id": "{optional-uuid}" }
```

Response 201:

```json
{
	"id": "..",
	"title": "New page",
	"parent_id": null,
	"version": 1,
	"content_json": {}
}
```

**PATCH /api/workspaces/:w/pages/:id**

Update page (partial updates allowed). **Requires version for optimistic locking.**

Request:

```json
{
  "title": "Updated title",
  "content_json": { "type": "doc", "content": [...] },
  "version": 2
}
```

Response 200:

```json
{
	"id": "..",
	"version": 3,
	"updated_at": "2025-11-12T10:05:00Z"
}
```

Response 409 (Conflict):

```json
{
	"error": "Conflict",
	"message": "Page was modified by another user",
	"current_version": 4,
	"your_version": 2
}
```

**POST /api/workspaces/:w/pages/:id/move**

Move page to different parent without triggering full update.

Request:

```json
{ "parent_id": "{new-parent-uuid-or-null}" }
```

Response 200:

```json
{ "id": "..", "parent_id": "...", "updated_at": "..." }
```

**DELETE /api/workspaces/:w/pages/:id**

Soft-delete page (sets deleted_at). Members with can_delete permission can delete.

Response 204

**POST /api/workspaces/:w/pages/:id/link**

Create internal link reference (automatically tracked when saving TipTap content with pageId links).

Request:

```json
{
	"target_page_id": "{uuid}",
	"anchor_text": "See this"
}
```

Response 201:

```json
{
	"id": "..",
	"page_id": "..",
	"target_page_id": "..",
	"workspace_id": ".."
}
```

**GET /api/workspaces/:w/search**

Search pages within workspace by title and content.

Query params: `?q={search-term}`

Response 200:

```json
[
	{
		"id": "..",
		"title": "Matching Page",
		"snippet": "...text with search term...",
		"updated_at": "..."
	}
]
```

### Permissions rules (server side)

- Every pages/workspaces API must verify the session user is a member of the workspace.
- Validate workspace_id on all operations to prevent IDOR vulnerabilities.
- Only owners can add/remove members, change workspace settings, or soft-delete workspace.
- Members can create/edit/delete pages based on their permissions JSONB field.
- Default member permissions: `{"can_edit": true, "can_delete": true, "can_invite": false}`.
- Page link validation: verify target_page_id exists and is in same workspace.
- Validate content_json structure matches TipTap schema and size <= 1MB (return 413 if exceeded).
- All API responses exclude soft-deleted resources (where deleted_at is not null).

## Security & Validation Requirements

### Authentication & Authorization

**Session Management:**

- Use Lucia's secure session handling with httpOnly cookies.
- Session timeout: 7 days of inactivity, then require re-authentication.
- Implement session rotation on privilege changes.
- Clear all sessions on password change.

**Rate Limiting (Critical):**

- Auth endpoints: 5 requests/minute per IP (prevents brute force).
- API endpoints: 100 requests/minute per user (prevents abuse).
- Signup: 3 accounts/hour per IP (prevents spam).
- Use sliding window algorithm with Redis or in-memory store.
- Return 429 Too Many Requests with Retry-After header.

**Password Requirements:**

- Minimum 8 characters.
- Must contain: uppercase, lowercase, number.
- Check against common password lists (optional but recommended).
- Use Argon2id for hashing (Lucia default).

### Input Validation (Critical)

**All Text Inputs:**

- Strip/escape HTML to prevent XSS attacks.
- Validate max lengths: username (32), email (255), workspace name (100), page title (500).
- Sanitize special characters in search queries.

**TipTap Content Validation:**

- Validate JSON structure matches TipTap schema (use Zod or similar).
- Check content_json size <= 1MB (1,048,576 bytes).
- Sanitize HTML if allowing HTML paste/import.
- Validate all `pageId` and `workspaceId` references in links.
- Strip potentially dangerous attributes (onclick, onerror, etc.).

**UUID Validation:**

- Validate all ID parameters are valid UUIDs.
- Reject malformed IDs early (400 Bad Request).

### IDOR Prevention (Critical)

**Workspace Access:**

```typescript
// Every workspace operation must include this check
async function requireWorkspaceMember(userId: string, workspaceId: string) {
	const membership = await db.query.workspace_memberships.findFirst({
		where: and(
			eq(workspace_memberships.user_id, userId),
			eq(workspace_memberships.workspace_id, workspaceId),
			isNull(workspaces.deleted_at)
		)
	});

	if (!membership) {
		throw error(403, 'Access denied');
	}

	return membership;
}
```

**Page Access:**

- Always join pages table with workspaces to verify user membership.
- Never trust client-provided workspace_id alone; derive from page_id.
- Validate parent_id belongs to same workspace when moving pages.

### CSRF Protection

- Use SvelteKit's built-in CSRF protection for forms.
- For API endpoints accepting JSON, verify custom header (X-Requested-With).
- Use SameSite=Strict or Lax for session cookies.

### SQL Injection Prevention

- Use Drizzle's parameterized queries exclusively (never string concatenation).
- Validate/sanitize all inputs even with ORM.

### Content Security Policy (CSP)

Add CSP headers in production:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  connect-src 'self';
  frame-ancestors 'none';
```

Adjust as needed for TipTap requirements.

### Error Handling

- Never leak sensitive information in error messages.
- Log detailed errors server-side; return generic messages to client.
- Don't reveal whether username exists during login (same error for wrong username/password).
- Use consistent error response format:

```json
{
	"error": "ValidationError",
	"message": "Invalid input",
	"fields": {
		"username": "Username must be at least 3 characters"
	}
}
```

## Frontend architecture & components

**Stack:** SvelteKit + TailwindCSS + TipTap

### Route Structure

```
src/routes/
  +layout.svelte                    # Root layout: global styles, theme
  (auth)/                           # Auth layout group (no sidebar)
    +layout.svelte                  # Auth-specific layout
    login/+page.svelte              # Login page
    signup/+page.svelte             # Signup page
  (app)/                            # App layout group (requires auth)
    +layout.svelte                  # App shell: check session, redirect if not authed
    +layout.server.ts               # Load user session
    dashboard/+page.svelte          # Workspace list / dashboard
    workspace/[workspaceId]/
      +layout.svelte                # Workspace layout: sidebar + main content
      +layout.server.ts             # Load workspace details, verify membership
      +page.svelte                  # Redirect to first page or show empty state
      settings/+page.svelte         # Workspace settings (members, etc.)
      [pageId]/
        +page.svelte                # Page editor view
        +page.server.ts             # Load page data, verify access
```

### Component Structure

```
src/lib/components/
  workspace/
    WorkspaceList.svelte            # Sidebar: list of user's workspaces
    WorkspaceSwitcher.svelte        # Dropdown to switch workspaces
    WorkspaceSettings.svelte        # Settings modal/page
    MemberList.svelte               # Display and manage members
  page/
    PageTree.svelte                 # Hierarchical page navigator
    PageTreeItem.svelte             # Single tree node (recursive)
    PageEditor.svelte               # TipTap editor wrapper
    PageToolbar.svelte              # Editor formatting toolbar
    PageBreadcrumbs.svelte          # Navigation breadcrumbs
    PageVersionHistory.svelte       # Version history viewer
    PageMoveDialog.svelte           # Move page to different parent
  editor/
    TipTapEditor.svelte             # Core TipTap integration
    LinkPicker.svelte               # Internal page link search
    SaveIndicator.svelte            # "Saving...", "Saved", "Failed" indicator
  shared/
    SearchModal.svelte              # Cmd+K search (workspace-wide)
    ConflictDialog.svelte           # Version conflict resolution UI
    ErrorBoundary.svelte            # Error handling wrapper
    Toast.svelte                    # Notification system
```

### State Management

**Svelte Stores:**

```typescript
// src/lib/stores/workspace.ts
export const currentWorkspace = writable<Workspace | null>(null);
export const workspaceMembers = writable<Member[]>([]);

// src/lib/stores/page.ts
export const currentPage = writable<Page | null>(null);
export const pageTree = writable<PageNode[]>([]);
export const recentPages = writable<Page[]>([]);
export const isDirty = writable(false);
export const isSaving = writable(false);

// src/lib/stores/ui.ts
export const sidebarCollapsed = writable(false);
export const theme = writable<'light' | 'dark'>('light');
```

### TipTap Integration

**Editor Wrapper (`PageEditor.svelte`):**

```typescript
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';

// Custom extension for internal page links
const InternalLink = Link.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			pageId: { default: null },
			workspaceId: { default: null }
		};
	}
});

const editor = new Editor({
	extensions: [
		StarterKit,
		InternalLink
		// More extensions: Placeholder, CharacterCount, etc.
	],
	content: initialContent,
	onUpdate: ({ editor }) => {
		// Trigger autosave debounced
	}
});
```

**Key Methods:**

- `getJSON()` - Get current content as TipTap JSON
- `setJSON(json)` - Load content into editor
- `insertPageLink(pageId, title)` - Insert internal link at cursor
- `hasUnsavedChanges()` - Check if editor content differs from saved

**Autosave Logic:**

- Debounce editor changes (10 seconds).
- On save, include current `version` from page data.
- Handle 409 Conflict by showing ConflictDialog.
- Show SaveIndicator status at all times.

### UI/UX Patterns

**Save Status:**

- "✓ Saved" (green) - Last save successful, no pending changes
- "Saving..." (blue, animated) - Save in progress
- "✗ Failed to save" (red) - Save error, click to retry
- "Edited" (gray) - Unsaved changes, autosave pending

**Conflict Warning:**

- When loading page, check if `updated_at < 60 seconds` AND workspace has multiple members
- Show banner: "⚠️ This page was recently edited. Check version history before making major changes."
- Non-blocking, dismissible

**Version Conflict Dialog:**

Show modal when PATCH returns 409:

```
┌─────────────────────────────────────────┐
│ ⚠️  Conflict Detected                   │
├─────────────────────────────────────────┤
│ This page was modified while you were   │
│ editing. What would you like to do?     │
│                                         │
│ [View Their Changes] [Keep Mine] [Cancel]│
└─────────────────────────────────────────┘
```

- **View Their Changes** - Discard local, reload from server (warn about loss)
- **Keep Mine** - Force save with confirmation (requires explicit user action)
- **Cancel** - Return to editor, allow user to copy content elsewhere

**Keyboard Shortcuts:**

- `Cmd/Ctrl + S` - Manual save (even with autosave)
- `Cmd/Ctrl + K` - Open search modal
- `Cmd/Ctrl + B` - Bold
- `Cmd/Ctrl + I` - Italic
- `Cmd/Ctrl + Shift + L` - Insert page link

**Page Link Picker:**

- Search input filters pages by title
- Show page hierarchy (indent levels)
- Click to insert link at cursor
- Recent pages at top

## Concurrency model

**Optimistic Locking (Mandatory)**

- No real-time/collaborative editing in MVP.
- Use version-based optimistic locking to prevent lost updates.
- Every page GET returns a `version` number (integer, increments on each save).
- Every page PATCH/PUT must include the `version` field from the client.
- Server validates: if client version < server version, return 409 Conflict with current version.
- On 409, client should offer user options: overwrite, reload, or view diff.
- Automatic save attempts (autosave) should handle 409 gracefully by refetching and retrying.

**Conflict Resolution UI**

When 409 Conflict occurs:

1. Show modal: "This page was modified by another user while you were editing."
2. Options:
   - "View their changes" - reload page with server version (lose local changes)
   - "Overwrite with mine" - force save (requires explicit confirmation)
   - "Cancel" - return to editor to copy content elsewhere
3. Future: 3-way merge view showing base, server, and client versions.

**Edit Warnings**

- When loading a page, check `updated_at` timestamp.
- If updated within last 60 seconds AND workspace has multiple members:
  - Show non-blocking banner: "⚠️ This page was recently edited. Check version history before making major changes."
  - This warns about potential concurrent editing without blocking work.

## Acceptance Criteria / Tests

Write tests (unit + integration) for:

- **Auth flows:** signup/signin/signout, session validation, rate limiting (simulate brute force).
- **Workspace operations:**
  - Creation, PATCH updates, soft-delete.
  - Membership enforcement (owner-only add/remove flows).
  - Permission validation (non-owners cannot add members).
  - Unique constraint on workspace_memberships (cannot add same user twice).
- **Page CRUD:**
  - Create, read, PATCH (with TipTap JSON), soft-delete.
  - Version increment on each update.
  - Optimistic locking: PATCH with stale version returns 409.
  - Content size validation (reject > 1MB with 413).
  - Parent-child relationships and tree structure.
  - Move page to different parent.
- **Page links:**
  - Insert link with `pageId` and `workspace_id`.
  - Validate target page exists and is in same workspace.
  - Query backlinks for a page.
  - Handle broken links (deleted target page).
- **Page versions:**
  - Version history is created on each save.
  - Can retrieve last 50 versions.
- **Search:** Full-text search across page titles and content.
- **Audit logging:** Verify significant actions are logged.
- **Security:**
  - IDOR prevention: user cannot access pages from workspace they're not a member of.
  - Input validation: malformed JSON, XSS attempts in content.
  - Cascade deletes: workspace deletion removes memberships and pages.
- **Soft deletes:** Deleted resources excluded from queries, can be recovered.

## Example implementation tasks (developer-friendly)

### Phase 1: Foundation (Week 1)

1. **Database Setup**
   - Add Drizzle schema files in `src/lib/server/db/schema.ts` matching the schema above.
   - Create initial migration with all tables, indexes, and constraints.
   - Add cascade delete rules and unique constraints.
   - Set up seed data for development/testing.

2. **Auth Integration**
   - Copy Lucia demo helpers to `src/lib/server/auth.ts`.
   - Export `getSessionUser(request)` and `requireSession(request)` helpers.
   - Add rate limiting middleware for auth endpoints (using in-memory store or Redis).
   - Implement `GET /api/auth/me` for session checks.

3. **Core API Endpoints - Workspaces**
   - Implement workspace CRUD: GET list, POST create, GET detail, PATCH update, DELETE soft-delete.
   - Add membership management: POST add member, DELETE remove member.
   - Add permission validation middleware.

### Phase 2: Pages & Editor (Week 2)

4. **Page API Endpoints**
   - Implement page CRUD with version tracking.
   - Add optimistic locking validation (version check on PATCH).
   - Implement page tree endpoint (GET /api/workspaces/:w/pages/tree).
   - Add move page endpoint.
   - Implement soft-delete for pages.

5. **TipTap Editor Integration**
   - Build `PageEditor.svelte` TipTap wrapper.
   - Extensions: bold, italic, headings (h1-h3), lists (bullet, ordered), links.
   - Add custom internal link extension with `pageId` attribute.
   - Expose `getJSON()` and `setJSON()` methods.
   - Implement autosave with debounce (10s).
   - Handle save conflicts (409) with user-friendly UI.

6. **Page Versions & History**
   - Create page version records on each save.
   - Implement version history endpoint.
   - Add UI to view/restore previous versions.

### Phase 3: UX & Features (Week 3)

7. **Frontend Layout**
   - Build route structure: `(auth)` and `(app)` groups.
   - Implement workspace page: left rail (workspace list + page tree), center (editor), right (metadata).
   - Add breadcrumb navigation.
   - Implement page tree component with lazy loading of children.
   - Add "recent pages" list.

8. **Search & Links**
   - Implement search endpoint with Postgres full-text search.
   - Add search UI (Cmd+K shortcut).
   - Implement backlinks endpoint and UI.
   - Add internal link picker (search pages in workspace).
   - Validate and track page links on save.

9. **Audit Logging**
   - Implement audit log creation for key actions.
   - Add audit log query endpoint (owner only).
   - Display recent activity in workspace settings.

### Phase 4: Polish & Testing (Week 4)

10. **Error Handling & Validation**
    - Add comprehensive input validation.
    - Implement error boundaries in UI.
    - Add connection status indicator.
    - Implement retry logic for failed saves.
    - Add optimistic UI updates with rollback.

11. **Testing**
    - Unit tests for auth, permissions, versioning logic (Vitest).
    - Integration tests for API endpoints.
    - E2E tests for critical flows (Playwright):
      - Sign up → create workspace → create page → add member → concurrent edit.
    - Performance tests for large page trees.
    - Security tests for IDOR and permission bypasses.

12. **Documentation & Deployment**
    - Add README with setup instructions.
    - Document API with OpenAPI/Swagger (optional).
    - Set up Docker Compose for local development.
    - Add health check endpoint.
    - Configure environment variables.
    - Set up CI/CD pipeline.

## Ops & deployment notes

- **Security:**
  - Use HTTPS and secure cookies (httpOnly, sameSite, secure flags) in production.
  - Implement CSRF protection for state-changing operations.
  - Add rate limiting (use Redis for distributed rate limiting).
  - Regular security audits and dependency updates.

- **Database:**
  - Set up automated backups (daily full, hourly incremental).
  - Test restore procedures regularly.
  - Monitor query performance and add indexes as needed.
  - Set up connection pooling (PgBouncer).

- **Monitoring:**
  - Add APM (Application Performance Monitoring).
  - Set up error tracking (Sentry or similar).
  - Monitor key metrics: request latency, error rates, DB query times.
  - Alert on failures and degraded performance.

- **Scalability:**
  - Add caching layer (Redis) for frequently accessed data.
  - Consider CDN for static assets.
  - For large documents, move to object storage (S3) with DB references.
  - Implement pagination for large lists.

## Roadmap & priorities

### MVP (Weeks 1-4)

- Auth integration (Lucia) with rate limiting
- DB schema + migrations with proper indexes and constraints
- Workspace & page CRUD endpoints with optimistic locking
- TipTap editor wrapper with autosave and conflict resolution
- Page versions and history
- Basic UI with left rail, tree, and editor
- Search functionality
- Audit logging
- Comprehensive test coverage

### Post-MVP (Phase 2)

- **Enhanced Collaboration:**
  - Real-time presence indicators (who's viewing)
  - Page locking with timeout
  - 3-way merge UI for conflicts
- **Rich Content:**
  - Attachments/images with object storage
  - Embeds (YouTube, Twitter, etc.)
  - Tables and advanced formatting
  - Code blocks with syntax highlighting

- **Advanced Features:**
  - Templates for common page types
  - Page import/export (Markdown, HTML)
  - Public sharing links
  - Comments and discussions
  - Page permissions (view/edit per page)

- **Performance:**
  - Full-text search with Elasticsearch
  - Redis caching layer
  - Database read replicas
  - Optional real-time collaboration (CRDT/OT)

## Appendix: API examples

### Get a page

Request: `GET /api/workspaces/3f8b9f/pages/2ab1d`

Response 200:

```json
{
	"id": "2ab1d",
	"workspace_id": "3f8b9f",
	"title": "Notes",
	"content_json": {
		"type": "doc",
		"content": [
			{
				"type": "paragraph",
				"content": [{ "type": "text", "text": "Hello world" }]
			}
		]
	},
	"parent_id": null,
	"created_by": "...",
	"version": 5,
	"updated_at": "2025-11-12T10:00:00Z"
}
```

### Save a page

Request: `PATCH /api/workspaces/3f8b9f/pages/2ab1d`

Body:

```json
{
	"title": "Notes",
	"content_json": {
		"type": "doc",
		"content": [
			{
				"type": "paragraph",
				"content": [{ "type": "text", "text": "Updated content" }]
			}
		]
	},
	"version": 5
}
```

Response 200:

```json
{
	"id": "2ab1d",
	"version": 6,
	"updated_at": "2025-11-12T10:02:00Z"
}
```

### Conflict example

Request with stale version → Response 409:

```json
{
	"error": "Conflict",
	"message": "Page was modified by another user",
	"current_version": 7,
	"your_version": 5,
	"server_updated_at": "2025-11-12T10:05:00Z"
}
```

Client should refetch page and show conflict resolution UI.

### TipTap content with internal link

Example TipTap JSON with internal page link:

```json
{
	"type": "doc",
	"content": [
		{
			"type": "paragraph",
			"content": [
				{ "type": "text", "text": "See " },
				{
					"type": "text",
					"marks": [
						{
							"type": "link",
							"attrs": {
								"href": "/workspace/3f8b9f/page/abc123",
								"pageId": "abc123",
								"workspaceId": "3f8b9f"
							}
						}
					],
					"text": "related page"
				},
				{ "type": "text", "text": " for more details." }
			]
		}
	]
}
```

Server should validate that `pageId` exists in the same workspace and create/update `page_links` record.
