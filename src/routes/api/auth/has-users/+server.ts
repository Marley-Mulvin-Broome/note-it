import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { userService } from '$lib/server/services';

export const GET: RequestHandler = async () => {
	try {
		const result = await userService.getUserCount();

		if (!result.success) {
			return json({ hasUsers: true }, { status: 500 });
		}

		return json({ hasUsers: result.data > 0 });
	} catch (error) {
		console.error('Error checking for users:', error);
		return json({ hasUsers: true }, { status: 500 });
	}
};
