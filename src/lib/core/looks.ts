/*
 * The looks. A look is one idea and the values that carry it: everything on every screen reads
 * them, so changing the look changes the whole app at once. Colours are written for light and
 * dark. The fonts come with Studio (Open Font License), nothing is fetched.
 */

export interface Look {
	id: string;
	title: string;
	/** The one idea, and what its one colour means. */
	idea: string;
	fonts: { words: string; heads?: string };
	/** The corner of a medium thing, in pixels; the others follow from it. */
	corner: number;
	/** How thick an edge is. */
	edge: number;
	shadow: 'soft' | 'hard' | 'none';
	colors: Record<Color, [light: string, dark: string]>;
}

export const COLORS = [
	'ground',
	'surface',
	'quiet',
	'line',
	'ink',
	'ink-quiet',
	'accent',
	'on-accent',
	'primary',
	'on-primary',
	'danger'
] as const;
export type Color = (typeof COLORS)[number];

export const LOOKS: Look[] = [
	{
		id: 'plain',
		title: 'Plain',
		idea: 'Nothing but black, white and one grey: for the first days, while it is about what the app does.',
		fonts: { words: 'Inter Tight Variable' },
		corner: 8,
		edge: 1,
		shadow: 'soft',
		colors: {
			ground: ['#ffffff', '#0c0c0c'],
			surface: ['#ffffff', '#171717'],
			quiet: ['#f5f5f5', '#1f1f1f'],
			line: ['#e3e3e3', '#303030'],
			ink: ['#111111', '#f5f5f5'],
			'ink-quiet': ['#666666', '#a3a3a3'],
			accent: ['#ededed', '#2b2b2b'],
			'on-accent': ['#111111', '#f5f5f5'],
			primary: ['#111111', '#f5f5f5'],
			'on-primary': ['#ffffff', '#111111'],
			danger: ['#c0262d', '#ff8a8a']
		}
	},
	{
		id: 'paper',
		title: 'Paper',
		idea: 'Warm paper and ink, as a kept notebook. The green says: this is yours to press.',
		fonts: { words: 'Instrument Sans Variable' },
		corner: 12,
		edge: 1,
		shadow: 'soft',
		colors: {
			ground: ['#f6f3ec', '#1a1917'],
			surface: ['#fffdf8', '#24221f'],
			quiet: ['#ece7db', '#2d2b27'],
			line: ['#ddd6c6', '#3d3a34'],
			ink: ['#24231d', '#f4f1e8'],
			'ink-quiet': ['#6b675a', '#aaa595'],
			accent: ['#dfe8dc', '#2c3a31'],
			'on-accent': ['#1f3a2c', '#d8ebdd'],
			primary: ['#2b5a43', '#9fd0b3'],
			'on-primary': ['#ffffff', '#12241a'],
			danger: ['#a8321f', '#f2a08f']
		}
	},
	{
		id: 'grid',
		title: 'Grid',
		idea: 'Everything flush left, no corners, black lines. The one red only marks where you are.',
		fonts: { words: 'Inter Tight Variable' },
		corner: 0,
		edge: 1,
		shadow: 'none',
		colors: {
			ground: ['#ffffff', '#0b0b0b'],
			surface: ['#ffffff', '#0b0b0b'],
			quiet: ['#f1f1ee', '#1b1b1b'],
			line: ['#0b0b0b', '#e8e8e8'],
			ink: ['#0b0b0b', '#f7f7f7'],
			'ink-quiet': ['#565656', '#a8a8a8'],
			accent: ['#e4002b', '#ff4d6a'],
			'on-accent': ['#ffffff', '#0b0b0b'],
			primary: ['#0b0b0b', '#f7f7f7'],
			'on-primary': ['#ffffff', '#0b0b0b'],
			danger: ['#b00020', '#ff8095']
		}
	},
	{
		id: 'soft',
		title: 'Soft',
		idea: 'Nothing has a hard corner and the heads are set in a kind serif. Violet marks what counts.',
		fonts: { words: 'DM Sans Variable', heads: 'Fraunces Variable' },
		corner: 18,
		edge: 1,
		shadow: 'soft',
		colors: {
			ground: ['#fbf7f1', '#1d1a26'],
			surface: ['#ffffff', '#282433'],
			quiet: ['#f1eadf', '#322d40'],
			line: ['#e6ddd0', '#433d54'],
			ink: ['#2a2733', '#f3effa'],
			'ink-quiet': ['#676174', '#b1a9c4'],
			accent: ['#e6dcfa', '#443a6b'],
			'on-accent': ['#33246f', '#e9e1ff'],
			primary: ['#5a3fd0', '#b9a8ff'],
			'on-primary': ['#ffffff', '#1d1440'],
			danger: ['#b3284f', '#ff9db6']
		}
	},
	{
		id: 'block',
		title: 'Block',
		idea: 'Every thing is a crate with a thick outline and a hard shadow. Yellow marks what to read first.',
		fonts: { words: 'Space Grotesk Variable' },
		corner: 4,
		edge: 2,
		shadow: 'hard',
		colors: {
			ground: ['#fffcf2', '#161616'],
			surface: ['#ffffff', '#222222'],
			quiet: ['#f4efe0', '#2e2e2e'],
			line: ['#111111', '#f4efe0'],
			ink: ['#111111', '#fffcf2'],
			'ink-quiet': ['#4f4d45', '#bdb8a8'],
			accent: ['#ffd60a', '#ffd60a'],
			'on-accent': ['#111111', '#111111'],
			primary: ['#111111', '#fffcf2'],
			'on-primary': ['#fffcf2', '#111111'],
			danger: ['#c81e3a', '#ff8fa1']
		}
	}
];

export const lookOf = (id: string): Look => LOOKS.find((look) => look.id === id) ?? LOOKS[0];

/** A look as the CSS variables a screen sets on itself. */
export function lookCss(look: Look, dark: boolean): string {
	const c = look.corner;
	return [
		...COLORS.map((name) => `--${name}:${look.colors[name][dark ? 1 : 0]}`),
		`--words:'${look.fonts.words}',system-ui,sans-serif`,
		`--heads:'${look.fonts.heads ?? look.fonts.words}',system-ui,sans-serif`,
		`--corner-small:${Math.round(c * 0.6)}px`,
		`--corner-medium:${c}px`,
		`--corner-large:${Math.round(c * 1.6)}px`,
		`--edge:${look.edge}px`,
		`--shadow:${
			{
				soft: '0 2px 6px rgb(0 0 0/.06),0 18px 44px rgb(0 0 0/.18)',
				hard: '8px 8px 0 var(--line)',
				none: 'none'
			}[look.shadow]
		}`
	].join(';');
}
