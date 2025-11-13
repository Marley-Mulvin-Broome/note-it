import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { pageService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

interface PageNode {
	id: string;
	title: string;
	parent_id: string | null;
	children: PageNode[];
}

// GET /api/workspaces/:w/pages/tree - Get full page hierarchy
export const GET = async ({ locals, params }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const workspaceId = params.w;
	if (!workspaceId) {
		return json({ error: 'ValidationError', message: 'Workspace ID required' }, { status: 400 });
	}

	const result = await pageService.getPageTree({ userId: locals.user.id, workspaceId });

	if (!result.success) {
		return toJsonResponse(result);
	}

	const allPages = result.data;

	// Build tree structure
	const pageMap = new Map<string, PageNode>();
	const rootPages: PageNode[] = [];

	// First pass: create all nodes
	for (const page of allPages) {
		pageMap.set(page.id, {
			id: page.id,
			title: page.title,
			parent_id: page.parent_id,
			children: []
		});
	}

	// Second pass: build tree
	for (const page of allPages) {
		const node = pageMap.get(page.id)!;
		if (page.parent_id) {
			const parent = pageMap.get(page.parent_id);
			if (parent) {
				parent.children.push(node);
			} else {
				// Parent is deleted or not found, treat as root
				rootPages.push(node);
			}
		} else {
			rootPages.push(node);
		}
	}

	return json(
		{
			workspace_id: workspaceId,
			pages: rootPages
		},
		{ status: 200 }
	);
};
