/*
 * What belongs to an app besides its screens: how it looks, in which groups its screens are, the
 * pages that say what it is (context), and the comments on it. The person and the agent write all of
 * it. An entry without `by` is the person's, one with it names the agent.
 */

/** The app as a whole: what isn't on one screen. */
export interface App {
	name: string;
	look: string;
	dark: boolean;
	/** The groups in the order they stand, each as its path: `Settings / Members`. */
	groups: string[];
	/** What somebody has to know to design it: a Readme, a plan, what was decided. */
	pages: Page[];
	/** Ordinary jobs this app does without, each with the reason: so nobody asks again. */
	without: Record<string, string>;
	/** What the registry's example calls things, and what they are called here: `{ page: 'run' }`. */
	words: Record<string, string>;
}

/** A page of context, as Markdown. */
export interface Page {
	id: string;
	title: string;
	text: string;
	/** Goes up with every change: nobody writes over what they have not read. */
	rev: number;
	by?: string;
	at: string;
}

/** What somebody said about a thing, a screen or the whole app, with the answers to it. */
export interface Comment {
	id: string;
	/** Its number, which is what people call it by: “do comment 3”. */
	n: number;
	words: string;
	by?: string;
	at: string;
	/** What it is about; nothing: the whole app. */
	on?: Spot;
	answers: { id: string; words: string; by?: string; at: string }[];
	/**
	 * Whose turn it is: `open` the agent's, `answered` the person's, `resolved` nobody's. Only the person
	 * resolves.
	 */
	state: 'open' | 'answered' | 'resolved';
}

/** A thing on a screen, or a whole screen; `about` says it in words, for when it is gone. */
export interface Spot {
	screen: string;
	node?: string;
	about: string;
}

export const NEW_APP: App = {
	name: 'New app',
	look: 'plain',
	dark: false,
	groups: [],
	pages: [],
	without: {},
	words: {}
};

/** A group's path as it is kept: `Settings/ Members ` is `Settings / Members`; empty is none. */
export const pathOf = (group: string | undefined): string | undefined =>
	(group ?? '')
		.split('/')
		.map((step) => step.trim())
		.filter(Boolean)
		.join(' / ') || undefined;

/** `group` and everything it is in, from the outside: `Settings`, `Settings / Members`. */
export const stepsOf = (group: string): string[] =>
	group.split(' / ').map((_, i, all) => all.slice(0, i + 1).join(' / '));

export const isIn = (group: string | undefined, outer: string) =>
	group === outer || !!group?.startsWith(`${outer} / `);
