import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { requireSession } from '$lib/server/auth';
import { userService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

export const GET = async (event: RequestEvent) => {
	const { user: currentUser } = await requireSession(event);

	if (!currentUser) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const result = await userService.listUsers({ userId: currentUser.id });

	if (!result.success) {
		return toJsonResponse(result);
	}

	return json({ users: result.data });
};
