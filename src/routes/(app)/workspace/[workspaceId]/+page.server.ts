import { redirect, fail, type Actions } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { pageService } from '$lib/server/services';

export const load: PageServerLoad = async (event) => {
	const { pageTree, workspace } = await event.parent();

	// If there are pages, redirect to the first one
	if (pageTree && pageTree.length > 0) {
		const firstPage = pageTree[0];
		redirect(302, `/workspace/${workspace.id}/${firstPage.id}`);
	}

	// Otherwise, return empty state - let the component handle it
	return {
		workspace
	};
};

export const actions = {
	createPage: async ({ locals, params, request }) => {
		if (!locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}

		const workspaceId = params.workspaceId;
		if (!workspaceId) {
			return fail(400, { error: 'Workspace ID required' });
		}

		const formData = await request.formData();
		const title = formData.get('title');

		if (!title || typeof title !== 'string' || title.trim().length === 0 || title.length > 500) {
			return fail(400, {
				error: 'Invalid page title',
				title: title as string
			});
		}

		const result = await pageService.createPage(
			{ userId: locals.user.id, workspaceId },
			{
				title: title.trim(),
				contentJson: { type: 'doc', content: [{ type: 'paragraph' }] }
			}
		);

		if (!result.success) {
			return fail(500, { error: result.error.message });
		}

		// Redirect to the new page
		redirect(303, `/workspace/${workspaceId}/${result.data.id}`);
	}
} satisfies Actions;
