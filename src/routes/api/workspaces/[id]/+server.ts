import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { workspaceService } from '$lib/server/services';
import { toJsonResponse, toEmptyResponse } from '$lib/server/api-utils';

// GET /api/workspaces/:id - Get workspace details and members
export const GET = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.id;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	const result = await workspaceService.getWorkspaceById({ userId: locals.user.id }, workspaceId);

	return toJsonResponse(result);
};

// PATCH /api/workspaces/:id - Update workspace (owner only)
export const PATCH = async ({ locals, params, request }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.id;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	if (body.name === undefined && body.description === undefined) {
		return json(
			{ error: 'ValidationError', message: 'No valid updates provided' },
			{ status: 400 }
		);
	}

	const result = await workspaceService.updateWorkspace({ userId: locals.user.id }, workspaceId, {
		name: body.name,
		description: body.description
	});

	return toJsonResponse(result);
};

// DELETE /api/workspaces/:id - Soft delete workspace (owner only)
export const DELETE = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.id;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	const result = await workspaceService.deleteWorkspace({ userId: locals.user.id }, workspaceId);

	return toEmptyResponse(result);
};
