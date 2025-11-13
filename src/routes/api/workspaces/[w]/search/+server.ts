import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { and, eq, isNull, like } from 'drizzle-orm';
import { db } from '$lib/server/db';
import * as table from '$lib/server/db/schema';
import { permissions } from '$lib/server/permissions';

// GET /api/workspaces/:w/search - Search pages by title
export const GET = async ({ locals, params, url }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	const query = url.searchParams.get('q');
	if (!query || query.trim().length === 0) {
		return json({ error: 'ValidationError', message: 'Search query required' }, { status: 400 });
	}

	try {
		await permissions.requireWorkspaceMember(locals.user.id, workspaceId);

		// Simple search by title (can be enhanced with FTS later)
		const results = await db
			.select({
				id: table.page.id,
				title: table.page.title,
				updated_at: table.page.updatedAt
			})
			.from(table.page)
			.where(
				and(
					eq(table.page.workspaceId, workspaceId),
					like(table.page.title, `%${query.trim()}%`),
					isNull(table.page.deletedAt)
				)
			)
			.limit(50);

		return json(results, { status: 200 });
	} catch {
		return json({ error: 'InternalError', message: 'Failed to search pages' }, { status: 500 });
	}
};
