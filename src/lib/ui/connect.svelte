<script lang="ts">
	import { page } from '$app/state';
	import Choose from './choose.svelte';
	import Tell from './tell.svelte';

	/** How an agent comes in: one command, once, and then a sentence to begin with. */
	const address = $derived(`${page.url.origin}/mcp`);
	const AGENTS = [
		{ id: 'claude', label: 'Claude Code' },
		{ id: 'codex', label: 'Codex' },
		{ id: 'other', label: 'Another agent' }
	];
	let agent = $state('claude');
	const command = $derived(
		agent === 'claude'
			? `claude mcp add --scope user --transport http studio ${address}`
			: agent === 'codex'
				? `codex mcp add studio --url ${address}`
				: address
	);
</script>

<div class="connect">
	<Choose wide label="Your agent" value={agent} options={AGENTS} onchoose={(to) => (agent = to)} />
	<Tell
		words={command}
		code
		why={agent === 'other'
			? 'Any agent that speaks MCP over HTTP. Give it this address.'
			: 'Run this once in a terminal.'}
	/>
	<Tell
		words="Design an app in Studio. Ask me what it is for."
		why="Start your agent anew, and say what you want, for example:"
	/>
</div>

<style>
	.connect :global(.w-segments) {
		width: fit-content;
		margin-bottom: 14px;
	}
	.connect :global(.w-segments button) {
		padding: 0 12px;
	}
	.connect :global(.tell) {
		margin-bottom: 14px;
	}
	.connect :global(.tell:last-child) {
		margin-bottom: 0;
	}
</style>
