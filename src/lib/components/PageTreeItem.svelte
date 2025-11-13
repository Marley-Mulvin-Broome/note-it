<script lang="ts">
	import type { PageNode } from '$lib/types';
	import PageTreeItem from './PageTreeItem.svelte';

	let {
		pageNode,
		workspaceId,
		currentPageId,
		level,
		onCreateChild,
		onDelete,
		onRefresh
	}: {
		pageNode: PageNode;
		workspaceId: string;
		currentPageId?: string;
		level: number;
		onCreateChild: (parentId: string) => void;
		onDelete: (pageId: string) => Promise<void>;
		onRefresh: () => void;
	} = $props();

	let expanded = $state(true);
	let showContextMenu = $state(false);
	let contextMenuX = $state(0);
	let contextMenuY = $state(0);

	function toggleExpanded() {
		expanded = !expanded;
	}

	function handleContextMenu(e: MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		contextMenuX = e.clientX;
		contextMenuY = e.clientY;
		showContextMenu = true;
	}

	function closeContextMenu() {
		showContextMenu = false;
	}

	async function handleDelete() {
		if (confirm(`Are you sure you want to delete "${pageNode.title}"?`)) {
			await onDelete(pageNode.id);
			closeContextMenu();
			onRefresh();
		}
	}

	function handleCreateChild() {
		onCreateChild(pageNode.id);
		closeContextMenu();
	}

	// Close context menu when clicking outside
	$effect(() => {
		if (showContextMenu) {
			const handleClick = () => closeContextMenu();
			window.addEventListener('click', handleClick);
			return () => window.removeEventListener('click', handleClick);
		}
	});

	const isActive = $derived(currentPageId === pageNode.id);
	const hasChildren = $derived(pageNode.children && pageNode.children.length > 0);
</script>

<svelte:window onclick={closeContextMenu} />

<div class="relative">
	<div class="group flex items-center">
		<!-- Expand/Collapse Button -->
		{#if hasChildren}
			<button
				onclick={toggleExpanded}
				class="shrink-0 rounded p-1 text-gray-500 transition-colors hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-700"
				style="margin-left: {level * 12}px"
				aria-label={expanded ? 'Collapse' : 'Expand'}
			>
				<svg
					class="h-3 w-3 transition-transform duration-200 {expanded ? 'rotate-90' : ''}"
					fill="currentColor"
					viewBox="0 0 20 20"
				>
					<path
						fill-rule="evenodd"
						d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
						clip-rule="evenodd"
					></path>
				</svg>
			</button>
		{:else}
			<div class="w-5" style="margin-left: {level * 12}px"></div>
		{/if}

		<!-- Page Link -->
		<a
			href="/workspace/{workspaceId}/{pageNode.id}"
			oncontextmenu={handleContextMenu}
			class="flex-1 rounded px-2 py-1.5 text-sm text-gray-700 transition-all duration-200 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 {isActive
				? 'border-l-2 border-indigo-600 bg-indigo-100 font-medium text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
				: 'hover:translate-x-0.5'}"
		>
			{pageNode.title}
		</a>

		<!-- Quick Actions (visible on hover) -->
		<div
			class="flex items-center space-x-1 pr-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
		>
			<button
				onclick={handleCreateChild}
				class="rounded p-1 text-gray-500 transition-all duration-200 hover:scale-110 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-gray-600"
				title="Add child page"
			>
				<svg class="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
					<path
						fill-rule="evenodd"
						d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
						clip-rule="evenodd"
					></path>
				</svg>
			</button>
		</div>
	</div>

	<!-- Children -->
	{#if expanded && hasChildren}
		<div class="mt-1">
			{#each pageNode.children as child (child.id)}
				<PageTreeItem
					pageNode={child}
					{workspaceId}
					{currentPageId}
					level={level + 1}
					{onCreateChild}
					{onDelete}
					{onRefresh}
				/>
			{/each}
		</div>
	{/if}

	<!-- Context Menu -->
	{#if showContextMenu}
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="animate-in fade-in zoom-in-95 fixed z-50 min-w-40 rounded-lg border border-gray-200 bg-white py-1 shadow-xl duration-200 dark:border-gray-700 dark:bg-gray-800"
			style="left: {contextMenuX}px; top: {contextMenuY}px"
			onclick={(e) => e.stopPropagation()}
		>
			<button
				onclick={handleCreateChild}
				class="w-full px-4 py-2 text-left text-sm text-gray-700 transition-colors duration-150 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
			>
				Add child page
			</button>
			<button
				onclick={handleDelete}
				class="w-full px-4 py-2 text-left text-sm text-red-600 transition-colors duration-150 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
			>
				Delete page
			</button>
		</div>
	{/if}
</div>
