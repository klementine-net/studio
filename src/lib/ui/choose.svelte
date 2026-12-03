<script lang="ts">
	/** One of a few: side by side when they fit (or where there is room: `wide`), else a list. `label` names it. */
	let {
		label,
		value,
		options,
		onchoose,
		wide = false
	}: {
		label: string;
		value: string | undefined;
		options: { id: string; label: string }[];
		onchoose: (id: string) => void;
		wide?: boolean;
	} = $props();

	// what fits a card's width: four short words
	const short = $derived(
		wide || (options.length <= 5 && options.reduce((sum, o) => sum + o.label.length + 2, 0) <= 30)
	);
</script>

{#if short}
	<div class="w-segments" role="radiogroup" aria-label={label}>
		{#each options as option (option.id)}
			<button
				type="button"
				role="radio"
				aria-checked={option.id === value}
				onclick={() => onchoose(option.id)}
			>
				{option.label}
			</button>
		{/each}
	</div>
{:else}
	<select
		class="w-field"
		aria-label={label}
		value={value ?? ''}
		onchange={(event) => onchoose(event.currentTarget.value)}
	>
		{#each options as option (option.id)}<option value={option.id}>{option.label}</option>{/each}
	</select>
{/if}
