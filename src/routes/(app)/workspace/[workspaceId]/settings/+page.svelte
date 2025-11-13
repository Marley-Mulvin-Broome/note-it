<script lang="ts">
	import { invalidateAll, goto } from '$app/navigation';
	import { Button, Input, Modal, Alert, Badge } from '$lib/components';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// State for modals
	let showInviteModal = $state(false);
	let showRenameModal = $state(false);
	let showDeleteModal = $state(false);

	// Form states
	let inviteUsername = $state('');
	let inviteError = $state('');
	let inviteLoading = $state(false);

	let newWorkspaceName = $state(data.workspace.name);
	let newWorkspaceDescription = $state(data.workspace.description || '');
	let renameError = $state('');
	let renameLoading = $state(false);

	let deleteConfirmation = $state('');
	let deleteError = $state('');
	let deleteLoading = $state(false);

	// Check if current user is owner
	let isOwner = $derived(data.workspace.ownerId === data.user.id);

	async function handleInviteMember() {
		if (!inviteUsername.trim()) {
			inviteError = 'Username is required';
			return;
		}

		inviteLoading = true;
		inviteError = '';

		try {
			const response = await fetch(`/api/workspaces/${data.workspace.id}/members`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username: inviteUsername.trim() })
			});

			if (!response.ok) {
				const error = await response.json();
				inviteError = error.message || 'Failed to invite user';
				return;
			}

			inviteUsername = '';
			showInviteModal = false;
			await invalidateAll();
		} catch (err) {
			inviteError = 'Failed to invite user';
		} finally {
			inviteLoading = false;
		}
	}

	async function handleRemoveMember(userId: string, username: string) {
		if (!confirm(`Remove ${username} from this workspace?`)) return;

		try {
			const response = await fetch(`/api/workspaces/${data.workspace.id}/members/${userId}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const error = await response.json();
				alert(error.message || 'Failed to remove member');
				return;
			}

			await invalidateAll();
		} catch (err) {
			alert('Failed to remove member');
		}
	}

	async function handleRenameWorkspace() {
		if (!newWorkspaceName.trim()) {
			renameError = 'Workspace name is required';
			return;
		}

		renameLoading = true;
		renameError = '';

		try {
			const response = await fetch(`/api/workspaces/${data.workspace.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: newWorkspaceName.trim(),
					description: newWorkspaceDescription.trim() || null
				})
			});

			if (!response.ok) {
				const error = await response.json();
				renameError = error.message || 'Failed to update workspace';
				return;
			}

			showRenameModal = false;
			await invalidateAll();
		} catch (err) {
			renameError = 'Failed to update workspace';
		} finally {
			renameLoading = false;
		}
	}

	async function handleDeleteWorkspace() {
		if (deleteConfirmation !== data.workspace.name) {
			deleteError = 'Workspace name does not match';
			return;
		}

		deleteLoading = true;
		deleteError = '';

		try {
			const response = await fetch(`/api/workspaces/${data.workspace.id}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const error = await response.json();
				deleteError = error.message || 'Failed to delete workspace';
				return;
			}

			goto('/dashboard');
		} catch (err) {
			deleteError = 'Failed to delete workspace';
		} finally {
			deleteLoading = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl space-y-8 p-6">
	<div>
		<h1 class="text-2xl font-bold text-gray-900 dark:text-white">Workspace Settings</h1>
		<p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
			Manage workspace details and members
		</p>
	</div>

	<!-- Workspace Details Section -->
	<section
		class="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800"
	>
		<div class="mb-4 flex items-center justify-between">
			<h2 class="text-lg font-semibold text-gray-900 dark:text-white">Workspace Details</h2>
			{#if isOwner}
				<Button
					size="sm"
					onclick={() => {
						showRenameModal = true;
					}}
				>
					Edit Details
				</Button>
			{/if}
		</div>

		<div class="space-y-4">
			<div>
				<p class="text-sm font-medium text-gray-700 dark:text-gray-300">Name</p>
				<p class="mt-1 text-gray-900 dark:text-white">{data.workspace.name}</p>
			</div>

			<div>
				<p class="text-sm font-medium text-gray-700 dark:text-gray-300">Description</p>
				<p class="mt-1 text-gray-900 dark:text-white">
					{data.workspace.description || 'No description'}
				</p>
			</div>

			<div>
				<p class="text-sm font-medium text-gray-700 dark:text-gray-300">Owner</p>
				<p class="mt-1 text-gray-900 dark:text-white">{data.workspace.ownerUsername}</p>
			</div>
		</div>
	</section>

	<!-- Members Section -->
	<section
		class="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800"
	>
		<div class="mb-4 flex items-center justify-between">
			<h2 class="text-lg font-semibold text-gray-900 dark:text-white">Members</h2>
			{#if isOwner}
				<Button
					size="sm"
					onclick={() => {
						showInviteModal = true;
					}}
				>
					Invite Member
				</Button>
			{/if}
		</div>

		<div class="space-y-3">
			{#each data.workspace.members as member (member.userId)}
				<div class="flex items-center justify-between rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
					<div class="flex items-center space-x-3">
						<div
							class="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-600 dark:bg-indigo-900 dark:text-indigo-300"
						>
							{member.username.charAt(0).toUpperCase()}
						</div>
						<div>
							<p class="font-medium text-gray-900 dark:text-white">{member.username}</p>
							<div class="mt-1 flex items-center space-x-2">
								<Badge variant={member.role === 'owner' ? 'primary' : 'secondary'}>
									{member.role}
								</Badge>
								{#if member.userId === data.user.id}
									<span class="text-xs text-gray-500 dark:text-gray-400">(You)</span>
								{/if}
							</div>
						</div>
					</div>

					{#if isOwner && member.role !== 'owner' && member.userId !== data.user.id}
						<Button
							variant="danger"
							size="sm"
							onclick={() => handleRemoveMember(member.userId, member.username)}
						>
							Remove
						</Button>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<!-- Danger Zone -->
	{#if isOwner}
		<section
			class="rounded-lg border border-red-200 bg-white p-6 dark:border-red-900 dark:bg-gray-800"
		>
			<h2 class="mb-4 text-lg font-semibold text-red-600 dark:text-red-400">Danger Zone</h2>

			<div class="space-y-4">
				<div
					class="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950"
				>
					<div>
						<h3 class="font-medium text-gray-900 dark:text-white">Delete Workspace</h3>
						<p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
							Permanently delete this workspace and all its pages. This action cannot be undone.
						</p>
					</div>
					<Button
						variant="danger"
						onclick={() => {
							showDeleteModal = true;
						}}
					>
						Delete Workspace
					</Button>
				</div>
			</div>
		</section>
	{/if}
</div>

<!-- Invite Member Modal -->
<Modal bind:open={showInviteModal}>
	<div class="p-6">
		<h2 class="mb-4 text-xl font-bold text-gray-900 dark:text-white">Invite Member</h2>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				handleInviteMember();
			}}
			class="space-y-4"
		>
			{#if inviteError}
				<Alert type="error" dismissible={false}>{inviteError}</Alert>
			{/if}

			<Input
				label="Username"
				bind:value={inviteUsername}
				placeholder="Enter username"
				disabled={inviteLoading}
			/>

			<div class="flex justify-end space-x-3">
				<Button
					variant="ghost"
					onclick={() => {
						showInviteModal = false;
						inviteUsername = '';
						inviteError = '';
					}}
					disabled={inviteLoading}
				>
					Cancel
				</Button>
				<Button type="submit" disabled={inviteLoading}>
					{inviteLoading ? 'Inviting...' : 'Invite'}
				</Button>
			</div>
		</form>
	</div>
</Modal>

<!-- Rename Workspace Modal -->
<Modal bind:open={showRenameModal}>
	<div class="p-6">
		<h2 class="mb-4 text-xl font-bold text-gray-900 dark:text-white">Edit Workspace</h2>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				handleRenameWorkspace();
			}}
			class="space-y-4"
		>
			{#if renameError}
				<Alert type="error" dismissible={false}>{renameError}</Alert>
			{/if}

			<Input
				label="Workspace Name"
				bind:value={newWorkspaceName}
				placeholder="My Workspace"
				disabled={renameLoading}
			/>

			<div>
				<label
					for="description"
					class="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
				>
					Description (optional)
				</label>
				<textarea
					id="description"
					bind:value={newWorkspaceDescription}
					placeholder="What is this workspace for?"
					disabled={renameLoading}
					rows="3"
					class="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:placeholder-gray-500 dark:focus:ring-indigo-400"
				></textarea>
			</div>

			<div class="flex justify-end space-x-3">
				<Button
					variant="ghost"
					onclick={() => {
						showRenameModal = false;
						newWorkspaceName = data.workspace.name;
						newWorkspaceDescription = data.workspace.description || '';
						renameError = '';
					}}
					disabled={renameLoading}
				>
					Cancel
				</Button>
				<Button type="submit" disabled={renameLoading}>
					{renameLoading ? 'Saving...' : 'Save Changes'}
				</Button>
			</div>
		</form>
	</div>
</Modal>

<!-- Delete Workspace Modal -->
<Modal bind:open={showDeleteModal}>
	<div class="p-6">
		<h2 class="mb-4 text-xl font-bold text-red-600 dark:text-red-400">Delete Workspace</h2>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				handleDeleteWorkspace();
			}}
			class="space-y-4"
		>
			{#if deleteError}
				<Alert type="error" dismissible={false}>{deleteError}</Alert>
			{/if}

			<Alert type="warning" dismissible={false}>
				This action cannot be undone. All pages and data will be permanently deleted.
			</Alert>

			<Input
				label="Type '{data.workspace.name}' to confirm"
				bind:value={deleteConfirmation}
				placeholder={data.workspace.name}
				disabled={deleteLoading}
			/>

			<div class="flex justify-end space-x-3">
				<Button
					variant="ghost"
					onclick={() => {
						showDeleteModal = false;
						deleteConfirmation = '';
						deleteError = '';
					}}
					disabled={deleteLoading}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					variant="danger"
					disabled={deleteLoading || deleteConfirmation !== data.workspace.name}
				>
					{deleteLoading ? 'Deleting...' : 'Delete Workspace'}
				</Button>
			</div>
		</form>
	</div>
</Modal>
