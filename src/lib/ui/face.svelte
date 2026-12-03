<script lang="ts">
	/**
	 * Klementine's face, the mark of the product family Studio belongs to: two eyes and a small smile on her orange
	 * circle. It says nothing to a screen reader: the words beside it carry the meaning.
	 */

	// one eye, drawn round its own middle; the two stand 72 apart
	const EYE =
		'M -3.24 -22 L 3.24 -22 Q 18.36 -22 18.36 -6.88 L 18.36 15.2 Q 18.36 22 11.56 14.03 Q 0 3.57 -11.56 14.03 Q -18.36 22 -18.36 15.2 L -18.36 -6.88 Q -18.36 -22 -3.24 -22 Z';
</script>

<svg viewBox="65 70 270 270" aria-hidden="true">
	<circle cx="200" cy="205" r="135" />
	<g fill="#24231d">
		<path d={EYE} transform="translate(164 190)" />
		<path d={EYE} transform="translate(236 190)" />
	</g>
	<path
		d="M -14.3 0 Q 0 11.44 14.3 0"
		transform="translate(200 240)"
		fill="none"
		stroke="#24231d"
		stroke-width="9"
		stroke-linecap="round"
	/>
</svg>

<style>
	svg {
		display: block;
		flex: none;
		width: 40px;
		height: 40px;
	}
	circle {
		fill: var(--w-agent);
	}
</style>
