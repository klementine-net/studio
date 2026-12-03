<script lang="ts">
	import { lookCss, type Look } from '../core/looks.js';
	import type { Device } from '../core/registry.js';
	import type { Node as TreeNode } from '../core/tree.js';
	import Node from './node.svelte';

	/**
	 * A screen's inside, in a look. On the canvas it is still (`alive` off): its controls don't take
	 * the pointer, so a press picks them instead of using them.
	 */
	let {
		root,
		look,
		dark,
		alive = false,
		device = 'computer',
		w,
		h
	}: {
		root: TreeNode;
		device?: Device;
		look: Look;
		dark: boolean;
		alive?: boolean;
		w: number;
		h: number;
	} = $props();
</script>

<div
	class="screen"
	data-alive={alive || undefined}
	data-device={device}
	style="{lookCss(look, dark)};width:{w}px;height:{h}px;color-scheme:{dark ? 'dark' : 'light'}"
	inert={!alive || undefined}
>
	{#if device === 'phone'}<div class="s-status" aria-hidden="true">9:41<span></span></div>{/if}
	<Node node={root} />
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	/* a phone shows no scrollbar, and on the table nothing scrolls */
	.screen:not([data-alive]) :global(*),
	.screen[data-device='phone'] :global(*) {
		scrollbar-width: none;
	}
	.screen :global(*) {
		scrollbar-width: thin;
	}
	/* Picking is done by what lies over the screen, which asks where each node stands. */
	.screen:not([data-alive]) {
		pointer-events: none;
		user-select: none;
	}
</style>
