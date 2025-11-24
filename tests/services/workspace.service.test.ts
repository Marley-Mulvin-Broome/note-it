import { describe, expect } from 'vitest';
import { test, randomWorkspaceName, randomUsername } from './test-fixtures';

describe('Workspace Service', () => {
	describe('createWorkspace()', () => {
		test('creates workspace with valid input', async ({ workspaceService, testUser }) => {
			const name = randomWorkspaceName();
			const description = 'Test workspace';

			const result = await workspaceService.createWorkspace(
				{ userId: testUser.user.id },
				{ name, description }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.name).toBe(name);
				expect(result.data.description).toBe(description);
				expect(result.data.ownerId).toBe(testUser.user.id);
				expect(result.data.id).toBeTruthy();
			}
		});

		test('rejects workspace name shorter than 1 character', async ({
			workspaceService,
			testUser
		}) => {
			const result = await workspaceService.createWorkspace(
				{ userId: testUser.user.id },
				{ name: '' }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects workspace name longer than 100 characters', async ({
			workspaceService,
			testUser
		}) => {
			const result = await workspaceService.createWorkspace(
				{ userId: testUser.user.id },
				{ name: 'a'.repeat(101) }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('trims workspace name and description', async ({ workspaceService, testUser }) => {
			const result = await workspaceService.createWorkspace(
				{ userId: testUser.user.id },
				{ name: '  Test Workspace  ', description: '  Test Description  ' }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.name).toBe('Test Workspace');
				expect(result.data.description).toBe('Test Description');
			}
		});
	});

	describe('listUserWorkspaces()', () => {
		test('returns workspaces for user', async ({ workspaceService, testUser, testWorkspace }) => {
			const result = await workspaceService.listUserWorkspaces({ userId: testUser.user.id });

			expect(result.success).toBe(true);
			if (result.success) {
				expect(Array.isArray(result.data)).toBe(true);
				expect(result.data.length).toBeGreaterThan(0);
				// Should include the test workspace
				const found = result.data.some((w) => w.id === testWorkspace.id);
				expect(found).toBe(true);
			}
		});

		test('shows user role in workspace', async ({ workspaceService, testUser, testWorkspace }) => {
			const result = await workspaceService.listUserWorkspaces({ userId: testUser.user.id });

			expect(result.success).toBe(true);
			if (result.success) {
				const workspace = result.data.find((w) => w.id === testWorkspace.id);
				expect(workspace?.role).toBe('owner');
			}
		});
	});

	describe('getWorkspaceById()', () => {
		test('returns workspace details for member', async ({
			workspaceService,
			testUser,
			testWorkspace
		}) => {
			const result = await workspaceService.getWorkspaceById(
				{ userId: testUser.user.id },
				testWorkspace.id
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBe(testWorkspace.id);
				expect(result.data.name).toBe(testWorkspace.name);
				expect(Array.isArray(result.data.members)).toBe(true);
			}
		});

		test('prevents non-member from accessing workspace', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await workspaceService.getWorkspaceById(
				{ userId: user2Result.data.id },
				testWorkspace.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('returns not found for non-existent workspace', async ({ workspaceService, testUser }) => {
			const result = await workspaceService.getWorkspaceById(
				{ userId: testUser.user.id },
				'non-existent-id'
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('updateWorkspace()', () => {
		test('allows owner to update workspace name', async ({
			workspaceService,
			testUser,
			testWorkspace
		}) => {
			const newName = randomWorkspaceName();

			const result = await workspaceService.updateWorkspace(
				{ userId: testUser.user.id },
				testWorkspace.id,
				{ name: newName }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBe(testWorkspace.id);
			}
		});

		test('allows owner to update workspace description', async ({
			workspaceService,
			testUser,
			testWorkspace
		}) => {
			const result = await workspaceService.updateWorkspace(
				{ userId: testUser.user.id },
				testWorkspace.id,
				{ description: 'Updated description' }
			);

			expect(result.success).toBe(true);
		});

		test('prevents non-owner member from updating workspace', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create another user and add them as a member
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			const result = await workspaceService.updateWorkspace(
				{ userId: user2Result.data.id },
				testWorkspace.id,
				{ name: randomWorkspaceName() }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('deleteWorkspace()', () => {
		test('allows owner to soft delete workspace', async ({ workspaceService, testUser }) => {
			// Create a new workspace to delete
			const createResult = await workspaceService.createWorkspace(
				{ userId: testUser.user.id },
				{ name: randomWorkspaceName() }
			);
			expect(createResult.success).toBe(true);
			if (!createResult.success) return;

			const result = await workspaceService.deleteWorkspace(
				{ userId: testUser.user.id },
				createResult.data.id
			);

			expect(result.success).toBe(true);

			// Verify workspace is deleted
			const getResult = await workspaceService.getWorkspaceById(
				{ userId: testUser.user.id },
				createResult.data.id
			);
			expect(getResult.success).toBe(false);
		});

		test('prevents non-owner from deleting workspace', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create another user and add them as a member
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			const result = await workspaceService.deleteWorkspace(
				{ userId: user2Result.data.id },
				testWorkspace.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('addMember()', () => {
		test('allows owner to add member to workspace', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBeTruthy();
			}
		});

		test('prevents non-owner from adding members', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create two more users
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			const user3Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success && user3Result.success).toBe(true);
			if (!user2Result.success || !user3Result.success) return;

			// Add user2 as a member
			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			// Try to have user2 add user3
			const result = await workspaceService.addMember(
				{ userId: user2Result.data.id },
				testWorkspace.id,
				user3Result.data.id,
				'member'
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('prevents adding user who is already a member', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			// Add user as member
			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			// Try to add again
			const result = await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});
	});

	describe('removeMember()', () => {
		test('allows owner to remove member from workspace', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService,
			membershipService
		}) => {
			// Create another user and add them
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);

			const result = await workspaceService.removeMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id
			);

			expect(result.success).toBe(true);

			// Verify member was removed
			const getResult = await membershipService.getMembership(user2Result.data.id, testWorkspace.id);
			expect(getResult.success).toBe(false);
		});

		test('prevents non-owner from removing members', async ({
			workspaceService,
			testUser,
			testWorkspace,
			userService
		}) => {
			// Create two more users
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			const user3Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success && user3Result.success).toBe(true);
			if (!user2Result.success || !user3Result.success) return;

			// Add both as members
			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user2Result.data.id,
				'member'
			);
			await workspaceService.addMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				user3Result.data.id,
				'member'
			);

			// Try to have user2 remove user3
			const result = await workspaceService.removeMember(
				{ userId: user2Result.data.id },
				testWorkspace.id,
				user3Result.data.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('prevents owner from removing themselves', async ({
			workspaceService,
			testUser,
			testWorkspace
		}) => {
			const result = await workspaceService.removeMember(
				{ userId: testUser.user.id },
				testWorkspace.id,
				testUser.user.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});
	});

	describe('getMembership()', () => {
		test('returns membership info for member', async ({
			membershipService,
			testUser,
			testWorkspace
		}) => {
			const result = await membershipService.getMembership(testUser.user.id, testWorkspace.id);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.userId).toBe(testUser.user.id);
				expect(result.data.workspaceId).toBe(testWorkspace.id);
				expect(result.data.role).toBe('owner');
			}
		});

		test('returns error for non-member', async ({
			membershipService,
			testWorkspace,
			userService,
			testUser
		}) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await membershipService.getMembership(user2Result.data.id, testWorkspace.id);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});
});
