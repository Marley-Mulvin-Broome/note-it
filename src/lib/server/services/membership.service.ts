import { and, eq, isNull } from 'drizzle-orm';
import * as table from '../db/schema';
import type { ServiceDependencies, ServiceResult } from './types';

export interface WorkspacePermissions {
	can_edit: boolean;
	can_delete: boolean;
	can_invite: boolean;
}

export interface WorkspaceMembershipInfo {
	id: string;
	workspaceId: string;
	userId: string;
	role: 'owner' | 'member';
	permissions: WorkspacePermissions;
}

/**
 * Shared membership service to avoid duplication
 */
export function createMembershipService(deps: ServiceDependencies) {
	const { db } = deps;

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
				permissions: membership.permissions as WorkspacePermissions
			}
		};
	}

	/**
	 * Require workspace membership (throws if not member)
	 */
	async function requireMembership(
		userId: string,
		workspaceId: string
	): Promise<WorkspaceMembershipInfo> {
		const result = await getMembership(userId, workspaceId);
		if (!result.success) {
			throw new Error(result.error.message);
		}
		return result.data;
	}

	/**
	 * Check if user is workspace owner
	 */
	async function requireOwner(
		userId: string,
		workspaceId: string
	): Promise<WorkspaceMembershipInfo> {
		const membership = await requireMembership(userId, workspaceId);

		if (membership.role !== 'owner') {
			throw new Error('Only workspace owners can perform this action');
		}

		return membership;
	}

	/**
	 * Check if user has edit permission
	 */
	async function requireEditPermission(
		userId: string,
		workspaceId: string
	): Promise<WorkspaceMembershipInfo> {
		const membership = await requireMembership(userId, workspaceId);

		if (!membership.permissions.can_edit) {
			throw new Error('You do not have permission to edit in this workspace');
		}

		return membership;
	}

	/**
	 * Check if user has delete permission
	 */
	async function requireDeletePermission(
		userId: string,
		workspaceId: string
	): Promise<WorkspaceMembershipInfo> {
		const membership = await requireMembership(userId, workspaceId);

		if (!membership.permissions.can_delete) {
			throw new Error('You do not have permission to delete in this workspace');
		}

		return membership;
	}

	return {
		getMembership,
		requireMembership,
		requireOwner,
		requireEditPermission,
		requireDeletePermission
	};
}

export type MembershipService = ReturnType<typeof createMembershipService>;
