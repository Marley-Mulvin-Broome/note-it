import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { workspaceService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

// GET /api/workspaces - List all workspaces where user is a member
export const GET = async ({ locals }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const result = await workspaceService.listUserWorkspaces({ userId: locals.user.id });
	return toJsonResponse(result);
};

// POST /api/workspaces - Create new workspace
export const POST = async ({ locals, request }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	const { name, description } = body;

	const result = await workspaceService.createWorkspace(
		{ userId: locals.user.id },
		{ name, description: description || null }
	);

	return toJsonResponse(result, 201);
};
