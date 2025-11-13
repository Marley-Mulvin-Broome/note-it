<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button, Input, Alert } from '$lib/components';

	let username = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let loading = $state(false);
	let error = $state('');

	async function handleRegister() {
		loading = true;
		error = '';

		// Validate passwords match
		if (password !== confirmPassword) {
			error = 'Passwords do not match';
			loading = false;
			return;
		}

		try {
			const response = await fetch('/api/auth/signup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username, password, isAdmin: true })
			});

			const data = await response.json();

			if (response.ok) {
				goto('/dashboard');
			} else {
				error = data.message || 'Registration failed';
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
				Create Admin Account
			</h2>
			<p class="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
				Welcome! Set up your admin account to get started.
			</p>
		</div>
		<div class="mt-8 space-y-6 rounded-xl bg-white p-8 shadow-xl dark:bg-gray-800">
			{#if error}
				<Alert type="error" message={error} />
			{/if}

			<form
				onsubmit={(e) => {
					e.preventDefault();
					handleRegister();
				}}
				class="space-y-4"
			>
				<Input
					id="username"
					label="Username"
					type="text"
					bind:value={username}
					disabled={loading}
					required
					hint="3-32 characters, lowercase letters, numbers, dashes, and underscores only"
				/>

				<Input
					id="password"
					label="Password"
					type="password"
					bind:value={password}
					disabled={loading}
					required
					hint="At least 8 characters with uppercase, lowercase, and numbers"
				/>

				<Input
					id="confirmPassword"
					label="Confirm Password"
					type="password"
					bind:value={confirmPassword}
					disabled={loading}
					required
				/>

				<Button type="submit" disabled={loading} class="w-full">
					{loading ? 'Creating Account...' : 'Create Admin Account'}
				</Button>
			</form>
		</div>
	</div>
</div>
