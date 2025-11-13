import type { PageServerLoad } from './$types';
import { workspaceService } from '$lib/server/services';
import { redirect, error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	const workspaceId = params.workspaceId;

	// Get workspace details with membership check built-in
	const result = await workspaceService.getWorkspaceById({ userId: locals.user.id }, workspaceId);

	if (!result.success) {
		if (result.error.type === 'Forbidden') {
			error(403, result.error.message);
		} else if (result.error.type === 'NotFound') {
			error(404, result.error.message);
		}
		error(500, 'Failed to load workspace');
	}

	return {
		user: locals.user,
		workspace: result.data
	};
};
