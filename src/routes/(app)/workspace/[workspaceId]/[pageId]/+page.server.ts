import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { Page } from '$lib/stores/workspace';

export const load: PageServerLoad = async ({ locals, params, parent, fetch, depends }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	depends('page');

	const { workspace } = await parent();
	const pageId = params.pageId;

	// Fetch page details using SvelteKit's fetch (bypasses network when on server)
	const response = await fetch(`/api/workspaces/${workspace.id}/pages/${pageId}`);

	if (!response.ok) {
		error(404, 'Page not found');
	}

	const page = await response.json() as Page;

	return {
		page,
		initialized: false
	};
};
