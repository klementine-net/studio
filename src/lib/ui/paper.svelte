<script lang="ts">
	import { Editor } from '@tiptap/core';
	import { TableKit } from '@tiptap/extension-table';
	import TaskItem from '@tiptap/extension-task-item';
	import TaskList from '@tiptap/extension-task-list';
	import Placeholder from '@tiptap/extension-placeholder';
	import { Markdown } from '@tiptap/markdown';
	import StarterKit from '@tiptap/starter-kit';
	import Bold from 'phosphor-svelte/lib/TextB';
	import Code from 'phosphor-svelte/lib/Code';
	import Italic from 'phosphor-svelte/lib/TextItalic';
	import ListBullets from 'phosphor-svelte/lib/ListBullets';
	import ListChecks from 'phosphor-svelte/lib/ListChecks';
	import ListNumbers from 'phosphor-svelte/lib/ListNumbers';
	import { onMount } from 'svelte';
	import type { Page } from '../core/app.js';
	import { useDesk } from './desk.svelte.js';
	import Hint from './hint.svelte';

	/**
	 * A page of context, written in place: a paper for the person, Markdown for the agent. It saves itself. What an
	 * agent writes meanwhile appears here, unless the person is just writing; then the person's words stay.
	 */
	let { page }: { page: Page } = $props();

	const desk = useDesk();
	let sheet = $state<HTMLElement>();
	let editor = $state.raw<Editor>();
	let turn = $state(0);
	let saving: ReturnType<typeof setTimeout> | undefined;
	// what the paper shows, as it was last read or sent
	// svelte-ignore state_referenced_locally
	let known = page.text;

	const STYLES = [
		{ id: '0', label: 'Text' },
		{ id: '1', label: 'Heading' },
		{ id: '2', label: 'Smaller heading' },
		{ id: '3', label: 'Smallest heading' }
	];

	function save() {
		if (!saving) return;
		clearTimeout(saving);
		saving = undefined;
		const text = editor!.getMarkdown();
		if (text === known) return;
		known = text;
		desk.do('writePage', { id: page.id, text });
	}

	onMount(() => {
		editor = new Editor({
			element: sheet!,
			extensions: [
				StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
				TaskList,
				TaskItem.configure({ nested: true }),
				TableKit,
				Placeholder.configure({
					placeholder: 'What this app is, for whom, what makes it different, what was decided.'
				}),
				Markdown
			],
			content: known,
			contentType: 'markdown',
			editorProps: { attributes: { 'aria-label': page.title, class: 'paper' } },
			onTransaction: () => turn++,
			onUpdate: () => {
				clearTimeout(saving);
				saving = setTimeout(save, 500);
			},
			onBlur: save
		});
		return () => {
			save();
			editor?.destroy();
		};
	});

	// somebody else wrote: it is shown, unless words of the person's are still on their way
	$effect(() => {
		const { text } = page;
		if (!editor || text === known || saving) return;
		known = text;
		editor.commands.setContent(text, { contentType: 'markdown', emitUpdate: false });
	});

	const on = (name: string, attributes?: object) => {
		void turn;
		return editor?.isActive(name, attributes) ?? false;
	};
	const style = $derived(String([1, 2, 3].find((level) => on('heading', { level })) ?? 0));
	const FORMATS = [
		{
			name: 'bold',
			label: 'Bold',
			keys: 'Ctrl B',
			Icon: Bold,
			does: () => editor!.chain().focus().toggleBold().run()
		},
		{
			name: 'italic',
			label: 'Italic',
			keys: 'Ctrl I',
			Icon: Italic,
			does: () => editor!.chain().focus().toggleItalic().run()
		},
		{
			name: 'code',
			label: 'Code',
			keys: 'Ctrl E',
			Icon: Code,
			does: () => editor!.chain().focus().toggleCode().run()
		},
		{
			name: 'bulletList',
			label: 'List',
			keys: '',
			Icon: ListBullets,
			does: () => editor!.chain().focus().toggleBulletList().run()
		},
		{
			name: 'orderedList',
			label: 'Numbered list',
			keys: '',
			Icon: ListNumbers,
			does: () => editor!.chain().focus().toggleOrderedList().run()
		},
		{
			name: 'taskList',
			label: 'Things to do',
			keys: '',
			Icon: ListChecks,
			does: () => editor!.chain().focus().toggleTaskList().run()
		}
	];

	function rename(event: Event) {
		const title = (event.currentTarget as HTMLInputElement).value.trim();
		if (title && title !== page.title) desk.do('writePage', { id: page.id, title });
	}
</script>

<section class="page" aria-label={page.title}>
	<div class="tools" role="toolbar" aria-label="How it is written">
		<select
			class="w-field"
			aria-label="Kind of paragraph"
			value={style}
			onchange={(event) => {
				const level = Number(event.currentTarget.value);
				const chain = editor!.chain().focus();
				(level ? chain.setHeading({ level: level as 1 | 2 | 3 }) : chain.setParagraph()).run();
			}}
		>
			{#each STYLES as { id, label } (id)}<option value={id}>{label}</option>{/each}
		</select>
		{#each FORMATS as { name, label, keys, Icon, does } (name)}
			<Hint words={label} {keys}>
				{#snippet children(props)}
					<button
						{...props}
						class="w-key"
						data-kind="bare"
						data-square
						aria-label={label}
						aria-pressed={on(name)}
						onclick={does}
					>
						<Icon size={17} />
					</button>
				{/snippet}
			</Hint>
		{/each}
	</div>
	<div class="scroll">
		<input
			class="title"
			aria-label="The page’s title"
			value={page.title}
			onchange={rename}
			onkeydown={(event) => {
				if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
				event.preventDefault();
				editor?.commands.focus('start');
			}}
		/>
		<div bind:this={sheet}></div>
	</div>
</section>

<style>
	.page {
		position: absolute;
		z-index: 4;
		inset: 0;
		display: flex;
		flex-direction: column;
		background: var(--w-ground);
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 2px;
		height: 48px;
		flex: none;
		padding: 0 16px;
	}
	.tools select {
		width: 148px;
		margin-right: 8px;
		background-color: transparent;
		font-weight: 600;
	}
	.scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 28px 32px 30vh;
		scrollbar-width: thin;
		scrollbar-color: var(--w-edge) transparent;
	}
	.scroll > * {
		box-sizing: border-box;
		display: block;
		width: min(100%, 44rem);
		margin: 0 auto;
	}
	.title {
		padding: 0;
		border: 0;
		outline: none;
		background: none;
		color: inherit;
		font: 600 30px/1.25 var(--w-font);
		letter-spacing: -0.02em;
	}
	.page :global(.paper) {
		padding-top: 12px;
		outline: none;
		font: 400 15.5px/1.6 var(--w-font);
		overflow-wrap: break-word;
	}
	.page :global(.paper > * + *) {
		margin-top: 0.75em;
	}
	.page :global(.paper :is(p, h1, h2, h3, ul, ol, pre, blockquote, table)) {
		margin-bottom: 0;
	}
	.page :global(.paper > :first-child) {
		margin-top: 0;
	}
	.page :global(.paper :is(h1, h2, h3)) {
		margin-top: 1.5em;
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}
	.page :global(.paper h1) {
		font-size: 22px;
	}
	.page :global(.paper h2) {
		font-size: 18.5px;
	}
	.page :global(.paper h3) {
		font-size: 16px;
	}
	.page :global(.paper :is(h1, h2, h3) + *) {
		margin-top: 0.35em;
	}
	.page :global(.paper :is(ul, ol)) {
		padding-left: 1.4em;
	}
	.page :global(.paper :is(li, li > div, th, td) > p) {
		margin: 0;
	}
	.page :global(.paper li > p + p) {
		margin-top: 0.5em;
	}
	.page :global(.paper li + li) {
		margin-top: 0.25em;
	}
	.page :global(.paper ul[data-type='taskList']) {
		padding: 0;
		list-style: none;
	}
	.page :global(.paper ul[data-type='taskList'] li) {
		display: flex;
		gap: 10px;
	}
	.page :global(.paper ul[data-type='taskList'] li > div) {
		flex: 1;
		min-width: 0;
	}
	.page :global(.paper ul[data-type='taskList'] li[data-checked='true'] > div) {
		color: var(--w-faint);
	}
	.page :global(.paper input[type='checkbox']) {
		width: 16px;
		height: 16px;
		margin: 0;
		accent-color: var(--w-ink);
		translate: 0 4px;
	}
	.page :global(.paper code) {
		padding: 0.1em 0.35em;
		border-radius: 5px;
		background: var(--w-wash);
		font:
			400 0.88em/1.5 ui-monospace,
			monospace;
	}
	.page :global(.paper pre) {
		padding: 12px 16px;
		border-radius: 12px;
		background: var(--w-wash);
		overflow-x: auto;
	}
	.page :global(.paper pre code) {
		padding: 0;
		background: none;
	}
	.page :global(.paper blockquote) {
		margin-left: 0;
		padding-left: 16px;
		border-left: 2px solid var(--w-edge);
		color: var(--w-quiet);
	}
	.page :global(.paper a) {
		color: inherit;
		text-underline-offset: 3px;
	}
	.page :global(.paper hr) {
		border: 0;
		border-top: 1px solid var(--w-edge);
		margin: 1.6em 0;
	}
	.page :global(.paper table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
	}
	.page :global(.paper :is(th, td)) {
		padding: 6px 12px 6px 0;
		border-bottom: 1px solid var(--w-edge);
		text-align: left;
		vertical-align: top;
	}
	.page :global(.paper th) {
		font-weight: 600;
	}
	.page :global(.paper .is-editor-empty:first-child::before) {
		content: attr(data-placeholder);
		float: left;
		height: 0;
		color: var(--w-faint);
		pointer-events: none;
	}
</style>
