<script lang="ts">
	import { slide } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	interface Props {
		type?: 'error' | 'warning' | 'info' | 'success';
		message: string;
		dismissible?: boolean;
		onDismiss?: () => void;
		class?: string;
	}

	let {
		type = 'info',
		message,
		dismissible = false,
		onDismiss,
		class: className = ''
	}: Props = $props();

	const typeClasses = {
		error:
			'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800',
		warning:
			'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800',
		info: 'bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800',
		success:
			'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800'
	};

	const icons = {
		error: '❌',
		warning: '⚠️',
		info: 'ℹ️',
		success: '✓'
	};
</script>

<div
	transition:slide={{ duration: 300, easing: cubicOut }}
	class="rounded-md border p-4 {typeClasses[type]} {className}"
>
	<div class="flex {dismissible ? 'justify-between' : ''}">
		<div class="flex items-start">
			<span class="mr-2">{icons[type]}</span>
			<p class="text-sm">{message}</p>
		</div>
		{#if dismissible}
			<button
				onclick={onDismiss}
				class="ml-4 rounded px-2 text-current transition-opacity hover:bg-current/10 hover:opacity-70"
				aria-label="Dismiss alert"
			>
				×
			</button>
		{/if}
	</div>
</div>
