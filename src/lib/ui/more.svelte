<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import DotsThree from 'phosphor-svelte/lib/DotsThree';

	/** What else can be done with a thing: the key with three dots, and its menu. */
	let {
		label,
		acts,
		size = 'small'
	}: {
		label: string;
		acts: { words: string; does: () => void; gone?: boolean }[];
		size?: 'small' | 'medium';
	} = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				class="w-key w-more"
				data-kind="bare"
				data-square
				data-small={size === 'small' || undefined}
				aria-label={label}
			>
				<DotsThree size={18} weight="bold" aria-hidden="true" />
			</button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Portal>
		<DropdownMenu.Content class="w-float w-menu" align="start" sideOffset={4}>
			{#each acts as act (act.words)}
				<DropdownMenu.Item data-gone={act.gone || undefined} onSelect={act.does}>
					{act.words}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Portal>
</DropdownMenu.Root>
