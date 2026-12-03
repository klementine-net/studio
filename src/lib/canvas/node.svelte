<script lang="ts">
	import type { Node, Size } from '../core/tree.js';
	import Icon from '../parts/icon.svelte';
	import Part from '../parts/part.svelte';
	import { partOf } from '../core/parts.js';
	import Self from './node.svelte';

	/**
	 * A node of a screen, drawn by the browser's own layout: what is designed is what would be
	 * built. Every node is one element with its id on it (`data-node`), so a press on the canvas
	 * finds what it is on, and an outline finds where it stands.
	 */
	let { node, flow = 'column' }: { node: Node; flow?: string } = $props();

	const FILL: Record<string, string> = {
		ground: 'var(--ground)',
		surface: 'var(--surface)',
		quiet: 'var(--quiet)',
		accent: 'var(--accent)',
		primary: 'var(--primary)',
		danger: 'var(--danger)',
		veil: 'rgb(0 0 0 / 0.4)'
	};
	const END = {
		start: 'flex-start',
		middle: 'center',
		end: 'flex-end',
		stretch: 'stretch',
		between: 'space-between'
	} as const;

	// Along the box's own direction „fill“ takes a share of the room, across it the whole.
	const sized = (size: Size | undefined, along: boolean, side: 'width' | 'height') => {
		if (size === undefined || size === 'hug') return '';
		if (size === 'fill')
			return along
				? `flex:1 1 0;min-${side}:0;`
				: `${side}:100%;${flow === 'over' ? '' : 'align-self:stretch;'}`;
		return `${side}:${size}px;flex-shrink:0;max-${side}:100%;`;
	};
	const style = $derived.by(() => {
		const own = node.kind === 'part' && partOf(node.part)?.fills;
		const w = node.w ?? (own ? 'fill' : undefined);
		let css = sized(w, flow === 'row', 'width') + sized(node.h, flow === 'column', 'height');
		if (flow === 'over') css += 'grid-area:1/1;';
		if (node.kind !== 'box') return css;
		const b = node;
		css += `gap:${b.gap ?? 0}px;`;
		if (b.pad)
			css += `padding:${Array.isArray(b.pad) ? b.pad.map((p) => `${p}px`).join(' ') : `${b.pad}px`};`;
		if (b.flow === 'row' || b.flow === 'column')
			css += `display:flex;flex-direction:${b.flow};align-items:${END[b.align ?? (b.flow === 'row' ? 'middle' : 'start')]};justify-content:${END[b.justify ?? 'start']};${b.wrap ? 'flex-wrap:wrap;' : ''}`;
		else if (b.flow === 'grid')
			css += `display:grid;grid-template-columns:repeat(${b.columns ?? 2},minmax(0,1fr));`;
		else
			css += `display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);justify-items:${END[b.align ?? 'start']};align-items:${END[b.justify ?? 'start']};`;
		if (b.fill && b.fill !== 'none') css += `background:${FILL[b.fill]};`;
		if (b.fill === 'primary') css += 'color:var(--on-primary);';
		if (b.fill === 'accent') css += 'color:var(--on-accent);';
		if (b.line === 'all') css += 'border:var(--edge) solid var(--line);';
		else if (b.line && b.line !== 'none') css += `border-${b.line}:var(--edge) solid var(--line);`;
		if (b.round && b.round !== 'none')
			css += `border-radius:${b.round === 'full' ? '999px' : `var(--corner-${b.round})`};`;
		if (b.float) css += 'box-shadow:var(--shadow);overflow:hidden;';
		if (b.scroll) css += 'overflow:hidden auto;';
		return css;
	});
</script>

<div
	class={['s-node', node.kind === 'text' && 's-text']}
	data-node={node.id}
	data-box={node.kind === 'box' ? node.flow : undefined}
	data-wide={(node.kind === 'part' && node.w !== undefined && node.w !== 'hug') || undefined}
	data-high={(node.kind === 'part' && node.h !== undefined && node.h !== 'hug') || undefined}
	data-role={node.kind === 'text' ? (node.role ?? 'body') : undefined}
	data-ink={node.kind === 'text' || node.kind === 'icon' ? node.ink : undefined}
	data-center={(node.kind === 'text' && node.center) || undefined}
	{style}
>
	{#if node.kind === 'box'}
		{#each node.children as child (child.id)}<Self node={child} flow={node.flow} />{/each}
	{:else if node.kind === 'text'}{node.text}{:else if node.kind === 'icon'}<Icon
			name={node.icon}
			size={node.size ?? 20}
		/>{:else}<Part id={node.part} props={node.props} />{/if}
</div>

<style>
	.s-node {
		min-width: 0;
		position: relative;
	}
</style>
