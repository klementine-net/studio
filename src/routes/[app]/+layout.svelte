<script lang="ts">
	import ChatCircle from 'phosphor-svelte/lib/ChatCircle';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import ScreenView from '#lib/canvas/screen-view.svelte';
	import Table from '#lib/canvas/table.svelte';
	import Bar from '#lib/ui/bar.svelte';
	import Card from '#lib/ui/card.svelte';
	import Comments from '#lib/ui/comments.svelte';
	import { Desk, provideDesk } from '#lib/ui/desk.svelte.ts';
	import Footer from '#lib/ui/footer.svelte';
	import Pages from '#lib/ui/pages.svelte';
	import Play from '#lib/ui/play.svelte';
	import Rail from '#lib/ui/rail.svelte';
	import Shelf from '#lib/ui/shelf.svelte';
	import Tell from '#lib/ui/tell.svelte';
	import Tree from '#lib/ui/tree.svelte';
	import type { LayoutProps } from './$types';

	/**
	 * An open app: the rail with its context and screens, the table, and the footer. A page of context is an address
	 * of its own and lies over the table, which stays as it was.
	 */
	let { data, children }: LayoutProps = $props();

	// One desk per open app: the layout is made anew for another one.
	// svelte-ignore state_referenced_locally
	const desk = provideDesk(new Desk(data.id, data.file, { screen: ScreenView }));
	const app = $derived(desk.studio.app.get());
	const reading = $derived(!!page.params.page);
	const answered = $derived(desk.comments.filter((c) => c.state === 'answered').length);
	const open = $derived(desk.comments.filter((c) => c.state === 'open').length);

	onMount(() => {
		const stop = desk.connect(data.version);
		const asked = page.url.searchParams.get('screen');
		const all = desk.studio.screens.map((s) => s.id);
		requestAnimationFrame(() => desk.show(asked && all.includes(asked) ? [asked] : all));
		return stop;
	});
</script>

<svelte:head><title>{app.name} · Studio</title></svelte:head>

<div class="window">
	<Rail>
		{#snippet places()}
			<button
				class="r-item"
				aria-pressed={desk.listing}
				onclick={() => (desk.listing = !desk.listing)}
			>
				<ChatCircle size={18} aria-hidden="true" />Comments
				{#if answered || open}<span
						class="count"
						data-yours={answered || undefined}
						title={answered ? `${answered} wait for you` : `${open} for your agent`}
					>
						{answered || open}
					</span>{/if}
			</button>
		{/snippet}
		<input
			class="app w-focus"
			aria-label="The app’s name"
			value={app.name}
			onchange={(event) => {
				const name = event.currentTarget.value.trim();
				if (name) desk.setApp({ name });
				else event.currentTarget.value = app.name;
			}}
			onkeydown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
		/>
		<Pages />
		<Tree />
	</Rail>
	<div class="middle">
		<main>
			<div class="under" inert={reading || undefined}>
				<Table>
					{#if desk.shelf}<Shelf shelf={desk.shelf} />{/if}
					<Card />
					{#if !desk.studio.screens.length && !desk.shelf}
						<!-- empty: nothing on the table, and the two ways to begin -->
						<div class="empty">
							<h1>Nothing on the table yet.</h1>
							{#if data.connected}
								<Tell
									words="Design “{app.name}” in Studio. Ask me what it is for."
									why="Say this to your agent, and watch."
								/>
							{:else}
								<p>Your agent draws here once it is connected: Home shows how.</p>
							{/if}
							<button class="w-key" onclick={() => (desk.shelf = { at: 'frame' })}>
								Begin by hand, with a frame
							</button>
						</div>
					{/if}
					<Bar />
				</Table>
			</div>
			{@render children()}
		</main>
		<Footer />
	</div>
	{#if desk.listing}<Comments />{/if}
</div>
{#if desk.playing}<Play />{/if}

<style>
	.window {
		position: fixed;
		inset: 0;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: minmax(0, 1fr);
		min-width: 1000px;
	}
	.middle {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}
	main {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	.under {
		position: absolute;
		inset: 0;
	}
	.app {
		box-sizing: border-box;
		width: 100%;
		margin-top: 10px;
		padding: 4px 10px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: inherit;
		font: 600 16px/1.4 var(--w-font);
		letter-spacing: -0.01em;
		text-overflow: ellipsis;
		outline: none;
	}
	.empty {
		position: absolute;
		z-index: 1;
		inset: 0 0 80px;
		width: 440px;
		margin: auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		pointer-events: none;
	}
	.empty h1 {
		margin: 0 0 14px;
		font: 600 19px/1.4 var(--w-font);
	}
	.empty p {
		margin: 0 0 14px;
		color: var(--w-quiet);
	}
	.empty :global(:is(.words, button)) {
		pointer-events: auto;
	}
	.empty :global(.tell) {
		margin-bottom: 14px;
		text-align: center;
	}
</style>
