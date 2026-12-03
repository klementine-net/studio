<script lang="ts">
	import X from 'phosphor-svelte/lib/X';
	import type { Comment } from '../core/app.js';
	import { useDesk } from './desk.svelte.js';
	import { arrive, glide, leave } from './list-motion.ts';
	import Tell from './tell.svelte';
	import Thread from './thread.svelte';

	/**
	 * All comments, beside the table: the answered ones first, since they wait for you, then what your agent has to
	 * do, and folded away what is done. A press on one shows it where it is.
	 */
	const desk = useDesk();
	const all = $derived(desk.comments);
	const by = (state: Comment['state']) => all.filter((c) => c.state === state);
	const PARTS = [
		{ state: 'answered', title: 'Your turn' },
		{ state: 'open', title: 'For your agent' }
	] as const;
</script>

<aside aria-label="Comments">
	<header>
		<h2>Comments</h2>
		<button
			class="w-key"
			data-kind="bare"
			data-square
			aria-label="Close the comments"
			onclick={() => (desk.listing = false)}
		>
			<X size={16} />
		</button>
	</header>
	<div class="inside">
		{#if !all.length}
			<!-- empty: nobody has said anything yet -->
			<p class="quiet">
				Point at something and write below the table what should be different. It stands here and on
				the thing until it is done.
			</p>
		{/if}
		{#each PARTS as { state, title } (state)}
			{@const some = by(state)}
			{#if some.length}
				<section>
					<h3>{title}</h3>
					{#if state === 'open'}<Tell
							words="Do my open comments on “{desk.studio.app.get().name}” in Studio."
							why="Your agent reads them when you tell it."
						/>{/if}
					{#each some as comment (comment.id)}
						<!-- the whole is pressed beside its own keys -->
						<div
							class="one"
							data-here={desk.thread === comment.id || undefined}
							animate:glide
							in:arrive
							out:leave
						>
							<button
								class="show w-focus"
								aria-label="Show comment {comment.n} where it is"
								onclick={() => desk.openThread(comment.id)}
							></button>
							<Thread {comment} />
						</div>
					{/each}
				</section>
			{/if}
		{/each}
		{#if by('resolved').length}
			<details>
				<summary class="w-focus">Done, {by('resolved').length}</summary>
				{#each by('resolved') as comment (comment.id)}
					<div class="one"><Thread {comment} /></div>
				{/each}
			</details>
		{/if}
	</div>
</aside>

<style>
	aside {
		box-sizing: border-box;
		width: 316px;
		height: 100%;
		min-height: 0;
		display: flex;
		flex-direction: column;
		border-left: 1px solid var(--w-edge);
	}
	header {
		display: flex;
		align-items: center;
		height: 48px;
		flex: none;
		padding: 0 8px 0 20px;
	}
	h2 {
		flex: 1;
		margin: 0;
		font: 600 14px/1 var(--w-font);
	}
	h3 {
		margin: 12px 8px 6px;
		font: 400 12.5px/1.4 var(--w-font);
		color: var(--w-faint);
	}
	.inside {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 0 12px 24px;
		scrollbar-width: thin;
		scrollbar-color: var(--w-edge) transparent;
	}
	.quiet {
		margin: 0;
		padding: 0 8px;
		color: var(--w-quiet);
		line-height: 1.5;
		text-wrap: pretty;
	}
	.one {
		position: relative;
		padding: 8px;
		border-radius: 12px;
	}
	.one + .one {
		margin-top: 4px;
	}
	.one:hover {
		background: var(--w-wash);
	}
	.one[data-here] {
		background: var(--w-here);
		box-shadow: 0 0 0 1px var(--w-line);
	}
	.show {
		position: absolute;
		inset: 0;
		border: 0;
		border-radius: 12px;
		background: none;
		outline: none;
	}
	/* the words let the press through; what has an act of its own takes it */
	.one > :global(.thread) {
		position: relative;
		pointer-events: none;
	}
	.one > :global(.thread :is(button, textarea)) {
		pointer-events: auto;
	}
	details {
		margin-top: 20px;
	}
	summary {
		width: fit-content;
		padding: 4px 8px;
		border-radius: 6px;
		color: var(--w-faint);
		cursor: default;
	}
	details .one {
		opacity: 0.75;
	}
</style>
