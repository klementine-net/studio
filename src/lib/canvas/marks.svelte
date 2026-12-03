<script lang="ts">
	import { onMount } from 'svelte';
	import { walk } from '../core/tree.js';
	import { useDesk, type Pick } from '../ui/desk.svelte.js';
	import { elementOf, placeOf, type Place } from './hit.js';

	/**
	 * Whose hand it was: ink around what you point at, orange around what the agent touched. And where a
	 * press on the picked screen leads. Drawn over the canvas in its own pixels, so a line is a line
	 * at every zoom; it asks the things where they stand, every frame in which something can move.
	 */
	let { canvas, drop }: { canvas: HTMLElement; drop: Place | undefined } = $props();

	const desk = useDesk();
	let marks = $state.raw<{ key: string; kind: 'mine' | 'hover' | 'theirs'; place: Place }[]>([]);
	let ways = $state.raw<string[]>([]);

	const marked = (): {
		key: string;
		kind: 'mine' | 'hover' | 'theirs';
		element: Element | undefined;
	}[] => {
		const of = (pick: Pick | undefined, kind: 'mine' | 'hover') =>
			pick ? [{ key: `${kind} ${pick.node}`, kind, element: elementOf(canvas, pick) }] : [];
		const theirs = desk.theirs;
		// from far away a screen with something of theirs is enough to say
		const far = desk.studio.editor.camera.peek().z < 0.35;
		const shown = new Set(far ? [] : theirs.nodes);
		return [
			...theirs.screens
				.filter(
					(id) =>
						!desk.studio.screens.some(
							(s) => s.id === id && [...walk(s.props.root)].some((n) => shown.has(n.id))
						)
				)
				.map((id) => ({
					key: id,
					kind: 'theirs' as const,
					element: canvas.querySelector(`.kd-shape[data-id="${id}"] .paper`) ?? undefined
				})),
			...(far ? [] : theirs.nodes).map((id) => ({
				key: id,
				kind: 'theirs' as const,
				element: canvas.querySelector(`.kd-shape [data-node="${id}"]`) ?? undefined
			})),
			...of(desk.hovered?.node === desk.picked?.node ? undefined : desk.hovered, 'hover'),
			...of(desk.picked, 'mine')
		];
	};

	// Where the things on the picked screen lead: a line from each to the screen it opens.
	const leads = (): string[] => {
		const id = desk.picked?.screen ?? desk.pickedScreen?.id;
		const screen = desk.studio.screens.find((s) => s.id === id);
		if (!screen) return [];
		return [...walk(screen.props.root)].flatMap((node) => {
			const to = desk.studio.leadsTo(screen, node);
			const from = to && to !== 'back' && elementOf(canvas, { screen: screen.id, node: node.id });
			const target = to && canvas.querySelector(`.kd-shape[data-id="${to}"] .paper`);
			if (!from || !target) return [];
			const [a, b] = [placeOf(canvas, from), placeOf(canvas, target)];
			const right = b.x > a.x + a.w;
			const x1 = right ? a.x + a.w : a.x + a.w / 2;
			const y1 = a.y + a.h / 2;
			const x2 = right ? b.x : b.x + b.w / 2;
			const y2 = right
				? Math.min(b.y + b.h - 12, Math.max(b.y + 12, y1))
				: b.y > a.y
					? b.y
					: b.y + b.h;
			const bend = Math.max(32, Math.abs(x2 - x1) / 2);
			return [
				right
					? `M${x1},${y1}C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2 - 2},${y2}`
					: `M${x1},${y1}C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`
			];
		});
	};

	onMount(() => {
		let frame = 0;
		let before = '';
		const look = () => {
			const next = marked().flatMap(({ key, kind, element }) =>
				element ? [{ key: `${kind} ${key}`, kind, place: placeOf(canvas, element) }] : []
			);
			const lines = leads();
			const now = JSON.stringify([next, lines]);
			if (now !== before) [before, marks, ways] = [now, next, lines];
			frame = requestAnimationFrame(look);
		};
		look();
		return () => cancelAnimationFrame(frame);
	});
</script>

<svg class="marks" aria-hidden="true">
	{#each ways as d, i (i)}<path class="way" {d} marker-end="url(#lead)" />{/each}
	{#each marks as { key, kind, place } (key)}
		{#if kind === 'mine'}<rect
				class="halo"
				x={place.x - 1}
				y={place.y - 1}
				width={place.w + 2}
				height={place.h + 2}
				rx="3"
			/>{/if}
		<rect
			class={kind}
			x={place.x - 1}
			y={place.y - 1}
			width={place.w + 2}
			height={place.h + 2}
			rx="3"
		/>
	{/each}
	{#if drop}<rect
			class="drop"
			x={drop.x - 1}
			y={drop.y - 1}
			width={drop.w + 2}
			height={drop.h + 2}
			rx="1"
		/>{/if}
	<defs>
		<marker
			id="lead"
			viewBox="0 0 8 8"
			refX="6"
			refY="4"
			markerWidth="7"
			markerHeight="7"
			orient="auto"
		>
			<path d="M1,1L7,4L1,7" />
		</marker>
	</defs>
</svg>

<style>
	.marks {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		overflow: hidden;
		z-index: 1;
	}
	.marks rect,
	.way {
		fill: none;
	}
	/* ink on any design, light or dark: a dark line with a light edge, whatever the window is */
	.halo {
		stroke: #fff;
		stroke-opacity: 0.9;
		stroke-width: 5;
	}
	.mine {
		stroke: #1d1c18;
		stroke-width: 2;
	}
	.hover {
		stroke: #7d796d;
		stroke-width: 1;
	}
	.theirs {
		stroke: var(--w-agent);
		stroke-width: 1.5;
	}
	.marks .drop {
		fill: var(--w-ink);
	}
	.way {
		stroke: var(--w-ink);
		stroke-width: 1.5;
		stroke-opacity: 0.6;
	}
	marker path {
		fill: none;
		stroke: var(--w-ink);
		stroke-width: 1.5;
	}
</style>
