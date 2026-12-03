/*
 * The registry: everything Studio brings along, so that nobody, person or AI, starts from an
 * empty screen. Frames (how an app stands), jobs (what every app has around its own idea, each
 * in the ways it is done), parts and looks. It is data in this folder and needs no network.
 */

import baseline from './jobs.json' with { type: 'json' };
import { LOOKS } from './looks.ts';
import { PARTS } from './parts.ts';
import type { NodeInput } from './tree.ts';
import { FRAMES } from './ways/frames.ts';
import { WAYS } from './ways/index.ts';

/** The two kinds of window an app is designed for, apart from each other. */
export const DEVICES = {
	computer: { title: 'Computer', w: 1080, h: 720 },
	phone: { title: 'Phone', w: 375, h: 760 }
} as const;
export type Device = keyof typeof DEVICES;

/** A screen as the registry gives it, before it is on a canvas. */
export interface ScreenDraft {
	name: string;
	root: NodeInput;
}

/** One way to do a job: when to take it, what it costs, and its screens. */
export interface Way {
	id: string;
	title: string;
	/** What it looks like, in half a sentence. */
	form: string;
	when: string;
	costs: string;
	devices: Device[];
	/** Jobs its screens settle besides their own. */
	also?: string[];
	screens: (device: Device) => ScreenDraft[];
}

export interface JobGroup {
	id: string;
	title: string;
	note: string;
}

/** An ordinary job, what it covers that gets forgotten, and which apps need it. */
export interface Job {
	id: string;
	group: string;
	title: string;
	covers: string;
	/** Which apps need it: “when people sign in”; empty, every one. */
	when: string;
	/** From the start, or it can come later. */
	first: 'now' | 'later';
	/** The group its screens go to when nobody says another. */
	place: string;
	/** The ways written so far; none means that somebody has to draw it. */
	ways: Way[];
	/** What holds for every way of it. */
	rules: string[];
}

export const JOB_GROUPS = baseline.groups as JobGroup[];
const placeOf = (group: string) => baseline.groups.find((g) => g.id === group)!.title;
export const JOBS: Job[] = (baseline.jobs as Omit<Job, 'ways' | 'rules' | 'place'>[]).map(
	(job) => ({
		...job,
		place: placeOf(job.group),
		ways: WAYS[job.id]?.ways ?? [],
		rules: WAYS[job.id]?.rules ?? []
	})
);

export const jobOf = (id: string) => JOBS.find((job) => job.id === id);

/** A way by its whole name, `settings/dialog`, or a frame's, `frame/side`. */
export function wayOf(id: string): { job?: Job; way: Way } | undefined {
	const [owner, name] = id.split('/');
	if (owner === 'frame') {
		const way = FRAMES.find((frame) => frame.id === name);
		return way && { way };
	}
	const job = jobOf(owner);
	const way = job?.ways.find((w) => w.id === name);
	return way && { job, way };
}

export { FRAMES, LOOKS, PARTS };

export interface Entry {
	id: string;
	kind: 'frame' | 'job' | 'part' | 'look';
	title: string;
	line: string;
	/** A job's or a frame's ways, by their whole names. */
	ways?: string[];
}

/** Everything there is, one line each: what the panel lists and the AI searches. */
export const ENTRIES: Entry[] = [
	...FRAMES.map((way) => ({
		id: `frame/${way.id}`,
		kind: 'frame' as const,
		title: way.title,
		line: `${way.form}. ${way.when}`
	})),
	...JOBS.map((job) => ({
		id: job.id,
		kind: 'job' as const,
		title: job.title,
		line: job.covers,
		ways: job.ways.map((way) => `${job.id}/${way.id}`)
	})),
	...PARTS.map((part) => ({
		id: part.id,
		kind: 'part' as const,
		title: part.title,
		line: part.line
	})),
	...LOOKS.map((look) => ({
		id: look.id,
		kind: 'look' as const,
		title: look.title,
		line: look.idea
	}))
];

/** The entries that have every word of `query` somewhere; the ones with it in the title first. */
export function searched(query: string, kind?: Entry['kind']): Entry[] {
	const asked = query.toLowerCase().split(/\s+/).filter(Boolean);
	const said = (entry: Entry) =>
		`${entry.id} ${entry.title} ${entry.line} ${entry.ways?.join(' ') ?? ''}`.toLowerCase();
	const hits = ENTRIES.filter(
		(entry) => (!kind || entry.kind === kind) && asked.every((word) => said(entry).includes(word))
	);
	const front = (entry: Entry) =>
		asked.some((w) => entry.title.toLowerCase().includes(w)) ? 0 : 1;
	return hits.sort((a, b) => front(a) - front(b));
}
