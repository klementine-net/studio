<script lang="ts">
	import { partOf, propsOf } from '../core/parts.js';
	import type { Prop } from '../core/tree.js';
	import Icon from './icon.svelte';
	import './parts.css';

	/**
	 * A part, living: a switch switches, a field can be written in. What it is comes from the
	 * registry (`core/parts.ts`), how it looks from the screen's look (`parts.css` reads nothing
	 * but the look's values). Alive only while the app is played; on the canvas a press picks it.
	 */
	let { id, props }: { id: string; props: Record<string, Prop> } = $props();

	const part = $derived(partOf(id));
	const p = $derived(part ? propsOf(part, props) : props);
	const text = (name: string) => String(p[name] ?? '');
	const lines = (name: string) =>
		text(name)
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);
	const letters = (name: string) =>
		name
			.split(/\s+/)
			.map((word) => word[0] ?? '')
			.slice(0, 2)
			.join('')
			.toUpperCase();
	const uid = $props.id();
	// what stands at the end of a field that is filled by choosing
	const SIGNS: Record<string, string> = { day: 'calendar', time: 'clock', place: 'map-pin' };
	const amounts = $derived(
		lines('values').map((line) => {
			const [, name, amount] = /^(.*?)\s*(-?[\d.]+)$/.exec(line) ?? [line, line, '0'];
			return { name, amount: Math.max(0, Number(amount) || 0) };
		})
	);
	const most = $derived(Math.max(1, ...amounts.map((a) => a.amount)));

	// What a person does while the app is played; the design itself doesn't change by it.
	let on = $derived(id === 'setting' ? p.value === 'on' : Boolean(p.on));
	let current = $derived(Number(p.current ?? 1));
</script>

{#snippet flip(label: string)}
	<button
		type="button"
		class="p-switch"
		role="switch"
		aria-checked={on}
		aria-label={label}
		onclick={() => (on = !on)}
	>
		<span></span>
	</button>
{/snippet}
{#snippet pick(label: string, options: string[])}
	<span class="p-select">
		<select aria-label={label}>
			{#each options as option (option)}<option>{option}</option>{/each}
		</select>
		<Icon name="caret-down" size={14} />
	</span>
{/snippet}

{#if id === 'button'}
	<button
		type="button"
		class="p-button"
		data-variant={p.variant}
		data-size={p.size}
		disabled={Boolean(p.off)}
		aria-busy={Boolean(p.busy)}
	>
		{#if p.busy}<span class="p-turning"></span>{:else if p.icon}<Icon name={text('icon')} />{/if}
		{p.label}
	</button>
{:else if id === 'icon-button'}
	<button
		type="button"
		class="p-button p-square"
		data-variant={p.variant}
		aria-label={text('label')}
	>
		<Icon name={text('icon')} size={18} />
	</button>
{:else if id === 'switch'}
	{@render flip(text('label'))}
{:else if id === 'checkbox'}
	<label class="p-check">
		<button type="button" role="checkbox" aria-checked={on} onclick={() => (on = !on)}>
			{#if on}<Icon name="check" size={12} />{/if}
		</button>
		{p.label}
	</label>
{:else if id === 'select'}
	{@render pick(text('label'), lines('options'))}
{:else if id === 'tabs'}
	<div class="p-tabs" role="tablist">
		{#each lines('options') as name, i (name)}
			<button
				type="button"
				role="tab"
				aria-selected={i + 1 === current}
				onclick={() => (current = i + 1)}
			>
				{name}
			</button>
		{/each}
	</div>
{:else if id === 'choice-card'}
	<div class="p-card" data-picked={Boolean(p.picked)}>
		<span class="p-radio"></span>
		<span>
			<b>{p.title}</b>{#if p.hint}<small>{p.hint}</small>{/if}
		</span>
	</div>
{:else if id === 'field'}
	<div class="p-field">
		<label for={uid}>{p.label}</label>
		{#if p.long}
			<textarea
				id={uid}
				rows="4"
				placeholder={text('placeholder')}
				value={text('value')}
				aria-invalid={Boolean(p.error)}></textarea>
		{:else}
			<span class="p-in">
				<input
					id={uid}
					placeholder={text('placeholder')}
					value={text('value')}
					aria-invalid={Boolean(p.error)}
				/>
				{#if SIGNS[text('kind')]}<Icon name={SIGNS[text('kind')]} />{/if}
			</span>
		{/if}
		{#if p.error}<small class="p-wrong">{p.error}</small>{:else if p.hint}<small>
				{p.hint}
			</small>{/if}
	</div>
{:else if id === 'search'}
	<div class="p-search">
		<Icon name="search" />
		<input
			type="search"
			aria-label={text('label')}
			placeholder={text('label')}
			value={text('value')}
		/>
	</div>
{:else if id === 'code'}
	<div class="p-field">
		<div class="p-code" aria-label="Code">
			{#each [0, 1, 2, 3, 4, 5] as i (i)}
				<span data-here={i === Math.min(5, text('value').length)} data-wrong={Boolean(p.error)}>
					{text('value')[i] ?? ''}
				</span>
			{/each}
		</div>
		{#if p.error}<small class="p-wrong">{p.error}</small>{/if}
	</div>
{:else if id === 'avatar'}
	<span class="p-avatar" data-size={p.size} role="img" aria-label={text('name')}>
		{letters(text('name'))}
	</span>
{:else if id === 'people'}
	<span class="p-people" role="img" aria-label={lines('names').join(', ')}>
		{#each lines('names').slice(0, 5) as name (name)}<span class="p-avatar">
				{letters(name)}
			</span>{/each}
		{#if Number(p.more) + Math.max(0, lines('names').length - 5)}<span class="p-avatar" data-more>
				+{Number(p.more) + Math.max(0, lines('names').length - 5)}
			</span>{/if}
	</span>
{:else if id === 'picture'}
	<div class="p-picture" role="img" aria-label={text('shows')}>
		<Icon name="image" size={22} /><small>{p.shows}</small>
	</div>
{:else if id === 'map'}
	<div class="p-map" role="img" aria-label={text('place')}>
		<!-- a plan of streets that belongs to no place -->
		<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
			<path class="p-park" d="M-10 150C60 120 90 190 150 180S230 250 180 260H-10Z" />
			<path class="p-water" d="M260-10C250 50 310 70 320 130S380 190 420 200V-10Z" />
			<path
				class="p-street"
				d="M-10 60C80 50 140 80 240 60S340 90 420 70M70-10C80 70 60 140 90 250M190-10C180 60 220 130 200 250M-10 120H270M300 250C290 200 250 170 250 120V40M130 70V180"
			/>
			{#if p.shows === 'a route'}<path
					class="p-route"
					d="M92 190C86 140 120 122 190 120S236 90 248 62"
				/>{/if}
		</svg>
		{#if p.shows === 'several pins'}{#each [[24, 62], [48, 36], [66, 70]] as [x, y] (x)}<span
					class="p-pin"
					style="left:{x}%;top:{y}%"
				></span>{/each}
		{:else}<span
				class="p-pin"
				style={p.shows === 'a route' ? 'left:62%;top:26%' : 'left:50%;top:50%'}
			></span>{/if}
		{#if p.place}<small>{p.place}</small>{/if}
	</div>
{:else if id === 'bars'}
	<div
		class="p-bars"
		role="img"
		aria-label={amounts.map((a) => `${a.name} ${a.amount} ${p.unit}`).join(', ')}
	>
		{#each amounts as { name, amount }, i (i)}
			<span data-most={amount === most || undefined}>
				<small>{amount || ''}</small><i style="height:{(amount / most) * 100}%"></i><small>
					{name}
				</small>
			</span>
		{/each}
	</div>
{:else if id === 'badge'}
	<span class="p-badge" data-tone={p.tone}>{p.label}</span>
{:else if id === 'progress'}
	<div
		class="p-progress"
		role="progressbar"
		aria-label={text('label')}
		aria-valuenow={Number(p.value)}
	>
		<span style:width="{p.value}%"></span>
	</div>
{:else if id === 'waiting'}
	<div class="p-waiting" data-shape={p.shape} aria-label="Loading">
		{#each Array.from({ length: Number(p.count) }, (_, i) => i) as i (i)}
			<div>
				<span style:width="{[46, 34, 52, 40][i % 4]}%"></span><span
					style:width="{[24, 30, 20, 26][i % 4]}%"
				></span>
			</div>
		{/each}
	</div>
{:else if id === 'divider'}
	<hr class="p-divider" />
{:else if id === 'empty'}
	<div class="p-empty">
		{#if p.icon}<span><Icon name={text('icon')} size={24} /></span>{/if}
		<b>{p.title}</b>
		{#if p.hint}<p>{p.hint}</p>{/if}
		{#if p.act}<button type="button" class="p-button" data-variant="outline">{p.act}</button>{/if}
	</div>
{:else if id === 'notice'}
	<div class="p-notice" data-tone={p.tone}>
		<span>
			<b>{p.title}</b>{#if p.hint}<small>{p.hint}</small>{/if}
		</span>
		{#if p.act}<button type="button" class="p-button" data-variant="outline" data-size="small">
				{p.act}
			</button>{/if}
	</div>
{:else if id === 'toast'}
	<div class="p-toast" role="status">
		{p.label}{#if p.act}<button type="button">{p.act}</button>{/if}
	</div>
{:else if id === 'setting'}
	<div class="p-setting">
		<div class="p-said">
			<b>{p.label}</b>{#if p.hint}<small>{p.hint}</small>{/if}
		</div>
		<div class="p-does">
			{#if p.differs}<button
					type="button"
					class="p-button p-square"
					data-variant="quiet"
					aria-label="Set {p.label} back"
				>
					<Icon name="undo" />
				</button>{/if}
			{#if p.control === 'switch'}{@render flip(text('label'))}
			{:else if p.control === 'choice'}{@render pick(text('label'), lines('value'))}
			{:else}<input class="p-short" aria-label={text('label')} value={text('value')} />{/if}
		</div>
		{#if p.state === 'saved'}<div class="p-state"><Icon name="check" size={14} />Saved</div>
		{:else if p.state === 'failed'}<div class="p-state">
				<span class="p-wrong">Not saved. Nothing was changed.</span><button
					type="button"
					class="p-button"
					data-variant="outline"
					data-size="small"
				>
					Try again
				</button>
			</div>{/if}
	</div>
{:else if id === 'nav'}
	<button type="button" class="p-nav" data-form={p.form} aria-current={p.here ? 'page' : undefined}>
		{#if p.icon}<Icon name={text('icon')} size={p.form === 'tab' ? 22 : 18} />{/if}
		<span>{p.label}</span>
		{#if p.count}<small>{p.count}</small>{/if}
		{#if p.form === 'opens'}<Icon name="caret-right" size={14} />{/if}
	</button>
{:else if id === 'row'}
	<div class="p-row" data-picked={Boolean(p.picked)}>
		{#if p.act === 'done' || p.act === 'ticked'}
			<button
				type="button"
				class="p-tick"
				role="checkbox"
				aria-checked={p.act === 'ticked'}
				aria-label="Done: {p.title}"
			>
				{#if p.act === 'ticked'}<Icon name="check" size={12} />{/if}
			</button>
		{:else if p.icon}<Icon name={text('icon')} size={18} />{/if}
		<span class="p-said" data-quiet={p.act === 'ticked'}>
			<b>{p.title}</b>{#if p.hint}<small>{p.hint}</small>{/if}
		</span>
		{#if p.end}<small>{p.end}</small>{/if}
		{#if p.act === 'more'}<button
				type="button"
				class="p-button p-square"
				data-variant="quiet"
				aria-label="More about {p.title}"
			>
				<Icon name="more" size={18} />
			</button>
		{:else if p.act === 'opens'}<Icon name="caret-right" />
		{:else if p.act === 'put back'}<button
				type="button"
				class="p-button"
				data-variant="outline"
				data-size="small"
			>
				Put back
			</button>{/if}
	</div>
{:else}
	<!-- a file can name a part a newer Studio has -->
	<span class="p-badge" data-tone="danger">No part “{id}”</span>
{/if}
