<script lang="ts">
	import { onMount } from 'svelte';
	import Thread from '../ui/thread.svelte';
	import { useDesk } from '../ui/desk.svelte.js';
	import { elementOf, placeOf } from './hit.js';

	/**
	 * The comments where they belong: a pin at the corner of the thing, in the canvas's own pixels, so it keeps its
	 * size at every zoom. Pins that would lie on each other are one with their number. A press opens the thread
	 * beside it.
	 */
	let { canvas }: { canvas: HTMLElement } = $props();

	const desk = useDesk();
	const { editor } = desk.studio;
	const SIZE = 26;

	interface Pin {
		ids: string[];
		x: number;
		y: number;
	}
	let pins = $state.raw<Pin[]>([]);

	// the corner of the thing; of its screen, when the thing is gone or not drawn from far away
	function cornerOf(screen: string, node?: string) {
		const element = node && elementOf(canvas, { screen, node });
		if (element) {
			const p = placeOf(canvas, element);
			return { x: p.x + p.w, y: p.y };
		}
		const shape = editor.getShape(screen);
		if (!shape) return undefined;
		const b = editor.getShapePageBounds(shape);
		return editor.pageToScreen({ x: b.x + b.w, y: b.y });
	}

	onMount(() => {
		let frame = 0;
		let before = '';
		const look = () => {
			const next: Pin[] = [];
			for (const { id, on, state } of desk.comments) {
				if (!on || (state === 'resolved' && desk.thread !== id)) continue;
				const at = cornerOf(on.screen, on.node);
				if (!at) continue;
				// a pin out of view is nothing to press, or to come to with Tab; the open thread's stays, and
				// the thread waits at the edge while somebody looks at what it talks about
				const seen =
					at.x > -SIZE / 2 &&
					at.y > -SIZE / 2 &&
					at.x < canvas.clientWidth + SIZE / 2 &&
					at.y < canvas.clientHeight + SIZE / 2;
				if (!seen && desk.thread !== id) continue;
				const near = next.find((p) => Math.hypot(p.x - at.x, p.y - at.y) < SIZE);
				if (near) near.ids.push(id);
				else next.push({ ids: [id], x: Math.round(at.x), y: Math.round(at.y) });
			}
			const now = JSON.stringify(next);
			if (now !== before) [before, pins] = [now, next];
			frame = requestAnimationFrame(look);
		};
		look();
		return () => cancelAnimationFrame(frame);
	});

	const stateOf = (pin: Pin) =>
		pin.ids.some((id) => desk.comments.find((c) => c.id === id)?.state === 'answered')
			? 'answered'
			: 'open';

	/* The thread: beside its pin, where there is room */

	let room = $state({ w: 0, h: 0 });
	let high = $state(0);
	const WIDE = 296;
	const open = $derived(desk.comments.find((c) => c.id === desk.thread));
	const pin = $derived(pins.find((p) => open && p.ids.includes(open.id)));
	const spot = $derived.by(() => {
		if (!open?.on || !pin) return undefined;
		const right = pin.x + SIZE / 2 + 8;
		const fits = right + WIDE < room.w - 8;
		const x = Math.max(8, Math.min(fits ? right : right - SIZE - 16 - WIDE, room.w - WIDE - 8));
		const y = Math.max(8, Math.min(pin.y - 14, room.h - high - 84));
		return { x, y, from: `${fits ? 0 : 100}% ${Math.round(pin.y - y)}px` };
	});

	function press(p: Pin) {
		if (p.ids.length > 1 && editor.camera.peek().z < 0.9) {
			// several lie here: nearer, and they part
			const [first] = p.ids;
			const { on } = desk.studio.commentOf(first);
			desk.show([on!.screen]);
			desk.thread = undefined;
			return;
		}
		desk.thread = p.ids.includes(desk.thread ?? '')
			? p.ids[p.ids.indexOf(desk.thread!) + 1]
			: p.ids[0];
	}

	// grows out of its pin, and leaves faster than it came; a key opens it at once
	const pop = (_: Element, { out = false }: { out?: boolean } = {}) => ({
		duration: document.documentElement.dataset.by === 'keys' ? 0 : out ? 110 : 160,
		easing: (t: number) => 1 - (1 - t) ** 4,
		css: (t: number) =>
			matchMedia('(prefers-reduced-motion: reduce)').matches
				? `opacity:${t}`
				: `opacity:${t};scale:${0.97 + 0.03 * t}`
	});
</script>

<svelte:window
	onpointerdowncapture={(event) => {
		// a press anywhere else closes it; its own menus lie outside of it
		if (!desk.thread || desk.listing) return;
		if (!(event.target as Element).closest('.beside, .pin, .w-float, .bar'))
			desk.thread = undefined;
	}}
	onkeydown={(event) => {
		if (event.key === 'Escape' && desk.thread) desk.thread = undefined;
	}}
/>

<div class="pins" bind:clientWidth={room.w} bind:clientHeight={room.h}>
	{#each pins as p (p.ids[0])}
		{@const one = desk.comments.find((c) => c.id === p.ids[0])}
		<button
			class="pin"
			style="translate:{p.x}px {p.y}px"
			data-state={stateOf(p)}
			data-open={(open && p.ids.includes(open.id)) || undefined}
			aria-label={p.ids.length > 1
				? `${p.ids.length} comments`
				: `Comment ${one?.n}: ${one?.words.slice(0, 60)}`}
			onclick={() => press(p)}
		>
			<span>{p.ids.length > 1 ? `×${p.ids.length}` : one?.n}</span>
		</button>
	{/each}
	{#if open && spot && !desk.listing}
		{#key open.id}
			<div
				class="w-float beside"
				style="left:{spot.x}px;top:{spot.y}px;width:{WIDE}px;--from:{spot.from}"
				bind:clientHeight={high}
				in:pop|global
				out:pop|global={{ out: true }}
				role="dialog"
				aria-label="Comment {open.n}"
			>
				<Thread comment={open} onclose={() => (desk.thread = undefined)} />
			</div>
		{/key}
	{/if}
</div>

<style>
	.pins {
		position: absolute;
		z-index: 2;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	.pin {
		position: absolute;
		left: -13px;
		top: -13px;
		min-width: 26px;
		height: 26px;
		padding: 0 6px;
		border: 0;
		border-radius: 13px 13px 13px 4px;
		background: var(--w-ink);
		color: var(--w-ground);
		box-shadow:
			0 0 0 2px var(--w-top),
			0 2px 8px rgb(0 0 0 / 0.25);
		font: 600 12px/1 var(--w-font);
		font-variant-numeric: tabular-nums;
		pointer-events: auto;
		cursor: default;
		outline: none;
	}
	.pin > span {
		display: block;
		transition: scale 160ms var(--w-out);
	}
	.pin:active > span {
		scale: 0.9;
	}
	.pin[data-state='answered'] {
		background: var(--w-agent);
		color: #24231d;
	}
	.pin:is([data-open], :focus-visible) {
		z-index: 1;
		box-shadow:
			0 0 0 2px var(--w-top),
			0 0 0 4px var(--w-ink);
	}
	.beside {
		position: absolute;
		box-sizing: border-box;
		max-height: calc(100% - 100px);
		overflow-y: auto;
		padding: 10px 12px 12px;
		pointer-events: auto;
		transition: none;
	}
</style>
