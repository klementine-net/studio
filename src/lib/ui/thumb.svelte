<script lang="ts">
	import Screen from '../canvas/screen.svelte';
	import { lookOf } from '../core/looks.js';
	import { DEVICES, type Device } from '../core/registry.js';
	import { grown, type NodeInput } from '../core/tree.js';
	import { useDesk } from './desk.svelte.js';

	/** A screen of the registry, small, in the app's own look: what you see is what you would get. */
	let {
		root,
		device,
		width,
		height
	}: { root: NodeInput; device: Device; width: number; height?: number } = $props();

	const desk = useDesk();
	const app = $derived(desk.studio.app.get());
	const size = $derived(DEVICES[device]);
	const scale = $derived(width / size.w);
	const tree = $derived(grown(root));
</script>

<span class="thumb" style="width:{width}px;height:{Math.min(height ?? Infinity, size.h * scale)}px">
	<span style="transform:scale({scale})">
		<Screen root={tree} look={lookOf(app.look)} dark={app.dark} {device} w={size.w} h={size.h} />
	</span>
</span>

<style>
	.thumb {
		display: block;
		overflow: hidden;
		border-radius: 6px;
		box-shadow: 0 0 0 1px var(--w-line);
		pointer-events: none;
	}
	.thumb > span {
		display: block;
		width: max-content;
		transform-origin: 0 0;
	}
</style>
