import { error } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { db as defaultDb } from '$lib/server/db';
import * as table from '$lib/server/db/schema';
import { encodeBase32LowerCase } from '@oslojs/encoding';
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

export interface Permissions {
	can_edit: boolean;
	can_delete: boolean;
	can_invite: boolean;
}

export interface MembershipInfo {
	id: string;
	workspaceId: string;
	userId: string;
	role: 'owner' | 'member';
	permissions: Permissions;
}

interface PermissionDependencies {
	db: BetterSQLite3Database<typeof table>;
}

export function createPermissions(deps: PermissionDependencies) {
	const { db } = deps;

	// Check if user is a member of workspace
	async function requireWorkspaceMember(
		userId: string,
		workspaceId: string
	): Promise<MembershipInfo> {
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
			throw error(403, 'Access denied to this workspace');
		}

		return {
			id: membership.id,
			workspaceId: membership.workspaceId,
			userId: membership.userId,
			role: membership.role as 'owner' | 'member',
			permissions: membership.permissions as Permissions
		};
	}

	// Check if user is workspace owner
	async function requireWorkspaceOwner(
		userId: string,
		workspaceId: string
	): Promise<MembershipInfo> {
		const membership = await requireWorkspaceMember(userId, workspaceId);

		if (membership.role !== 'owner') {
			throw error(403, 'Only workspace owners can perform this action');
		}

		return membership;
	}

	// Check if user can edit pages
	async function requireEditPermission(
		userId: string,
		workspaceId: string
	): Promise<MembershipInfo> {
		const membership = await requireWorkspaceMember(userId, workspaceId);

		if (!membership.permissions.can_edit) {
			throw error(403, 'You do not have permission to edit in this workspace');
		}

		return membership;
	}

	// Check if user can delete pages
	async function requireDeletePermission(
		userId: string,
		workspaceId: string
	): Promise<MembershipInfo> {
		const membership = await requireWorkspaceMember(userId, workspaceId);

		if (!membership.permissions.can_delete) {
			throw error(403, 'You do not have permission to delete in this workspace');
		}

		return membership;
	}

	// Verify page belongs to workspace
	async function verifyPageInWorkspace(pageId: string, workspaceId: string): Promise<void> {
		const [page] = await db
			.select({ id: table.page.id })
			.from(table.page)
			.where(
				and(
					eq(table.page.id, pageId),
					eq(table.page.workspaceId, workspaceId),
					isNull(table.page.deletedAt)
				)
			);

		if (!page) {
			throw error(404, 'Page not found in this workspace');
		}
	}

	// Create audit log entry
	async function createAuditLog(params: {
		userId: string;
		workspaceId: string | null;
		action: string;
		resourceType: string;
		resourceId: string;
		metadata?: Record<string, unknown>;
	}) {
		const logId = encodeBase32LowerCase(crypto.getRandomValues(new Uint8Array(15)));

		await db.insert(table.auditLog).values({
			id: logId,
			userId: params.userId,
			workspaceId: params.workspaceId,
			action: params.action,
			resourceType: params.resourceType,
			resourceId: params.resourceId,
			metadata: params.metadata || {},
			createdAt: new Date()
		});
	}

	return {
		requireWorkspaceMember,
		requireWorkspaceOwner,
		requireEditPermission,
		requireDeletePermission,
		verifyPageInWorkspace,
		createAuditLog
	};
}

// Default instance using the default database
export const permissions = createPermissions({ db: defaultDb });
