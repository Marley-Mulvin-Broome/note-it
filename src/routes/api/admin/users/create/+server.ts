import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { requireSession } from '$lib/server/auth';
import { userService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';

// Create new user (admin only)
export const POST = async (event: RequestEvent) => {
	const { user: currentUser } = await requireSession(event);

	if (!currentUser) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	let body;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	const { username, password, email, isAdmin } = body;

	const result = await userService.createUser(
		{ userId: currentUser.id },
		{
			username,
			password,
			email: email || null,
			isAdmin: isAdmin === true
		}
	);

	if (!result.success) {
		return toJsonResponse(result);
	}

	const user = result.data;
	return json(
		{ user: { id: user.id, username: user.username, isAdmin: user.isAdmin } },
		{ status: 201 }
	);
};
