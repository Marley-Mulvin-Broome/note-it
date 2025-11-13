import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { pageService } from '$lib/server/services';
import { toJsonResponse, toEmptyResponse } from '$lib/server/api-utils';

// GET /api/workspaces/:w/pages/:id - Get page details
export const GET = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	const pageId = params.id;

	if (!workspaceId || !pageId) {
		return json(
			{ error: 'ValidationError', message: 'Workspace ID and Page ID required' },
			{ status: 400 }
		);
	}

	const result = await pageService.getPageById({ userId: locals.user.id, workspaceId }, pageId);

	return toJsonResponse(result);
};

// PATCH /api/workspaces/:w/pages/:id - Update page with optimistic locking
export const PATCH = async ({ locals, params, request }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	const pageId = params.id;

	if (!workspaceId || !pageId) {
		return json(
			{ error: 'ValidationError', message: 'Workspace ID and Page ID required' },
			{ status: 400 }
		);
	}

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	// Require version for optimistic locking
	if (typeof body.version !== 'number') {
		return json(
			{ error: 'ValidationError', message: 'Version number required for updates' },
			{ status: 400 }
		);
	}

	const result = await pageService.updatePage({ userId: locals.user.id, workspaceId }, pageId, {
		title: body.title,
		content_json: body.content_json,
		version: body.version
	});

	return toJsonResponse(result);
};

// DELETE /api/workspaces/:w/pages/:id - Soft delete page
export const DELETE = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	const pageId = params.id;

	if (!workspaceId || !pageId) {
		return json(
			{ error: 'ValidationError', message: 'Workspace ID and Page ID required' },
			{ status: 400 }
		);
	}

	const result = await pageService.deletePage({ userId: locals.user.id, workspaceId }, pageId);

	return toEmptyResponse(result);
};
