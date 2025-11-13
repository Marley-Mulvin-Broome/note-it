import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { requireSession } from '$lib/server/auth';
import { userService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

export const PATCH = async (event: RequestEvent) => {
	const { user: currentUser } = await requireSession(event);

	if (!currentUser) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	const userId = event.params.userId;

	if (!userId) {
		return json({ error: 'ValidationError', message: 'User ID is required' }, { status: 400 });
	}

	let body;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	const { username, password, email } = body;

	const result = await userService.updateUserCredentials({ userId: currentUser.id }, userId, {
		username,
		password,
		email
	});

	if (!result.success) {
		return toJsonResponse(result);
	}

	const updatedUser = result.data;
	return json({
		user: {
			id: updatedUser.id,
			username: updatedUser.username,
			email: updatedUser.email,
			isAdmin: updatedUser.isAdmin,
			createdAt: updatedUser.createdAt
		}
	});
};
