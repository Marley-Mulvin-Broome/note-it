import { test as base } from 'vitest';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '$lib/server/db/schema';
import { createUserService } from '$lib/server/services/user.service';
import { createWorkspaceService } from '$lib/server/services/workspace.service';
import { createPageService } from '$lib/server/services/page.service';
import { createMembershipService } from '$lib/server/services/membership.service';
import type { PermissionContext } from '$lib/server/services/types';

/**
 * Test fixtures for service tests
 */
interface ServiceTestFixtures {
	db: PostgresJsDatabase<typeof schema>;
	userService: ReturnType<typeof createUserService>;
	workspaceService: ReturnType<typeof createWorkspaceService>;
	pageService: ReturnType<typeof createPageService>;
	membershipService: ReturnType<typeof createMembershipService>;
	// Common test data fixtures
	testUser: { user: typeof schema.user.$inferSelect; password: string };
	testAdmin: { user: typeof schema.user.$inferSelect; password: string };
	testWorkspace: { id: string; name: string; description: string | null; ownerId: string };
}

/**
 * Extended test with fixtures for services
 */
export const test = base.extend<ServiceTestFixtures>({
	// Database fixture - reuses dev database and cleans up before each test
	// eslint-disable-next-line no-empty-pattern
	db: async ({}, use) => {
		const dbUrl = process.env.DATABASE_URL || 'postgresql://noteit:noteit_dev_password@localhost:5432/noteit';
		
		const sql = postgres(dbUrl, { max: 1 });
		const db = drizzle(sql, { schema });

		await use(db);

		// Close connection after test
		await sql.end();
	},

	// User service fixture - automatically uses the db fixture
	userService: async ({ db }, use) => {
		await use(createUserService({ db }));
	},

	// Workspace service fixture - automatically uses the db fixture
	workspaceService: async ({ db }, use) => {
		await use(createWorkspaceService({ db }));
	},

	// Page service fixture - automatically uses the db fixture
	pageService: async ({ db }, use) => {
		await use(createPageService({ db }));
	},

	// Membership service fixture - automatically uses the db fixture
	membershipService: async ({ db }, use) => {
		await use(createMembershipService({ db }));
	},

	// Test user fixture - creates a regular user for each test
	testUser: async ({ userService }, use) => {
		const username = randomUsername();
		const password = 'ValidPassword123!';
		const email = randomEmail();

		const ctx: PermissionContext = { userId: 'system' };
		const result = await userService.createUser(ctx, {
			username,
			password,
			email,
			isAdmin: false
		});

		if (!result.success) {
			throw new Error(`Failed to create test user: ${result.error.message}`);
		}

		await use({ user: result.data, password });
	},

	// Test admin fixture - creates an admin user for each test
	testAdmin: async ({ userService }, use) => {
		const username = randomUsername();
		const password = 'AdminPassword123!';
		const email = randomEmail();

		const ctx: PermissionContext = { userId: 'system' };
		const result = await userService.createUser(ctx, {
			username,
			password,
			email,
			isAdmin: true
		});

		if (!result.success) {
			throw new Error(`Failed to create test admin: ${result.error.message}`);
		}

		await use({ user: result.data, password });
	},

	// Test workspace fixture - creates a workspace owned by testUser
	testWorkspace: async ({ workspaceService, testUser }, use) => {
		const name = randomWorkspaceName();
		const description = 'Test workspace description';

		const ctx: PermissionContext = { userId: testUser.user.id };
		const result = await workspaceService.createWorkspace(ctx, { name, description });

		if (!result.success) {
			throw new Error(`Failed to create test workspace: ${result.error.message}`);
		}

		await use(result.data);
	}
});

/**
 * Helper to generate random unique username
 */
export function randomUsername(): string {
	return `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Helper to generate random unique email
 */
export function randomEmail(): string {
	return `test_${Date.now()}_${Math.random().toString(36).substring(2, 15)}@example.com`;
}

/**
 * Helper to generate random workspace name
 */
export function randomWorkspaceName(): string {
	return `workspace_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Helper to generate random page title
 */
export function randomPageTitle(): string {
	return `Page ${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}
