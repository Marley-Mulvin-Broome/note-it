import { json } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import * as auth from '$lib/server/auth';
import { checkRateLimit, RateLimits } from '$lib/server/rate-limit';
import { userService } from '$lib/server/services';

export const POST = async ({ request, getClientAddress, cookies }: RequestEvent) => {
	// Rate limiting
	const clientIp = getClientAddress();
	const rateLimitResult = checkRateLimit(`signin:${clientIp}`, RateLimits.auth);

	if (!rateLimitResult.allowed) {
		return json(
			{ error: 'TooManyRequests', message: 'Too many signin attempts. Please try again later.' },
			{
				status: 429,
				headers: { 'Retry-After': String(rateLimitResult.retryAfter) }
			}
		);
	}

	let body;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'ValidationError', message: 'Invalid JSON' }, { status: 400 });
	}

	const { username, password } = body;

	if (typeof username !== 'string' || typeof password !== 'string') {
		return json({ error: 'ValidationError', message: 'Invalid credentials' }, { status: 400 });
	}

	// Authenticate user
	const result = await userService.authenticateUser(username, password);

	if (!result.success) {
		// Return same error to prevent username enumeration
		return json(
			{ error: 'AuthenticationError', message: 'Incorrect username or password' },
			{ status: 400 }
		);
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

	return json({ user: { id: user.id, username: user.username } }, { status: 200 });
};
