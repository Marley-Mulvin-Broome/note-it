<script lang="ts">
	import { fade, scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';

	let {
		show = $bindable(),
		workspaceId,
		parentId = null,
		parentTitle = null,
		onSuccess
	}: {
		show: boolean;
		workspaceId: string;
		parentId?: string | null;
		parentTitle?: string | null;
		onSuccess: () => void;
	} = $props();

	let title = $state('');
	let loading = $state(false);
	let error = $state('');

	async function handleSubmit(e: Event) {
		e.preventDefault();
		if (!title.trim()) return;

		loading = true;
		error = '';

		try {
			const response = await fetch(`/api/workspaces/${workspaceId}/pages`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					title: title.trim(),
					parent_id: parentId
				})
			});

			if (!response.ok) {
				const data = await response.json();
				error = data.message || 'Failed to create page';
				return;
			}

			// Reset and close
			title = '';
			show = false;
			onSuccess();
		} catch (err) {
			error = 'An error occurred';
			console.error(err);
		} finally {
			loading = false;
		}
	}

	function handleCancel() {
		title = '';
		error = '';
		show = false;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			handleCancel();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if show}
	<div
		transition:fade={{ duration: 200 }}
		class="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black p-4 backdrop-blur-sm"
	>
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			transition:scale={{ duration: 200, start: 0.95, opacity: 0, easing: cubicOut }}
			class="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl dark:bg-gray-800"
			onclick={(e) => e.stopPropagation()}
		>
			<h3 class="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
				Create New Page
				{#if parentTitle}
					<span class="text-sm font-normal text-gray-500 dark:text-gray-400">
						under "{parentTitle}"
					</span>
				{/if}
			</h3>

			<form onsubmit={handleSubmit}>
				<!-- svelte-ignore a11y_autofocus -->
				<input
					type="text"
					bind:value={title}
					placeholder="Page title"
					required
					autofocus
					class="mb-4 w-full rounded-md border border-gray-300 px-3 py-2 transition-all duration-200 focus:ring-2 focus:ring-indigo-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-white"
				/>

				{#if error}
					<div
						class="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400"
					>
						{error}
					</div>
				{/if}

				<div class="flex justify-end space-x-3">
					<button
						type="button"
						onclick={handleCancel}
						disabled={loading}
						class="rounded-md px-4 py-2 text-gray-700 transition-all duration-200 hover:bg-gray-100 hover:shadow-sm disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={!title.trim() || loading}
						class="transform rounded-md bg-indigo-600 px-4 py-2 text-white transition-all duration-200 hover:bg-indigo-700 hover:shadow-lg active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
					>
						{loading ? 'Creating...' : 'Create'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
