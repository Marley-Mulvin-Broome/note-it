import { describe, expect } from 'vitest';
import { test, randomPageTitle } from './test-fixtures';

describe('Page Service', () => {
	describe('createPage()', () => {
		test('creates page with valid input', async ({ pageService, testUser, testWorkspace }) => {
			const title = randomPageTitle();
			const contentJson = { type: 'doc', content: [] };

			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };
			const result = await pageService.createPage(ctx, {
				title,
				contentJson
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.title).toBe(title);
				expect(result.data.content_json).toEqual(contentJson);
				expect(result.data.parent_id).toBeNull();
				expect(result.data.version).toBe(1);
				expect(result.data.id).toBeTruthy();
			}
		});

		test('creates page with parent', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create parent page
			const parentResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(parentResult.success).toBe(true);
			if (!parentResult.success) return;

			// Create child page
			const result = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				parentId: parentResult.data.id,
				contentJson: {}
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.parent_id).toBe(parentResult.data.id);
			}
		});

		test('rejects invalid parent page ID', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			const result = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				parentId: 'non-existent-id',
				contentJson: {}
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects empty page title', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			const result = await pageService.createPage(ctx, {
				title: '',
				contentJson: {}
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects page title longer than 500 characters', async ({
			pageService,
			testUser,
			testWorkspace
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			const result = await pageService.createPage(ctx, {
				title: 'a'.repeat(501),
				contentJson: {}
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('prevents non-member from creating page', async ({
			pageService,
			testUser,
			userService,
			workspaceService
		}) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			// Create workspace for testUser
			const ctx2 = { userId: testUser.user.id };
			const wsResult = await workspaceService.createWorkspace(ctx2, {
				name: `workspace_${Date.now()}`
			});
			expect(wsResult.success).toBe(true);
			if (!wsResult.success) return;

			// Try to create page with user2 (non-member)
			const result = await pageService.createPage(
				{ userId: user2Result.data.id, workspaceId: wsResult.data.id },
				{
					title: randomPageTitle(),
					contentJson: {}
				}
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('getPageById()', () => {
		test('returns page details for workspace member', async ({
			pageService,
			testUser,
			testWorkspace
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: { type: 'doc', content: [] }
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Get page
			const result = await pageService.getPageById(ctx, createResult.data.id);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBe(createResult.data.id);
				expect(result.data.title).toBe(createResult.data.title);
				expect(result.data.version).toBe(1);
			}
		});

		test('prevents non-member from accessing page', async ({
			pageService,
			testUser,
			testWorkspace,
			userService
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Create another user (non-member)
			const user2Result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
					password: 'ValidPassword123!',
					isAdmin: false
				}
			);
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			// Try to get page
			const result = await pageService.getPageById(
				{ userId: user2Result.data.id },
				createResult.data.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('returns not found for non-existent page', async ({ pageService, testUser }) => {
			const result = await pageService.getPageById({ userId: testUser.user.id }, 'non-existent-id');

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('NotFound');
			}
		});
	});

	describe('listPages()', () => {
		test('returns pages in workspace', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create some pages
			await pageService.createPage(ctx, { title: randomPageTitle(), contentJson: {} });
			await pageService.createPage(ctx, { title: randomPageTitle(), contentJson: {} });

			const result = await pageService.listPages(ctx);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(Array.isArray(result.data)).toBe(true);
				expect(result.data.length).toBeGreaterThanOrEqual(2);
			}
		});

		test('filters pages by parent ID', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create parent page
			const parentResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(parentResult.success).toBe(true);
			if (!parentResult.success) return;

			// Create child page
			const childResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				parentId: parentResult.data.id,
				contentJson: {}
			});
			expect(childResult.success).toBe(true);
			if (!childResult.success) return;

			// List pages with parent filter
			const result = await pageService.listPages(ctx, parentResult.data.id);

			expect(result.success).toBe(true);
			if (result.success) {
				const foundChild = result.data.some((p) => p.id === childResult.data.id);
				expect(foundChild).toBe(true);
			}
		});

		test('prevents non-member from listing pages', async ({
			pageService,
			testWorkspace,
			userService,
			testUser
		}) => {
			// Create another user (non-member)
			const user2Result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
					password: 'ValidPassword123!',
					isAdmin: false
				}
			);
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await pageService.listPages({
				userId: user2Result.data.id,
				workspaceId: testWorkspace.id
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('updatePage()', () => {
		test('updates page title with correct version', async ({
			pageService,
			testUser,
			testWorkspace
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Update page
			const newTitle = randomPageTitle();
			const result = await pageService.updatePage(ctx, createResult.data.id, {
				title: newTitle,
				version: 1
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.version).toBe(2);
			}
		});

		test('updates page content with correct version', async ({
			pageService,
			testUser,
			testWorkspace
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Update content
			const newContent = { type: 'doc', content: [{ type: 'paragraph', text: 'Hello' }] };
			const result = await pageService.updatePage(ctx, createResult.data.id, {
				content_json: newContent,
				version: 1
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.version).toBe(2);
			}
		});

		test('rejects update with stale version (optimistic locking)', async ({
			pageService,
			testUser,
			testWorkspace
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Update page (version becomes 2)
			await pageService.updatePage(ctx, createResult.data.id, {
				title: randomPageTitle(),
				version: 1
			});

			// Try to update with old version
			const result = await pageService.updatePage(ctx, createResult.data.id, {
				title: randomPageTitle(),
				version: 1
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Conflict');
			}
		});

		test('prevents non-member with edit permission from updating page', async ({
			pageService,
			testUser,
			testWorkspace,
			userService,
			workspaceService
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Create another user and add as member with can_edit=false
			const user2Result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
					password: 'ValidPassword123!',
					isAdmin: false
				}
			);
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member',
				{ can_edit: false, can_delete: false, can_invite: false }
			);

			// Try to update page
			const result = await pageService.updatePage(
				{ userId: user2Result.data.id },
				createResult.data.id,
				{ title: randomPageTitle(), version: 1 }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('deletePage()', () => {
		test('soft deletes page', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Delete page
			const result = await pageService.deletePage(ctx, createResult.data.id);

			expect(result.success).toBe(true);

			// Verify page is deleted
			const getResult = await pageService.getPageById(ctx, createResult.data.id);
			expect(getResult.success).toBe(false);
		});

		test('prevents member without delete permission from deleting page', async ({
			pageService,
			testUser,
			testWorkspace,
			userService,
			workspaceService
		}) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create page
			const createResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			// Create another user and add as member with can_delete=false
			const user2Result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
					password: 'ValidPassword123!',
					isAdmin: false
				}
			);
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member',
				{ can_edit: true, can_delete: false, can_invite: false }
			);

			// Try to delete page
			const result = await pageService.deletePage(
				{ userId: user2Result.data.id },
				createResult.data.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('getPageTree()', () => {
		test('returns all pages in workspace', async ({ pageService, testUser, testWorkspace }) => {
			const ctx = { userId: testUser.user.id, workspaceId: testWorkspace.id };

			// Create parent and child pages
			const parentResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				contentJson: {}
			});
			expect(parentResult.success).toBe(true);
			if (!parentResult.success) return;

			const childResult = await pageService.createPage(ctx, {
				title: randomPageTitle(),
				parentId: parentResult.data.id,
				contentJson: {}
			});
			expect(childResult.success).toBe(true);
			if (!childResult.success) return;

			// Get page tree
			const result = await pageService.getPageTree(ctx);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(Array.isArray(result.data)).toBe(true);
				expect(result.data.length).toBeGreaterThanOrEqual(2);

				const parentFound = result.data.some((p) => p.id === parentResult.data.id);
				const childFound = result.data.some((p) => p.id === childResult.data.id);

				expect(parentFound).toBe(true);
				expect(childFound).toBe(true);
			}
		});

		test('prevents non-member from getting page tree', async ({
			pageService,
			testWorkspace,
			userService,
			testUser
		}) => {
			// Create another user (non-member)
			const user2Result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: `user_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`,
					password: 'ValidPassword123!',
					isAdmin: false
				}
			);
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await pageService.getPageTree({
				userId: user2Result.data.id,
				workspaceId: testWorkspace.id
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});
});
