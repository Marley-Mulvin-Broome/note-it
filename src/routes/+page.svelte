<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	onMount(async () => {
		// Check if any users exist first
		try {
			const hasUsersResponse = await fetch('/api/auth/has-users');
			const { hasUsers } = await hasUsersResponse.json();

			if (!hasUsers) {
				goto('/register');
				return;
			}
		} catch {
			// If check fails, continue to auth check
		}

		// Check if user is logged in
		try {
			const response = await fetch('/api/auth/me');
			if (response.ok) {
				goto('/dashboard');
			} else {
				goto('/login');
			}
		} catch {
			goto('/login');
		}
	});
</script>

<div class="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
	<div class="text-center">
		<h1 class="mb-4 text-3xl font-bold text-gray-900 dark:text-white">Note It</h1>
		<p class="text-gray-600 dark:text-gray-400">Loading...</p>
	</div>
</div>
