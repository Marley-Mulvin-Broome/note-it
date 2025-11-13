import { pgTable, text, boolean, timestamp, jsonb, index, unique, integer } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// Users table
export const user = pgTable('user', {
	id: text('id').primaryKey(),
	username: text('username').notNull().unique(),
	email: text('email').unique(),
	passwordHash: text('password_hash').notNull(),
	isAdmin: boolean('is_admin').notNull().default(false),
	createdAt: timestamp('created_at', { mode: 'date' })
		.notNull()
		.default(sql`now()`)
});

// Sessions table (for Lucia)
export const session = pgTable('session', {
	id: text('id').primaryKey(),
	userId: text('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at', { mode: 'date' }).notNull()
});

// Workspaces table
export const workspace = pgTable(
	'workspace',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		description: text('description'),
		ownerId: text('owner_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`),
		deletedAt: timestamp('deleted_at', { mode: 'date' })
	},
	(table) => ({
		ownerIdx: index('workspace_owner_idx').on(table.ownerId),
		deletedIdx: index('workspace_deleted_idx').on(table.deletedAt)
	})
);

// Workspace memberships table
export const workspaceMembership = pgTable(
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
		permissions: jsonb('permissions')
			.notNull()
			.default({ can_edit: true, can_delete: true, can_invite: false }),
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`)
	},
	(table) => ({
		workspaceIdx: index('membership_workspace_idx').on(table.workspaceId),
		userIdx: index('membership_user_idx').on(table.userId),
		uniqueMembership: unique('unique_workspace_user').on(table.workspaceId, table.userId)
	})
);

// Pages table
export const page = pgTable(
	'page',
	{
		id: text('id').primaryKey(),
		workspaceId: text('workspace_id')
			.notNull()
			.references(() => workspace.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
	contentJson: jsonb('content_json').notNull().default({}),
	contentLength: integer('content_length').notNull().default(0),
	parentId: text('parent_id'),
	order: integer('order').notNull().default(0),
	createdBy: text('created_by')
		.notNull()
		.references(() => user.id),
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`),
		updatedAt: timestamp('updated_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`),
		version: integer('version').notNull().default(1),
		deletedAt: timestamp('deleted_at', { mode: 'date' })
	},
	(table) => ({
		workspaceIdx: index('page_workspace_idx').on(table.workspaceId),
		parentIdx: index('page_parent_idx').on(table.parentId),
		workspaceParentIdx: index('page_workspace_parent_idx').on(table.workspaceId, table.parentId),
		deletedIdx: index('page_deleted_idx').on(table.deletedAt)
	})
);

// Page versions table (for history)
export const pageVersion = pgTable(
	'page_version',
	{
		id: text('id').primaryKey(),
		pageId: text('page_id')
			.notNull()
			.references(() => page.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		contentJson: jsonb('content_json').notNull(),
		version: integer('version').notNull(),
		createdBy: text('created_by')
			.notNull()
			.references(() => user.id),
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`)
	},
	(table) => ({
		pageVersionIdx: index('page_version_idx').on(table.pageId, table.version),
		pageCreatedIdx: index('page_version_created_idx').on(table.pageId, table.createdAt)
	})
);

// Page links table (internal links between pages)
export const pageLink = pgTable(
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
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`)
	},
	(table) => ({
		pageIdx: index('page_link_page_idx').on(table.pageId),
		targetIdx: index('page_link_target_idx').on(table.targetPageId),
		workspaceIdx: index('page_link_workspace_idx').on(table.workspaceId)
	})
);

// Audit logs table
export const auditLog = pgTable(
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
		metadata: jsonb('metadata').notNull().default({}),
		createdAt: timestamp('created_at', { mode: 'date' })
			.notNull()
			.default(sql`now()`)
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
