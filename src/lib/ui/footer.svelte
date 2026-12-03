<script lang="ts">
	import { Popover } from 'bits-ui';
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import Play from 'phosphor-svelte/lib/Play';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as place } from '$app/state';
	import { LOOKS } from '../core/looks.js';
	import { lookCss } from '../core/looks.js';
	import { ago } from './ago.ts';
	import Choose from './choose.svelte';
	import { clock } from './clock.svelte.ts';
	import { useDesk } from './desk.svelte.js';

	/**
	 * The footer, as in Tiles: where you are, what state it is in, and what is done with the whole. The state is
	 * the one thing to know now: that the line is cut, that the agent is at it, or what it did last.
	 */
	const desk = useDesk();
	const { studio } = desk;
	const app = $derived(studio.app.get());
	const page = $derived(app.pages.find((p) => p.id === place.params.page));
	const work = $derived(desk.work);
	const look = $derived(LOOKS.find((l) => l.id === app.look) ?? LOOKS[0]);
	const screens = $derived(studio.screens);
	let changes = $state(false);
</script>

<footer>
	<nav aria-label="Where you are">
		<a href={resolve('/')}>Home</a>
		<CaretRight size={11} aria-hidden="true" />
		{#if page}
			<a href={resolve('/[app]', { app: desk.id })}>{app.name}</a>
			<CaretRight size={11} aria-hidden="true" />
			<b>{page.title}</b>
		{:else}<b>{app.name}</b>{/if}
	</nav>

	<div class="state" role="status">
		{#if desk.line === 'lost'}
			<!-- the server is away: what is done here is kept -->
			<span data-attention>No connection to Studio. What you do is kept here and sent later.</span>
		{:else if page}
			<span>{page.by ? `Written by ${page.by}` : 'Saved'} {ago(page.at, clock.now)}</span>
		{:else if work && !work.taken && work.did.length}
			<Popover.Root bind:open={changes}>
				<Popover.Trigger class="w-key changes" data-kind="bare" data-small>
					{#if work.going}<i class="going"></i>{work.by}: {work.did.at(-1)}
					{:else}Changed by {work.by} {ago(work.at, clock.now)}{/if}
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Content class="w-float f-changes" side="top" sideOffset={8} collisionPadding={8}>
						<h2>What {work.by} {work.going ? 'is doing' : 'did'}</h2>
						<ul>
							{#each work.did.toReversed() as did, i (work.did.length - i)}<li>{did}</li>{/each}
						</ul>
						<div class="acts">
							{#if work.touched.screens.length}<button
									class="w-key"
									onclick={() => {
										changes = false;
										desk.show(work.touched.screens);
									}}
								>
									Show it
								</button>{/if}
							<button
								class="w-key"
								onclick={() => {
									changes = false;
									void desk.takeBack();
								}}
							>
								Take all of it back
							</button>
						</div>
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
		{:else if work?.taken}<span>What {work.by} did was taken back</span>
		{:else if desk.changed}<span>
				Changed{desk.changed.by ? ` by ${desk.changed.by}` : ''}
				{ago(desk.changed.at, clock.now)}
			</span>
		{/if}
	</div>

	{#if !page}
		<div class="end">
			<Popover.Root>
				<Popover.Trigger class="w-key" data-kind="bare" data-small>
					{look.title}<CaretDown size={11} weight="bold" aria-hidden="true" />
				</Popover.Trigger>
				<Popover.Portal>
					<Popover.Content
						class="w-float f-looks"
						side="top"
						align="end"
						sideOffset={8}
						collisionPadding={8}
					>
						<h2>How the app looks</h2>
						{#each LOOKS as each (each.id)}
							<button
								class="look w-focus"
								aria-pressed={each.id === look.id}
								title={each.idea}
								onclick={() => desk.setApp({ look: each.id })}
							>
								<span style="{lookCss(each, app.dark)};color-scheme:{app.dark ? 'dark' : 'light'}">
									<i></i>Aa
								</span>{each.title}
							</button>
						{/each}
						<Choose
							label="Light or dark"
							value={app.dark ? 'dark' : 'light'}
							options={[
								{ id: 'light', label: 'Light' },
								{ id: 'dark', label: 'Dark' }
							]}
							onchoose={(to) => desk.setApp({ dark: to === 'dark' })}
						/>
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
			<button
				class="w-key"
				data-small
				disabled={!screens.length}
				onclick={() =>
					(desk.playing = desk.picked?.screen ?? desk.pickedScreen?.id ?? screens[0]?.id)}
			>
				<Play size={11} weight="fill" aria-hidden="true" />Use it
			</button>
		</div>
	{:else}
		<div class="end">
			<button
				class="w-key"
				data-small
				onclick={() => void goto(resolve('/[app]', { app: desk.id }))}
			>
				Back to the screens
			</button>
		</div>
	{/if}
</footer>

<style>
	footer {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 40px;
		flex: none;
		min-width: 0;
		padding: 0 12px 0 16px;
		border-top: 1px solid var(--w-edge);
		background: var(--w-ground);
		font-size: 13px;
	}
	nav {
		flex: none;
		display: flex;
		align-items: center;
		gap: 7px;
		max-width: 50%;
		min-width: 0;
		color: var(--w-faint);
		white-space: nowrap;
	}
	nav a {
		color: inherit;
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
		border-radius: 4px;
	}
	nav a:hover {
		color: var(--w-ink);
	}
	nav b {
		font-weight: 600;
		color: var(--w-ink);
		overflow: hidden;
		text-overflow: ellipsis;
	}
	nav :global(svg) {
		flex: none;
	}
	.state {
		flex: 1;
		min-width: 0;
		display: flex;
		justify-content: flex-end;
		color: var(--w-faint);
		white-space: nowrap;
	}
	.state > span {
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.state [data-attention] {
		color: var(--w-ink);
		font-weight: 600;
	}
	.state :global(.changes) {
		min-width: 0;
		flex-shrink: 1;
		justify-content: flex-start;
		overflow: hidden;
		text-overflow: ellipsis;
		font-size: 13px;
		color: var(--w-faint);
	}
	.going {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--w-agent);
		animation: beat 1.4s ease-in-out infinite alternate;
	}
	@keyframes beat {
		to {
			opacity: 0.35;
		}
	}
	.end {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	:global(.f-changes) {
		box-sizing: border-box;
		width: 320px;
		padding: 14px 16px;
		font-size: 13px;
		line-height: 1.5;
	}
	:global(.f-changes h2),
	:global(.f-looks h2) {
		margin: 0 0 8px;
		font: 600 13px/1.4 var(--w-font);
	}
	:global(.f-changes ul) {
		max-height: 240px;
		overflow-y: auto;
		margin: 0 -8px 0 0;
		padding: 0 8px 0 0;
		list-style: none;
		color: var(--w-quiet);
		scrollbar-width: thin;
	}
	:global(.f-changes .acts) {
		display: flex;
		gap: 6px;
		margin-top: 12px;
	}
	:global(.f-looks) {
		box-sizing: border-box;
		width: 232px;
		padding: 14px 8px 10px;
		font-size: 13px;
	}
	:global(.f-looks h2) {
		padding: 0 8px;
	}
	:global(.f-looks .w-segments) {
		margin: 8px 8px 2px;
	}
	.look {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 5px 8px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: inherit;
		font: 400 13px/1 var(--w-font);
		text-align: left;
		outline: none;
	}
	.look:hover {
		background: var(--w-wash);
	}
	.look[aria-pressed='true'] {
		background: var(--w-wash);
		font-weight: 600;
	}
	.look span {
		position: relative;
		width: 44px;
		height: 30px;
		display: grid;
		place-items: center;
		border-radius: 7px;
		background: var(--ground);
		color: var(--ink);
		font: 600 13px/1 var(--head, inherit);
		box-shadow: inset 0 0 0 1px var(--w-line);
	}
	.look i {
		position: absolute;
		right: 5px;
		bottom: 5px;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--primary);
	}
	@media (prefers-reduced-motion: reduce) {
		.going {
			animation: none;
		}
	}
</style>
