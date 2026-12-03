<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { Snippet } from 'svelte';

	/** What a key without words does, and its shortcut. Give `props` to the key. */
	let {
		words,
		keys,
		side = 'bottom',
		children
	}: {
		words: string;
		keys?: string;
		side?: 'top' | 'bottom' | 'left' | 'right';
		children: Snippet<[Record<string, unknown>]>;
	} = $props();
</script>

<Tooltip.Root>
	<Tooltip.Trigger>
		{#snippet child({ props })}{@render children(props)}{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Portal>
		<Tooltip.Content class="w-hint" sideOffset={6} {side}>
			{words}{#if keys}<kbd>{keys}</kbd>{/if}
		</Tooltip.Content>
	</Tooltip.Portal>
</Tooltip.Root>
