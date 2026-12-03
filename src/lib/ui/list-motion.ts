import { cubicOut, quintOut } from 'svelte/easing';
import { prefersReducedMotion } from 'svelte/motion';
import type { AnimationConfig } from 'svelte/animate';
import type { TransitionConfig } from 'svelte/transition';

/*
 * A list that an agent changes while somebody looks at it, as in Tiles: what arrives rises into its place, what
 * leaves fades, and what stands around it glides to where it belongs now, so the eye can follow a change nobody
 * here made. What a key does is at its place at once.
 *
 *   {#each apps as app (app.id)}
 *     <li animate:glide in:arrive out:leave>…</li>
 *   {/each}
 */

const fromKeys = () => document.documentElement.dataset.by === 'keys';
const AT_ONCE = { duration: 0 };

export function arrive(_: Element): TransitionConfig {
	if (fromKeys()) return AT_ONCE;
	const way = prefersReducedMotion.current ? 0 : 8;
	return {
		duration: 220,
		easing: quintOut,
		css: (t, u) => `opacity:${t};translate:0 ${u * way}px`
	};
}

/** Out of the way fast: its neighbour is already on its way into the same place. */
export function leave(_: Element): TransitionConfig {
	if (fromKeys()) return AT_ONCE;
	const less = prefersReducedMotion.current ? 0 : 0.03;
	return { duration: 120, easing: cubicOut, css: (t, u) => `opacity:${t};scale:${1 - less * u}` };
}

/** To its new place by moving alone: never stretched from the old size to the new one. */
export function glide(_: Element, { from, to }: { from: DOMRect; to: DOMRect }): AnimationConfig {
	if (fromKeys() || prefersReducedMotion.current) return AT_ONCE;
	const [x, y] = [from.left - to.left, from.top - to.top];
	return { duration: 220, easing: quintOut, css: (_t, u) => `translate:${u * x}px ${u * y}px` };
}
