import { redirect, fail, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { workspaceService } from '$lib/server/services';

export const load: PageServerLoad = async ({ locals, fetch }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	// Fetch user's workspaces using SvelteKit's fetch (bypasses network when on server)
	const response = await fetch('/api/workspaces');
	const workspaces = response.ok ? await response.json() : [];

	return {
		user: locals.user,
		workspaces
	};
};

export const actions = {
	createWorkspace: async ({ locals, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}

		const formData = await request.formData();
		const name = formData.get('name');
		const description = formData.get('description') || '';

		if (!name || typeof name !== 'string' || name.trim().length === 0 || name.length > 255) {
			return fail(400, {
				error: 'Invalid workspace name',
				name: name as string,
				description: description as string
			});
		}

		const result = await workspaceService.createWorkspace(
			{ userId: locals.user.id },
			{
				name: name.trim(),
				description: typeof description === 'string' ? description.trim() : null
			}
		);

		if (!result.success) {
			return fail(500, { error: result.error.message });
		}

		// Redirect to the new workspace
		redirect(303, `/workspace/${result.data.id}`);
	}
} satisfies Actions;
