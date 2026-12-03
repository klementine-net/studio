<script lang="ts">
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Cursor from 'phosphor-svelte/lib/Cursor';
	import Hand from 'phosphor-svelte/lib/Hand';
	import Note from 'phosphor-svelte/lib/NoteBlank';
	import Plus from 'phosphor-svelte/lib/Plus';
	import X from 'phosphor-svelte/lib/X';
	import { title } from '../core/studio.js';
	import { useDesk } from './desk.svelte.js';
	import Hint from './hint.svelte';

	/**
	 * The bar: your few tools, then the field for a comment. What you picked stands in front of what you write;
	 * nothing picked, and it is about the whole app. It waits there for your agent, pinned to the thing.
	 */
	const desk = useDesk();
	const { editor } = desk.studio;
	let words = $state('');

	const TOOLS = [
		{ id: 'select', label: 'Point', key: 'V', Icon: Cursor },
		{ id: 'hand', label: 'Move the table', key: 'H', Icon: Hand },
		{ id: 'note', label: 'Note', key: 'N', Icon: Note },
		{ id: 'arrow', label: 'Arrow', key: 'A', Icon: ArrowUpRight }
	];
	const about = $derived(desk.node ? title(desk.node.node) : desk.pickedScreen?.props.name);

	function send() {
		const said = words.trim();
		if (!said) return;
		const id = desk.comment(said);
		if (!id) return;
		words = '';
		// it is seen where it went: on its thing, or in the list when it is about the whole app
		if (about) desk.thread = id;
		else desk.listing = true;
	}

	function letGo() {
		desk.pick(undefined);
		editor.select([]);
	}
</script>

<div class="foot">
	{#if desk.notice}
		<!-- something could not be done, or was removed: what, and the way back -->
		<div class="notice" role="status">
			<p>{desk.notice.words}</p>
			{#if desk.notice.undo}<button
					class="w-key"
					data-small
					onclick={() => {
						const { undo } = desk.notice!;
						desk.notice = undefined;
						undo?.();
					}}
				>
					Undo
				</button>{/if}
			<button
				class="w-key"
				data-kind="bare"
				data-square
				data-small
				aria-label="Put it away"
				onclick={() => (desk.notice = undefined)}
			>
				<X size={14} />
			</button>
		</div>
	{/if}

	<div class="bar">
		<div class="tools" role="toolbar" aria-label="Your tools">
			{#each TOOLS as { id, label, key, Icon } (id)}
				<Hint words={label} keys={key} side="top">
					{#snippet children(props)}
						<button
							{...props}
							class="w-key"
							data-kind="bare"
							data-square
							aria-label={label}
							aria-pressed={editor.tool === id}
							onclick={() => editor.setTool(id)}
						>
							<Icon size={18} />
						</button>
					{/snippet}
				</Hint>
			{/each}
			<Hint words="From the registry" side="top">
				{#snippet children(props)}
					<button
						{...props}
						class="w-key"
						data-kind="bare"
						data-square
						aria-label="From the registry"
						aria-expanded={!!desk.shelf}
						onclick={() =>
							(desk.shelf = desk.shelf
								? undefined
								: desk.node
									? { at: 'part' }
									: { at: 'job', job: '' })}
					>
						<Plus size={18} />
					</button>
				{/snippet}
			</Hint>
		</div>
		<form
			onsubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			{#if about}<span class="about" title="What it is about">
					<span>{about}</span><button type="button" aria-label="Not about this" onclick={letGo}>
						<X size={10} weight="bold" />
					</button>
				</span>{/if}
			<textarea
				bind:value={words}
				rows="1"
				aria-label={about ? `A comment on ${about}` : 'A comment on the whole app'}
				placeholder={about
					? 'What should be different?'
					: 'Point at something, or comment on the whole'}
				onkeydown={(event) => {
					if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
						event.preventDefault();
						send();
					}
				}}></textarea>
			<button
				class="w-key"
				data-kind="main"
				data-square
				aria-label="Leave the comment"
				disabled={!words.trim()}
			>
				<ArrowUp size={16} weight="bold" />
			</button>
		</form>
	</div>
</div>

<style>
	.foot {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: 14px;
		translate: -50% 0;
		width: min(660px, calc(100% - 32px));
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.bar,
	.notice {
		box-sizing: border-box;
		background: var(--w-top);
		box-shadow: var(--w-float);
	}
	.bar {
		display: flex;
		align-items: flex-end;
		width: 100%;
		padding: 8px;
		border-radius: 16px;
	}
	.tools {
		display: flex;
		gap: 2px;
		padding-right: 8px;
		margin-right: 10px;
		border-right: 1px solid var(--w-line);
	}
	form {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: flex-end;
		gap: 8px;
	}
	textarea {
		flex: 1;
		min-width: 0;
		box-sizing: border-box;
		min-height: 32px;
		max-height: 140px;
		field-sizing: content;
		padding: 5px 0;
		border: 0;
		outline: none;
		resize: none;
		background: none;
		color: inherit;
		font: 400 15px/22px var(--w-font);
	}
	textarea::placeholder {
		color: var(--w-faint);
		opacity: 1;
	}
	.about {
		display: flex;
		align-items: center;
		gap: 4px;
		max-width: 200px;
		height: 26px;
		margin-bottom: 3px;
		padding: 0 4px 0 10px;
		border-radius: 8px;
		box-shadow: inset 0 0 0 1.5px var(--w-ink);
		font-weight: 600;
		flex: none;
	}
	.about > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.about button {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		flex: none;
		padding: 0;
		border: 0;
		border-radius: 5px;
		background: none;
		color: var(--w-quiet);
	}
	.about button:hover {
		background: var(--w-wash);
		color: var(--w-ink);
	}
	.notice {
		display: flex;
		align-items: center;
		gap: 8px;
		max-width: 100%;
		padding: 7px 7px 7px 16px;
		border-radius: 14px;
		transition:
			opacity 200ms var(--w-out),
			translate 200ms var(--w-out);
		@starting-style {
			opacity: 0;
			translate: 0 8px;
		}
	}
	.notice p {
		margin: 0;
		max-width: 480px;
		padding: 3px 0;
		text-wrap: pretty;
	}
	@media (prefers-reduced-motion: reduce) {
		.notice {
			transition-property: opacity;
		}
	}
</style>
