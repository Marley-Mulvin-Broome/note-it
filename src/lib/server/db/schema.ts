import { integer, sqliteTable, text, unique, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// Users table
export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	username: text('username').notNull().unique(),
	email: text('email').unique(),
	passwordHash: text('password_hash').notNull(),
	isAdmin: integer('is_admin', { mode: 'boolean' }).notNull().default(false),
	createdAt: integer('created_at', { mode: 'timestamp' })
		.notNull()
		.default(sql`(unixepoch())`)
});

// Sessions table (for Lucia)
export const session = sqliteTable('session', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull()
});

// Workspaces table
export const workspace = sqliteTable(
	'workspace',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		description: text('description'),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
		deletedAt: integer('deleted_at', { mode: 'timestamp' })
	},
	(table) => ({
		ownerIdx: index('workspace_owner_idx').on(table.ownerId),
		deletedIdx: index('workspace_deleted_idx').on(table.deletedAt)
	})
);

// Workspace memberships table
export const workspaceMembership = sqliteTable(
	'workspace_membership',
	{
		id: text('id').primaryKey(),
		workspaceId: text('workspace_id')
			.notNull()
			.references(() => workspace.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		role: text('role').notNull(), // 'owner' or 'member'
		permissions: text('permissions', { mode: 'json' })
			.notNull()
			.default('{"can_edit":true,"can_delete":true,"can_invite":false}'),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`)
	},
	(table) => ({
		workspaceIdx: index('membership_workspace_idx').on(table.workspaceId),
		userIdx: index('membership_user_idx').on(table.userId),
		uniqueMembership: unique('unique_workspace_user').on(table.workspaceId, table.userId)
	})
);

// Pages table
export const page = sqliteTable(
	'page',
	{
		id: text('id').primaryKey(),
		workspaceId: text('workspace_id')
			.notNull()
			.references(() => workspace.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		contentJson: text('content_json', { mode: 'json' }).notNull().default('{}'),
		contentLength: integer('content_length').notNull().default(0),
		parentId: text('parent_id'),
		createdBy: text('created_by')
			.notNull()
			.references(() => user.id),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
		updatedAt: integer('updated_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`),
		version: integer('version').notNull().default(1),
		deletedAt: integer('deleted_at', { mode: 'timestamp' })
	},
	(table) => ({
		workspaceIdx: index('page_workspace_idx').on(table.workspaceId),
		parentIdx: index('page_parent_idx').on(table.parentId),
		workspaceParentIdx: index('page_workspace_parent_idx').on(table.workspaceId, table.parentId),
		deletedIdx: index('page_deleted_idx').on(table.deletedAt)
	})
);

// Page versions table (for history)
export const pageVersion = sqliteTable(
	'page_version',
	{
		id: text('id').primaryKey(),
		pageId: text('page_id')
			.notNull()
			.references(() => page.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		contentJson: text('content_json', { mode: 'json' }).notNull(),
		version: integer('version').notNull(),
		createdBy: text('created_by')
			.notNull()
			.references(() => user.id),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`)
	},
	(table) => ({
		pageVersionIdx: index('page_version_idx').on(table.pageId, table.version),
		pageCreatedIdx: index('page_version_created_idx').on(table.pageId, table.createdAt)
	})
);

// Page links table (internal links between pages)
export const pageLink = sqliteTable(
	'page_link',
	{
		id: text('id').primaryKey(),
		pageId: text('page_id')
			.notNull()
			.references(() => page.id, { onDelete: 'cascade' }),
		targetPageId: text('target_page_id')
			.notNull()
			.references(() => page.id, { onDelete: 'cascade' }),
		workspaceId: text('workspace_id')
			.notNull()
			.references(() => workspace.id, { onDelete: 'cascade' }),
		anchorText: text('anchor_text'),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`)
	},
	(table) => ({
		pageIdx: index('page_link_page_idx').on(table.pageId),
		targetIdx: index('page_link_target_idx').on(table.targetPageId),
		workspaceIdx: index('page_link_workspace_idx').on(table.workspaceId)
	})
);

// Audit logs table
export const auditLog = sqliteTable(
	'audit_log',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id),
		workspaceId: text('workspace_id').references(() => workspace.id, { onDelete: 'set null' }),
		action: text('action').notNull(), // 'create_page', 'update_page', 'delete_page', 'add_member', etc.
		resourceType: text('resource_type').notNull(), // 'workspace', 'page', 'membership'
		resourceId: text('resource_id').notNull(),
		metadata: text('metadata', { mode: 'json' }).notNull().default('{}'),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.default(sql`(unixepoch())`)
	},
	(table) => ({
		userCreatedIdx: index('audit_user_created_idx').on(table.userId, table.createdAt),
		workspaceCreatedIdx: index('audit_workspace_created_idx').on(
			table.workspaceId,
			table.createdAt
		),
		resourceIdx: index('audit_resource_idx').on(table.resourceType, table.resourceId)
	})
);

// Type exports
export type Session = typeof session.$inferSelect;
export type User = typeof user.$inferSelect;
export type Workspace = typeof workspace.$inferSelect;
export type WorkspaceMembership = typeof workspaceMembership.$inferSelect;
export type Page = typeof page.$inferSelect;
export type PageVersion = typeof pageVersion.$inferSelect;
export type PageLink = typeof pageLink.$inferSelect;
export type AuditLog = typeof auditLog.$inferSelect;
