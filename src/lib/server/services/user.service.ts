import { eq, sql } from 'drizzle-orm';
import { hash, verify } from '@node-rs/argon2';
import * as table from '$lib/server/db/schema';
import {
	generateUserId,
	validateUsername,
	validatePassword,
	PASSWORD_HASH_CONFIG,
	VALIDATION_MESSAGES
} from '$lib/server/utils';
import type { ServiceDependencies, ServiceResult, PermissionContext } from './types';

export interface CreateUserInput {
	username: string;
	password: string;
	email?: string | null;
	isAdmin?: boolean;
}

export interface UpdateUserCredentialsInput {
	username?: string;
	password?: string;
	email?: string | null;
}

/**
 * User service factory with dependency injection
 */
export function createUserService(deps: ServiceDependencies) {
	const { db } = deps;

	/**
	 * Validate user creation/update input
	 */
	function validateUserInput(
		username?: string,
		password?: string,
		requirePasswordComplexity = false
	): ServiceResult<void> {
		if (username !== undefined && !validateUsername(username)) {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'Invalid username',
					fields: { username: VALIDATION_MESSAGES.username }
				}
			};
		}

		if (password !== undefined && password !== '') {
			if (!validatePassword(password, requirePasswordComplexity)) {
				return {
					success: false,
					error: {
						type: 'ValidationError',
						message: 'Invalid password',
						fields: {
							password: requirePasswordComplexity
								? VALIDATION_MESSAGES.passwordComplex
								: VALIDATION_MESSAGES.password
						}
					}
				};
			}
		}

		return { success: true, data: undefined };
	}

	/**
	 * Hash a password using Argon2
	 */
	async function hashPassword(password: string): Promise<string> {
		return await hash(password, PASSWORD_HASH_CONFIG);
	}

	/**
	 * Verify a password against a hash
	 */
	async function verifyPassword(hash: string, password: string): Promise<boolean> {
		return await verify(hash, password, PASSWORD_HASH_CONFIG);
	}

	/**
	 * Check if a username already exists
	 */
	async function usernameExists(username: string, excludeUserId?: string): Promise<boolean> {
		const existing = await db.select().from(table.user).where(eq(table.user.username, username));

		if (existing.length === 0) {
			return false;
		}

		// If we're updating a user, exclude their own ID from the check
		if (excludeUserId && existing[0].id === excludeUserId) {
			return false;
		}

		return true;
	}

	/**
	 * Get total user count (no authentication required - used for initial setup)
	 */
	async function getUserCount(): Promise<ServiceResult<number>> {
		const result = await db.select({ count: sql<number>`count(*)` }).from(table.user);
		return { success: true, data: result[0]?.count ?? 0 };
	}

	/**
	 * Get user by ID
	 */
	async function getUserById(
		ctx: PermissionContext,
		userId: string
	): Promise<ServiceResult<typeof table.user.$inferSelect>> {
		// Users can only view themselves unless they're admin
		const [user] = await db.select().from(table.user).where(eq(table.user.id, ctx.userId));

		if (!user) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Not authenticated' }
			};
		}

		if (ctx.userId !== userId && !user.isAdmin) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Cannot view other users' }
			};
		}

		const [targetUser] = await db.select().from(table.user).where(eq(table.user.id, userId));

		if (!targetUser) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'User not found' }
			};
		}

		return { success: true, data: targetUser };
	}

	/**
	 * Get user by username (internal use)
	 */
	async function getUserByUsername(username: string) {
		const users = await db.select().from(table.user).where(eq(table.user.username, username));
		return users[0] || null;
	}

	/**
	 * List all users (admin only)
	 */
	async function listUsers(ctx: PermissionContext): Promise<
		ServiceResult<
			{
				id: string;
				username: string;
				email: string | null;
				isAdmin: boolean;
				createdAt: Date;
			}[]
		>
	> {
		// Check if requesting user is admin
		const [requestingUser] = await db
			.select()
			.from(table.user)
			.where(eq(table.user.id, ctx.userId));

		if (!requestingUser) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Not authenticated' }
			};
		}

		if (!requestingUser.isAdmin) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Admin access required' }
			};
		}

		const users = await db
			.select({
				id: table.user.id,
				username: table.user.username,
				email: table.user.email,
				isAdmin: table.user.isAdmin,
				createdAt: table.user.createdAt
			})
			.from(table.user);

		return { success: true, data: users };
	}

	/**
	 * Create a new user
	 */
	async function createUser(
		ctx: PermissionContext,
		input: CreateUserInput
	): Promise<ServiceResult<typeof table.user.$inferSelect>> {
		// Validate input
		const validation = validateUserInput(input.username, input.password, false);
		if (!validation.success) {
			return validation;
		}

		// Check if username exists
		const exists = await usernameExists(input.username);
		if (exists) {
			return {
				success: false,
				error: {
					type: 'Conflict',
					message: 'Username already exists',
					fields: { username: 'This username is already taken' }
				}
			};
		}

		// Check if creating admin user requires admin permissions
		if (input.isAdmin) {
			const [requestingUser] = await db
				.select()
				.from(table.user)
				.where(eq(table.user.id, ctx.userId));

			if (requestingUser && !requestingUser.isAdmin) {
				return {
					success: false,
					error: { type: 'Forbidden', message: 'Cannot create admin users' }
				};
			}
		}

		const userId = generateUserId();
		const passwordHash = await hashPassword(input.password);

		const [newUser] = await db
			.insert(table.user)
			.values({
				id: userId,
				username: input.username,
				passwordHash,
				isAdmin: input.isAdmin ?? false,
				email: input.email ?? null,
				createdAt: new Date()
			})
			.returning();

		return { success: true, data: newUser };
	}

	/**
	 * Update user credentials
	 */
	async function updateUserCredentials(
		ctx: PermissionContext,
		userId: string,
		updates: UpdateUserCredentialsInput
	): Promise<ServiceResult<typeof table.user.$inferSelect>> {
		// Check if user is updating themselves or is admin
		const [requestingUser] = await db
			.select()
			.from(table.user)
			.where(eq(table.user.id, ctx.userId));

		if (!requestingUser) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Not authenticated' }
			};
		}

		if (ctx.userId !== userId && !requestingUser.isAdmin) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Cannot update other users' }
			};
		}

		// Validate input
		const validation = validateUserInput(updates.username, updates.password, false);
		if (!validation.success) {
			return validation;
		}

		// Check if username is taken (if changing username)
		if (updates.username) {
			const exists = await usernameExists(updates.username, userId);
			if (exists) {
				return {
					success: false,
					error: {
						type: 'Conflict',
						message: 'Username already exists',
						fields: { username: 'This username is already taken' }
					}
				};
			}
		}

		const updateData: Partial<typeof table.user.$inferInsert> = {};

		if (updates.username !== undefined) {
			updateData.username = updates.username;
		}

		if (updates.password !== undefined && updates.password !== '') {
			updateData.passwordHash = await hashPassword(updates.password);
		}

		if (updates.email !== undefined) {
			updateData.email = updates.email || null;
		}

		if (Object.keys(updateData).length > 0) {
			await db.update(table.user).set(updateData).where(eq(table.user.id, userId));
		}

		const [updatedUser] = await db.select().from(table.user).where(eq(table.user.id, userId));

		if (!updatedUser) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'User not found' }
			};
		}

		// Invalidate sessions if password was changed
		if (updates.password) {
			await db.delete(table.session).where(eq(table.session.userId, userId));
		}

		return { success: true, data: updatedUser };
	}

	/**
	 * Delete a user and their sessions (admin only)
	 */
	async function deleteUser(ctx: PermissionContext, userId: string): Promise<ServiceResult<void>> {
		// Check if requesting user is admin
		const [requestingUser] = await db
			.select()
			.from(table.user)
			.where(eq(table.user.id, ctx.userId));

		if (!requestingUser) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Not authenticated' }
			};
		}

		if (!requestingUser.isAdmin) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Admin access required' }
			};
		}

		// Don't allow deleting yourself
		if (ctx.userId === userId) {
			return {
				success: false,
				error: { type: 'ValidationError', message: 'Cannot delete yourself' }
			};
		}

		// Check if user exists
		const [targetUser] = await db.select().from(table.user).where(eq(table.user.id, userId));

		if (!targetUser) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'User not found' }
			};
		}

		// Delete user's sessions first (due to foreign key constraint)
		await db.delete(table.session).where(eq(table.session.userId, userId));

		// Delete user
		await db.delete(table.user).where(eq(table.user.id, userId));

		return { success: true, data: undefined };
	}

	/**
	 * Authenticate a user with username and password (no permission context needed)
	 */
	async function authenticateUser(
		username: string,
		password: string
	): Promise<ServiceResult<typeof table.user.$inferSelect>> {
		const user = await getUserByUsername(username);

		if (!user) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Invalid credentials' }
			};
		}

		const validPassword = await verifyPassword(user.passwordHash, password);

		if (!validPassword) {
			return {
				success: false,
				error: { type: 'Unauthorized', message: 'Invalid credentials' }
			};
		}

		return { success: true, data: user };
	}

	return {
		validateUserInput,
		hashPassword,
		verifyPassword,
		usernameExists,
		getUserCount,
		getUserById,
		getUserByUsername,
		listUsers,
		createUser,
		updateUserCredentials,
		deleteUser,
		authenticateUser
	};
}
