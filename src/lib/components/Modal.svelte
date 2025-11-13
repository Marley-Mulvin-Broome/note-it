<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	interface Props {
		open?: boolean;
		title?: string;
		onClose?: () => void;
		children: Snippet;
		maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
	}

	let { open = $bindable(false), title, onClose, children, maxWidth = 'md' }: Props = $props();

	const maxWidthClasses = {
		sm: 'max-w-sm',
		md: 'max-w-md',
		lg: 'max-w-lg',
		xl: 'max-w-xl'
	};

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === e.currentTarget) {
			handleClose();
		}
	}

	function handleClose() {
		open = false;
		onClose?.();
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && open) {
			handleClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		transition:fade={{ duration: 200 }}
		class="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black p-4 backdrop-blur-sm"
		onclick={handleBackdropClick}
		role="presentation"
	>
		<div
			transition:scale={{ duration: 200, start: 0.95, opacity: 0, easing: cubicOut }}
			class="rounded-lg bg-white p-6 dark:bg-gray-800 {maxWidthClasses[maxWidth]} w-full shadow-2xl"
		>
			{#if title}
				<div class="mb-4 flex items-center justify-between">
					<h3 class="text-lg font-semibold text-gray-900 dark:text-white">
						{title}
					</h3>
					<button
						onclick={handleClose}
						class="flex h-8 w-8 items-center justify-center rounded-full text-2xl text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-300"
						aria-label="Close modal"
					>
						×
					</button>
				</div>
			{/if}

			<div class="modal-content">
				{@render children()}
			</div>
		</div>
	</div>
{/if}
