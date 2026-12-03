<script lang="ts">
	import Plus from 'phosphor-svelte/lib/Plus';
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Screen from '#lib/canvas/screen.svelte';
	import { lookOf } from '#lib/core/looks.ts';
	import { DEVICES } from '#lib/core/registry.ts';
	import { ago } from '#lib/ui/ago.ts';
	import { clock } from '#lib/ui/clock.svelte.ts';
	import Connect from '#lib/ui/connect.svelte';
	import Face from '#lib/ui/face.svelte';
	import { arrive, glide, leave } from '#lib/ui/list-motion.ts';
	import More from '#lib/ui/more.svelte';
	import Rail from '#lib/ui/rail.svelte';
	import type { PageProps } from './$types';

	/** Home: the apps, a new one, and how your agent comes in. */
	let { data }: PageProps = $props();
	let wrong = $state('');
	let beginning = $state(false);
	/** The app that was just removed: for as long as you are here, one press brings it back. */
	let gone = $state<{ id: string; name: string }>();
	// the same line for as long as Home is open
	// svelte-ignore state_referenced_locally
	const line = data.greeting;

	onMount(() => {
		// what an agent makes meanwhile appears by itself
		const look = setInterval(
			() => document.visibilityState === 'visible' && void invalidateAll(),
			5000
		);
		return () => clearInterval(look);
	});

	async function send(path: string, method: 'POST' | 'DELETE', body?: object) {
		wrong = '';
		const response = await fetch(path, {
			method,
			...(body
				? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
				: {})
		}).catch(() => undefined);
		if (!response?.ok) wrong = 'Studio’s server does not answer. Nothing was changed.';
		return response?.ok ? response : undefined;
	}

	async function begin() {
		if (beginning) return;
		beginning = true;
		const response = await send('/api/apps', 'POST', {});
		if (response) {
			const { id } = (await response.json()) as { id: string };
			await goto(resolve('/[app]', { app: id }));
		}
		beginning = false;
	}
	async function remove(app: { id: string; name: string }) {
		if (await send(`/api/apps/${app.id}`, 'DELETE')) gone = { id: app.id, name: app.name };
		await invalidateAll();
	}
	async function putBack(id: string) {
		if ((await send(`/api/apps/${id}`, 'POST')) && gone?.id === id) gone = undefined;
		await invalidateAll();
	}
</script>

<svelte:head><title>Studio</title></svelte:head>

<div class="window">
	<Rail>
		{#if data.apps.length}
			<div class="r-head"><span id="r-apps">Apps</span></div>
			<ul aria-labelledby="r-apps">
				{#each data.apps as app (app.id)}
					<li>
						<a class="r-item" data-sub href={resolve('/[app]', { app: app.id })}>
							<span>{app.name}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</Rail>
	<main>
		<header>
			<Face />
			<h1>{line}</h1>
		</header>

		{#if !data.agents.length}
			<!-- nobody has come in yet: this is the first thing to do -->
			<section aria-labelledby="h-connect">
				<h2 id="h-connect">Connect your agent</h2>
				<div class="panel">
					<p>It designs here while you watch, comment and change things by hand.</p>
					<Connect />
				</div>
			</section>
		{/if}

		<section aria-labelledby="h-apps">
			<div class="head">
				<h2 id="h-apps">Apps</h2>
				<button class="w-key" data-small aria-busy={beginning} onclick={begin}>
					<Plus size={13} weight="bold" aria-hidden="true" />New app
				</button>
			</div>
			{#if wrong}<p class="wrong" role="alert">{wrong}</p>{/if}
			{#if gone}
				<p class="gone" role="status">
					“{gone.name}” was removed.
					<button class="w-key" data-small onclick={() => putBack(gone!.id)}>Undo</button>
				</p>
			{/if}
			{#if data.apps.length}
				<ul class="apps">
					{#each data.apps as app (app.id)}
						<li animate:glide in:arrive out:leave>
							<a class="w-focus" href={resolve('/[app]', { app: app.id })}>
								<span class="front">
									{#if app.front}
										{@const { w, h } = DEVICES[app.front.device]}
										{@const scale = app.front.device === 'phone' ? 64 / w : 132 / w}
										<span style="width:{w * scale}px;height:{h * scale}px">
											<span style="scale:{scale}">
												<Screen
													root={app.front.root}
													look={lookOf(app.look)}
													dark={app.dark}
													device={app.front.device}
													{w}
													{h}
												/>
											</span>
										</span>
									{/if}
								</span>
								<b>{app.name}</b>
								<small>
									{app.screens}
									{app.screens === 1 ? 'screen' : 'screens'}, {ago(app.changed.at, clock.now)}
								</small>
								{#if app.answered}<small class="yours">
										{app.answered === 1 ? 'One answer waits' : `${app.answered} answers wait`} for you
									</small>{/if}
							</a>
							<More
								label="More about {app.name}"
								acts={[{ words: 'Remove', gone: true, does: () => void remove(app) }]}
							/>
						</li>
					{/each}
				</ul>
			{:else}
				<!-- empty: no app yet -->
				<p class="quiet">The apps you and your agent design stand here.</p>
			{/if}
			{#if data.removed.length}
				<details>
					<summary class="w-focus">Removed, {data.removed.length}</summary>
					<ul>
						{#each data.removed as app (app.id)}
							<li>
								<span>{app.name}</span>
								<button class="w-key" data-small onclick={() => putBack(app.id)}>Put back</button>
							</li>
						{/each}
					</ul>
				</details>
			{/if}
		</section>

		{#if data.agents.length}
			<section aria-labelledby="h-agents">
				<h2 id="h-agents">Agents</h2>
				<ul class="agents">
					{#each data.agents as agent (agent.name)}
						<li><b>{agent.name}</b><small>last here {ago(agent.at, clock.now)}</small></li>
					{/each}
				</ul>
				<details>
					<summary class="w-focus">Connect another one</summary>
					<div class="panel"><Connect /></div>
				</details>
			</section>
		{/if}
	</main>
</div>

<style>
	.window {
		position: fixed;
		inset: 0;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
	}
	main {
		overflow-y: auto;
		padding: 0 32px 64px;
	}
	main > * {
		width: min(100%, 720px);
		margin: 0 auto;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		min-height: 40px;
		padding: 13vh 0 11vh;
	}
	h1 {
		margin: 0;
		font: 600 29px/1.25 var(--w-font);
		letter-spacing: -0.025em;
	}
	section + section {
		margin-top: 44px;
	}
	h2 {
		flex: 1;
		margin: 0 0 10px;
		font: 600 13px/1.6 var(--w-font);
	}
	.head {
		display: flex;
		align-items: center;
		margin-bottom: 10px;
	}
	.head h2 {
		margin: 0;
	}
	.panel {
		padding: 18px 20px;
		border-radius: 16px;
		background: var(--w-here);
		box-shadow: 0 0 0 1px var(--w-line);
	}
	.panel > p {
		margin: 0 0 16px;
		line-height: 1.5;
	}
	.panel :global(.tell p) {
		margin-left: 0;
	}
	.quiet,
	.wrong {
		margin: 0;
		color: var(--w-quiet);
	}
	.wrong {
		margin-bottom: 12px;
		color: var(--w-ink);
		font-weight: 600;
	}
	.gone {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 0 0 12px;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.apps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 20px 16px;
	}
	.apps li {
		position: relative;
		min-width: 0;
	}
	.apps a {
		display: grid;
		gap: 2px;
		border-radius: 16px;
		color: inherit;
		text-decoration: none;
		outline: none;
	}
	.apps b {
		padding: 8px 34px 0 4px;
		font: 600 14px/1.4 var(--w-font);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		padding: 0 4px;
		font-size: 12px;
		line-height: 1.4;
		color: var(--w-faint);
	}
	.yours {
		color: var(--w-agent-ink);
	}
	.apps :global(.w-more) {
		position: absolute;
		right: 0;
		top: 156px;
	}
	/* its first screen, as it is now */
	.front {
		display: flex;
		justify-content: center;
		height: 148px;
		padding-top: 22px;
		box-sizing: border-box;
		border-radius: 16px;
		background: var(--w-table);
		overflow: hidden;
		pointer-events: none;
	}
	.front > span {
		display: block;
		flex: none;
		border-radius: 7px;
		overflow: hidden;
		box-shadow:
			0 0 0 1px var(--w-line),
			0 6px 18px rgb(0 0 0 / 0.08);
		transition: translate 200ms var(--w-out);
	}
	.front > span > span {
		display: block;
		width: max-content;
		transform-origin: 0 0;
	}
	@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
		a:hover .front > span {
			translate: 0 -6px;
		}
	}
	details {
		margin-top: 20px;
	}
	summary {
		width: fit-content;
		padding: 2px 4px;
		border-radius: 4px;
		color: var(--w-faint);
		cursor: default;
	}
	details .panel {
		margin-top: 12px;
	}
	details li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 5px 0 5px 4px;
	}
	details ul {
		margin-top: 6px;
	}
	.agents li {
		display: flex;
		align-items: baseline;
		gap: 4px;
		padding: 3px 0;
	}
	.agents b {
		font-weight: 600;
	}
</style>
