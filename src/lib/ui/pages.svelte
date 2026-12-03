<script lang="ts">
	import FileText from 'phosphor-svelte/lib/FileText';
	import Plus from 'phosphor-svelte/lib/Plus';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as place } from '$app/state';
	import { useDesk } from './desk.svelte.js';
	import { arrive, glide, leave } from './list-motion.ts';
	import Hint from './hint.svelte';
	import More from './more.svelte';

	/** Context: the pages that say what the app is. The agent reads them first and writes them too. */
	const desk = useDesk();
	const pages = $derived(desk.studio.app.get().pages);
	const open = $derived(place.params.page);
	const at = (id: string) => resolve('/[app]/context/[page]', { app: desk.id, page: id });

	async function begin() {
		const id = 'p' + Math.random().toString(36).slice(2, 9);
		// the first page of an app is nearly always this one
		const title = pages.length ? 'Untitled' : 'Readme';
		if (desk.do('writePage', { id, title, text: '' })) await goto(at(id));
	}
	async function remove(id: string) {
		if (open === id) await goto(resolve('/[app]', { app: desk.id }));
		desk.removePage(id);
	}
</script>

<div class="r-head">
	<span id="r-context">Context</span>
	<Hint words="New page" side="right">
		{#snippet children(props)}
			<button
				{...props}
				class="w-key"
				data-kind="bare"
				data-square
				data-small
				aria-label="New page"
				onclick={begin}
			>
				<Plus size={14} />
			</button>
		{/snippet}
	</Hint>
</div>
{#if pages.length}
	<ul aria-labelledby="r-context">
		{#each pages as page (page.id)}
			<li animate:glide in:arrive out:leave>
				<a
					class="r-item"
					data-sub
					href={at(page.id)}
					aria-current={open === page.id ? 'page' : undefined}
				>
					<FileText size={16} aria-hidden="true" /><span>{page.title}</span>
				</a>
				<More
					label="More about {page.title}"
					acts={[{ words: 'Remove', gone: true, does: () => void remove(page.id) }]}
				/>
			</li>
		{/each}
	</ul>
{:else}
	<!-- empty: no page yet -->
	<p class="r-quiet">
		What your agent has to know: what the app is, for whom, what was decided.
		<button class="w-focus" onclick={begin}>Write a Readme</button>
	</p>
{/if}

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
	}
	li :global(.r-item[data-sub]) {
		padding-right: 32px;
	}
	span {
		min-width: 0;
		line-height: 1.4;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	li :global(.w-more) {
		position: absolute;
		top: 2px;
		right: 2px;
		opacity: 0;
	}
	li:is(:hover, :focus-within) :global(.w-more),
	li :global(.w-more[data-state='open']) {
		opacity: 1;
	}
	p button {
		display: block;
		margin-top: 4px;
		padding: 0;
		border: 0;
		border-radius: 4px;
		background: none;
		color: var(--w-ink);
		font: 600 13px/1.5 var(--w-font);
		outline: none;
	}
</style>
