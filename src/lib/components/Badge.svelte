<script lang="ts">
	interface Props {
		variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
		text: string;
		class?: string;
	}

	let { variant = 'primary', text, class: className = '' }: Props = $props();

	const variantClasses = {
		primary: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
		secondary: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
		success: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
		warning: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
		danger: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
		info: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
	};
</script>

<span
	class="inline-flex rounded-full px-2 text-xs leading-5 font-semibold transition-all duration-200 hover:scale-105 {variantClasses[
		variant
	]} {className}"
>
	{text}
</span>
