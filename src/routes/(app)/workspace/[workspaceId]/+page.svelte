<script lang="ts">
	import type { PageData } from './$types';
	import { fade, scale } from 'svelte/transition';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();
</script>

<div class="flex h-full items-center justify-center">
	<div class="text-center" in:scale={{ duration: 300, start: 0.9 }}>
		<div class="mb-6">
			<svg
				class="mx-auto h-24 w-24 text-gray-300 dark:text-gray-600"
				fill="none"
				stroke="currentColor"
				viewBox="0 0 24 24"
			>
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					stroke-width="1.5"
					d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
				/>
			</svg>
		</div>
		<h1 class="mb-4 text-2xl font-bold text-gray-800 dark:text-gray-200">
			Welcome to {data.workspace.name}!
		</h1>
		<p class="mb-6 text-gray-600 dark:text-gray-400">This workspace doesn't have any pages yet.</p>
		<p class="text-sm text-gray-500 dark:text-gray-500">
			Create your first page using the sidebar to get started.
		</p>
	</div>
</div>
