<script lang="ts">
	import type { Editor } from '@klementine/svelte-draw';
	import { lookOf } from '../core/looks.js';
	import type { ScreenShape } from '../core/screen.js';
	import { LANE } from '../core/lanes.js';
	import { useDesk } from '../ui/desk.svelte.js';
	import Screen from './screen.svelte';

	/** A screen on the canvas: its name above it, readable from far, and its inside in the app's look. */
	let { shape, editor }: { shape: ScreenShape; editor: Editor } = $props();

	/** How high a name is, with the air under it. */
	const NAME = 22;

	const desk = useDesk();
	// only what an agent just put there arrives; a screen that comes into view was there
	// svelte-ignore state_referenced_locally
	const turn = desk.arriving(shape.id);
	const app = $derived(desk.studio.app.get());
	const zoom = $derived(editor.camera.get().z);
	// the name keeps its size while the canvas zooms, until the room above the screen gets too low for it
	const scale = $derived(Math.min(1 / zoom, (LANE * 0.36) / NAME));
	// the filter leaves others: this one steps back
	const back = $derived(desk.left && !desk.left.has(shape.id));
	const theirs = $derived(desk.theirs.screens.includes(shape.id));
	const picked = $derived(
		editor.selection.get().includes(shape.id) || desk.picked?.screen === shape.id
	);
</script>

<!-- never wider than its screen -->
<div
	class="name"
	data-theirs={theirs || undefined}
	data-picked={picked || undefined}
	data-back={back || undefined}
	style="transform:scale({scale});max-width:{shape.props.w / scale}px"
>
	{shape.props.name}
</div>
<div
	class="paper"
	data-new={turn}
	style:animation-delay="{(turn ?? 0) * 45}ms"
	data-device={shape.props.device}
	data-back={back || undefined}
>
	<Screen
		root={shape.props.root}
		look={lookOf(app.look)}
		dark={app.dark}
		device={shape.props.device}
		w={shape.props.w}
		h={shape.props.h}
	/>
</div>

<style>
	.name {
		position: absolute;
		bottom: 100%;
		left: 0;
		transform-origin: 0 100%;
		padding-bottom: 6px;
		font: 400 12px/1.3 var(--w-font);
		color: var(--w-quiet);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.name[data-picked] {
		color: var(--w-ink);
		font-weight: 600;
	}
	.name[data-theirs] {
		color: var(--w-agent-ink);
	}
	[data-back] {
		opacity: 0.2;
	}
	.paper {
		transition: opacity 160ms var(--w-out);
		overflow: hidden;
		border-radius: 10px;
		box-shadow: 0 0 0 1px var(--w-line);
	}
	.paper[data-device='phone'] {
		border-radius: 32px;
	}
	.paper[data-new] {
		animation: lands 240ms var(--w-out) backwards;
	}
	@keyframes lands {
		from {
			opacity: 0;
			translate: 0 8px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.paper[data-new] {
			animation: none;
		}
	}
</style>
