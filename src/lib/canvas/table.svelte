<script lang="ts">
	import { Canvas, type Editor } from '@klementine/svelte-draw';
	import '@klementine/svelte-draw/draw.css';
	import type { Snippet } from 'svelte';
	import { useDesk, type Pick } from '../ui/desk.svelte.js';
	import { dropAt, pickAt, type Place } from './hit.js';
	import Groups from './groups.svelte';
	import Marks from './marks.svelte';
	import Pins from './pins.svelte';

	/**
	 * The table: svelte-draw's canvas with the screens on it. Outside a screen everything is the
	 * canvas's own (moving, zooming, notes, arrows, several screens at once). Inside a screen a press
	 * picks the thing under it, a drag puts it somewhere else, and the keys work on what is picked.
	 */
	let { children }: { children?: Snippet } = $props();

	const desk = useDesk();
	const editor = desk.studio.editor as Editor;
	let table = $state<HTMLElement>();
	let drag = $state.raw<{
		pick: Pick;
		x: number;
		y: number;
		moving: boolean;
		to?: ReturnType<typeof dropAt>;
	}>();
	const line = $derived<Place | undefined>(drag?.to?.line);

	// What lies on the canvas itself (a note over a screen, a screen's name) comes before what is in it.
	const inside = (event: PointerEvent | MouseEvent): Pick | undefined => {
		// while a press is held, its events come to the table itself
		const target = event.target as Element;
		if (!table || editor.tool !== 'select' || !(target === table || target.closest('.kd-surface')))
			return undefined;
		const from = table.getBoundingClientRect();
		if (
			editor.getShapeAtPoint(
				editor.screenToPage({ x: event.clientX - from.left, y: event.clientY - from.top })
			)
		)
			return undefined;
		return pickAt(table, event.clientX, event.clientY);
	};

	let space = false;
	// A ring around the table is for the keys; a press says where you are by itself.
	let byKeys = $state(false);

	function onpointerdown(event: PointerEvent) {
		byKeys = false;
		if (event.button !== 0 || space || event.shiftKey) return;
		const pick = inside(event);
		if (!pick) {
			if ((event.target as Element).closest('.kd-surface')) desk.pick(undefined);
			return;
		}
		event.stopPropagation();
		event.preventDefault();
		table!.querySelector<HTMLElement>('.kd-surface')!.focus({ preventScroll: true });
		// a press on what is already picked, or in it, may be the start of a drag of the picked thing
		const same =
			desk.picked &&
			event.altKey === false &&
			desk.node &&
			pick.screen === desk.picked.screen &&
			pick.node === desk.picked.node;
		if (!same) desk.pick(pick);
		drag = { pick, x: event.clientX, y: event.clientY, moving: false };
		table!.setPointerCapture(event.pointerId);
	}

	function onpointermove(event: PointerEvent) {
		if (!drag) {
			const next = inside(event);
			if (next?.node !== desk.hovered?.node) desk.hovered = next;
			return;
		}
		event.stopPropagation();
		const moving = drag.moving || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 5;
		// the screen's own box is moved with the screen, by its name
		const whole = desk.node?.path.length === 1;
		drag = {
			...drag,
			moving,
			to: moving && !whole ? dropAt(table!, drag.pick, event.clientX, event.clientY) : undefined
		};
	}

	function onpointerup(event: PointerEvent) {
		if (!drag) return;
		event.stopPropagation();
		const { pick, moving, to } = drag;
		drag = undefined;
		if (!moving || !to) return;
		desk.act(() => {
			if (to.into.screen === pick.screen)
				return desk.studio.edit(pick.screen, [
					{ do: 'move', id: pick.node, into: to.into.node, at: to.index }
				]);
			const node = desk.node!.node;
			desk.studio.editor.store.transact(() => {
				desk.studio.edit(pick.screen, [{ do: 'remove', id: pick.node }]);
				const { made } = desk.studio.edit(to.into.screen, [
					{ do: 'insert', into: to.into.node, at: to.index, as: 'it', node }
				]);
				desk.picked = { screen: to.into.screen, node: made.it };
			});
		});
	}

	function ondblclick(event: MouseEvent) {
		if (!inside(event)) return;
		event.stopPropagation();
		// its words are in the card, ready to be written over
		const words = document.querySelector<HTMLInputElement>('[data-words]');
		words?.focus();
		words?.select();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === ' ') space = true;
		if (!(event.target as Element).closest('.kd-surface') || !desk.picked) return;
		const mod = event.ctrlKey || event.metaKey;
		const does: Record<string, (() => void) | undefined> = {
			Escape: () => desk.pickOut(),
			Delete: () => desk.removePicked(),
			Backspace: () => desk.removePicked(),
			Enter: () => document.querySelector<HTMLInputElement>('[data-words]')?.focus(),
			ArrowUp: () => shift(-1),
			ArrowLeft: () => shift(-1),
			ArrowDown: () => shift(1),
			ArrowRight: () => shift(1),
			...(mod ? { d: () => desk.copyPicked() } : {})
		};
		const act = does[event.key];
		if (!act || (mod && event.key !== 'd')) return;
		event.preventDefault();
		event.stopPropagation();
		act();
	}

	function tidy() {
		desk.act(() => desk.studio.tidy());
		desk.show(desk.studio.screens.map((s) => s.id));
	}

	/** Puts the picked thing before or after its neighbour. */
	function shift(by: number) {
		const at = desk.node;
		const parent = at?.path.at(-2);
		if (!at || parent?.kind !== 'box') return;
		const index = parent.children.findIndex((c) => c.id === at.node.id) + by;
		if (index >= 0 && index < parent.children.length)
			desk.edit([{ do: 'move', id: at.node.id, into: parent.id, at: index }]);
	}
</script>

<svelte:window
	onkeyup={(event) => event.key === ' ' && (space = false)}
	onkeydown={(event) => event.key === 'Tab' && (byKeys = true)}
/>

<!-- The canvas inside is the widget (role=application); this only listens before it does. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="table"
	bind:this={table}
	onpointerdowncapture={onpointerdown}
	onpointermovecapture={onpointermove}
	onpointerupcapture={onpointerup}
	onpointerleave={() => (desk.hovered = undefined)}
	ondblclickcapture={ondblclick}
	onkeydowncapture={onkeydown}
	data-dragging={drag?.moving || undefined}
	data-keys={byKeys || undefined}
	data-gliding={desk.gliding || undefined}
>
	<Canvas {editor} plugins={desk.plugins} label="The screens of the app" scheme="auto">
		{#if table}<Groups /><Marks canvas={table} drop={line} />{/if}
	</Canvas>
	{#if table}<Pins canvas={table} />{/if}
	{@render children?.()}
	<div class="foot">
		{#if desk.studio.untidy().length}<button
				class="w-key"
				data-kind="bare"
				title="Lay all screens out in rows again"
				onclick={tidy}
			>
				Tidy up
			</button>{/if}
		<button
			class="w-key zoom"
			data-kind="bare"
			title="See everything (Shift 1)"
			aria-label="See everything, now at {Math.round(editor.camera.get().z * 100)} percent"
			onclick={() => desk.show(desk.studio.screens.map((s) => s.id))}
		>
			{Math.round(editor.camera.get().z * 100)}%
		</button>
	</div>
</div>

<style>
	.table {
		position: absolute;
		inset: 0;
		overflow: hidden;
		background: var(--w-table);
	}
	.table :global(.kd-root) {
		--kd-ground: var(--w-table);
		--kd-font-sans: var(--w-font);
	}
	.table :global(.kd-surface) {
		background-color: var(--w-table);
		background-image: none;
	}
	.table:not([data-keys]) :global(.kd-surface:focus-visible) {
		box-shadow: none;
	}
	.foot {
		position: absolute;
		z-index: 1;
		right: 10px;
		bottom: 14px;
		display: flex;
		border-radius: 8px;
		background: var(--w-table);
	}
	.zoom {
		font-variant-numeric: tabular-nums;
	}
	/* only while an agent's change comes in: a hand's own drag is never late */
	.table[data-gliding] :global(.kd-shape[data-kind='screen']) {
		transition: transform 240ms var(--w-out);
	}
	@media (prefers-reduced-motion: reduce) {
		.table[data-gliding] :global(.kd-shape[data-kind='screen']) {
			transition: none;
		}
	}
	.table[data-dragging] {
		cursor: grabbing;
	}
</style>
