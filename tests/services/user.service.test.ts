import { describe, expect } from 'vitest';
import { test, randomUsername, randomEmail } from './test-fixtures';

describe('User Service', () => {
	describe('getUserCount()', () => {
		test('returns a non-negative number', async ({ userService }) => {
			const result = await userService.getUserCount();
			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data).toBeGreaterThanOrEqual(0);
			}
		});

		test('increments after creating a user', async ({ userService, testUser }) => {
			// testUser fixture already creates one user
			const before = await userService.getUserCount();
			expect(before.success).toBe(true);

			// Create another user
			const ctx = { userId: testUser.user.id };
			await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});

			const after = await userService.getUserCount();
			expect(after.success).toBe(true);

			if (before.success && after.success) {
				expect(after.data).toBe(before.data + 1);
			}
		});
	});

	describe('createUser()', () => {
		test('creates user with valid input', async ({ userService }) => {
			const username = randomUsername();
			const password = 'ValidPassword123!';
			const email = randomEmail();

			const ctx = { userId: 'system' };
			const result = await userService.createUser(ctx, {
				username,
				password,
				email,
				isAdmin: false
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.username).toBe(username);
				expect(result.data.email).toBe(email);
				expect(result.data.isAdmin).toBe(false);
				expect(result.data.id).toBeTruthy();
			}
		});

		test('rejects username shorter than 3 characters', async ({ userService }) => {
			const ctx = { userId: 'system' };
			const result = await userService.createUser(ctx, {
				username: 'ab',
				password: 'ValidPassword123!',
				isAdmin: false
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects username longer than 32 characters', async ({ userService }) => {
			const ctx = { userId: 'system' };
			const result = await userService.createUser(ctx, {
				username: 'a'.repeat(33),
				password: 'ValidPassword123!',
				isAdmin: false
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects password shorter than 8 characters', async ({ userService }) => {
			const ctx = { userId: 'system' };
			const result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'short',
				isAdmin: false
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});

		test('rejects duplicate username', async ({ userService, testUser }) => {
			const ctx = { userId: 'system' };

			const result = await userService.createUser(ctx, {
				username: testUser.user.username,
				password: 'ValidPassword123!',
				isAdmin: false
			});

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Conflict');
			}
		});

		test('prevents non-admin from creating admin users', async ({ userService, testUser }) => {
			const result = await userService.createUser(
				{ userId: testUser.user.id },
				{
					username: randomUsername(),
					password: 'ValidPassword123!',
					isAdmin: true
				}
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('allows admin to create admin users', async ({ userService, testAdmin }) => {
			const result = await userService.createUser(
				{ userId: testAdmin.user.id },
				{
					username: randomUsername(),
					password: 'ValidPassword123!',
					isAdmin: true
				}
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.isAdmin).toBe(true);
			}
		});
	});

	describe('getUserById()', () => {
		test('returns user when viewing self', async ({ userService, testUser }) => {
			const result = await userService.getUserById({ userId: testUser.user.id }, testUser.user.id);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBe(testUser.user.id);
				expect(result.data.username).toBe(testUser.user.username);
			}
		});

		test('prevents non-admin from viewing other users', async ({ userService, testUser }) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const result2 = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(result2.success).toBe(true);
			if (!result2.success) return;

			const result = await userService.getUserById({ userId: testUser.user.id }, result2.data.id);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('allows admin to view other users', async ({ userService, testAdmin, testUser }) => {
			const result = await userService.getUserById({ userId: testAdmin.user.id }, testUser.user.id);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.id).toBe(testUser.user.id);
			}
		});

		test('returns not found for non-existent user', async ({ userService, testAdmin }) => {
			const result = await userService.getUserById(
				{ userId: testAdmin.user.id },
				'non-existent-id'
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('NotFound');
			}
		});
	});

	describe('listUsers()', () => {
		test('allows admin to list all users', async ({ userService, testAdmin }) => {
			const result = await userService.listUsers({ userId: testAdmin.user.id });

			expect(result.success).toBe(true);
			if (result.success) {
				expect(Array.isArray(result.data)).toBe(true);
				expect(result.data.length).toBeGreaterThan(0);
				// Should at least include the admin user
				const adminFound = result.data.some((u) => u.id === testAdmin.user.id);
				expect(adminFound).toBe(true);
			}
		});

		test('prevents non-admin from listing users', async ({ userService, testUser }) => {
			const result = await userService.listUsers({ userId: testUser.user.id });

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});
	});

	describe('updateUserCredentials()', () => {
		test('allows user to update own username', async ({ userService, testUser }) => {
			const newUsername = randomUsername();

			const result = await userService.updateUserCredentials(
				{ userId: testUser.user.id },
				testUser.user.id,
				{ username: newUsername }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.username).toBe(newUsername);
			}
		});

		test('allows user to update own password', async ({ userService, testUser }) => {
			const result = await userService.updateUserCredentials(
				{ userId: testUser.user.id },
				testUser.user.id,
				{ password: 'NewPassword123!' }
			);

			expect(result.success).toBe(true);
		});

		test('allows user to update own email', async ({ userService, testUser }) => {
			const newEmail = randomEmail();

			const result = await userService.updateUserCredentials(
				{ userId: testUser.user.id },
				testUser.user.id,
				{ email: newEmail }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.email).toBe(newEmail);
			}
		});

		test('prevents non-admin from updating other users', async ({ userService, testUser }) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await userService.updateUserCredentials(
				{ userId: testUser.user.id },
				user2Result.data.id,
				{ username: randomUsername() }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('allows admin to update other users', async ({ userService, testAdmin, testUser }) => {
			const newUsername = randomUsername();

			const result = await userService.updateUserCredentials(
				{ userId: testAdmin.user.id },
				testUser.user.id,
				{ username: newUsername }
			);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.username).toBe(newUsername);
			}
		});

		test('rejects duplicate username', async ({ userService, testUser }) => {
			// Create another user
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			// Try to update user2 with testUser's username
			const result = await userService.updateUserCredentials(
				{ userId: user2Result.data.id },
				user2Result.data.id,
				{ username: testUser.user.username }
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Conflict');
			}
		});
	});

	describe('deleteUser()', () => {
		test('allows admin to delete users', async ({ userService, testAdmin, testUser }) => {
			const result = await userService.deleteUser({ userId: testAdmin.user.id }, testUser.user.id);

			expect(result.success).toBe(true);

			// Verify user is deleted
			const getResult = await userService.getUserById(
				{ userId: testAdmin.user.id },
				testUser.user.id
			);
			expect(getResult.success).toBe(false);
		});

		test('prevents non-admin from deleting users', async ({ userService, testUser }) => {
			// Create another user to try to delete
			const ctx = { userId: testUser.user.id };
			const user2Result = await userService.createUser(ctx, {
				username: randomUsername(),
				password: 'ValidPassword123!',
				isAdmin: false
			});
			expect(user2Result.success).toBe(true);
			if (!user2Result.success) return;

			const result = await userService.deleteUser(
				{ userId: testUser.user.id },
				user2Result.data.id
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Forbidden');
			}
		});

		test('prevents admin from deleting themselves', async ({ userService, testAdmin }) => {
			const result = await userService.deleteUser({ userId: testAdmin.user.id }, testAdmin.user.id);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('ValidationError');
			}
		});
	});

	describe('authenticateUser()', () => {
		test('authenticates user with correct credentials', async ({ userService, testUser }) => {
			const result = await userService.authenticateUser(testUser.user.username, testUser.password);

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.username).toBe(testUser.user.username);
			}
		});

		test('rejects invalid username', async ({ userService }) => {
			const result = await userService.authenticateUser('nonexistent_' + Date.now(), 'password');

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Unauthorized');
			}
		});

		test('rejects invalid password', async ({ userService, testUser }) => {
			const result = await userService.authenticateUser(
				testUser.user.username,
				'WrongPassword123!'
			);

			expect(result.success).toBe(false);
			if (!result.success) {
				expect(result.error.type).toBe('Unauthorized');
			}
		});
	});

	describe('getUserByUsername()', () => {
		test('returns user when found', async ({ userService, testUser }) => {
			const user = await userService.getUserByUsername(testUser.user.username);

			expect(user).toBeTruthy();
			expect(user?.username).toBe(testUser.user.username);
		});

		test('returns null when not found', async ({ userService }) => {
			const user = await userService.getUserByUsername('nonexistent_' + Date.now());

			expect(user).toBeNull();
		});
	});

	describe('usernameExists()', () => {
		test('returns true for existing username', async ({ userService, testUser }) => {
			const exists = await userService.usernameExists(testUser.user.username);

			expect(exists).toBe(true);
		});

		test('returns false for non-existing username', async ({ userService }) => {
			const exists = await userService.usernameExists('nonexistent_' + Date.now());

			expect(exists).toBe(false);
		});

		test('excludes specified user ID when checking', async ({ userService, testUser }) => {
			const exists = await userService.usernameExists(testUser.user.username, testUser.user.id);

			expect(exists).toBe(false);
		});
	});
});
