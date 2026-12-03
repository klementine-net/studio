<script lang="ts">
	import Check from 'phosphor-svelte/lib/Check';
	import Copy from 'phosphor-svelte/lib/Copy';

	/** A sentence for your agent, or a command for the terminal, with the key that copies it. */
	let { words, why, code = false }: { words: string; why?: string; code?: boolean } = $props();
	let done = $state<'copied' | 'not'>();

	async function copy() {
		done = await navigator.clipboard.writeText(words).then(
			() => 'copied' as const,
			() => 'not' as const
		);
		setTimeout(() => (done = undefined), 2000);
	}
</script>

<div class="tell">
	{#if why}<p>{why}</p>{/if}
	<div class="words" data-code={code || undefined}>
		<span>{words}</span>
		<button class="w-key" data-small onclick={copy}>
			{#if done === 'copied'}<Check size={13} weight="bold" aria-hidden="true" />Copied
			{:else if done === 'not'}Select it
			{:else}<Copy size={13} aria-hidden="true" />Copy{/if}
		</button>
	</div>
</div>

<style>
	.tell {
		margin: 0 0 8px;
	}
	p {
		margin: 0 8px 6px;
		font-size: 12px;
		color: var(--w-faint);
	}
	.words {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 8px 8px 12px;
		border-radius: 12px;
		background: var(--w-wash);
		line-height: 1.45;
	}
	span {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		user-select: all;
	}
	[data-code] span {
		font:
			400 12px/1.5 ui-monospace,
			'JetBrains Mono',
			monospace;
	}
	button {
		min-width: 76px;
	}
</style>
