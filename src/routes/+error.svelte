<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>

<main>
	<h1>{page.status === 404 ? 'There is nothing here.' : 'Something went wrong in Studio.'}</h1>
	<p class="w-quiet">
		{page.status === 404
			? 'The app may have been moved out of its folder or renamed.'
			: 'Your apps are safe in their files.'}
	</p>
	<a class="w-key" href={resolve('/')}>All apps</a>
</main>

<style>
	main {
		width: min(560px, calc(100% - 48px));
		margin: 0 auto;
		padding-top: 22vh;
	}
	h1 {
		margin: 0;
		font: 600 24px/1.3 var(--w-font);
	}
	p {
		margin: 8px 0 20px;
	}
</style>
