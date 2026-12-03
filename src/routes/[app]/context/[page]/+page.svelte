<script lang="ts">
	import { resolve } from '$app/paths';
	import { page as place } from '$app/state';
	import { useDesk } from '#lib/ui/desk.svelte.ts';
	import Paper from '#lib/ui/paper.svelte';

	const desk = useDesk();
	const page = $derived(desk.studio.app.get().pages.find((p) => p.id === place.params.page));
</script>

{#if page}
	{#key page.id}<Paper {page} />{/key}
{:else}
	<!-- gone: it was removed, here or by the agent -->
	<div class="gone">
		<p>This page is no longer there.</p>
		<a class="w-key" href={resolve('/[app]', { app: desk.id })}>Back to the screens</a>
	</div>
{/if}

<style>
	.gone {
		position: absolute;
		z-index: 4;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		background: var(--w-ground);
	}
</style>
