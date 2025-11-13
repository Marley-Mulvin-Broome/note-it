<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		label?: string;
		error?: string;
		hint?: string;
		value?: string | number;
	}

	let {
		label,
		error,
		hint,
		value = $bindable(),
		id,
		type = 'text',
		required = false,
		disabled = false,
		placeholder,
		class: className = '',
		...rest
	}: Props = $props();

	const inputId = $derived(id || `input-${Math.random().toString(36).substr(2, 9)}`);

	const inputClasses = $derived(
		`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 dark:bg-gray-800 dark:text-white ${
			error
				? 'border-red-300 dark:border-red-600 focus:ring-red-500 focus:border-red-500'
				: 'border-gray-300 dark:border-gray-600 focus:shadow-md'
		} ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-gray-400 dark:hover:border-gray-500'} ${className}`
	);
</script>

{#if label}
	<label for={inputId} class="block text-sm font-medium text-gray-700 dark:text-gray-300">
		{label}
		{#if required}
			<span class="text-red-500">*</span>
		{/if}
	</label>
{/if}

<input
	id={inputId}
	{type}
	bind:value
	{required}
	{disabled}
	{placeholder}
	class={inputClasses}
	{...rest}
/>

{#if hint && !error}
	<p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
		{hint}
	</p>
{/if}

{#if error}
	<p class="mt-1 text-xs text-red-600 dark:text-red-400">
		{error}
	</p>
{/if}
