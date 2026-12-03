<script lang="ts">
	import { LANE } from '../core/lanes.js';
	import { useDesk } from '../ui/desk.svelte.js';

	/** The groups' names above their lanes: they keep their size, until the room above a lane gets too low. */
	const desk = useDesk();
	const { studio } = desk;
	const { editor } = studio;
	const camera = $derived(editor.camera.get());
	const HIGH = 28;

	const lanes = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made anew with every change
		const all = new Map<string, { group: string; x: number; y: number; end: number }>();
		for (const s of studio.screens) {
			if (!s.props.group || (desk.left && !desk.left.has(s.id))) continue;
			const key = `${s.props.group}|${s.props.device}`;
			const lane = all.get(key);
			if (!lane) all.set(key, { group: s.props.group, x: s.x, y: s.y, end: s.x + s.props.w });
			// a lane that goes on in the next row is named once
			else if (s.y === lane.y) lane.end = Math.max(lane.end, s.x + s.props.w);
		}
		return [...all];
	});
	const scale = $derived(Math.min(1, (LANE * 0.42 * camera.z) / HIGH));
</script>

<div class="groups">
	{#each lanes as [key, lane] (key)}
		{@const steps = lane.group.split(' / ')}
		<button
			tabindex="-1"
			style="translate:{lane.x * camera.z + camera.x}px calc({(lane.y - LANE * 0.36) * camera.z +
				camera.y}px - 100%);scale:{scale};max-width:{((lane.end - lane.x) * camera.z) / scale}px"
			title="Show {lane.group}"
			onclick={() =>
				desk.show(studio.screens.filter((s) => s.props.group === lane.group).map((s) => s.id))}
		>
			{#if steps.length > 1}<span>{steps.slice(0, -1).join(' / ')} /</span>{/if}
			{steps.at(-1)}
		</button>
	{/each}
</div>

<style>
	.groups {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	button {
		position: absolute;
		left: 0;
		top: 0;
		padding: 0 0 4px;
		border: 0;
		background: none;
		color: var(--w-ink);
		font: 600 15px/24px var(--w-font);
		letter-spacing: -0.01em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		transform-origin: 0 100%;
		pointer-events: auto;
		cursor: default;
	}
	span {
		font-weight: 400;
		color: var(--w-faint);
	}
</style>
