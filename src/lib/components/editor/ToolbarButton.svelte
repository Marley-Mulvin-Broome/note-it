<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		onclick: () => void;
		active?: boolean;
		title?: string;
		children: Snippet;
	}

	let { onclick, active = false, title, children }: Props = $props();
</script>

<button type="button" {onclick} class="toolbar-btn" class:active {title}>
	{@render children()}
</button>

<style>
	.toolbar-btn {
		padding: 0.375rem 0.75rem;
		border-radius: 0.25rem;
		font-weight: 500;
		font-size: 0.875rem;
		color: rgb(55 65 81);
		transition: all 150ms;
	}

	.toolbar-btn:hover {
		background-color: rgb(229 231 235);
	}

	.toolbar-btn:focus {
		outline: none;
		ring: 2px solid rgb(99 102 241);
	}

	.toolbar-btn.active {
		background-color: rgb(224 231 255);
		color: rgb(67 56 202);
	}

	:global(.dark) .toolbar-btn {
		color: rgb(209 213 219);
	}

	:global(.dark) .toolbar-btn:hover {
		background-color: rgb(55 65 81);
	}

	:global(.dark) .toolbar-btn.active {
		background-color: rgb(49 46 129);
		color: rgb(165 180 252);
	}
</style>
