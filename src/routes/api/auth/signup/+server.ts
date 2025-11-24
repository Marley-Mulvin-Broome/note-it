import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';
import { checkRateLimit, RateLimits } from '$lib/server/rate-limit';
import { userService } from '$lib/server/services';
import { toJsonResponse } from '$lib/server/api-utils';
import { parseJsonBody } from '$lib/server/middleware';

export const POST = async ({ request, getClientAddress, cookies }: RequestEvent) => {
	// Rate limiting
	const clientIp = getClientAddress();
	const rateLimitResult = checkRateLimit(`signup:${clientIp}`, RateLimits.signup);

	if (!rateLimitResult.allowed) {
		return json(
			{ error: 'TooManyRequests', message: 'Too many signup attempts. Please try again later.' },
			{
				status: 429,
				headers: { 'Retry-After': String(rateLimitResult.retryAfter) }
			}
		);
	}

	const body = await parseJsonBody<{ username: string; password: string; isAdmin?: boolean }>(request);

	const { username, password, isAdmin } = body;

	// Check if trying to create admin user
	let shouldBeAdmin = false;
	if (isAdmin === true) {
		// Only allow admin creation if no users exist
		const countResult = await userService.getUserCount();

		if (countResult.success && countResult.data === 0) {
			shouldBeAdmin = true;
		} else {
			return json(
				{ error: 'Forbidden', message: 'Cannot create admin user when users already exist' },
				{ status: 403 }
			);
		}
	}

	try {
		// Create user - use empty context for signup (no authenticated user yet)
		const result = await userService.createUser(
			{ userId: '' }, // Empty context for unauthenticated signup
			{
				username,
				password,
				isAdmin: shouldBeAdmin
			}
		);

		if (!result.success) {
			return toJsonResponse(result);
		}

		const user = result.data;

		// Create session
		const sessionToken = auth.generateSessionToken();
		const session = await auth.createSession(sessionToken, user.id);
		cookies.set(auth.sessionCookieName, sessionToken, {
			path: '/',
			expires: session.expiresAt,
			httpOnly: true,
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production'
		});

		return json({ user: { id: user.id, username: user.username } }, { status: 201 });
	} catch (e) {
		console.error('Signup error:', e);
		return json(
			{ error: 'InternalError', message: 'An error occurred during signup' },
			{ status: 500 }
		);
	}
};
