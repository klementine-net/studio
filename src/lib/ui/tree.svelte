<script lang="ts">
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import Desktop from 'phosphor-svelte/lib/Desktop';
	import DeviceMobile from 'phosphor-svelte/lib/DeviceMobile';
	import MagnifyingGlass from 'phosphor-svelte/lib/MagnifyingGlass';
	import Plus from 'phosphor-svelte/lib/Plus';
	import X from 'phosphor-svelte/lib/X';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteSet } from 'svelte/reactivity';
	import { isIn, stepsOf } from '../core/app.js';
	import { useDesk } from './desk.svelte.js';
	import Hint from './hint.svelte';
	import More from './more.svelte';

	/**
	 * The screens by their groups, as a tree that says the same as the table. The agent or the person names the
	 * groups; a screen is dragged to another place, a group is renamed where it stands. A filter leaves only what
	 * is looked for, here and on the table.
	 */
	const desk = useDesk();
	const { studio } = desk;
	const screens = $derived(studio.screens);
	const left = $derived(desk.left);
	const shown = $derived(left ? screens.filter((s) => left.has(s.id)) : screens);
	const reading = $derived(!!page.params.page);
	const picked = $derived(reading ? undefined : (desk.picked?.screen ?? desk.pickedScreen?.id));
	const both = $derived(new Set(screens.map((s) => s.props.device)).size > 1);
	const open = $derived(
		Map.groupBy(
			desk.comments.filter((c) => c.state !== 'resolved' && c.on),
			(c) => c.on!.screen
		)
	);

	// Few screens stand open. Many begin folded, so the groups can be read first.
	const folded = new SvelteSet<string>();
	// svelte-ignore state_referenced_locally
	if (screens.length > 24)
		for (const g of studio.groups) for (const step of stepsOf(g)) folded.add(step);

	interface Line {
		group?: string;
		depth: number;
		screen?: (typeof screens)[number];
	}
	const lines = $derived.by(() => {
		const all: Line[] = shown.filter((s) => !s.props.group).map((screen) => ({ depth: 0, screen }));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made anew with every change
		const said = new Set<string>();
		for (const group of studio.groups) {
			const inside = shown.filter((s) => s.props.group === group);
			if (!inside.length) continue;
			const steps = stepsOf(group);
			steps.forEach((step, depth) => {
				if (said.has(step)) return;
				said.add(step);
				if (left || steps.slice(0, depth).every((s) => !folded.has(s)))
					all.push({ group: step, depth });
			});
			if (left || steps.every((s) => !folded.has(s)))
				all.push(...inside.map((screen) => ({ depth: steps.length, screen })));
		}
		return all;
	});
	const inGroup = (group: string) => shown.filter((s) => isIn(s.props.group, group));

	// What is picked on the table is found here: its group opens, its row comes into view.
	let list = $state<HTMLElement>();
	$effect(() => {
		const screen = screens.find((s) => s.id === picked);
		if (!screen) return;
		for (const step of screen.props.group ? stepsOf(screen.props.group) : []) folded.delete(step);
		void tick().then(() =>
			list?.querySelector(`[data-screen="${screen.id}"]`)?.scrollIntoView({ block: 'nearest' })
		);
	});

	async function show(id: string) {
		if (reading) await goto(resolve('/[app]', { app: desk.id }));
		desk.show([id]);
		desk.pickWhole(id);
	}

	/* Other names */

	let naming = $state<string>();
	function rename(group: string, event: Event) {
		const said = (event.currentTarget as HTMLInputElement).value.trim();
		if (naming !== group) return;
		naming = undefined;
		const outer = group.split(' / ').slice(0, -1);
		if (said && said !== group.split(' / ').at(-1))
			desk.act(() => studio.renameGroup(group, [...outer, said.replaceAll('/', '-')].join(' / ')));
	}

	/* Dragging a screen to another place */

	let dragged = $state<string>();
	let over = $state<{ key: string; after: boolean }>();
	const keyOf = (line: Line) => line.screen?.id ?? `group ${line.group}`;

	function dragover(event: DragEvent, line: Line) {
		if (!dragged) return;
		event.preventDefault();
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const after = !!line.group || event.clientY > box.top + box.height / 2;
		if (over?.key !== keyOf(line) || over.after !== after) over = { key: keyOf(line), after };
	}

	function drop(event: DragEvent, line: Line) {
		event.preventDefault();
		const id = dragged;
		const at = over;
		dragged = over = undefined;
		if (!id || !at || line.screen?.id === id) return;
		const group = line.group ?? line.screen?.props.group;
		const there = screens.filter((s) => s.props.group === group && s.id !== id).map((s) => s.id);
		const index = line.screen ? there.indexOf(line.screen.id) + Number(at.after) : 0;
		desk.act(() => studio.arrange([{ group, screens: there.toSpliced(index, 0, id) }]));
	}
</script>

<div class="r-head">
	<span id="r-screens">Screens</span>
	<Hint words="Add screens from the registry" side="right">
		{#snippet children(props)}
			<button
				{...props}
				class="w-key"
				data-kind="bare"
				data-square
				data-small
				aria-label="Add screens"
				onclick={() => (desk.shelf = { at: 'job', job: '' })}
			>
				<Plus size={14} />
			</button>
		{/snippet}
	</Hint>
</div>
{#if screens.length > 8 || desk.filter}
	<label class="filter">
		<MagnifyingGlass size={14} aria-hidden="true" />
		<input
			aria-label="Only screens with these words"
			placeholder="Filter"
			bind:value={desk.filter}
			oninput={() => {
				// what is picked and no longer looked for is let go
				if (!picked || desk.left?.has(picked) !== false) return;
				desk.pick(undefined);
				studio.editor.select([]);
			}}
			onkeydown={(event) => event.key === 'Escape' && (desk.filter = '')}
		/>
		{#if desk.filter}
			<button
				class="w-key"
				data-kind="bare"
				data-square
				data-small
				aria-label="Show all screens"
				onclick={() => (desk.filter = '')}
			>
				<X size={12} />
			</button>
		{/if}
	</label>
{/if}
{#if !screens.length}
	<!-- empty: none yet -->
	<p class="r-quiet">They stand here by group as soon as there are some.</p>
{:else if !shown.length}
	<!-- no-results: the filter leaves none -->
	<p class="r-quiet">No screen has “{desk.filter.trim()}” in its name or its group.</p>
{:else}
	<ul aria-labelledby="r-screens" bind:this={list}>
		{#each lines as line (keyOf(line))}
			{@const { screen, group, depth } = line}
			<li
				style="--depth:{depth}"
				data-over={(over?.key === keyOf(line) && (over.after ? 'after' : 'before')) || undefined}
				data-into={(over?.key === keyOf(line) && !!group) || undefined}
				ondragover={(event) => dragover(event, line)}
				ondragleave={() => over?.key === keyOf(line) && (over = undefined)}
				ondrop={(event) => drop(event, line)}
			>
				{#if screen}
					<button
						class="r-item row"
						data-sub
						data-screen={screen.id}
						aria-current={picked === screen.id || undefined}
						draggable="true"
						data-dragged={dragged === screen.id || undefined}
						ondragstart={(event) => {
							dragged = screen.id;
							event.dataTransfer!.effectAllowed = 'move';
							event.dataTransfer!.setData('text/plain', screen.props.name);
						}}
						ondragend={() => (dragged = over = undefined)}
						onclick={() => show(screen.id)}
					>
						{#if both}{#if screen.props.device === 'phone'}<DeviceMobile
									size={15}
									aria-label="Phone"
								/>{:else}<Desktop size={15} aria-label="Computer" />{/if}{/if}
						<span class="name">{screen.props.name}</span>
						{#if open.get(screen.id)}
							{@const here = open.get(screen.id)!}
							<span
								class="count"
								data-yours={here.some((c) => c.state === 'answered') || undefined}
								title={here.length === 1 ? 'One comment' : `${here.length} comments`}
							>
								{here.length}
							</span>
						{/if}
					</button>
				{:else if naming === group}
					<!-- svelte-ignore a11y_autofocus -->
					<input
						class="w-field naming"
						autofocus
						aria-label="The group’s name"
						value={group!.split(' / ').at(-1)}
						onfocus={(event) => event.currentTarget.select()}
						onblur={(event) => rename(group!, event)}
						onkeydown={(event) => {
							if (event.key === 'Escape') naming = undefined;
							if (event.key === 'Enter') rename(group!, event);
						}}
					/>
				{:else}
					<div class="group">
						<button
							class="r-item row"
							data-sub
							aria-expanded={!folded.has(group!) || !!left}
							onclick={() => {
								if (folded.delete(group!)) desk.show(inGroup(group!).map((s) => s.id));
								else folded.add(group!);
							}}
							ondblclick={() => (naming = group)}
						>
							<CaretRight size={12} weight="bold" aria-hidden="true" />
							<span class="name">{group!.split(' / ').at(-1)}</span>
							<span class="count">{inGroup(group!).length}</span>
						</button>
						<More
							label="More about the group {group}"
							acts={[
								{
									words: 'Show it on the table',
									does: () => desk.show(inGroup(group!).map((s) => s.id))
								},
								{ words: 'Rename', does: () => setTimeout(() => (naming = group)) },
								{
									words: 'Take the group away',
									does: () =>
										desk.act(() => {
											studio.renameGroup(group!, group!.split(' / ').slice(0, -1).join(' / '));
											studio.tidy();
										})
								}
							]}
						/>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
		padding-left: calc(var(--depth) * 14px);
	}
	li[data-over]::after {
		content: '';
		position: absolute;
		left: calc(var(--depth) * 14px + 10px);
		right: 4px;
		height: 2px;
		border-radius: 1px;
		background: var(--w-ink);
		pointer-events: none;
	}
	li[data-over='before']::after {
		top: -1px;
	}
	li[data-over='after']::after {
		bottom: -1px;
	}
	li[data-into]::after {
		inset: 0 0 0 calc(var(--depth) * 14px);
		height: auto;
		border-radius: 10px;
		background: none;
		box-shadow: inset 0 0 0 2px var(--w-ink);
	}
	li :global(.row[data-dragged]) {
		opacity: 0.5;
	}
	.name {
		flex: 1;
		min-width: 0;
		line-height: 1.4;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.group {
		position: relative;
	}
	.group :global(.row) {
		padding-left: 6px;
		color: var(--w-ink);
	}
	.group :global(.row svg) {
		color: var(--w-faint);
		transition: rotate 160ms var(--w-out);
	}
	.group :global([aria-expanded='true'] svg) {
		rotate: 90deg;
	}
	:global(:root[data-by='keys']) .group :global(.row svg) {
		transition: none;
	}
	.group :global(.w-more) {
		position: absolute;
		top: 2px;
		right: 2px;
		opacity: 0;
	}
	.group:is(:hover, :focus-within) :global(.w-more),
	.group :global(.w-more[data-state='open']) {
		opacity: 1;
	}
	.group:is(:hover, :focus-within) .count,
	.group:has(:global(.w-more[data-state='open'])) .count {
		visibility: hidden;
	}
	.naming {
		height: 30px;
	}
	.filter {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 30px;
		margin: 2px 0 4px;
		padding: 0 4px 0 10px;
		border-radius: 10px;
		background: var(--w-wash);
		color: var(--w-faint);
	}
	.filter:focus-within {
		outline: 2px solid var(--w-ink);
		outline-offset: -2px;
	}
	.filter input {
		flex: 1;
		min-width: 0;
		border: 0;
		padding: 0;
		outline: none;
		background: none;
		color: var(--w-ink);
		font: 400 13px/1 var(--w-font);
	}
	.filter input::placeholder {
		color: inherit;
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.group :global(.row svg) {
			transition: none;
		}
	}
</style>
