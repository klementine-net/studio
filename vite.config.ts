import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	server: { port: Number(process.env.STUDIO_PORT ?? 5208), strictPort: true },
	// One icon per file and a library that ships Svelte: served as they are, so a new icon doesn't make
	// Vite prepare everything again and reload the page under somebody's work.
	optimizeDeps: { exclude: ['phosphor-svelte', '@klementine/svelte-draw'] },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Runes everywhere, except in libraries.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	]
});
