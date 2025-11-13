import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, fetch }) => {
	if (!locals.user) {
		redirect(302, '/login');
	}

	// Check if user is admin
	if (!locals.user.isAdmin) {
		redirect(302, '/dashboard');
	}

	// Fetch all users using SvelteKit's fetch
	const response = await fetch('/api/admin/users');
	const { users } = response.ok ? await response.json() : { users: [] };

	return {
		user: locals.user,
		users
	};
};
