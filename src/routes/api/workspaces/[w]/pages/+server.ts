import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { pageService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

// GET /api/workspaces/:w/pages - List pages in workspace
export const GET = async ({ locals, params, url }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	const parentId = url.searchParams.get('parentId');
	const result = await pageService.listPages({ userId: locals.user.id, workspaceId }, parentId);

	return toJsonResponse(result);
};

// POST /api/workspaces/:w/pages - Create new page
export const POST = async ({ locals, params, request }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	const { title, parent_id } = body;

	const result = await pageService.createPage(
		{ userId: locals.user.id, workspaceId },
		{
			title,
			parentId: parent_id
		}
	);

	return toJsonResponse(result, 201);
};
