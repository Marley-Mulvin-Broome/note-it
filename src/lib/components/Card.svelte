<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';

	interface Props extends HTMLAttributes<HTMLAnchorElement | HTMLDivElement> {
		href?: string;
		children: Snippet;
		hoverable?: boolean;
	}

	let { href, children, hoverable = true, class: className = '', ...rest }: Props = $props();

	const baseClasses = 'p-6 bg-white dark:bg-gray-800 rounded-lg shadow-md';
	const hoverClasses = hoverable
		? 'hover:shadow-xl hover:-translate-y-1 transition-all duration-300 transform cursor-pointer'
		: '';
	const classes = $derived(`${baseClasses} ${hoverClasses} ${className}`);
</script>

{#if href}
	<a {href} class="block {classes}" {...rest}>
		{@render children()}
	</a>
{:else}
	<div class={classes} {...rest}>
		{@render children()}
	</div>
{/if}
