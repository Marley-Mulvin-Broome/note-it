import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export const GET = async ({ locals }: RequestEvent) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized', message: 'Not authenticated' }, { status: 401 });
	}

	return json({ user: { id: locals.user.id, username: locals.user.username } }, { status: 200 });
};
