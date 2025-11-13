<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { Button, Input, Alert } from '$lib/components';

	let username = '';
	let password = '';
	let loading = false;
	let error = '';

	onMount(async () => {
		// Check if already logged in
		try {
			const response = await fetch('/api/auth/me');
			if (response.ok) {
				goto('/dashboard');
			}
		} catch {
			// Not logged in, stay on this page
		}
	});

	async function handleSignup() {
		loading = true;
		error = '';

		try {
			const response = await fetch('/api/auth/signup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username, password })
			});

			const data = await response.json();

			if (response.ok) {
				goto('/dashboard');
			} else {
				error = data.message || 'Signup failed';
			}
		} catch {
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	async function handleSignin() {
		loading = true;
		error = '';

		try {
			const response = await fetch('/api/auth/signin', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username, password })
			});

			const data = await response.json();

			if (response.ok) {
				goto('/dashboard');
			} else {
				error = data.message || 'Signin failed';
			}
		} catch {
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}
</script>

<div
	class="flex min-h-screen items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4 dark:from-gray-900 dark:to-gray-800"
>
	<div class="w-full max-w-md space-y-8">
		<div>
			<h2 class="mt-6 text-center text-3xl font-extrabold text-gray-900 dark:text-white">
				Note It
			</h2>
			<p class="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
				Your collaborative note-taking workspace
			</p>
		</div>
		<div class="mt-8 space-y-6 rounded-xl bg-white p-8 shadow-xl dark:bg-gray-800">
			{#if error}
				<Alert type="error" message={error} />
			{/if}

			<div class="space-y-4">
				<Input
					id="username"
					label="Username"
					type="text"
					bind:value={username}
					disabled={loading}
					placeholder="username"
				/>

				<Input
					id="password"
					label="Password"
					type="password"
					bind:value={password}
					disabled={loading}
					placeholder="••••••••"
					hint="Min 8 characters with uppercase, lowercase, and number"
				/>
			</div>

			<div class="flex space-x-3">
				<Button onclick={handleSignin} disabled={loading || !username || !password} class="flex-1">
					{loading ? 'Loading...' : 'Sign In'}
				</Button>

				<Button
					variant="secondary"
					onclick={handleSignup}
					disabled={loading || !username || !password}
					class="flex-1"
				>
					{loading ? 'Loading...' : 'Sign Up'}
				</Button>
			</div>
		</div>
	</div>
</div>
