<script lang="ts">
	import '@fontsource-variable/instrument-sans';
	import '@fontsource-variable/inter-tight';
	import '@fontsource-variable/dm-sans';
	import '@fontsource-variable/fraunces';
	import '@fontsource-variable/space-grotesk';
	import '#lib/ui/window.css';
	import { Tooltip } from 'bits-ui';
	import { onMount } from 'svelte';
	import { appearance } from '#lib/ui/appearance.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => appearance.begin());
	$effect(() => {
		if (appearance.chosen) document.documentElement.dataset.theme = appearance.chosen;
		else delete document.documentElement.dataset.theme;
	});
	// What a key opens is there at once; what a hand opens grows out of what was pressed.
	const by = (how: 'keys' | 'hand') => (document.documentElement.dataset.by = how);
</script>

<svelte:window onkeydowncapture={() => by('keys')} onpointerdowncapture={() => by('hand')} />

<Tooltip.Provider delayDuration={500} skipDelayDuration={400} disableHoverableContent>
	{@render children()}
</Tooltip.Provider>
