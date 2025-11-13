import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { requireSession } from '$lib/server/auth';
import { userService } from '$lib/server/services';
import { toEmptyResponse } from '$lib/server/api-utils';

export const DELETE = async (event: RequestEvent) => {
	const { user: currentUser } = await requireSession(event);

	if (!currentUser) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const userId = event.params.userId;

	if (!userId) {
		return json({ error: 'ValidationError', message: 'User ID is required' }, { status: 400 });
	}

	const result = await userService.deleteUser({ userId: currentUser.id }, userId);

	if (!result.success) {
		return toEmptyResponse(result);
	}

	return json({ success: true });
};
