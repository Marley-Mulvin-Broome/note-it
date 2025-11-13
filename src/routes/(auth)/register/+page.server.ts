import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch }) => {
	// Check if any users exist
	const response = await fetch('/api/auth/has-users');
	const { hasUsers } = await response.json();

	// If users exist, redirect to login
	if (hasUsers) {
		redirect(302, '/login');
	}

	return {};
};
