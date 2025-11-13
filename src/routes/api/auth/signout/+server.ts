import type { RequestEvent } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';

export const POST = async ({ locals, cookies }: RequestEvent) => {
	if (!locals.session) {
		return new Response(null, { status: 401 });
	}

	await auth.invalidateSession(locals.session.id);
	cookies.delete(auth.sessionCookieName, { path: '/' });

	return new Response(null, { status: 204 });
};
