import { and, eq, isNull } from 'drizzle-orm';
import * as table from '../db/schema';
import {
	generateWorkspaceId,
	generateMembershipId,
	validateWorkspaceName,
	VALIDATION_MESSAGES
} from '../utils';
import { createPermissions } from '../permissions';
import type { ServiceDependencies, PermissionContext, ServiceResult } from './types';

export interface CreateWorkspaceInput {
	name: string;
	description?: string | null;
}

export interface UpdateWorkspaceInput {
	name?: string;
	description?: string | null;
}

export interface WorkspaceWithRole {
	id: string;
	name: string;
	description: string | null;
	ownerId: string;
	role: string;
	createdAt: Date;
}

export interface WorkspaceDetails {
	id: string;
	name: string;
	description: string | null;
	ownerId: string;
	createdAt: Date;
	members: Array<{
		user_id: string;
		username: string;
		role: string;
		permissions: unknown;
	}>;
}

export interface WorkspaceMembershipInfo {
	id: string;
	workspaceId: string;
	userId: string;
	role: 'owner' | 'member';
	permissions: {
		can_edit: boolean;
		can_delete: boolean;
		can_invite: boolean;
	};
}

/**
 * Workspace service with dependency injection
 */
export function createWorkspaceService(deps: ServiceDependencies) {
	const { db } = deps;
	const { createAuditLog } = createPermissions({ db });

	/**
	 * Check if user is a member of workspace
	 */
	async function getMembership(
		userId: string,
		workspaceId: string
	): Promise<ServiceResult<WorkspaceMembershipInfo>> {
		const [membership] = await db
			.select({
				id: table.workspaceMembership.id,
				workspaceId: table.workspaceMembership.workspaceId,
				userId: table.workspaceMembership.userId,
				role: table.workspaceMembership.role,
				permissions: table.workspaceMembership.permissions,
				deletedAt: table.workspace.deletedAt
			})
			.from(table.workspaceMembership)
			.innerJoin(table.workspace, eq(table.workspaceMembership.workspaceId, table.workspace.id))
			.where(
				and(
					eq(table.workspaceMembership.userId, userId),
					eq(table.workspaceMembership.workspaceId, workspaceId),
					isNull(table.workspace.deletedAt)
				)
			);

		if (!membership || membership.deletedAt) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Access denied to this workspace' }
			};
		}

		return {
			success: true,
			data: {
				id: membership.id,
				workspaceId: membership.workspaceId,
				userId: membership.userId,
				role: membership.role as 'owner' | 'member',
				permissions: membership.permissions as WorkspaceMembershipInfo['permissions']
			}
		};
	}

	/**
	 * Validate workspace input
	 */
	function validateWorkspaceInput(name?: string, description?: unknown): ServiceResult<void> {
		if (name !== undefined && !validateWorkspaceName(name)) {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'Invalid workspace name',
					fields: { name: VALIDATION_MESSAGES.workspaceName }
				}
			};
		}

		if (description !== undefined && description !== null && typeof description !== 'string') {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'Description must be a string or null'
				}
			};
		}

		return { success: true, data: undefined };
	}

	/**
	 * List all workspaces where user is a member
	 */
	async function listUserWorkspaces(
		ctx: PermissionContext
	): Promise<ServiceResult<WorkspaceWithRole[]>> {
		const workspaces = await db
			.select({
				id: table.workspace.id,
				name: table.workspace.name,
				description: table.workspace.description,
				ownerId: table.workspace.ownerId,
				role: table.workspaceMembership.role,
				createdAt: table.workspace.createdAt
			})
			.from(table.workspaceMembership)
			.innerJoin(table.workspace, eq(table.workspaceMembership.workspaceId, table.workspace.id))
			.where(
				and(eq(table.workspaceMembership.userId, ctx.userId), isNull(table.workspace.deletedAt))
			)
			.orderBy(table.workspace.createdAt);

		return { success: true, data: workspaces };
	}

	/**
	 * Get workspace by ID (requires membership)
	 */
	async function getWorkspaceById(
		ctx: PermissionContext,
		workspaceId: string
	): Promise<ServiceResult<WorkspaceDetails>> {
		// Check membership
		const membershipResult = await getMembership(ctx.userId, workspaceId);
		if (!membershipResult.success) {
			return membershipResult;
		}

		const [workspace] = await db
			.select()
			.from(table.workspace)
			.where(and(eq(table.workspace.id, workspaceId), isNull(table.workspace.deletedAt)));

		if (!workspace) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'Workspace not found' }
			};
		}

		const members = await db
			.select({
				user_id: table.user.id,
				username: table.user.username,
				role: table.workspaceMembership.role,
				permissions: table.workspaceMembership.permissions
			})
			.from(table.workspaceMembership)
			.innerJoin(table.user, eq(table.workspaceMembership.userId, table.user.id))
			.where(eq(table.workspaceMembership.workspaceId, workspaceId));

		return {
			success: true,
			data: {
				id: workspace.id,
				name: workspace.name,
				description: workspace.description,
				ownerId: workspace.ownerId,
				createdAt: workspace.createdAt,
				members
			}
		};
	}

	/**
	 * Create a new workspace
	 */
	async function createWorkspace(
		ctx: PermissionContext,
		input: CreateWorkspaceInput
	): Promise<
		ServiceResult<{ id: string; name: string; description: string | null; ownerId: string }>
	> {
		// Validate input
		const validation = validateWorkspaceInput(input.name, input.description);
		if (!validation.success) {
			return validation;
		}

		const workspaceId = generateWorkspaceId();
		const membershipId = generateMembershipId();

		// Create workspace
		await db.insert(table.workspace).values({
			id: workspaceId,
			name: input.name.trim(),
			description: input.description?.trim() || null,
			ownerId: ctx.userId,
			createdAt: new Date(),
			deletedAt: null
		});

		// Create owner membership
		await db.insert(table.workspaceMembership).values({
			id: membershipId,
			workspaceId,
			userId: ctx.userId,
			role: 'owner',
			permissions: { can_edit: true, can_delete: true, can_invite: true },
			createdAt: new Date()
		});

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId,
			action: 'create_workspace',
			resourceType: 'workspace',
			resourceId: workspaceId,
			metadata: { name: input.name.trim() }
		});

		return {
			success: true,
			data: {
				id: workspaceId,
				name: input.name.trim(),
				description: input.description?.trim() || null,
				ownerId: ctx.userId
			}
		};
	}

	/**
	 * Update workspace (owner only)
	 */
	async function updateWorkspace(
		ctx: PermissionContext,
		workspaceId: string,
		updates: UpdateWorkspaceInput
	): Promise<ServiceResult<{ id: string; updated_at: Date }>> {
		// Check if user is owner
		const membershipResult = await getMembership(ctx.userId, workspaceId);
		if (!membershipResult.success) {
			return membershipResult;
		}

		if (membershipResult.data.role !== 'owner') {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Only workspace owners can perform this action' }
			};
		}

		// Validate input
		const validation = validateWorkspaceInput(updates.name, updates.description);
		if (!validation.success) {
			return validation;
		}

		const updateData: Partial<typeof table.workspace.$inferInsert> = {};

		if (updates.name !== undefined) {
			updateData.name = updates.name.trim();
		}

		if (updates.description !== undefined) {
			updateData.description = updates.description?.trim() || null;
		}

		if (Object.keys(updateData).length > 0) {
			await db.update(table.workspace).set(updateData).where(eq(table.workspace.id, workspaceId));

			// Audit log
			await createAuditLog({
				userId: ctx.userId,
				workspaceId,
				action: 'update_workspace',
				resourceType: 'workspace',
				resourceId: workspaceId,
				metadata: updateData
			});
		}

		return {
			success: true,
			data: {
				id: workspaceId,
				updated_at: new Date()
			}
		};
	}

	/**
	 * Delete workspace (owner only)
	 */
	async function deleteWorkspace(
		ctx: PermissionContext,
		workspaceId: string
	): Promise<ServiceResult<void>> {
		// Check if user is owner
		const membershipResult = await getMembership(ctx.userId, workspaceId);
		if (!membershipResult.success) {
			return membershipResult;
		}

		if (membershipResult.data.role !== 'owner') {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Only workspace owners can perform this action' }
			};
		}

		await db
			.update(table.workspace)
			.set({ deletedAt: new Date() })
			.where(eq(table.workspace.id, workspaceId));

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId,
			action: 'delete_workspace',
			resourceType: 'workspace',
			resourceId: workspaceId
		});

		return { success: true, data: undefined };
	}

	/**
	 * Add a member to workspace (owner only)
	 */
	async function addMember(
		ctx: PermissionContext,
		workspaceId: string,
		targetUserId: string,
		role: 'owner' | 'member' = 'member',
		permissions = { can_edit: true, can_delete: false, can_invite: false }
	): Promise<ServiceResult<{ id: string }>> {
		// Check if requester is owner
		const membershipResult = await getMembership(ctx.userId, workspaceId);
		if (!membershipResult.success) {
			return membershipResult;
		}

		if (membershipResult.data.role !== 'owner') {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Only workspace owners can add members' }
			};
		}

		// Check if user is already a member
		const existingMembership = await getMembership(targetUserId, workspaceId);
		if (existingMembership.success) {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'User is already a member of this workspace'
				}
			};
		}

		const membershipId = generateMembershipId();

		await db.insert(table.workspaceMembership).values({
			id: membershipId,
			workspaceId,
			userId: targetUserId,
			role,
			permissions,
			createdAt: new Date()
		});

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId,
			action: 'add_member',
			resourceType: 'membership',
			resourceId: membershipId,
			metadata: { addedUserId: targetUserId, role }
		});

		return { success: true, data: { id: membershipId } };
	}

	/**
	 * Remove a member from workspace (owner only, cannot remove self)
	 */
	async function removeMember(
		ctx: PermissionContext,
		workspaceId: string,
		targetUserId: string
	): Promise<ServiceResult<void>> {
		// Check if requester is owner
		const membershipResult = await getMembership(ctx.userId, workspaceId);
		if (!membershipResult.success) {
			return membershipResult;
		}

		if (membershipResult.data.role !== 'owner') {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Only workspace owners can remove members' }
			};
		}

		// Cannot remove self
		if (ctx.userId === targetUserId) {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'Cannot remove yourself from workspace'
				}
			};
		}

		await db
			.delete(table.workspaceMembership)
			.where(
				and(
					eq(table.workspaceMembership.workspaceId, workspaceId),
					eq(table.workspaceMembership.userId, targetUserId)
				)
			);

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId,
			action: 'remove_member',
			resourceType: 'membership',
			resourceId: targetUserId,
			metadata: { removedUserId: targetUserId }
		});

		return { success: true, data: undefined };
	}

	return {
		getMembership,
		listUserWorkspaces,
		getWorkspaceById,
		createWorkspace,
		updateWorkspace,
		deleteWorkspace,
		addMember,
		removeMember
	};
}

// Type for the workspace service
export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
