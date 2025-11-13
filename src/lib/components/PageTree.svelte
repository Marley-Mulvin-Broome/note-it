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

	let dragState = $state<{
		draggedPageId: string | null;
		draggedParentId: string | null;
	}>({
		draggedPageId: null,
		draggedParentId: null
	});

	function handleDragStart(pageId: string, parentId: string | null) {
		dragState = { draggedPageId: pageId, draggedParentId: parentId };
	}

	async function handleDrop(targetPageId: string, targetParentId: string | null, position: 'before' | 'after') {
		if (!dragState.draggedPageId) return;
		
		// Can only reorder within same parent
		if (dragState.draggedParentId !== targetParentId) {
			dragState = { draggedPageId: null, draggedParentId: null };
			return;
		}

		// Find siblings
		const findSiblings = (nodes: PageNode[], parentId: string | null): PageNode[] => {
			if (parentId === null) return nodes;
			
			for (const node of nodes) {
				if (node.id === parentId) return node.children;
				if (node.children) {
					const found = findSiblings(node.children, parentId);
					if (found.length > 0) return found;
				}
			}
			return [];
		};

		const siblings = findSiblings(pages, targetParentId);
		const draggedIndex = siblings.findIndex((p) => p.id === dragState.draggedPageId);
		const dropIndex = siblings.findIndex((p) => p.id === targetPageId);

		if (draggedIndex === -1 || dropIndex === -1 || draggedIndex === dropIndex) {
			dragState = { draggedPageId: null, draggedParentId: null };
			return;
		}

		// Calculate new order
		const reordered = [...siblings];
		const [removed] = reordered.splice(draggedIndex, 1);
		const insertIndex = position === 'before' ? dropIndex : dropIndex + 1;
		reordered.splice(draggedIndex < dropIndex ? insertIndex - 1 : insertIndex, 0, removed);

		// Create updates
		const updates = reordered.map((page, index) => ({
			pageId: page.id,
			order: index
		}));

		try {
			const response = await fetch(`/api/workspaces/${workspaceId}/pages/reorder`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ updates })
			});

			if (!response.ok) throw new Error('Failed to reorder pages');
			onRefresh();
		} catch (err) {
			console.error('Reorder error:', err);
		} finally {
			dragState = { draggedPageId: null, draggedParentId: null };
		}
	}

	function handleDragEnd() {
		dragState = { draggedPageId: null, draggedParentId: null };
	}
</script>

<nav class="space-y-1">
	{#each pages as pageNode (pageNode.id)}
		<PageTreeItem
			{pageNode}
			{workspaceId}
			currentPageId={page.params.pageId}
			level={0}
			parentId={null}
			{onCreateChild}
			{onDelete}
			{onRefresh}
			isDragging={dragState.draggedPageId === pageNode.id}
			{handleDragStart}
			{handleDrop}
			{handleDragEnd}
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
