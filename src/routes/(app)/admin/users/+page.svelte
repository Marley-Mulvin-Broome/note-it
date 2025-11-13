<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { Button, Input, Modal, Alert, Badge } from '$lib/components';

	let { data } = $props();

	let showCreateModal = $state(false);
	let showEditModal = $state(false);
	let showDeleteConfirm = $state(false);
	let selectedUser = $state<{
		id: string;
		username: string;
		email: string | null;
		isAdmin: boolean;
		createdAt: string;
	} | null>(null);

	let newUsername = $state('');
	let newPassword = $state('');
	let newEmail = $state('');
	let newIsAdmin = $state(false);

	let editUsername = $state('');
	let editPassword = $state('');
	let editEmail = $state('');

	let loading = $state(false);
	let error = $state('');

	async function createUser() {
		if (!newUsername.trim() || !newPassword.trim()) return;

		loading = true;
		error = '';

		try {
			const response = await fetch('/api/admin/users/create', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: newUsername,
					password: newPassword,
					email: newEmail || null,
					isAdmin: newIsAdmin
				})
			});

			const result = await response.json();

			if (response.ok) {
				showCreateModal = false;
				newUsername = '';
				newPassword = '';
				newEmail = '';
				newIsAdmin = false;
				await invalidate('/api/admin/users');
			} else {
				error = result.message || 'Failed to create user';
			}
		} catch {
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	async function updateCredentials() {
		if (!selectedUser || !editUsername.trim()) return;

		loading = true;
		error = '';

		try {
			const response = await fetch(`/api/admin/users/${selectedUser.id}/credentials`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					username: editUsername,
					password: editPassword || undefined,
					email: editEmail || null
				})
			});

			const result = await response.json();

			if (response.ok) {
				showEditModal = false;
				selectedUser = null;
				editUsername = '';
				editPassword = '';
				editEmail = '';
				await invalidate('/api/admin/users');
			} else {
				error = result.message || 'Failed to update user';
			}
		} catch {
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	async function deleteUser() {
		if (!selectedUser) return;

		loading = true;
		error = '';

		try {
			const response = await fetch(`/api/admin/users/${selectedUser.id}`, {
				method: 'DELETE'
			});

			const result = await response.json();

			if (response.ok) {
				showDeleteConfirm = false;
				selectedUser = null;
				await invalidate('/api/admin/users');
			} else {
				error = result.message || 'Failed to delete user';
			}
		} catch {
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	function openEditModal(user: {
		id: string;
		username: string;
		email: string | null;
		isAdmin: boolean;
		createdAt: string;
	}) {
		selectedUser = user;
		editUsername = user.username;
		editEmail = user.email || '';
		editPassword = '';
		showEditModal = true;
		error = '';
	}

	function openDeleteConfirm(user: {
		id: string;
		username: string;
		email: string | null;
		isAdmin: boolean;
		createdAt: string;
	}) {
		selectedUser = user;
		showDeleteConfirm = true;
		error = '';
	}

	function formatDate(dateStr: string) {
		return new Date(dateStr).toLocaleDateString();
	}
</script>

<div class="min-h-screen bg-gray-50 dark:bg-gray-900">
	<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
		<div class="mb-6 flex items-center justify-between">
			<div>
				<h1 class="text-3xl font-bold text-gray-900 dark:text-white">User Management</h1>
				<p class="mt-1 text-gray-600 dark:text-gray-400">Manage all system users</p>
			</div>
			<div class="flex space-x-3">
				<Button variant="ghost" onclick={() => (window.location.href = '/dashboard')}>
					Back to Dashboard
				</Button>
				<Button
					onclick={() => {
						showCreateModal = true;
						error = '';
					}}
				>
					Create User
				</Button>
			</div>
		</div>

		{#if error && !showCreateModal && !showEditModal && !showDeleteConfirm}
			<Alert type="error" message={error} class="mb-4" />
		{/if}

		<div class="overflow-hidden rounded-lg bg-white shadow dark:bg-gray-800">
			<table class="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
				<thead class="bg-gray-50 dark:bg-gray-700">
					<tr>
						<th
							class="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300"
						>
							Username
						</th>
						<th
							class="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300"
						>
							Email
						</th>
						<th
							class="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300"
						>
							Role
						</th>
						<th
							class="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300"
						>
							Created
						</th>
						<th
							class="px-6 py-3 text-right text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300"
						>
							Actions
						</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">
					{#each data.users as user (user.id)}
						<tr class="transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-700/50">
							<td class="px-6 py-4 whitespace-nowrap">
								<div class="text-sm font-medium text-gray-900 dark:text-white">
									{user.username}
									{#if user.id === data.user.id}
										<span class="ml-2 text-xs text-gray-500 dark:text-gray-400">(You)</span>
									{/if}
								</div>
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
								{user.email || '-'}
							</td>
							<td class="px-6 py-4 whitespace-nowrap">
								{#if user.isAdmin}
									<Badge text="Admin" variant="primary" />
								{:else}
									<Badge text="User" variant="secondary" />
								{/if}
							</td>
							<td class="px-6 py-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
								{formatDate(user.createdAt)}
							</td>
							<td class="px-6 py-4 text-right text-sm font-medium whitespace-nowrap">
								<button
									onclick={() => openEditModal(user)}
									class="mr-4 text-indigo-600 transition-colors duration-150 hover:text-indigo-900 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300"
								>
									Edit
								</button>
								{#if user.id !== data.user.id}
									<button
										onclick={() => openDeleteConfirm(user)}
										class="text-red-600 transition-colors duration-150 hover:text-red-900 hover:underline dark:text-red-400 dark:hover:text-red-300"
									>
										Delete
									</button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>

<!-- Create User Modal -->
<Modal bind:open={showCreateModal} title="Create New User">
	{#if error}
		<Alert type="error" message={error} class="mb-4" />
	{/if}

	<form
		onsubmit={(e) => {
			e.preventDefault();
			createUser();
		}}
		class="space-y-4"
	>
		<Input
			id="username"
			label="Username"
			type="text"
			bind:value={newUsername}
			disabled={loading}
			required
		/>

		<Input
			id="password"
			label="Password"
			type="password"
			bind:value={newPassword}
			disabled={loading}
			required
		/>

		<Input
			id="email"
			label="Email (optional)"
			type="email"
			bind:value={newEmail}
			disabled={loading}
		/>

		<div class="flex items-center">
			<input
				id="isAdmin"
				type="checkbox"
				bind:checked={newIsAdmin}
				disabled={loading}
				class="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
			/>
			<label for="isAdmin" class="ml-2 block text-sm text-gray-700 dark:text-gray-300">
				Admin privileges
			</label>
		</div>

		<div class="mt-6 flex justify-end space-x-3">
			<Button
				variant="secondary"
				onclick={() => {
					showCreateModal = false;
					newUsername = '';
					newPassword = '';
					newEmail = '';
					newIsAdmin = false;
					error = '';
				}}
				disabled={loading}
			>
				Cancel
			</Button>
			<Button type="submit" disabled={loading || !newUsername.trim() || !newPassword.trim()}>
				{loading ? 'Creating...' : 'Create User'}
			</Button>
		</div>
	</form>
</Modal>

<!-- Edit User Modal -->
<Modal
	bind:open={showEditModal}
	title={selectedUser ? `Edit User: ${selectedUser.username}` : 'Edit User'}
>
	{#if error}
		<Alert type="error" message={error} class="mb-4" />
	{/if}

	<form
		onsubmit={(e) => {
			e.preventDefault();
			updateCredentials();
		}}
		class="space-y-4"
	>
		<Input
			id="edit-username"
			label="Username"
			type="text"
			bind:value={editUsername}
			disabled={loading}
			required
		/>

		<Input
			id="edit-password"
			label="New Password (leave blank to keep current)"
			type="password"
			bind:value={editPassword}
			disabled={loading}
		/>

		<Input
			id="edit-email"
			label="Email (optional)"
			type="email"
			bind:value={editEmail}
			disabled={loading}
		/>

		<div class="mt-6 flex justify-end space-x-3">
			<Button
				variant="secondary"
				onclick={() => {
					showEditModal = false;
					selectedUser = null;
					editUsername = '';
					editPassword = '';
					editEmail = '';
					error = '';
				}}
				disabled={loading}
			>
				Cancel
			</Button>
			<Button type="submit" disabled={loading || !editUsername.trim()}>
				{loading ? 'Updating...' : 'Update User'}
			</Button>
		</div>
	</form>
</Modal>

<!-- Delete Confirmation Modal -->
<Modal bind:open={showDeleteConfirm} title="Delete User">
	{#if error}
		<Alert type="error" message={error} class="mb-4" />
	{/if}

	<p class="mb-6 text-gray-600 dark:text-gray-400">
		Are you sure you want to delete user <strong>{selectedUser?.username}</strong>? This action
		cannot be undone and will remove all associated data.
	</p>

	<div class="flex justify-end space-x-3">
		<Button
			variant="secondary"
			onclick={() => {
				showDeleteConfirm = false;
				selectedUser = null;
				error = '';
			}}
			disabled={loading}
		>
			Cancel
		</Button>
		<Button variant="danger" onclick={deleteUser} disabled={loading}>
			{loading ? 'Deleting...' : 'Delete User'}
		</Button>
	</div>
</Modal>
