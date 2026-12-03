/* What windows and the server say to each other about an open app. */

import type { Diff, DrawRecord } from '@klementine/svelte-draw/core';
import type { App, Comment } from './app.ts';
import type { StudioFile, Touched } from './studio.ts';

/**
 * One piece of an agent's work: everything it did since the person last changed something. It is shown in
 * orange, told in the person's words, and can be taken back as one.
 */
export interface Work {
	id: string;
	/** The agent: “Claude Code”. */
	by: string;
	did: string[];
	touched: Touched;
	/** It is at it; not, once nothing came for a while. */
	going: boolean;
	at: string;
	/** Taken back by the person. */
	taken?: boolean;
}

/**
 * To every window. `from` is the window a change came from, which has it already. A picture is asked
 * of all of them, and the first that comes is taken. A window that missed something, because it was
 * just opening or its line was cut, gets the whole app as it is.
 */
export type Note = (
	| { type: 'diff'; diff: Diff<DrawRecord> }
	| { type: 'app'; app: App }
	| { type: 'comments'; comments: Comment[] }
	| { type: 'work'; work: Work }
	| { type: 'changed'; by?: string; at: string }
	| { type: 'picture'; asked: string; screen: string }
	| { type: 'whole'; file: StudioFile }
) & { from?: string };

/** What a person can do that is not on the canvas: the very methods of `Studio`, by name. */
export const ACTS = [
	'setApp',
	'writePage',
	'removePage',
	'putPage',
	'comment',
	'answer',
	'resolve',
	'reword',
	'point',
	'removeComment',
	'putComment'
] as const;
export type Act = (typeof ACTS)[number];

/** From a window: what its person changed on the canvas, or did. */
export type FromWindow = { from: string } & (
	{ type: 'diff'; diff: Diff<DrawRecord> } | { type: 'act'; act: Act; args: unknown[] }
);
