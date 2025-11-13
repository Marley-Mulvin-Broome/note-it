import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { workspaceService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

// POST /api/workspaces/:id/members - Add member to workspace (owner only)
export const POST = async ({ locals, params, request }: RequestEvent) => {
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

	const { username } = body;

	if (typeof username !== 'string' || username.trim().length === 0) {
		return json({ error: 'ValidationError', message: 'Valid username required' }, { status: 400 });
	}

	const result = await workspaceService.addMember(
		{ userId: locals.user.id },
		workspaceId,
		username.trim()
	);

	return toJsonResponse(result, 201);
};
