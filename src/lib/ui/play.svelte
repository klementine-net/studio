<script lang="ts">
	import X from 'phosphor-svelte/lib/X';
	import Screen from '../canvas/screen.svelte';
	import { lookOf } from '../core/looks.js';
	import { find } from '../core/tree.js';
	import { useDesk } from './desk.svelte.js';

	/**
	 * The app, used: one screen at a time, its controls alive, and what leads somewhere leads there.
	 * Escape or the key at the top goes back to the table, to the screen you were on.
	 */
	const desk = useDesk();
	let trail = $state<string[]>([]);
	const screen = $derived(desk.studio.screens.find((s) => s.id === desk.playing));
	const app = $derived(desk.studio.app.get());
	let room = $state({ w: 1200, h: 800 });
	const scale = $derived(
		screen ? Math.min(1, (room.w - 48) / screen.props.w, (room.h - 24) / screen.props.h) : 1
	);

	function leave() {
		const at = desk.playing;
		desk.playing = undefined;
		if (at) {
			desk.show([at]);
			desk.pickWhole(at);
		}
	}

	function press(event: MouseEvent) {
		if (!screen) return;
		// the innermost thing that leads somewhere
		for (
			let element = (event.target as Element).closest<HTMLElement>('[data-node]');
			element;
			element = element.parentElement?.closest<HTMLElement>('[data-node]') ?? null
		) {
			const node = find(screen.props.root, element.dataset.node!);
			const to = node && desk.studio.leadsTo(screen, node);
			if (!to) continue;
			if (to === 'back') {
				const before = trail.at(-1);
				if (before) [trail, desk.playing] = [trail.slice(0, -1), before];
			} else [trail, desk.playing] = [[...trail, screen.id], to];
			return;
		}
	}
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && leave()} />

{#if screen}
	<div class="play" role="dialog" aria-label="The app, used" aria-modal="true">
		<header>
			<select
				class="w-field"
				aria-label="Screen"
				value={screen.id}
				onchange={(event) => ((trail = []), (desk.playing = event.currentTarget.value))}
			>
				{#each desk.studio.screens as s (s.id)}<option value={s.id}>{s.props.name}</option>{/each}
			</select>
			<!-- svelte-ignore a11y_autofocus -->
			<button class="w-key" autofocus onclick={leave}>
				<X size={14} aria-hidden="true" />Back to the table
			</button>
		</header>
		<!-- The screen's own controls take the keys; this only follows where they lead. -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="room" bind:clientWidth={room.w} bind:clientHeight={room.h} onclick={press}>
			<div style="width:{screen.props.w * scale}px;height:{screen.props.h * scale}px">
				<div
					class="window"
					data-device={screen.props.device}
					style="width:{screen.props.w}px;transform:scale({scale})"
				>
					{#key screen.id}<Screen
							root={screen.props.root}
							look={lookOf(app.look)}
							dark={app.dark}
							alive
							device={screen.props.device}
							w={screen.props.w}
							h={screen.props.h}
						/>{/key}
				</div>
			</div>
		</div>
	</div>
{/if}

<style>
	.play {
		position: fixed;
		z-index: 10;
		inset: 0;
		display: flex;
		flex-direction: column;
		background: var(--w-table);
	}
	header {
		display: flex;
		justify-content: space-between;
		padding: 12px;
	}
	header select {
		width: 220px;
	}
	.room {
		flex: 1;
		min-height: 0;
		display: grid;
		place-items: center;
		padding-bottom: 12px;
	}
	.window {
		transform-origin: 0 0;
		overflow: hidden;
		border-radius: 12px;
		box-shadow: var(--w-float);
	}
	.window[data-device='phone'] {
		border-radius: 36px;
	}
</style>
