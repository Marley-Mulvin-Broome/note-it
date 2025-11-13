<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { currentWorkspace, pageTree, sidebarCollapsed } from '$lib/stores/workspace';
	import PageTree from '$lib/components/PageTree.svelte';
	import CreatePageModal from '$lib/components/CreatePageModal.svelte';
	import { Button } from '$lib/components';

	interface PageNode {
		id: string;
		title: string;
		children: PageNode[];
	}

	let { data, children } = $props();

	$effect(() => {
		currentWorkspace.set(data.workspace);
		pageTree.set(data.pageTree);
	});

	let showCreatePageModal = $state(false);
	let createPageParentId = $state<string | null>(null);
	let createPageParentTitle = $state<string | null>(null);

	async function signOut() {
		await fetch('/api/auth/signout', { method: 'POST' });
		goto('/login');
	}

	function handleCreateChild(parentId: string) {
		const findPage = (pages: PageNode[], id: string): PageNode | null => {
			for (const p of pages) {
				if (p.id === id) return p;
				if (p.children) {
					const found = findPage(p.children, id);
					if (found) return found;
				}
			}
			return null;
		};

		const parent = findPage(data.pageTree, parentId);
		createPageParentId = parentId;
		createPageParentTitle = parent?.title || null;
		showCreatePageModal = true;
	}

	function handleCreateRoot() {
		createPageParentId = null;
		createPageParentTitle = null;
		showCreatePageModal = true;
	}

	async function handleDelete(pageId: string) {
		try {
			const response = await fetch(`/api/workspaces/${data.workspace.id}/pages/${pageId}`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				throw new Error('Failed to delete page');
			}

			await invalidateAll();
		} catch (err) {
			console.error('Delete error:', err);
			alert('Failed to delete page');
		}
	}

	async function handlePageCreated() {
		await invalidateAll();
	}
</script>

<div class="flex h-screen flex-col">
	<!-- Top Header -->
	<header
		class="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3 shadow-sm dark:border-gray-700 dark:bg-gray-800"
	>
		<div class="flex items-center space-x-4">
			<button
				onclick={() => sidebarCollapsed.update((v) => !v)}
				class="rounded p-2 transition-colors duration-200 hover:bg-gray-100 dark:hover:bg-gray-700"
			>
				☰
			</button>
			<a
				href="/dashboard"
				class="text-sm text-gray-600 transition-colors duration-200 hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
			>
				← Dashboard
			</a>
			<h1 class="text-lg font-semibold text-gray-900 dark:text-white">{data.workspace.name}</h1>
		</div>
		<div class="flex items-center space-x-4">
			<a
				href="/workspace/{data.workspace.id}/settings"
				class="text-sm text-gray-600 transition-colors duration-200 hover:text-gray-900 hover:underline dark:text-gray-400 dark:hover:text-white"
			>
				Settings
			</a>
			<span class="text-sm text-gray-600 dark:text-gray-400">{data.user.username}</span>
			<Button variant="ghost" size="sm" onclick={signOut}>Sign Out</Button>
		</div>
	</header>

	<div class="flex flex-1 overflow-hidden">
		<!-- Sidebar -->
		{#if !$sidebarCollapsed}
			<aside
				class="w-64 overflow-y-auto border-r border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800"
			>
				<div class="px-2 py-4">
					<PageTree
						pages={data.pageTree}
						workspaceId={data.workspace.id}
						onCreateChild={handleCreateChild}
						onCreateRoot={handleCreateRoot}
						onDelete={handleDelete}
						onRefresh={handlePageCreated}
					/>
				</div>
			</aside>
		{/if}

		<!-- Main Content -->
		<main class="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
			{@render children()}
		</main>
	</div>

	<!-- Create Page Modal -->
	<CreatePageModal
		bind:show={showCreatePageModal}
		workspaceId={data.workspace.id}
		parentId={createPageParentId}
		parentTitle={createPageParentTitle}
		onSuccess={handlePageCreated}
	/>
</div>
