import { error, redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, params, fetch }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	const workspaceId = params.workspaceId;

	// Fetch workspace details using SvelteKit's fetch (bypasses network when on server)
	const wsResponse = await fetch(`/api/workspaces/${workspaceId}`);
	if (wsResponse.status === 404 || wsResponse.status === 403) {
		error(404, 'Workspace not found');
	}

	if (!wsResponse.ok) {
		console.error(
			'Failed to fetch workspace details: ',
			wsResponse.statusText,
			await wsResponse.text()
		);
		error(500, 'Failed to load workspace');
	}

	const workspace = await wsResponse.json();

	// Fetch page tree
	const treeResponse = await fetch(`/api/workspaces/${workspaceId}/pages/tree`);
	const pageTree = treeResponse.ok ? await treeResponse.json() : { pages: [] };

	return {
		user: locals.user,
		workspace,
		pageTree: pageTree.pages
	};
};
