import { and, eq, isNull } from 'drizzle-orm';
import * as table from '$lib/server/db/schema';
import {
	generatePageId,
	generateVersionId,
	validatePageTitle,
	VALIDATION_MESSAGES,
	CONTENT_LIMITS
} from '$lib/server/utils';
import { createPermissions } from '$lib/server/permissions';
import type { ServiceDependencies, ServiceResult, PermissionContext } from './types';

export interface CreatePageInput {
	title: string;
	parentId?: string | null;
	contentJson?: unknown;
}

export interface UpdatePageInput {
	title?: string;
	content_json?: unknown;
	version: number;
}

export interface PageListItem {
	id: string;
	title: string;
	parent_id: string | null;
	order: number;
	version: number;
	updated_at: Date;
}

export interface PageDetails {
	id: string;
	title: string;
	content_json: unknown;
	parent_id: string | null;
	created_by: string;
	version: number;
	updated_at: Date;
}

export interface PageTreeNode {
	id: string;
	title: string;
	parent_id: string | null;
	order: number;
	version: number;
	created_at: Date;
	updated_at: Date;
}

/**
 * Page service factory with dependency injection
 */
export function createPageService(deps: ServiceDependencies) {
	const { db } = deps;
	const { createAuditLog } = createPermissions({ db });

	/**
	 * Get workspace membership for permission checking
	 */
	async function getMembership(userId: string, workspaceId: string) {
		const [membership] = await db
			.select()
			.from(table.workspaceMembership)
			.where(
				and(
					eq(table.workspaceMembership.userId, userId),
					eq(table.workspaceMembership.workspaceId, workspaceId)
				)
			);

		return membership || null;
	}

	/**
	 * Validate page input
	 */
	function validatePageInput(title?: string): ServiceResult<void> {
		if (title !== undefined && !validatePageTitle(title)) {
			return {
				success: false,
				error: {
					type: 'ValidationError',
					message: 'Invalid page title',
					fields: { title: VALIDATION_MESSAGES.pageTitle }
				}
			};
		}

		return { success: true, data: undefined };
	}

	/**
	 * Validate page content size
	 */
	function validateContentSize(contentJson: unknown): ServiceResult<void> {
		const contentStr = JSON.stringify(contentJson);
		const contentSize = new Blob([contentStr]).size;

		if (contentSize > CONTENT_LIMITS.maxPageContentSize) {
			return {
				success: false,
				error: {
					type: 'PayloadTooLarge',
					message: 'Content exceeds 1MB limit'
				}
			};
		}

		return { success: true, data: undefined };
	}

	/**
	 * List pages in a workspace
	 */
	async function listPages(
		ctx: PermissionContext,
		parentId?: string | null
	): Promise<ServiceResult<PageListItem[]>> {
		if (!ctx.workspaceId) {
			return {
				success: false,
				error: { type: 'ValidationError', message: 'Workspace ID required' }
			};
		}

		// Check membership
		const membership = await getMembership(ctx.userId, ctx.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		const pages = await db
			.select({
				id: table.page.id,
				title: table.page.title,
				parent_id: table.page.parentId,
				order: table.page.order,
				version: table.page.version,
				updated_at: table.page.updatedAt
			})
			.from(table.page)
			.where(
				and(
					eq(table.page.workspaceId, ctx.workspaceId),
					parentId ? eq(table.page.parentId, parentId) : isNull(table.page.parentId),
					isNull(table.page.deletedAt)
				)
			)
			.orderBy(table.page.order);

		return { success: true, data: pages };
	}

	/**
	 * Get page by ID
	 */
	async function getPageById(
		ctx: PermissionContext,
		pageId: string
	): Promise<ServiceResult<PageDetails>> {
		// Get page with workspace info
		const [page] = await db
			.select()
			.from(table.page)
			.where(and(eq(table.page.id, pageId), isNull(table.page.deletedAt)));

		if (!page) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'Page not found' }
			};
		}

		// Check membership
		const membership = await getMembership(ctx.userId, page.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		return {
			success: true,
			data: {
				id: page.id,
				title: page.title,
				content_json: page.contentJson,
				parent_id: page.parentId,
				created_by: page.createdBy,
				version: page.version,
				updated_at: page.updatedAt
			}
		};
	}

	/**
	 * Check if parent page exists in workspace
	 */
	async function verifyParentPage(parentId: string, workspaceId: string): Promise<boolean> {
		const [parent] = await db
			.select()
			.from(table.page)
			.where(
				and(
					eq(table.page.id, parentId),
					eq(table.page.workspaceId, workspaceId),
					isNull(table.page.deletedAt)
				)
			);

		return !!parent;
	}

	/**
	 * Create a new page
	 */
	async function createPage(
		ctx: PermissionContext,
		input: CreatePageInput
	): Promise<
		ServiceResult<{
			id: string;
			title: string;
			parent_id: string | null;
			version: number;
			content_json: unknown;
		}>
	> {
		if (!ctx.workspaceId) {
			return {
				success: false,
				error: { type: 'ValidationError', message: 'Workspace ID required' }
			};
		}

		// Validate input
		const validation = validatePageInput(input.title);
		if (!validation.success) {
			return validation;
		}

		// Check membership and permissions
		const membership = await getMembership(ctx.userId, ctx.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		// Verify parent page if specified
		if (input.parentId) {
			const parentExists = await verifyParentPage(input.parentId, ctx.workspaceId);
			if (!parentExists) {
				return {
					success: false,
					error: { type: 'ValidationError', message: 'Parent page does not exist' }
				};
			}
		}

		const pageId = generatePageId();
		const versionId = generateVersionId();
		const now = new Date();

		const contentJson = input.contentJson || {};

		// Validate content size
		const sizeValidation = validateContentSize(contentJson);
		if (!sizeValidation.success) {
			return sizeValidation;
		}

		// Create page
		await db.insert(table.page).values({
			id: pageId,
			workspaceId: ctx.workspaceId,
			title: input.title.trim(),
			contentJson,
			contentLength: new Blob([JSON.stringify(contentJson)]).size,
			parentId: input.parentId || null,
			createdBy: ctx.userId,
			createdAt: now,
			updatedAt: now,
			version: 1,
			deletedAt: null
		});

		// Create initial version
		await db.insert(table.pageVersion).values({
			id: versionId,
			pageId,
			title: input.title.trim(),
			contentJson,
			version: 1,
			createdBy: ctx.userId,
			createdAt: now
		});

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId: ctx.workspaceId,
			action: 'create_page',
			resourceType: 'page',
			resourceId: pageId,
			metadata: { title: input.title.trim(), parentId: input.parentId }
		});

		return {
			success: true,
			data: {
				id: pageId,
				title: input.title.trim(),
				parent_id: input.parentId || null,
				version: 1,
				content_json: contentJson
			}
		};
	}

	/**
	 * Update a page with optimistic locking
	 */
	async function updatePage(
		ctx: PermissionContext,
		pageId: string,
		updates: UpdatePageInput
	): Promise<ServiceResult<{ id: string; version: number; updated_at: Date }>> {
		// Get current page
		const [currentPage] = await db
			.select()
			.from(table.page)
			.where(and(eq(table.page.id, pageId), isNull(table.page.deletedAt)));

		if (!currentPage) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'Page not found' }
			};
		}

		// Check membership and permissions
		const membership = await getMembership(ctx.userId, currentPage.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		const permissions = membership.permissions as {
			can_edit?: boolean;
			can_delete?: boolean;
			can_invite?: boolean;
		};
		if (!permissions.can_edit) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'No permission to edit pages' }
			};
		}

		// Validate title if provided
		if (updates.title !== undefined) {
			const validation = validatePageInput(updates.title);
			if (!validation.success) {
				return validation;
			}
		}

		// Check version (optimistic locking)
		if (currentPage.version !== updates.version) {
			return {
				success: false,
				error: {
					type: 'Conflict',
					message: 'Page was modified by another user',
					current_version: currentPage.version,
					your_version: updates.version
				}
			};
		}

		// Prepare updates
		const updateData: Partial<typeof table.page.$inferInsert> = {
			updatedAt: new Date(),
			version: currentPage.version + 1
		};

		if (updates.title !== undefined) {
			updateData.title = updates.title.trim();
		}

		if (updates.content_json !== undefined) {
			// Validate content size
			const sizeValidation = validateContentSize(updates.content_json);
			if (!sizeValidation.success) {
				return sizeValidation;
			}

			const contentStr = JSON.stringify(updates.content_json);
			const contentSize = new Blob([contentStr]).size;

			updateData.contentJson = updates.content_json;
			updateData.contentLength = contentSize;
		}

		// Update page
		await db.update(table.page).set(updateData).where(eq(table.page.id, pageId));

		// Create version history
		const versionId = generateVersionId();
		await db.insert(table.pageVersion).values({
			id: versionId,
			pageId,
			title: updateData.title || currentPage.title,
			contentJson: updateData.contentJson || currentPage.contentJson,
			version: updateData.version!,
			createdBy: ctx.userId,
			createdAt: updateData.updatedAt!
		});

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId: currentPage.workspaceId,
			action: 'update_page',
			resourceType: 'page',
			resourceId: pageId,
			metadata: { newVersion: updateData.version }
		});

		return {
			success: true,
			data: {
				id: pageId,
				version: updateData.version!,
				updated_at: updateData.updatedAt!
			}
		};
	}

	/**
	 * Soft delete a page
	 */
	async function deletePage(ctx: PermissionContext, pageId: string): Promise<ServiceResult<void>> {
		// Get current page
		const [currentPage] = await db
			.select()
			.from(table.page)
			.where(and(eq(table.page.id, pageId), isNull(table.page.deletedAt)));

		if (!currentPage) {
			return {
				success: false,
				error: { type: 'NotFound', message: 'Page not found' }
			};
		}

		// Check membership and permissions
		const membership = await getMembership(ctx.userId, currentPage.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		const permissions = membership.permissions as {
			can_edit?: boolean;
			can_delete?: boolean;
			can_invite?: boolean;
		};
		if (!permissions.can_delete) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'No permission to delete pages' }
			};
		}

		await db.update(table.page).set({ deletedAt: new Date() }).where(eq(table.page.id, pageId));

		// Audit log
		await createAuditLog({
			userId: ctx.userId,
			workspaceId: currentPage.workspaceId,
			action: 'delete_page',
			resourceType: 'page',
			resourceId: pageId
		});

		return { success: true, data: undefined };
	}

	/**
	 * Get page tree for a workspace
	 */
	async function getPageTree(ctx: PermissionContext): Promise<ServiceResult<PageTreeNode[]>> {
		if (!ctx.workspaceId) {
			return {
				success: false,
				error: { type: 'ValidationError', message: 'Workspace ID required' }
			};
		}

		// Check membership
		const membership = await getMembership(ctx.userId, ctx.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		const pages = await db
			.select({
				id: table.page.id,
				title: table.page.title,
				parent_id: table.page.parentId,
				order: table.page.order,
				version: table.page.version,
				created_at: table.page.createdAt,
				updated_at: table.page.updatedAt
			})
			.from(table.page)
			.where(and(eq(table.page.workspaceId, ctx.workspaceId), isNull(table.page.deletedAt)))
			.orderBy(table.page.order);

		return { success: true, data: pages };
	}

	/**
	 * Reorder pages within the same parent
	 */
	async function reorderPages(
		ctx: PermissionContext,
		updates: { pageId: string; order: number }[]
	): Promise<ServiceResult<void>> {
		if (!ctx.workspaceId) {
			return {
				success: false,
				error: { type: 'ValidationError', message: 'Workspace ID required' }
			};
		}

		// Check membership
		const membership = await getMembership(ctx.userId, ctx.workspaceId);
		if (!membership) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'Not a member of this workspace' }
			};
		}

		const permissions = membership.permissions as {
			can_edit?: boolean;
			can_delete?: boolean;
			can_invite?: boolean;
		};
		if (!permissions.can_edit) {
			return {
				success: false,
				error: { type: 'Forbidden', message: 'No permission to edit pages' }
			};
		}

		// Verify all pages exist and belong to this workspace
		for (const update of updates) {
			const page = await db.query.page.findFirst({
				where: and(
					eq(table.page.id, update.pageId),
					eq(table.page.workspaceId, ctx.workspaceId),
					isNull(table.page.deletedAt)
				)
			});

			if (!page) {
				return {
					success: false,
					error: { type: 'NotFound', message: `Page ${update.pageId} not found` }
				};
			}
		}

		// Update all pages
		for (const update of updates) {
			await db
				.update(table.page)
				.set({ order: update.order, updatedAt: new Date() })
				.where(eq(table.page.id, update.pageId));
		}

		return { success: true, data: undefined };
	}

	return {
		validatePageInput,
		validateContentSize,
		listPages,
		getPageById,
		verifyParentPage,
		createPage,
		updatePage,
		deletePage,
		getPageTree,
		reorderPages
	};
}
