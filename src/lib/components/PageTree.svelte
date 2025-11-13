<script lang="ts">
	import { page } from '$app/state';
	import type { PageNode } from '$lib/types';
	import PageTreeItem from './PageTreeItem.svelte';

	let {
		pages,
		workspaceId,
		onCreateChild,
		onCreateRoot,
		onDelete,
		onRefresh
	}: {
		pages: PageNode[];
		workspaceId: string;
		onCreateChild: (parentId: string) => void;
		onCreateRoot: () => void;
		onDelete: (pageId: string) => Promise<void>;
		onRefresh: () => void;
	} = $props();
</script>

<nav class="space-y-1">
	{#each pages as pageNode (pageNode.id)}
		<PageTreeItem
			{pageNode}
			{workspaceId}
			currentPageId={page.params.pageId}
			level={0}
			{onCreateChild}
			{onDelete}
			{onRefresh}
		/>
	{/each}

	<button
		onclick={onCreateRoot}
		class="group mt-2 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-gray-600 transition-all duration-200 hover:bg-gray-100 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-indigo-400"
	>
		<svg
			class="h-4 w-4 transition-transform duration-200 group-hover:rotate-90"
			fill="none"
			stroke="currentColor"
			viewBox="0 0 24 24"
		>
			<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
		</svg>
		<span>Add Page</span>
	</button>
</nav>
