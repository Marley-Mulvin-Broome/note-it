import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createPageService } from '$lib/server/services/page.service';
import { db } from '$lib/server/db';

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	const session = locals.session;
	if (!session) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const pageService = createPageService({ db });
	const { updates } = await request.json();

	if (!Array.isArray(updates)) {
		return json({ error: 'Invalid request: updates must be an array' }, { status: 400 });
	}

	for (const update of updates) {
		if (!update.pageId || typeof update.order !== 'number') {
			return json({ error: 'Invalid update format' }, { status: 400 });
		}
	}

	const result = await pageService.reorderPages(
		{
			userId: session.userId,
			workspaceId: params.w
		},
		updates
	);

	if (!result.success) {
		const statusMap = {
			NotFound: 404,
			Forbidden: 403,
			ValidationError: 400
		};
		return json(
			{ error: result.error.message },
			{ status: statusMap[result.error.type as keyof typeof statusMap] || 500 }
		);
	}

	return json({ success: true });
};
