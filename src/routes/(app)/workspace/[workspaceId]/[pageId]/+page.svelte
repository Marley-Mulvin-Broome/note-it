<script lang="ts">
	import TipTapEditor from '$lib/components/editor/TipTapEditor.svelte';
	import { currentPage, saveStatus, isDirty } from '$lib/stores/workspace';
	import { page } from '$app/state';
	import { beforeNavigate, invalidate } from '$app/navigation';

	let { data } = $props();

	let editor: TipTapEditor;
	let pageContent = $derived(data.page.content_json);
	let pageTitle = $derived(data.page.title);
	let pageVersion = $derived(data.page.version);
	let saveTimeout: ReturnType<typeof setTimeout>;

	// Sync current page store when data changes
	$effect(() => {
		currentPage.set(data.page);
	});

	function onUpdate(json: Record<string, unknown>) {
		pageContent = json;
		isDirty.set(true);
		saveStatus.set('edited');

		// Debounce autosave
		clearTimeout(saveTimeout);
		saveTimeout = setTimeout(() => {
			savePage();
		}, 4000); // 4 seconds
	}

	async function savePage() {
		if (!$isDirty) return;

		saveStatus.set('saving');

		try {
			const response = await fetch(
				`/api/workspaces/${page.params.workspaceId}/pages/${page.params.pageId}`,
				{
					method: 'PATCH',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify({
						title: pageTitle,
						content_json: pageContent,
						version: pageVersion
					})
				}
			);

			if (!response.ok) {
				const error = await response.json();

				if (response.status === 409) {
					saveStatus.set('failed');
					alert(
						`Conflict: This page was modified by another user. Current version: ${error.current_version}, your version: ${error.your_version}. Please reload the page.`
					);
				} else {
					saveStatus.set('failed');
					console.error('Save failed:', error);
				}
				return;
			}

			const updated = await response.json();
			pageVersion = updated.version;
			isDirty.set(false);
			saveStatus.set('saved');

			await invalidate('page');
		} catch (err) {
			saveStatus.set('failed');
			console.error('Save error:', err);
		}
	}

	beforeNavigate(({ cancel }) => {
		if ($isDirty) {
			const confirmLeave = confirm('You have unsaved changes. Are you sure you want to leave?');
			if (!confirmLeave) {
				cancel();
			}
		}
	});

	// Manual save with Cmd/Ctrl+S
	function handleKeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key === 's') {
			e.preventDefault();
			savePage();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex h-full flex-col bg-white dark:bg-gray-800">
	<!-- Page Header -->
	<div class="border-b border-gray-200 px-8 py-4 dark:border-gray-700">
		<input
			type="text"
			bind:value={pageTitle}
			class="w-full border-none bg-transparent text-3xl font-bold text-gray-900 focus:outline-none dark:text-white"
			placeholder="Untitled"
			onchange={() => {
				isDirty.set(true);
				saveStatus.set('edited');
				clearTimeout(saveTimeout);
				saveTimeout = setTimeout(savePage, 10000);
			}}
		/>
		<div class="mt-2 flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
			<span>
				{#if $saveStatus === 'saving'}
					<span class="text-blue-600 dark:text-blue-400">● Saving...</span>
				{:else if $saveStatus === 'saved'}
					<span class="text-green-600 dark:text-green-400">✓ Saved</span>
				{:else if $saveStatus === 'failed'}
					<button
						type="button"
						onclick={savePage}
						class="text-red-600 hover:underline dark:text-red-400"
					>
						✗ Failed - Click to retry
					</button>
				{:else}
					<span class="text-gray-500 dark:text-gray-400">Edited</span>
				{/if}
			</span>
			<span>Version {pageVersion}</span>
		</div>
	</div>

	<!-- Editor -->
	<div class="flex-1 overflow-y-auto">
		<TipTapEditor bind:this={editor} content={pageContent} {onUpdate} />
	</div>
</div>
