<script lang="ts">
	import CaretLeft from 'phosphor-svelte/lib/CaretLeft';
	import X from 'phosphor-svelte/lib/X';
	import { PARTS } from '../core/parts.js';
	import {
		DEVICES,
		FRAMES,
		JOB_GROUPS,
		jobOf,
		JOBS,
		searched,
		type Way
	} from '../core/registry.js';
	import Part from '../parts/part.svelte';
	import { lookCss, lookOf } from '../core/looks.js';
	import { propsOf } from '../core/parts.js';
	import Choose from './choose.svelte';
	import { useDesk, type Shelf } from './desk.svelte.js';
	import Tell from './tell.svelte';
	import Thumb from './thumb.svelte';

	/**
	 * The shelf: the registry over the table, as what it is for. A job shows its ways with when to
	 * take which; parts stand there living; a press puts one on the table and the shelf goes.
	 */
	let { shelf }: { shelf: Shelf } = $props();

	const desk = useDesk();
	const app = $derived(desk.studio.app.get());
	const undone = $derived(new Set(desk.studio.undone.map((each) => each.id)));
	const job = $derived(shelf.at === 'job' && shelf.job ? jobOf(shelf.job) : undefined);
	let query = $state('');
	let only = $state<'all' | 'undone'>('all');
	const found = $derived(query.trim() ? searched(query, 'job').map((e) => e.id) : undefined);
	const GROUPS = ['Act', 'Choose', 'Write', 'Show', 'Say', 'Rows'] as const;
	const TABS = [
		{ id: 'job', label: 'Screens' },
		{ id: 'frame', label: 'Frames' },
		{ id: 'part', label: 'Parts' }
	];
	const devices = Object.entries(DEVICES).map(([id, { title }]) => ({ id, label: title }));

	const go = (at: string) => (desk.shelf = at === 'job' ? { at, job: '' } : ({ at } as Shelf));
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && (desk.shelf = undefined)} />

{#snippet ways(list: Way[], owner: string)}
	<ul class="ways">
		{#each list as way, i (way.id)}
			{@const drafts = way.devices.includes(desk.device) ? way.screens(desk.device) : []}
			<li>
				<div class="screens">
					{#each drafts.slice(0, desk.device === 'phone' ? 4 : 2) as draft, n (n)}
						<Thumb
							root={draft.root}
							device={desk.device}
							width={desk.device === 'phone' ? 104 : drafts.length > 1 ? 222 : 452}
						/>
					{/each}
				</div>
				<button
					class="w-whole"
					onclick={() => desk.take(`${owner}/${way.id}`)}
					disabled={!drafts.length}
				>
					{way.title}
				</button>
				<p>
					{way.form}.
					{#if i === 0 && list.length > 1}Take this one when nothing speaks for another.{/if}
				</p>
				<dl class="w-small">
					<dt>When</dt>
					<dd>{way.when}</dd>
					<dt>Costs</dt>
					<dd>{way.costs}</dd>
				</dl>
			</li>
		{/each}
	</ul>
{/snippet}

<section class="shelf" aria-label="The registry">
	<header>
		{#if job}
			<button class="w-key" data-kind="bare" onclick={() => go('job')}>
				<CaretLeft size={14} aria-hidden="true" />Screens
			</button>
		{:else}
			<Choose label="Kind" value={shelf.at} options={TABS} onchoose={go} />
		{/if}
		<span class="room"></span>
		{#if job || shelf.at === 'frame'}<Choose
				label="For which window"
				value={desk.device}
				options={devices}
				onchoose={(d) => (desk.device = d as typeof desk.device)}
			/>{/if}
		<button
			class="w-key"
			data-kind="bare"
			data-square
			aria-label="Close"
			onclick={() => (desk.shelf = undefined)}
		>
			<X size={16} />
		</button>
	</header>

	<div class="inside">
		{#if job}
			<h1>{job.title}</h1>
			<p class="w-quiet">{job.covers.replace(/^./, (c) => c.toUpperCase())}.</p>
			{#if job.ways.length}
				{@render ways(job.ways, job.id)}
				<h3>What holds for every way</h3>
				<ul class="rules">
					{#each job.rules as rule (rule)}<li>{rule}</li>{/each}
				</ul>
			{:else}
				<!-- not written yet: somebody has to draw it from the parts -->
				<div class="unwritten">
					<p>The registry has no screens for this yet. Your agent can draw them from the parts.</p>
					<Tell words="Draw “{job.title}” for “{app.name}” in Studio: {job.covers}." />
				</div>
			{/if}
			{#if app.without[job.id]}
				<h3>This app does without it</h3>
				<p>{app.without[job.id]}</p>
				<button class="w-key" onclick={() => desk.setApp({ without: { [job.id]: null } })}>
					It needs it after all
				</button>
			{/if}
		{:else if shelf.at === 'job'}
			<input
				class="w-field"
				type="search"
				aria-label="Search the registry"
				placeholder="Search"
				bind:value={query}
			/>
			<Choose
				label="Which ones"
				value={only}
				options={[
					{ id: 'all', label: 'All' },
					{ id: 'undone', label: 'Not in this app yet' }
				]}
				onchoose={(to) => (only = to as typeof only)}
			/>
			{#each JOB_GROUPS as group (group.id)}
				{@const jobs = JOBS.filter(
					(each) =>
						each.group === group.id &&
						(!found || found.includes(each.id)) &&
						(only === 'all' || undone.has(each.id))
				)}
				{#if jobs.length}
					<h3>{group.title} <span class="w-quiet">{group.note}</span></h3>
					<ul class="jobs">
						{#each jobs as each (each.id)}
							<li>
								<button
									class="w-focus"
									data-state={undone.has(each.id) ? 'undone' : 'there'}
									onclick={() => (desk.shelf = { at: 'job', job: each.id })}
								>
									<b>{each.title}</b><span class="w-quiet w-small">{each.covers}</span>
									<small>
										{each.ways.length
											? `${each.ways.length} ${each.ways.length === 1 ? 'way' : 'ways'}`
											: 'no screens yet'}
									</small>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			{/each}
			{#if found && !found.length}<p class="w-quiet">
					Nothing in the registry has “{query}” in it.
				</p>{/if}
		{:else if shelf.at === 'frame'}
			<p class="w-quiet">How an app stands: start here, then make it yours.</p>
			{@render ways(FRAMES, 'frame')}
			<button
				class="w-key"
				onclick={() => {
					const made = desk.act(() =>
						desk.studio.addScreen({ name: 'New screen', device: desk.device })
					);
					if (made) {
						desk.shelf = undefined;
						desk.show([made.id]);
						desk.pickWhole(made.id);
					}
				}}
			>
				An empty screen
			</button>
		{:else if shelf.at === 'part'}
			<p class="w-quiet">
				{desk.node || desk.pickedScreen
					? 'A press puts it where you point.'
					: 'Point at a place on a screen first, then press one.'}
			</p>
			{#each GROUPS as group (group)}
				<h3>{group}</h3>
				<ul class="parts">
					{#each PARTS.filter((p) => p.group === group) as part (part.id)}
						<li>
							<div class="screen show" inert style={lookCss(lookOf(app.look), app.dark)}>
								<Part id={part.id} props={propsOf(part, part.example ?? {})} />
							</div>
							<button class="w-whole" title={part.line} onclick={() => desk.addPart(part.id)}>
								{part.title}
							</button>
						</li>
					{/each}
				</ul>
			{/each}
		{/if}
	</div>
</section>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.shelf {
		position: absolute;
		z-index: 4;
		top: 12px;
		left: 12px;
		width: 500px;
		max-width: calc(100% - 24px);
		max-height: calc(100% - 96px);
		display: flex;
		flex-direction: column;
		border-radius: 14px;
		background: var(--w-top);
		box-shadow: var(--w-float);
		animation: slides 200ms var(--w-out);
	}
	@keyframes slides {
		from {
			opacity: 0;
			translate: -8px 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shelf {
			animation: none;
		}
	}
	header {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 12px 8px 16px;
	}
	header .w-key:first-child {
		margin-left: -8px;
		padding-left: 4px;
	}
	header :global(.w-segments button) {
		padding: 0 12px;
	}
	.room {
		flex: 1;
	}
	.inside :global(.w-segments) {
		margin-top: 8px;
	}
	.inside {
		overflow-y: auto;
		scrollbar-width: thin;
		padding: 4px 24px 24px;
	}
	h1 {
		margin: 4px 0 0;
		font: 600 19px/1.3 var(--w-font);
		letter-spacing: -0.01em;
	}
	p {
		margin: 4px 0 12px;
		text-wrap: pretty;
	}
	h3 {
		margin: 24px 0 8px;
		font: 600 13px/1.4 var(--w-font);
	}
	h3 span {
		font-weight: 400;
	}
	.ways {
		display: flex;
		flex-direction: column;
		gap: 24px;
		margin: 16px 0;
	}
	.ways li:hover :global(.thumb) {
		box-shadow: 0 0 0 2px var(--w-ink);
	}
	.ways button {
		font-size: 15px;
		font-weight: 600;
	}
	.ways p {
		margin: 2px 0 0;
	}
	.screens {
		display: flex;
		gap: 8px;
		margin-bottom: 8px;
	}
	dl {
		display: grid;
		grid-template-columns: 44px 1fr;
		gap: 2px 8px;
		margin: 6px 0 0;
	}
	dt {
		color: var(--w-quiet);
	}
	dd {
		margin: 0;
		text-wrap: pretty;
	}
	.rules {
		padding-left: 16px;
		list-style: disc;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.unwritten {
		margin: 16px 0;
		padding: 16px;
		border-radius: 10px;
		background: var(--w-wash);
	}
	.jobs button {
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: start;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0 12px;
		padding: 7px 10px !important;
		margin: 0 -10px;
		width: calc(100% + 20px) !important;
		box-sizing: border-box;
		border-radius: 8px;
	}
	.jobs button:hover {
		background: var(--w-wash);
	}
	.jobs b {
		font-weight: 600;
	}
	.jobs button > span {
		grid-row: 2;
		grid-column: 1 / -1;
	}
	.jobs small {
		font-size: 12px;
		color: var(--w-quiet);
	}
	.jobs [data-state='there'] small::before {
		content: 'in this app, ';
	}
	.parts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.parts li:hover .show,
	.parts button {
		margin: 4px 2px 8px;
	}
	.show {
		display: grid;
		place-items: center;
		height: 88px;
		padding: 12px;
		overflow: hidden;
		border-radius: 8px;
		box-shadow: 0 0 0 1px var(--w-line);
		box-sizing: border-box;
		zoom: 0.8;
	}
	.show :global(.p-empty) {
		padding: 0;
		zoom: 0.62;
	}
</style>
