<script lang="ts">
	import Copy from 'phosphor-svelte/lib/Copy';
	import Selection from 'phosphor-svelte/lib/SelectionPlus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import { partOf, propsOf } from '../core/parts.js';
	import { jobOf } from '../core/registry.js';
	import { title } from '../core/studio.js';
	import {
		ALIGNS,
		FILLS,
		INKS,
		JUSTIFIES,
		LINES,
		ROLES,
		ROUNDS,
		STEPS,
		type BoxNode,
		type Size
	} from '../core/tree.js';
	import { ICONS } from '../core/icons.js';
	import Choose from './choose.svelte';
	import Thumb from './thumb.svelte';
	import { useDesk } from './desk.svelte.js';

	/**
	 * The card beside what is picked: what it is and where, then the choice that matters most for its
	 * kind, then its words, then how it stands. Space in steps and colour in roles, so whatever is
	 * chosen here still fits the look.
	 */
	const desk = useDesk();
	const at = $derived(desk.node);
	const node = $derived(at?.node);
	const part = $derived(node?.kind === 'part' ? partOf(node.part) : undefined);
	const props = $derived(node?.kind === 'part' && part ? propsOf(part, node.props) : {});
	const screen = $derived(desk.pickedScreen);
	const job = $derived(screen?.props.job ? jobOf(screen.props.job) : undefined);
	// the same box on other screens: the places, a bar
	const same = $derived(at?.node.name ? desk.studio.sameAs(at.screen, at.node.id).length : 0);
	const others = $derived(desk.studio.screens.filter((s) => s.id !== at?.screen));
	// a place leads to the screen with its name, without anybody saying so
	const byName = $derived.by(() => {
		if (!at || at.node.go) return undefined;
		const to = desk.studio.leadsTo(desk.studio.screen(at.screen), at.node);
		return others.find((s) => s.id === to)?.props.name;
	});
	// it leads to something that is not there yet
	const waits = $derived.by(() => {
		const to = node?.go?.to;
		if (!to || to === 'back' || others.some((s) => s.id === to)) return undefined;
		return to.startsWith('job:') ? jobOf(to.slice(4))?.title : to;
	});

	const plain = (id: string) => id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
	const named = (ids: readonly (string | number)[]) =>
		ids.map((id) => ({ id: String(id), label: plain(String(id)) }));
	const pads = (b: BoxNode) => (Array.isArray(b.pad) ? b.pad : [b.pad ?? 0, b.pad ?? 0]);
	const sizeOf = (size: Size | undefined, own: string) =>
		typeof size === 'number' ? 'fixed' : (size ?? own);
	const size = (side: 'w' | 'h', how: string) => {
		const element = document.querySelector(
			`.table [data-node="${node!.id}"]`
		) as HTMLElement | null;
		// a fixed size starts as what it is now
		desk.set({
			[side]:
				how === 'fixed'
					? Math.round(
							side === 'w' ? (element?.offsetWidth ?? 200) : (element?.offsetHeight ?? 100)
						)
					: how
		});
	};

	// The words being written: one act from the first letter to the last.
	const write = (event: Event, set: (value: string, going: boolean) => void) => {
		const field = event.currentTarget as HTMLInputElement;
		set(field.value, field.dataset.going === 'true');
		field.dataset.going = 'true';
	};
	const rest = (event: FocusEvent) => delete (event.currentTarget as HTMLElement).dataset.going;
	const leave = (event: KeyboardEvent) => {
		if (
			event.key !== 'Escape' &&
			!(event.key === 'Enter' && !(event.currentTarget instanceof HTMLTextAreaElement))
		)
			return;
		document.querySelector<HTMLElement>('.table .kd-surface')?.focus();
	};
</script>

{#snippet line(
	name: string,
	choice: { value: string; options: { id: string; label: string }[]; set: (id: string) => void }
)}
	<div class="line">
		<span>{name}</span><Choose
			label={name}
			value={choice.value}
			options={choice.options}
			onchoose={choice.set}
		/>
	</div>
{/snippet}

{#if desk.shelf || (desk.thread && !desk.listing)}
	<!-- one thing at a time: while the shelf is open, the card waits -->
{:else if node && at}
	<section class="card" aria-label="What you picked">
		<!-- where it is: each step out is one press -->
		<nav aria-label="What it is in">
			<button class="w-focus" onclick={() => desk.pickWhole(at.screen)}>
				{desk.studio.screen(at.screen).props.name}
			</button>
			{#each at.path.slice(1, -1).slice(-1) as outer (outer.id)}
				<span>›</span><button
					class="w-focus"
					onclick={() => desk.pick({ screen: at.screen, node: outer.id })}
				>
					{title(outer)}
				</button>
			{/each}
		</nav>
		<header>
			<h2>
				{part?.title ?? { box: 'Group', text: 'Words', icon: 'Icon', part: 'Part' }[node.kind]}
			</h2>
			{#if at.path.length > 1}
				<button
					class="w-key"
					data-kind="bare"
					data-square
					aria-label="Put a group around it"
					title="Put a group around it"
					onclick={() =>
						desk.edit([
							{
								do: 'wrap',
								id: node.id,
								set: { gap: 8, w: node.w ?? (part?.fills ? 'fill' : undefined) }
							}
						])}
				>
					<Selection size={16} />
				</button>
				<button
					class="w-key"
					data-kind="bare"
					data-square
					aria-label="Copy it"
					title="Copy it (Ctrl D)"
					onclick={() => desk.copyPicked()}
				>
					<Copy size={16} />
				</button>
				<button
					class="w-key"
					data-kind="bare"
					data-square
					aria-label="Remove it"
					title="Remove it (Delete)"
					onclick={() => desk.removePicked()}
				>
					<Trash size={16} />
				</button>
			{/if}
		</header>

		{#if node.kind === 'text'}
			<textarea
				class="w-field"
				data-words
				aria-label="Words"
				rows="1"
				value={node.text}
				oninput={(e) => write(e, (text, going) => desk.set({ text }, going))}
				onblur={rest}
				onkeydown={leave}></textarea>
			{@render line('As', {
				value: node.role ?? 'body',
				options: named(ROLES),
				set: (role) => desk.set({ role })
			})}
			{@render line('Ink', {
				value: node.ink ?? 'ink',
				options: named(INKS),
				set: (ink) => desk.set({ ink })
			})}
			{@render line('Set', {
				value: node.center ? 'middle' : 'start',
				options: [
					{ id: 'start', label: 'Left' },
					{ id: 'middle', label: 'Middle' }
				],
				set: (v) => desk.set({ center: v === 'middle' || null })
			})}
		{:else if node.kind === 'icon'}
			{@render line('Icon', {
				value: node.icon,
				options: named(ICONS),
				set: (icon) => desk.set({ icon })
			})}
			{@render line('Size', {
				value: String(node.size ?? 20),
				options: named([16, 20, 24, 32]),
				set: (v) => desk.set({ size: Number(v) })
			})}
		{:else if node.kind === 'part' && part}
			{#each Object.entries(part.fields) as [name, field], i (name)}
				{#if field.type === 'choice'}
					{@render line(field.title, {
						value: String(props[name]),
						options: named(field.options),
						set: (v) => desk.setProp(name, v)
					})}
				{:else if field.type === 'switch'}
					{@render line(field.title, {
						value: props[name] ? 'yes' : 'no',
						options: [
							{ id: 'no', label: 'No' },
							{ id: 'yes', label: 'Yes' }
						],
						set: (v) => desk.setProp(name, v === 'yes')
					})}
				{:else if field.type === 'number'}
					<label class="line">
						<span>{field.title}</span><input
							class="w-field"
							type="number"
							min={field.min}
							max={field.max}
							value={Number(props[name])}
							onchange={(e) =>
								desk.setProp(
									name,
									Math.min(
										field.max,
										Math.max(field.min, e.currentTarget.valueAsNumber || field.min)
									)
								)}
						/>
					</label>
				{:else if name === 'icon'}
					{@render line(field.title, {
						value: String(props[name]),
						options: [{ id: '', label: 'None' }, ...named(ICONS)],
						set: (v) => desk.setProp(name, v)
					})}
				{:else}
					<label class="words">
						<span class="w-quiet w-small">{field.title}</span>
						<textarea
							class="w-field"
							data-words={i === 0 || undefined}
							rows="1"
							value={String(props[name])}
							oninput={(e) => write(e, (v, going) => desk.setProp(name, v, going))}
							onblur={rest}
							onkeydown={leave}></textarea>
					</label>
				{/if}
			{:else}
				<p class="w-quiet w-small">{part.line}</p>
			{/each}
		{:else if node.kind === 'box'}
			{@render line('Stands', {
				value: node.flow,
				options: [
					{ id: 'column', label: 'Down' },
					{ id: 'row', label: 'Across' },
					{ id: 'grid', label: 'Grid' },
					{ id: 'over', label: 'Over' }
				],
				set: (flow) => desk.set({ flow })
			})}
			{#if node.flow === 'grid'}{@render line('Columns', {
					value: String(node.columns ?? 2),
					options: named([2, 3, 4]),
					set: (v) => desk.set({ columns: Number(v) })
				})}{/if}
			{@render line('Between', {
				value: String(node.gap ?? 0),
				options: named(STEPS),
				set: (v) => desk.set({ gap: Number(v) })
			})}
			<div class="line">
				<span>Inside</span>
				<div class="two">
					<Choose
						label="Above and below"
						value={String(pads(node)[0])}
						options={named(STEPS)}
						onchoose={(v) => desk.set({ pad: [Number(v), pads(node)[1]] })}
					/>
					<Choose
						label="Left and right"
						value={String(pads(node)[1])}
						options={named(STEPS)}
						onchoose={(v) => desk.set({ pad: [pads(node)[0], Number(v)] })}
					/>
				</div>
			</div>
			{@render line('Along', {
				value: node.justify ?? 'start',
				options: named(JUSTIFIES),
				set: (justify) => desk.set({ justify })
			})}
			{@render line('Across', {
				value: node.align ?? (node.flow === 'row' ? 'middle' : 'start'),
				options: named(ALIGNS),
				set: (align) => desk.set({ align })
			})}
			{@render line('Ground', {
				value: node.fill ?? 'none',
				options: named(FILLS),
				set: (fill) => desk.set({ fill })
			})}
			{@render line('Line', {
				value: node.line ?? 'none',
				options: named(LINES),
				set: (l) => desk.set({ line: l })
			})}
			{@render line('Corners', {
				value: node.round ?? 'none',
				options: named(ROUNDS),
				set: (round) => desk.set({ round })
			})}
		{/if}

		{#if node.kind === 'box'}
			<label class="words">
				<span class="w-quiet w-small">Called</span>
				<input
					class="w-field"
					value={node.name ?? ''}
					placeholder="No name"
					onchange={(e) => desk.set({ name: e.currentTarget.value.trim() || null })}
					onkeydown={leave}
				/>
			</label>
			{#if same}<button
					class="w-key"
					onclick={() => desk.act(() => desk.studio.spread(at.screen, node.id))}
				>
					Make the {same === 1 ? 'other one' : `${same} others`} like this
				</button>{/if}
		{/if}
		{#if at.path.length > 1}
			<hr />
			{@render line('Wide', {
				value: sizeOf(node.w, part?.fills ? 'fill' : 'hug'),
				options: [
					{ id: 'hug', label: 'As it is' },
					{ id: 'fill', label: 'All' },
					{ id: 'fixed', label: 'Fixed' }
				],
				set: (v) => size('w', v)
			})}
			{#if typeof node.w === 'number'}<label class="line">
					<span></span><input
						class="w-field"
						type="number"
						aria-label="Width in pixels"
						min="8"
						step="4"
						value={node.w}
						onchange={(e) => desk.set({ w: Math.max(8, e.currentTarget.valueAsNumber || 8) })}
					/>
				</label>{/if}
			{@render line('High', {
				value: sizeOf(node.h, 'hug'),
				options: [
					{ id: 'hug', label: 'As it is' },
					{ id: 'fill', label: 'All' },
					{ id: 'fixed', label: 'Fixed' }
				],
				set: (v) => size('h', v)
			})}
			{#if typeof node.h === 'number'}<label class="line">
					<span></span><input
						class="w-field"
						type="number"
						aria-label="Height in pixels"
						min="8"
						step="4"
						value={node.h}
						onchange={(e) => desk.set({ h: Math.max(8, e.currentTarget.valueAsNumber || 8) })}
					/>
				</label>{/if}
			{@render line('Leads to', {
				value: node.go?.to ?? '',
				options: [
					{ id: '', label: byName ? `${byName}, by its name` : 'Nothing' },
					...(waits ? [{ id: node.go!.to, label: `${waits}, once it is drawn` }] : []),
					{ id: 'back', label: 'Where you were' },
					...others.map((s) => ({ id: s.id, label: s.props.name }))
				],
				set: (to) => desk.set({ go: to ? { to } : null })
			})}
		{/if}
	</section>
{:else if screen}
	<section class="card" aria-label="The screen you picked">
		<header>
			<h2>Screen</h2>
			<button
				class="w-key"
				data-kind="bare"
				data-square
				aria-label="Remove this screen"
				title="Remove this screen (Delete)"
				onclick={() => desk.removeScreens([screen.id])}
			>
				<Trash size={16} />
			</button>
		</header>
		<label class="words">
			<span class="w-quiet w-small">Name</span>
			<input
				class="w-field"
				data-words
				value={screen.props.name}
				oninput={(e) =>
					write(e, (name, going) =>
						going
							? desk.studio.setScreen(screen.id, { name })
							: desk.act(() => desk.studio.setScreen(screen.id, { name }))
					)}
				onblur={rest}
				onkeydown={leave}
			/>
		</label>
		<label class="words">
			<span class="w-quiet w-small">Group</span>
			<input
				class="w-field"
				list="groups"
				placeholder="None"
				value={screen.props.group ?? ''}
				onchange={(e) => {
					const group = e.currentTarget.value;
					desk.act(() => {
						desk.studio.setScreen(screen.id, { group });
						desk.studio.tidy();
					});
				}}
				onkeydown={leave}
			/>
			<datalist id="groups">
				{#each desk.studio.groups as group (group)}<option value={group}></option>{/each}
			</datalist>
		</label>
		{#if job && job.ways.length > 1}
			<!-- the choice that matters most for a job: another way of doing it, in this place -->
			<div class="ways">
				{#each job.ways as way (way.id)}
					{@const id = `${job.id}/${way.id}`}
					<div class="way">
						<Thumb
							root={way.screens(screen.props.device)[0].root}
							device={screen.props.device}
							width={screen.props.device === 'phone' ? 72 : 232}
							height={screen.props.device === 'phone' ? 130 : 120}
						/>
						<button
							class="w-whole"
							aria-pressed={screen.props.way === id}
							title={way.when}
							onclick={() =>
								screen.props.way !== id &&
								((desk.device = screen.props.device), desk.take(id, true))}
						>
							{way.title}
						</button>
						{#if screen.props.device === 'computer'}<span class="w-quiet w-small">
								{way.when}
							</span>{/if}
					</div>
				{/each}
			</div>
		{/if}
		{#if job?.rules.length}
			<details>
				<summary class="w-focus">What holds for every way</summary>
				<ul class="w-small">
					{#each job.rules as rule (rule)}<li>{rule}</li>{/each}
				</ul>
			</details>
		{/if}
	</section>
{/if}

<style>
	.card {
		position: absolute;
		z-index: 2;
		top: 12px;
		right: 12px;
		width: 264px;
		max-height: calc(100% - 100px);
		box-sizing: border-box;
		overflow-y: auto;
		scrollbar-width: thin;
		padding: 12px 16px 16px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		border-radius: 12px;
		background: var(--w-top);
		box-shadow: var(--w-float);
	}
	nav {
		display: flex;
		gap: 4px;
		min-width: 0;
		font-size: 12px;
		color: var(--w-quiet);
		white-space: nowrap;
	}
	nav button {
		min-width: 0;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		overflow: hidden;
		text-overflow: ellipsis;
		border-radius: 3px;
	}
	nav button:hover {
		color: var(--w-ink);
	}
	header {
		display: flex;
		align-items: center;
		min-height: 32px;
		margin-right: -8px;
	}
	h2 {
		flex: 1;
		min-width: 0;
		margin: 0;
		font: 600 15px/1.3 var(--w-font);
	}
	.line {
		display: grid;
		grid-template-columns: 68px minmax(0, 1fr);
		align-items: center;
		gap: 8px;
		min-height: 32px;
	}
	.line > span {
		color: var(--w-quiet);
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 4px;
	}
	.words {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	hr {
		width: 100%;
		margin: 4px 0;
		border: 0;
		border-top: 1px solid var(--w-line);
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 8px;
		margin-top: 4px;
	}
	.way {
		display: flex;
		flex-direction: column;
		gap: 2px;
		width: min-content;
	}
	.way button {
		margin-top: 6px;
		font-weight: 600;
	}
	.way:has([aria-pressed='true']) :global(.thumb) {
		box-shadow: 0 0 0 2px var(--w-ink);
	}
	.way:not(:has([aria-pressed='true'])):hover :global(.thumb) {
		box-shadow: 0 0 0 2px var(--w-line);
	}
	summary {
		padding: 6px 0;
		font-weight: 600;
		cursor: default;
		border-radius: 4px;
	}
	ul {
		margin: 4px 0 0;
		padding-left: 16px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		text-wrap: pretty;
	}
</style>
