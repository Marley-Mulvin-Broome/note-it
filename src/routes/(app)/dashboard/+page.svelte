<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button, Modal, Card, Badge } from '$lib/components';
	import { fade, fly } from 'svelte/transition';

	let { data } = $props();

	let newWorkspaceName = $state('');
	let showCreateModal = $state(false);

	async function signOut() {
		await fetch('/api/auth/signout', { method: 'POST' });
		goto('/login');
	}
</script>

<div class="min-h-screen bg-gray-50 dark:bg-gray-900">
	<!-- Header -->
	<header class="bg-white shadow-md dark:bg-gray-800">
		<div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
			<h1 class="text-2xl font-bold text-gray-900 dark:text-white">Note It</h1>
			<div class="flex items-center space-x-4">
				{#if data.user.isAdmin}
					<a
						href="/admin/users"
						class="rounded px-3 py-1 text-sm font-medium text-purple-600 transition-all duration-200 hover:bg-purple-50 hover:shadow-sm dark:text-purple-400 dark:hover:bg-purple-900/20"
					>
						👤 Admin Panel
					</a>
				{/if}
				<span class="text-sm text-gray-600 dark:text-gray-400">{data.user.username}</span>
				<Button variant="ghost" size="sm" onclick={signOut}>Sign Out</Button>
			</div>
		</div>
	</header>

	<!-- Main Content -->
	<main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
		<div class="mb-6 flex items-center justify-between">
			<h2 class="text-xl font-semibold text-gray-900 dark:text-white">Your Workspaces</h2>
			<Button onclick={() => (showCreateModal = true)}>+ New Workspace</Button>
		</div>

		{#if data.workspaces.length === 0}
			<div class="py-12 text-center">
				<p class="mb-4 text-gray-500 dark:text-gray-400">No workspaces yet</p>
				<Button onclick={() => (showCreateModal = true)}>Create Your First Workspace</Button>
			</div>
		{:else}
			<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
				{#each data.workspaces as workspace, i (workspace.id)}
					<div in:fly={{ y: 20, duration: 300, delay: i * 50 }}>
						<Card href="/workspace/{workspace.id}">
							<h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
								{workspace.name}
							</h3>
							{#if workspace.description}
								<p class="mb-2 text-sm text-gray-600 dark:text-gray-400">
									{workspace.description}
								</p>
							{/if}
							<Badge text={workspace.role === 'owner' ? 'Owner' : 'Member'} variant="secondary" />
						</Card>
					</div>
				{/each}
			</div>
		{/if}
	</main>

	<!-- Create Workspace Modal -->
	<Modal bind:open={showCreateModal} title="Create New Workspace">
		<form method="POST" action="?/createWorkspace">
			<input
				type="text"
				name="name"
				bind:value={newWorkspaceName}
				placeholder="Workspace name"
				required
				class="mb-4 w-full rounded-md border border-gray-300 px-3 py-2 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
			/>
			<div class="flex justify-end space-x-3">
				<Button
					variant="secondary"
					onclick={() => {
						showCreateModal = false;
						newWorkspaceName = '';
					}}
				>
					Cancel
				</Button>
				<Button type="submit" disabled={!newWorkspaceName.trim()}>Create</Button>
			</div>
		</form>
	</Modal>
</div>
