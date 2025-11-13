<script lang="ts">
	import type { Editor } from '@tiptap/core';
	import ToolbarButton from './ToolbarButton.svelte';

	let { editor }: { editor: Editor | null } = $props();

	// Reactive state to track which formats are active
	let activeStates = $state({
		bold: false,
		italic: false,
		strike: false,
		code: false,
		heading1: false,
		heading2: false,
		heading3: false,
		bulletList: false,
		orderedList: false,
		codeBlock: false,
		blockquote: false,
		link: false
	});

	// Update active states when editor changes
	$effect(() => {
		if (!editor) return;

		const updateActiveStates = () => {
			activeStates.bold = editor.isActive('bold');
			activeStates.italic = editor.isActive('italic');
			activeStates.strike = editor.isActive('strike');
			activeStates.code = editor.isActive('code');
			activeStates.heading1 = editor.isActive('heading', { level: 1 });
			activeStates.heading2 = editor.isActive('heading', { level: 2 });
			activeStates.heading3 = editor.isActive('heading', { level: 3 });
			activeStates.bulletList = editor.isActive('bulletList');
			activeStates.orderedList = editor.isActive('orderedList');
			activeStates.codeBlock = editor.isActive('codeBlock');
			activeStates.blockquote = editor.isActive('blockquote');
			activeStates.link = editor.isActive('link');
		};

		// Initial update
		updateActiveStates();

		// Listen to editor updates
		editor.on('transaction', updateActiveStates);
		editor.on('selectionUpdate', updateActiveStates);

		return () => {
			editor.off('transaction', updateActiveStates);
			editor.off('selectionUpdate', updateActiveStates);
		};
	});

	const toggleBold = () => editor?.chain().focus().toggleBold().run();
	const toggleItalic = () => editor?.chain().focus().toggleItalic().run();
	const toggleStrike = () => editor?.chain().focus().toggleStrike().run();
	const toggleCode = () => editor?.chain().focus().toggleCode().run();

	const toggleHeading = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
		editor?.chain().focus().toggleHeading({ level }).run();
	};

	const toggleBulletList = () => editor?.chain().focus().toggleBulletList().run();
	const toggleOrderedList = () => editor?.chain().focus().toggleOrderedList().run();
	const toggleCodeBlock = () => editor?.chain().focus().toggleCodeBlock().run();
	const toggleBlockquote = () => editor?.chain().focus().toggleBlockquote().run();

	const setLink = () => {
		const url = window.prompt('Enter URL:');
		if (url) {
			editor?.chain().focus().setLink({ href: url }).run();
		}
	};

	const unsetLink = () => editor?.chain().focus().unsetLink().run();
</script>

{#if editor}
	<div
		class="flex flex-wrap gap-1 border-b border-gray-200 bg-gray-50 px-4 py-2 dark:border-gray-700 dark:bg-gray-900"
	>
		<!-- Headings -->
		<div class="flex gap-1 border-r border-gray-300 pr-2 dark:border-gray-600">
			<ToolbarButton
				onclick={() => toggleHeading(1)}
				active={activeStates.heading1}
				title="Heading 1"
			>
				H1
			</ToolbarButton>
			<ToolbarButton
				onclick={() => toggleHeading(2)}
				active={activeStates.heading2}
				title="Heading 2"
			>
				H2
			</ToolbarButton>
			<ToolbarButton
				onclick={() => toggleHeading(3)}
				active={activeStates.heading3}
				title="Heading 3"
			>
				H3
			</ToolbarButton>
		</div>

		<!-- Text formatting -->
		<div class="flex gap-1 border-r border-gray-300 pr-2 dark:border-gray-600">
			<ToolbarButton onclick={toggleBold} active={activeStates.bold} title="Bold (Ctrl+B)">
				<strong>B</strong>
			</ToolbarButton>
			<ToolbarButton onclick={toggleItalic} active={activeStates.italic} title="Italic (Ctrl+I)">
				<em>I</em>
			</ToolbarButton>
			<ToolbarButton onclick={toggleStrike} active={activeStates.strike} title="Strikethrough">
				<s>S</s>
			</ToolbarButton>
			<ToolbarButton onclick={toggleCode} active={activeStates.code} title="Inline Code">
				&lt;/&gt;
			</ToolbarButton>
		</div>

		<!-- Lists -->
		<div class="flex gap-1 border-r border-gray-300 pr-2 dark:border-gray-600">
			<ToolbarButton
				onclick={toggleBulletList}
				active={activeStates.bulletList}
				title="Bullet List"
			>
				•
			</ToolbarButton>
			<ToolbarButton
				onclick={toggleOrderedList}
				active={activeStates.orderedList}
				title="Numbered List"
			>
				1.
			</ToolbarButton>
		</div>

		<!-- Blocks -->
		<div class="flex gap-1 border-r border-gray-300 pr-2 dark:border-gray-600">
			<ToolbarButton onclick={toggleCodeBlock} active={activeStates.codeBlock} title="Code Block">
				&#123; &#125;
			</ToolbarButton>
			<ToolbarButton onclick={toggleBlockquote} active={activeStates.blockquote} title="Quote">
				"
			</ToolbarButton>
		</div>

		<!-- Link -->
		<div class="flex gap-1">
			{#if activeStates.link}
				<ToolbarButton onclick={unsetLink} active={true} title="Remove Link">🔗✕</ToolbarButton>
			{:else}
				<ToolbarButton onclick={setLink} title="Add Link">🔗</ToolbarButton>
			{/if}
		</div>
	</div>
{/if}
