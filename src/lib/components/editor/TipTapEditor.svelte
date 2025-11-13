<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { Editor } from '@tiptap/core';
	import StarterKit from '@tiptap/starter-kit';
	import Link from '@tiptap/extension-link';
	import Placeholder from '@tiptap/extension-placeholder';
	import { saveStatus, isDirty, currentPage } from '$lib/stores/workspace';
	import EditorToolbar from './EditorToolbar.svelte';

	interface Props {
		content?: Record<string, unknown>;
		onUpdate?: (json: Record<string, unknown>) => void;
		editable?: boolean;
	}

	let { content = {}, onUpdate = () => {}, editable = true }: Props = $props();

	let editorElement: HTMLDivElement;
	let editor: Editor | null = $state(null);
	let initialContentHash = $state<string>('');

	// Create a hash of the content for comparison
	function hashContent(content: Record<string, unknown>): string {
		return JSON.stringify(content);
	}

	onMount(() => {
		// Store hash of initial content
		initialContentHash = hashContent(content);

		editor = new Editor({
			element: editorElement,
			extensions: [
				StarterKit.configure({
					heading: {
						levels: [1, 2, 3, 4, 5, 6]
					}
				}),
				Link.configure({
					openOnClick: false,
					HTMLAttributes: {
						class:
							'text-indigo-600 dark:text-indigo-400 underline cursor-pointer hover:text-indigo-700 dark:hover:text-indigo-300'
					}
				}),
				Placeholder.configure({
					placeholder: 'Start writing...'
				})
			],
			content,
			editable,
			onUpdate: ({ editor }) => {
				const json = editor.getJSON();
				const currentHash = hashContent(json as Record<string, unknown>);

				// Only trigger save if content actually changed from initial
				if (currentHash === initialContentHash) {
					return;
				}

				isDirty.set(true);
				saveStatus.set('edited');
				onUpdate(json as Record<string, unknown>);
			}
		});
	});

	onDestroy(() => {
		if (editor) {
			editor.destroy();
		}
	});

	// Update editor content when prop changes
	$effect(() => {
		if (editor && content) {
			const currentContent = editor.getJSON();
			if (JSON.stringify(currentContent) !== JSON.stringify(content)) {
				// Update hash when navigating to a new page
				initialContentHash = hashContent(content);
				editor.commands.setContent(content);
			}
		}
	});

	// Update editable state
	$effect(() => {
		if (editor) {
			editor.setEditable(editable);
		}
	});

	// Export methods for parent components
	export function getJSON() {
		return editor?.getJSON() || {};
	}

	export function setJSON(json: Record<string, unknown>) {
		editor?.commands.setContent(json);
	}

	export function focus() {
		editor?.commands.focus();
	}
</script>

<div class="flex h-full flex-col">
	<EditorToolbar {editor} />
	<div
		bind:this={editorElement}
		class="prose dark:prose-invert min-h-[500px] max-w-none flex-1 overflow-y-auto px-8 py-6 focus:outline-none"
	></div>
</div>

<style>
	:global(.ProseMirror) {
		outline: none;
		min-height: 500px;
	}

	:global(.ProseMirror p.is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		color: #adb5bd;
		pointer-events: none;
		height: 0;
	}

	/* Improved styling for different block types */
	:global(.ProseMirror h1) {
		font-size: 2.25rem;
		font-weight: 700;
		margin-top: 1.5rem;
		margin-bottom: 1rem;
		color: rgb(17 24 39);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror h1) {
			color: rgb(243 244 246);
		}
	}

	:global(.ProseMirror h2) {
		font-size: 1.875rem;
		font-weight: 600;
		margin-top: 1.25rem;
		margin-bottom: 0.75rem;
		color: rgb(31 41 55);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror h2) {
			color: rgb(229 231 235);
		}
	}

	:global(.ProseMirror h3) {
		font-size: 1.5rem;
		font-weight: 600;
		margin-top: 1rem;
		margin-bottom: 0.5rem;
		color: rgb(55 65 81);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror h3) {
			color: rgb(209 213 219);
		}
	}

	:global(.ProseMirror p) {
		margin-top: 0.75rem;
		margin-bottom: 0.75rem;
		color: rgb(31 41 55);
		line-height: 1.75;
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror p) {
			color: rgb(229 231 235);
		}
	}

	:global(.ProseMirror ul),
	:global(.ProseMirror ol) {
		padding-left: 1.5rem;
		margin-top: 0.75rem;
		margin-bottom: 0.75rem;
	}

	:global(.ProseMirror li) {
		margin-top: 0.5rem;
		margin-bottom: 0.5rem;
		color: rgb(31 41 55);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror li) {
			color: rgb(229 231 235);
		}
	}

	:global(.ProseMirror ul li) {
		list-style-type: disc;
	}

	:global(.ProseMirror ol li) {
		list-style-type: decimal;
	}

	:global(.ProseMirror blockquote) {
		border-left: 4px solid rgb(209 213 219);
		padding-left: 1rem;
		margin-top: 1rem;
		margin-bottom: 1rem;
		font-style: italic;
		color: rgb(107 114 128);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror blockquote) {
			border-left-color: rgb(75 85 99);
			color: rgb(156 163 175);
		}
	}

	:global(.ProseMirror code) {
		background-color: rgb(243 244 246);
		padding: 0.125rem 0.375rem;
		border-radius: 0.25rem;
		font-family: 'Monaco', 'Courier New', monospace;
		font-size: 0.875em;
		color: rgb(220 38 38);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror code) {
			background-color: rgb(31 41 55);
			color: rgb(248 113 113);
		}
	}

	:global(.ProseMirror pre) {
		background-color: rgb(31 41 55);
		color: rgb(229 231 235);
		padding: 1rem;
		border-radius: 0.5rem;
		overflow-x: auto;
		margin-top: 1rem;
		margin-bottom: 1rem;
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror pre) {
			background-color: rgb(17 24 39);
		}
	}

	:global(.ProseMirror pre code) {
		background-color: transparent;
		padding: 0;
		color: inherit;
		font-size: 0.875rem;
	}

	/* Selection styling */
	:global(.ProseMirror ::selection) {
		background-color: rgb(199 210 254);
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror ::selection) {
			background-color: rgb(67 56 202);
		}
	}

	/* Node selection (when clicking on a node) */
	:global(.ProseMirror .ProseMirror-selectednode) {
		outline: 2px solid rgb(99 102 241);
		outline-offset: 2px;
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror .ProseMirror-selectednode) {
			outline-color: rgb(129 140 248);
		}
	}

	/* Focused node highlight */
	:global(.ProseMirror-focused) {
		outline: none;
	}

	:global(.ProseMirror h1.has-focus),
	:global(.ProseMirror h2.has-focus),
	:global(.ProseMirror h3.has-focus) {
		background-color: rgb(238 242 255);
		border-radius: 0.25rem;
		padding: 0.25rem;
		margin-left: -0.25rem;
		margin-right: -0.25rem;
	}

	@media (prefers-color-scheme: dark) {
		:global(.ProseMirror h1.has-focus),
		:global(.ProseMirror h2.has-focus),
		:global(.ProseMirror h3.has-focus) {
			background-color: rgb(30 27 75);
		}
	}
</style>
