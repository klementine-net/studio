<script lang="ts">
	import House from 'phosphor-svelte/lib/House';
	import Moon from 'phosphor-svelte/lib/Moon';
	import Sun from 'phosphor-svelte/lib/Sun';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { appearance } from './appearance.svelte.ts';
	import Hint from './hint.svelte';

	/**
	 * The rail, as in Tiles: the wordmark, the places, then what belongs to where you are (`children`, which
	 * scrolls by itself), and at the foot how Studio looks.
	 */
	let { places, children }: { places?: Snippet; children?: Snippet } = $props();
	const dark = $derived(appearance.theme === 'dark');
</script>

<nav class="rail" aria-label="Studio">
	<div class="wordmark">Studio</div>
	<a
		class="r-item"
		href={resolve('/')}
		aria-current={page.url.pathname === resolve('/') ? 'page' : undefined}
	>
		<House size={18} aria-hidden="true" />Home
	</a>
	{@render places?.()}
	<div class="lists">{@render children?.()}</div>
	<div class="foot">
		<Hint words={dark ? 'Studio in light' : 'Studio in dark'} side="top">
			{#snippet children(props)}
				<button
					{...props}
					class="w-key"
					data-kind="bare"
					data-square
					aria-label={dark ? 'Show Studio in light' : 'Show Studio in dark'}
					onclick={() => appearance.toggle()}
				>
					{#if dark}<Sun size={18} aria-hidden="true" />{:else}<Moon
							size={18}
							aria-hidden="true"
						/>{/if}
				</button>
			{/snippet}
		</Hint>
	</div>
</nav>

<style>
	/* 256 px, 40 more than Tiles: a tree of screens needs the room */
	.rail {
		box-sizing: border-box;
		width: 256px;
		height: 100%;
		min-height: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 12px;
		border-right: 1px solid var(--w-edge);
	}
	.wordmark {
		padding: 0 0 12px 10px;
		font: 600 19px/1.5 var(--w-font);
		letter-spacing: -0.04em;
	}
	.lists {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		margin: 6px -12px;
		padding: 0 12px;
		scrollbar-width: thin;
		scrollbar-color: var(--w-edge) transparent;
	}
	.foot {
		display: flex;
		justify-content: flex-end;
	}
	.rail :global(.r-item) {
		box-sizing: border-box;
		width: 100%;
		min-width: 0;
		height: 34px;
		flex: none;
		display: flex;
		align-items: center;
		gap: 11px;
		padding: 0 10px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--w-quiet);
		font: 400 14px/1 var(--w-font);
		text-align: left;
		text-decoration: none;
		cursor: default;
		outline: none;
	}
	/* one of many, in a list */
	.rail :global(.r-item[data-sub]) {
		height: 30px;
		gap: 10px;
		font-size: 13.5px;
	}
	.rail :global(.r-item > svg) {
		flex: none;
	}
	.rail :global(.r-item:hover) {
		color: var(--w-ink);
	}
	.rail :global(.r-item:active) {
		background: var(--w-wash);
	}
	.rail :global(.r-item:is([aria-current], [aria-pressed='true'])) {
		background: var(--w-here);
		color: var(--w-ink);
		font-weight: 600;
	}
	.rail :global(.r-item:focus-visible) {
		outline: 2px solid var(--w-ink);
		outline-offset: -2px;
	}
	.rail :global(.r-item .count) {
		margin-left: auto;
		font: 600 12px/1 var(--w-font);
		font-variant-numeric: tabular-nums;
		color: var(--w-faint);
	}
	.rail :global(.r-item .count[data-yours]) {
		color: var(--w-agent-ink);
	}
	.rail :global(.r-head) {
		display: flex;
		align-items: center;
		gap: 2px;
		height: 28px;
		margin-top: 12px;
		padding: 0 2px 0 10px;
		font-size: 12.5px;
		color: var(--w-faint);
	}
	.rail :global(.r-head > :first-child) {
		flex: 1;
	}
	.rail :global(.r-quiet) {
		margin: 0;
		padding: 2px 10px 6px;
		font-size: 13px;
		line-height: 1.45;
		color: var(--w-faint);
		text-wrap: pretty;
	}
</style>
