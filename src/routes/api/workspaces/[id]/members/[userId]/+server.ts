import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { workspaceService } from '$lib/server/services';
import { toEmptyResponse } from '$lib/server/api-utils';

// DELETE /api/workspaces/:id/members/:userId - Remove member (owner only)
export const DELETE = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.id;
	const userId = params.userId;

	if (!workspaceId || !userId) {
		return json(
			{ error: 'ValidationError', message: 'Workspace ID and User ID required' },
			{ status: 400 }
		);
	}

	const result = await workspaceService.removeMember(
		{ userId: locals.user.id },
		workspaceId,
		userId
	);

	return toEmptyResponse(result);
};
