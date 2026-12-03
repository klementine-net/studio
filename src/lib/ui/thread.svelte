<script lang="ts">
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import Check from 'phosphor-svelte/lib/Check';
	import type { Comment } from '../core/app.js';
	import { ago } from './ago.ts';
	import { clock } from './clock.svelte.ts';
	import { useDesk } from './desk.svelte.js';
	import Hint from './hint.svelte';
	import More from './more.svelte';

	/** A comment with its answers: who said what, a field for the next word, and the key that puts it away. */
	let { comment, onclose }: { comment: Comment; onclose?: () => void } = $props();

	const desk = useDesk();
	let editing = $state<string>();
	const answer = $derived(desk.begun[comment.id] ?? '');
	const said = $derived([
		{ id: '', words: comment.words, by: comment.by, at: comment.at },
		...comment.answers
	]);
	const there = $derived(
		comment.on && desk.studio.screens.some((s) => s.id === comment.on!.screen)
	);
	const gone = $derived(
		comment.on && (!there || (!!comment.on.node && !desk.has(comment.on.screen, comment.on.node)))
	);

	function send() {
		if (answer.trim() && desk.do('answer', comment.id, { words: answer }))
			delete desk.begun[comment.id];
	}
	function reword(id: string, event: Event) {
		const words = (event.currentTarget as HTMLTextAreaElement).value.trim();
		if (editing !== id) return;
		editing = undefined;
		if (words && words !== said.find((s) => s.id === id)?.words)
			desk.do('reword', comment.id, words, id || undefined);
	}
	function resolve() {
		const done = comment.state !== 'resolved';
		if (desk.do('resolve', comment.id, done) && done) onclose?.();
	}
	const enter = (event: KeyboardEvent, does: () => void) => {
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		does();
	};
</script>

<article class="thread" data-state={comment.state}>
	<header>
		<span class="n">{comment.n}</span>
		<span class="about" title={comment.on?.about}>{comment.on?.about ?? 'The whole app'}</span>
		<Hint words={comment.state === 'resolved' ? 'Open it again' : 'It is done'}>
			{#snippet children(props)}
				<button
					{...props}
					class="w-key"
					data-kind="bare"
					data-square
					data-small
					aria-label={comment.state === 'resolved' ? 'Open it again' : 'It is done, put it away'}
					aria-pressed={comment.state === 'resolved'}
					onclick={resolve}
				>
					<Check size={16} weight="bold" />
				</button>
			{/snippet}
		</Hint>
		<More
			label="More about this comment"
			acts={[
				...(comment.by
					? []
					: [{ words: 'Change the words', does: () => setTimeout(() => (editing = '')) }]),
				{ words: 'Remove', gone: true, does: () => desk.removeComment(comment.id) }
			]}
		/>
	</header>
	<ul>
		{#each said as { id, words, by, at } (id)}
			<li>
				<p class="who" data-agent={!!by || undefined}>
					<b>{by ?? 'You'}</b> <time datetime={at}>{ago(at, clock.now)}</time>
				</p>
				{#if editing === id}
					<!-- svelte-ignore a11y_autofocus -->
					<textarea
						class="w-field"
						autofocus
						rows="1"
						aria-label="Your words"
						value={words}
						onblur={(event) => reword(id, event)}
						onkeydown={(event) => {
							if (event.key === 'Escape') {
								event.stopPropagation();
								editing = undefined;
							}
							enter(event, () => reword(id, event));
						}}></textarea>
				{:else}<p class="words">{words}</p>{/if}
			</li>
		{/each}
	</ul>
	{#if gone}<p class="gone">
			{there ? 'What it was about is no longer there.' : 'The screen it was on is no longer there.'}
		</p>{/if}
	{#if comment.state !== 'resolved'}
		<form
			onsubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			<textarea
				class="w-field"
				rows="1"
				aria-label="Your answer"
				placeholder={comment.state === 'answered' ? 'Answer, or mark it as done' : 'Add something'}
				value={answer}
				oninput={(event) => (desk.begun[comment.id] = event.currentTarget.value)}
				onkeydown={(event) => enter(event, send)}></textarea>
			{#if answer.trim()}<button
					class="w-key"
					data-kind="main"
					data-square
					aria-label="Send the answer"
				>
					<ArrowUp size={16} weight="bold" />
				</button>{/if}
		</form>
	{/if}
</article>

<style>
	.thread {
		display: flex;
		flex-direction: column;
		gap: 8px;
		font-size: 13px;
		line-height: 1.5;
	}
	header {
		display: flex;
		align-items: center;
		gap: 2px;
		color: var(--w-faint);
		font-size: 12px;
	}
	.n {
		flex: none;
		min-width: 18px;
		font-weight: 600;
		color: var(--w-ink);
		font-variant-numeric: tabular-nums;
	}
	.about {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	p {
		margin: 0;
	}
	.who time {
		font-size: 12px;
		color: var(--w-faint);
	}
	.who[data-agent] b {
		color: var(--w-agent-ink);
	}
	b {
		font-weight: 600;
	}
	.words {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		text-wrap: pretty;
	}
	.gone {
		font-size: 12px;
		color: var(--w-faint);
	}
	form {
		display: flex;
		align-items: flex-end;
		gap: 6px;
	}
</style>
