<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';

	function goHome() {
		goto('/');
	}
</script>

<main class="flex min-h-screen items-center justify-center bg-gray-50 px-4 dark:bg-gray-900">
	<div class="w-full max-w-2xl">
		<div class="rounded-lg bg-white p-8 shadow-md dark:bg-gray-800">
			<div class="flex items-start gap-6">
				<div class="text-6xl font-extrabold text-gray-900 dark:text-gray-100">
					{page.status ?? 'Error'}
				</div>
				<div class="flex-1">
					<h1 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						Oops — something went wrong
					</h1>
					<p class="mt-2 text-sm text-gray-600 dark:text-gray-300">
						{page.error?.message ?? 'Something went wrong.'}
					</p>

					<div class="mt-6 flex gap-3">
						<button
							onclick={goHome}
							class="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-white shadow-md hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
							>Home</button
						>
						<a
							href="mailto:admin@example.com"
							class="inline-flex items-center rounded-md bg-gray-100 px-4 py-2 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
							>Contact support</a
						>
					</div>
				</div>
			</div>
		</div>
	</div>
</main>
