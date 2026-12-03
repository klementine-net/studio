/*
 * One app being designed: its screens on a canvas, and what is true of the app as a whole. Every
 * change goes through here, whoever makes it. The person's panel and the AI's tools call the very
 * same methods, so there is nothing one of them can do and the other can't.
 */

import {
	Atom,
	atom,
	corePlugins,
	Editor,
	type DocumentFile,
	type DrawPlugin,
	type ShapeRecord
} from '@klementine/svelte-draw/core';
import { partOf } from './parts.ts';
import { isIn, NEW_APP, pathOf, type App, type Comment, type Page, type Spot } from './app.ts';
import { beside, groupsOf, laid } from './lanes.ts';
import { DEVICES, jobOf, JOBS, LOOKS, wayOf, type Device, type Job } from './registry.ts';
import { ScreenUtil, type ScreenProps, type ScreenShape } from './screen.ts';
import {
	changed,
	copied,
	everyNode,
	find,
	grown,
	inserted,
	moved,
	placeOf,
	removed,
	walk,
	wrapped,
	type BoxNode,
	type Go,
	type Node,
	type NodeInput,
	type PartNode,
	type Prop
} from './tree.ts';
import { problemsOf, problemsOfProps, problemsOfSet } from './valid.ts';

/** A change that was refused: `code` is stable, `message` says what to do instead. */
export class Refused extends Error {
	readonly code: string;
	constructor(code: string, message: string) {
		super(message);
		this.code = code;
	}
}

/** Where a thing goes: into a box (at a place in it, else at the end), or beside something. */
type Place = { into?: string; at?: number; before?: string; after?: string };

/** One step of a change to a screen. A step that makes something can name it (`as`) for the next ones. */
export type Edit =
	| { do: 'set'; id: string; set: Record<string, unknown> }
	| ({ do: 'insert'; node: NodeInput; as?: string } & Place)
	| ({ do: 'move'; id: string } & Place)
	| { do: 'remove'; id: string }
	| { do: 'wrap'; id: string; set?: Partial<BoxNode>; as?: string }
	| { do: 'copy'; id: string; as?: string };

/** What each step has to say, and what it may. */
const STEP_KEYS: Record<string, { must: string[]; may: string[] }> = {
	set: { must: ['id', 'set'], may: [] },
	insert: { must: ['node'], may: ['into', 'at', 'before', 'after', 'as'] },
	move: { must: ['id'], may: ['into', 'at', 'before', 'after'] },
	remove: { must: ['id'], may: [] },
	wrap: { must: ['id'], may: ['set', 'as'] },
	copy: { must: ['id'], may: ['as'] }
};

/** What a change touched: shown in orange when it was the agent's. */
export interface Touched {
	screens: string[];
	nodes: string[];
}

/** A file: the app and its canvas, as plain JSON. */
export interface StudioFile {
	studio: 2;
	/** Who changed it last, and when; without a name it was the person. */
	changed?: { by?: string; at: string };
	app: App;
	comments: Comment[];
	board: DocumentFile;
}

export const screenPlugin: DrawPlugin = { name: 'screen', shapes: [ScreenUtil] };

/** Between two screens somebody arranged by hand. */
const APART = 80;

/** What the registry's example is called and is about: in another app these words are left over. */
const EXAMPLE = 'Homebook';
const EXAMPLE_NAMES =
	/\b(homebook(\.app)?|lindenstrasse 12|kitchen quotes|household insurance|paint colours)\b/gi;
const EXAMPLE_THINGS = /\bpages?\b/gi;

/** The box every screen has in common: where the app's places are. */
const PLACES = 'Places';

/** What is written on a place that is open, and which one in the row it is. */
const openPlace = (places: Node) => {
	const all = [...walk(places)].filter((n): n is PartNode => n.kind === 'part' && n.part === 'nav');
	const index = all.findIndex((n) => n.props.here);
	return { index, label: all[index]?.props.label };
};

/** `places` as a copy for another screen, with the place open there that was open before. */
function placesFor(places: Node, before: Node): Node {
	const was = openPlace(before);
	const copy = copied(places);
	const all = [...walk(copy)].filter((n): n is PartNode => n.kind === 'part' && n.part === 'nav');
	const open =
		all.find((n) => n.props.label === was.label) ??
		(all.some((n) => n.props.label === was.label) ? undefined : all[was.index]);
	return all.reduce<Node>(
		(root, nav) =>
			changed(root, nav.id, (n) => ({
				...(n as PartNode),
				props: { ...(n as PartNode).props, here: nav.id === open?.id }
			})),
		copy
	);
}

const newId = (letter: string) => letter + Math.random().toString(36).slice(2, 9);

export class Studio {
	readonly editor: Editor;
	readonly app: Atom<App>;
	readonly comments: Atom<Comment[]>;

	constructor(options: { editor?: Editor; app?: Partial<App>; comments?: Comment[] } = {}) {
		this.editor = options.editor ?? new Editor({ plugins: [...corePlugins, screenPlugin] });
		this.app = atom({ ...NEW_APP, ...options.app });
		this.comments = atom(options.comments ?? []);
	}

	/** Runs `change` as one step of undo, whatever it is made of. */
	act<T>(change: () => T): T {
		this.editor.history.mark();
		return change();
	}

	/** Every screen, in the order they lie: lane by lane, left to right. */
	get screens(): ScreenShape[] {
		return this.editor
			.getShapes()
			.filter((shape): shape is ScreenShape => shape.kind === 'screen')
			.sort((a, b) => a.y - b.y || a.x - b.x);
	}

	/** A screen by its id, or by its name when only one has it. */
	screen(id: string): ScreenShape {
		const shape = this.editor.getShape(id) ?? this.#named(id);
		if (shape?.kind !== 'screen')
			throw new Refused(
				'screen_not_found',
				`There is no screen ${id}. There are ${this.screens.map((s) => `${s.id} (${s.props.name})`).join(', ') || 'none yet'}.`
			);
		return shape as ScreenShape;
	}

	#named(name: string): ScreenShape | undefined {
		const named = this.screens.filter((s) => s.props.name === name);
		return named.length === 1 ? named[0] : undefined;
	}

	/** Names of screens that are just coming: nothing is led elsewhere meanwhile. */
	#coming = new Set<string>();

	/** The screen meant by a name, a job or `start`, for the same window; its own way's first. */
	#meant(to: string, from: ScreenProps): ScreenShape | undefined {
		const all = this.screens.filter((s) => s.props.device === from.device);
		if (to === 'start') return all.find((s) => !s.props.job);
		if (to.startsWith('job:')) return all.find((s) => s.props.job === to.slice(4));
		if (this.#coming.has(to)) return undefined;
		const named = all.filter((s) => s.props.name === to);
		return named.find((s) => from.way && s.props.way === from.way) ?? named[0];
	}

	/** Things that lead to a screen by its name lead to the screen itself. */
	#led = (root: Node, from: ScreenProps): Node =>
		everyNode(root, (node) => {
			const to = node.go?.to;
			if (!to || to === 'back' || this.editor.getShape(to)) return node;
			const meant = this.#meant(to, from);
			return meant ? { ...node, go: { to: meant.id } } : node;
		});

	/** Where a press on a thing leads: a screen's id, `back`, or nowhere. A place leads to the screen with its name. */
	leadsTo(screen: ScreenShape, node: Node): string | undefined {
		const to = node.go?.to;
		// the way to Settings, on Settings itself, leads nowhere
		if (to === screen.id) return undefined;
		if (to) return to === 'back' || this.editor.getShape(to) ? to : undefined;
		if (node.kind !== 'part' || node.part !== 'nav' || node.props.here) return undefined;
		const meant = this.#meant(String(node.props.label), screen.props);
		return meant?.id === screen.id ? undefined : meant?.id;
	}

	/** Ordinary jobs that have no screen and were not left out, with when an app needs them. */
	get undone(): Job[] {
		const { without } = this.app.get();
		const done = new Set(this.screens.flatMap((s) => [s.props.job, ...(s.props.also ?? [])]));
		return JOBS.filter((job) => !done.has(job.id) && !without[job.id]);
	}

	/* The app as a whole */

	setApp(
		patch: Partial<Pick<App, 'name' | 'look' | 'dark' | 'groups' | 'words'>> & {
			without?: Record<string, string | null>;
		}
	) {
		const app = this.app.peek();
		if (patch.look !== undefined && !LOOKS.some((look) => look.id === patch.look))
			throw new Refused(
				'look_not_found',
				`There is no look "${patch.look}". There are ${LOOKS.map((l) => l.id).join(', ')}.`
			);
		const without = { ...app.without };
		for (const [id, why] of Object.entries(patch.without ?? {})) {
			if (!jobOf(id)) throw new Refused('job_not_found', `There is no job "${id}".`);
			if (why === null) delete without[id];
			else if (!why?.trim())
				throw new Refused('reason_missing', `Say in one sentence why this app does without ${id}.`);
			else without[id] = why.trim();
		}
		if (!Object.values(patch.words ?? {}).every((word) => typeof word === 'string'))
			throw new Refused('words_invalid', 'words is {"a word of the example": "the word here"}.');
		const groups = patch.groups?.flatMap((group) => pathOf(group) ?? []) ?? app.groups;
		this.app.set({ ...app, ...patch, groups, without, words: { ...app.words, ...patch.words } });
	}

	/* Context: the pages that say what the app is */

	/** A page by its id or its title. */
	page(id: string): Page {
		const { pages } = this.app.peek();
		const page =
			pages.find((p) => p.id === id) ??
			pages.find((p) => p.title.toLowerCase() === id.toLowerCase());
		if (!page)
			throw new Refused(
				'page_not_found',
				`There is no page “${id}”. There are ${pages.map((p) => p.title).join(', ') || 'none yet'}.`
			);
		return page;
	}

	/**
	 * Writes a page, or begins one. With `rev`, only when nobody has written since that one: an agent says
	 * what it read, a person sees the page while writing.
	 */
	writePage(page: { id?: string; title?: string; text?: string; rev?: number; by?: string }): Page {
		const { pages } = this.app.peek();
		const old = pages.find((p) => p.id === page.id);
		if (old && page.rev !== undefined && page.rev !== old.rev)
			throw new Refused(
				'page_changed',
				`“${old.title}” was changed by ${old.by ?? 'the person'} since you read it (it is at ${old.rev}). Read it again and keep what is new.`
			);
		const title = (page.title ?? old?.title ?? '').trim() || 'Untitled';
		const made: Page = {
			id: old?.id ?? page.id ?? newId('p'),
			title,
			text: page.text ?? old?.text ?? '',
			rev: (old?.rev ?? 0) + 1,
			by: page.by,
			at: new Date().toISOString()
		};
		this.app.set({
			...this.app.peek(),
			pages: old ? pages.map((p) => (p === old ? made : p)) : [...pages, made]
		});
		return made;
	}

	removePage(id: string): Page {
		const page = this.page(id);
		const app = this.app.peek();
		this.app.set({ ...app, pages: app.pages.filter((p) => p !== page) });
		return page;
	}

	/** Brings a removed page back to where it stood. */
	putPage(page: Page, at: number) {
		const app = this.app.peek();
		if (app.pages.some((p) => p.id === page.id)) return;
		this.app.set({ ...app, pages: app.pages.toSpliced(at, 0, page) });
	}

	/* Comments */

	commentOf(id: string): Comment {
		const comment = this.comments.peek().find((c) => c.id === id);
		if (!comment) throw new Refused('comment_not_found', `There is no comment ${id}.`);
		return comment;
	}

	/** What a comment on a thing is about, in words that stay when the thing is gone. */
	spot(screen: string, node?: string): Spot {
		const s = this.screen(screen);
		const at = node === undefined ? undefined : this.#nodeOn(s, node);
		const whole = !at || at.id === s.props.root.id;
		return {
			screen: s.id,
			...(whole ? {} : { node: at.id }),
			about: whole ? `“${s.props.name}”` : `“${title(at)}” on “${s.props.name}”`
		};
	}

	#nodeOn(screen: ScreenShape, id: string): Node {
		const nodes = [...walk(screen.props.root)];
		const named = nodes.filter((n) => n.name === id);
		const node = nodes.find((n) => n.id === id) ?? (named.length === 1 ? named[0] : undefined);
		if (!node)
			throw new Refused(
				'node_not_found',
				named.length
					? `${named.length} things on ${screen.props.name} are called ${id}, so use an id.`
					: `There is nothing called ${id} on ${screen.props.name}.`
			);
		return node;
	}

	/** Says something about a thing, a screen or the whole app. From an agent it waits for the person. */
	comment(comment: { id?: string; words: string; on?: Spot; by?: string }): Comment {
		const made: Comment = {
			id: comment.id ?? newId('c'),
			n: Math.max(0, ...this.comments.peek().map((c) => c.n)) + 1,
			words: worded(comment.words),
			...(comment.by ? { by: comment.by } : {}),
			at: new Date().toISOString(),
			...(comment.on ? { on: comment.on } : {}),
			answers: [],
			state: comment.by ? 'answered' : 'open'
		};
		this.comments.set([...this.comments.peek(), made]);
		return made;
	}

	/** Answers a comment: an agent's answer gives the turn to the person, the person's gives it back. */
	answer(id: string, answer: { id?: string; words: string; by?: string }) {
		const { words, by } = answer;
		const said = {
			id: answer.id ?? newId('a'),
			words: worded(words),
			...(by ? { by } : {}),
			at: new Date().toISOString()
		};
		this.#comment(id, (c) => ({
			...c,
			answers: [...c.answers, said],
			state: by ? 'answered' : 'open'
		}));
	}

	/** Puts a comment away, or gets it out again. */
	resolve(id: string, resolved = true) {
		this.#comment(id, (c) => ({
			...c,
			state: resolved
				? 'resolved'
				: (c.answers.at(-1)?.by ?? (c.answers.length ? undefined : c.by))
					? 'answered'
					: 'open'
		}));
	}

	/** Other words for a comment, or for an answer to it. */
	reword(id: string, words: string, answer?: string) {
		const next = worded(words);
		this.#comment(id, (c) =>
			answer
				? { ...c, answers: c.answers.map((a) => (a.id === answer ? { ...a, words: next } : a)) }
				: { ...c, words: next }
		);
	}

	removeComment(id: string): Comment {
		const comment = this.commentOf(id);
		this.comments.set(this.comments.peek().filter((c) => c !== comment));
		return comment;
	}

	putComment(comment: Comment) {
		if (!this.comments.peek().some((c) => c.id === comment.id))
			this.comments.set(
				[...this.comments.peek(), comment].sort((a, b) => a.at.localeCompare(b.at))
			);
	}

	/** Says what a comment is on now: the screen it was on gave way to another. */
	point(id: string, on: Spot) {
		this.#comment(id, (c) => ({ ...c, on }));
	}

	#comment(id: string, change: (comment: Comment) => Comment) {
		const old = this.commentOf(id);
		this.comments.set(this.comments.peek().map((c) => (c === old ? change(c) : c)));
	}

	/* Screens */

	/** The groups that have a screen, in the order they stand. */
	get groups(): string[] {
		return groupsOf(this.screens, this.app.get().groups);
	}

	/** Where every screen would lie if all were laid out now; what already lies so is left out. */
	untidy(): { id: string; x: number; y: number }[] {
		const places = laid(this.screens, this.app.get().groups);
		// the whole may stand anywhere: only how things lie to each other counts
		const first = places[0] && this.screen(places[0].id);
		return places
			.map((p) => ({ ...p, x: p.x + first!.x, y: p.y + first!.y }))
			.filter((p) => this.screen(p.id).x !== p.x || this.screen(p.id).y !== p.y);
	}

	/** Lays every screen out anew. Notes stay where they are; arrows follow what they hold on to. */
	tidy() {
		this.editor.updateShapes(this.untidy());
	}

	/**
	 * Puts screens into groups, in the order they are named, and the groups in that order too. Groups and
	 * screens that aren't named stay as they are, after these. A group is a path: `Settings / Members`.
	 */
	arrange(groups: { group?: string; screens: string[] }[]): string[] {
		const wanted = groups.map(({ group, screens }) => ({
			group: pathOf(group),
			screens: screens.map((id) => this.screen(id).id)
		}));
		const named = wanted.flatMap((g) => g.screens);
		const twice = named.find((id, i) => named.indexOf(id) !== i);
		if (twice)
			throw new Refused(
				'screen_twice',
				`${this.screen(twice).props.name} is in two groups. It stands in one.`
			);
		const before = this.groups;
		const order = new Map(named.map((id, i) => [id, i]));
		this.editor.store.transact(() => {
			for (const { group, screens } of wanted)
				for (const id of screens)
					if (this.screen(id).props.group !== group)
						this.editor.updateShape(id, { props: { group } });
			const first = wanted.flatMap((g) => g.group ?? []);
			// a single group is put in order inside and stays where it stood
			const next =
				wanted.length > 1
					? [...new Set([...first, ...before])]
					: [...new Set([...before, ...first])];
			this.app.set({ ...this.app.peek(), groups: next });
			const sorted = this.screens.sort(
				(a, b) => (order.get(a.id) ?? named.length) - (order.get(b.id) ?? named.length)
			);
			if (sorted.length) this.#layOut(sorted);
		});
		return named;
	}

	/** Another name for a group, also for the ones inside it; none: its screens stand in what it was in. */
	renameGroup(group: string, to: string | undefined) {
		const next = pathOf(to);
		const said = (path: string) =>
			pathOf([next, path.slice(group.length).replace(/^ \/ /, '')].filter(Boolean).join(' / '));
		for (const s of this.screens)
			if (isIn(s.props.group, group))
				this.editor.updateShape(s.id, { props: { group: said(s.props.group!) } });
		const app = this.app.peek();
		this.app.set({
			...app,
			groups: [...new Set(app.groups.flatMap((g) => (isIn(g, group) ? (said(g) ?? []) : g)))]
		});
	}

	addScreen(screen: {
		name: string;
		device?: Device;
		root?: NodeInput;
		group?: string;
		job?: string;
		way?: string;
		also?: string[];
	}): ScreenShape {
		const device = screen.device ?? 'computer';
		if (!DEVICES[device])
			throw new Refused(
				'device_not_found',
				`A screen is for ${Object.keys(DEVICES).join(' or ')}.`
			);
		if (screen.job && !jobOf(screen.job))
			throw new Refused('job_not_found', `There is no job "${screen.job}".`);
		const problems = screen.root ? problemsOf(screen.root) : [];
		if (problems.length) throw new Refused('tree_invalid', problems.join(' '));
		const { w, h } = DEVICES[device];
		const root = grown(
			screen.root ?? {
				flow: 'column',
				w: 'fill',
				h: 'fill',
				pad: 24,
				gap: 16,
				fill: 'ground',
				children: []
			}
		);
		const props: ScreenProps = {
			w,
			h,
			name: screen.name,
			device,
			group: pathOf(screen.group),
			job: screen.job,
			also: screen.also,
			way: screen.way,
			root: root.kind === 'box' ? { ...root, w: 'fill', h: 'fill' } : root
		};
		// a table that is in order stays so; on one somebody arranged by hand nothing is moved
		const tidy = !this.untidy().length;
		const last = this.screens.at(-1);
		const made = this.editor.createShape({
			kind: 'screen',
			x: last?.x ?? 0,
			y: last ? last.y + last.props.h + 1 : 0,
			props
		}) as ScreenShape;
		if (tidy) this.tidy();
		else this.editor.updateShape(made.id, beside(this.screens, made));
		// what was to lead here before it was there, does now
		this.#lead();
		return this.screen(made.id);
	}

	/**
	 * Puts a way of the registry on the canvas (`settings/dialog`): all its screens, side by side.
	 * The example's own name becomes the app's, and what else is called otherwise here (`app.words`) is put
	 * otherwise. Without a `group` they go to where the registry has them.
	 */
	addWay(id: string, device: Device = 'computer', group?: string): ScreenShape[] {
		const found = wayOf(id);
		if (!found) throw new Refused('way_not_found', `There is no way "${id}" in the registry.`);
		const { job, way } = found;
		if (!way.devices.includes(device))
			throw new Refused('way_not_for_device', `${way.title} is for ${way.devices.join(' and ')}.`);
		// the example's places give way to the ones this app has
		const places = this.#places(device);
		const name = this.app.peek().name;
		const own: Record<string, string> =
			name === NEW_APP.name ? {} : { [`${EXAMPLE}.app`]: `${slug(name)}.app`, [EXAMPLE]: name };
		const said = wordsOf({ ...own, ...this.app.peek().words });
		const drafts = way.screens(device).map((draft) => ({ ...draft, name: said(draft.name) }));
		this.#coming = new Set(drafts.map((draft) => draft.name));
		const all = drafts.map((draft) => {
			const made = this.addScreen({
				name: draft.name,
				root: draft.root,
				device,
				group: group ?? job?.place,
				job: job?.id,
				also: way.also,
				way: id
			});
			this.editor.updateShape(made.id, { props: { root: reworded(made.props.root, said) } });
			const screen = this.screen(made.id);
			const theirs = places && [...walk(screen.props.root)].filter((n) => n.name === PLACES);
			if (!theirs?.length) return screen;
			const root = theirs.reduce(
				(root, box) => changed(root, box.id, (before) => placesFor(places!, before)),
				screen.props.root
			);
			this.editor.updateShape(screen.id, { props: { root } });
			return screen;
		});
		this.#coming.clear();
		this.#lead();
		return all.map(({ id }) => this.screen(id));
	}

	/** Connects what can be connected now: after every new screen. */
	#lead() {
		for (const { id, props } of this.screens) {
			const root = this.#led(props.root, props);
			if (root !== props.root) this.editor.updateShape(id, { props: { root } });
		}
	}

	/** The box with the app's places, from a screen of its own idea. */
	#places(device: Device): Node | undefined {
		for (const screen of this.screens.filter((s) => !s.props.job && s.props.device === device))
			for (const node of walk(screen.props.root)) if (node.name === PLACES) return node;
		return undefined;
	}

	/** Where else there is a box with the same name, on screens for the same window. */
	sameAs(screenId: string, nodeId: string): { screen: string; node: Node }[] {
		const from = this.screen(screenId);
		const node = find(from.props.root, nodeId);
		if (!node?.name) return [];
		return this.screens
			.filter((s) => s.id !== screenId && s.props.device === from.props.device)
			.flatMap((s) =>
				[...walk(s.props.root)]
					.filter((n) => n.name === node.name)
					.map((n) => ({ screen: s.id, node: n }))
			);
	}

	/** Makes every box with the same name like this one; each keeps the place that is open there. */
	spread(screenId: string, nodeId: string): Touched {
		const node = find(this.screen(screenId).props.root, nodeId);
		if (!node?.name)
			throw new Refused(
				'node_without_name',
				'Only a box with a name can be the same on other screens. Give it one.'
			);
		const others = this.sameAs(screenId, nodeId);
		if (!others.length)
			throw new Refused('nothing_same', `No other screen has a box called “${node.name}”.`);
		const nodes: string[] = [];
		this.editor.store.transact(() => {
			for (const other of others) {
				const next = placesFor(node, other.node);
				nodes.push(next.id);
				this.editor.updateShape(other.screen, {
					props: { root: changed(this.screen(other.screen).props.root, other.node.id, () => next) }
				});
			}
		});
		return { screens: [...new Set(others.map((o) => o.screen))], nodes };
	}

	/** The same job in another way, in the place of the screens it has now. */
	takeWay(id: string, device: Device = 'computer'): ScreenShape[] {
		const job = wayOf(id)?.job;
		const before = this.screens;
		const old = before.filter((s) => job && s.props.job === job.id && s.props.device === device);
		const tidy = !this.untidy().length;
		this.editor.deleteShapes(old.map((s) => s.id));
		const made = this.addWay(id, device, old[0]?.props.group);
		const instead = new Map(
			old.map((o) => [o.id, (made.find((m) => m.props.name === o.props.name) ?? made[0]).id])
		);
		for (const { id, props } of this.screens) {
			const root = everyNode(props.root, (node) => {
				const to = node.go && instead.get(node.go.to);
				return to ? { ...node, go: { to } } : node;
			});
			if (root !== props.root) this.editor.updateShape(id, { props: { root } });
		}
		// they stand where the old ones stood
		if (old[0] && tidy)
			this.#layOut(before.flatMap((s) => (s === old[0] ? made : old.includes(s) ? [] : s)));
		else if (old[0])
			made.reduce((x, s) => {
				this.editor.updateShape(s.id, { x, y: old[0].y });
				return x + s.props.w + APART;
			}, old[0].x);
		// what was said about the old ones is about the new ones
		if (this.comments.peek().some((c) => c.on && instead.has(c.on.screen)))
			this.comments.set(
				this.comments
					.peek()
					.map((c) =>
						c.on && instead.has(c.on.screen)
							? { ...c, on: { screen: instead.get(c.on.screen)!, about: c.on.about } }
							: c
					)
			);
		return made.map((s) => this.screen(s.id));
	}

	/** Lays the screens out in this order, from where the first one is. */
	#layOut(screens: ScreenShape[]) {
		if (!screens.length) return;
		const at = this.screens[0];
		this.editor.updateShapes(
			laid(
				screens.map((s) => this.screen(s.id)),
				this.app.peek().groups
			).map((p) => ({ ...p, x: p.x + at.x, y: p.y + at.y }))
		);
	}

	/** Its name, its group (empty: none), the job it is for (empty: the app's own idea), and what it settles besides. */
	setScreen(id: string, patch: { name?: string; group?: string; job?: string; also?: string[] }) {
		const screen = this.screen(id);
		for (const job of [patch.job, ...(patch.also ?? [])])
			if (job && !jobOf(job)) throw new Refused('job_not_found', `There is no job "${job}".`);
		const job = patch.job === undefined ? screen.props.job : patch.job || undefined;
		const also = [...new Set(patch.also ?? screen.props.also ?? [])].filter(
			(other) => other !== job
		);
		this.editor.updateShape(screen.id, {
			props: {
				...(patch.name ? { name: patch.name } : {}),
				...(patch.group === undefined ? {} : { group: pathOf(patch.group) }),
				job,
				also: also.length ? also : undefined
			}
		});
	}

	removeScreens(ids: string[]) {
		const tidy = !this.untidy().length;
		this.editor.deleteShapes(ids.map((id) => this.screen(id).id));
		if (tidy) this.tidy();
	}

	/* What is in a screen */

	/**
	 * Changes a screen in one go: every step works on what the one before left, and if one of them
	 * can't be done, none is. Returns what was touched, and the ids of what steps named.
	 */
	edit(screenId: string, edits: Edit[]): Touched & { made: Record<string, string> } {
		const screen = this.screen(screenId);
		let root = screen.props.root;
		const nodes = new Set<string>();
		const made: Record<string, string> = {};
		// by its id, by what a step before called it, or by its name when only one thing has it
		const idOf = (id: unknown, step: string) => {
			const real = made[id as string] ?? id;
			if (typeof real === 'string' && find(root, real)) return real;
			const named = [...walk(root)].filter((n) => n.name === id);
			if (named.length === 1) return named[0].id;
			throw new Refused(
				'node_not_found',
				`${step}: ${named.length ? `${named.length} things are called ${String(id)}, so use an id` : `there is nothing called ${String(id)} on ${screen.props.name}`}.`
			);
		};
		// the box a step puts something into, and its place there
		const placeIn = (edit: Place, step: string, tree: () => Node = () => root) => {
			const said = (['into', 'before', 'after'] as const).filter((key) => edit[key] !== undefined);
			if (said.length !== 1)
				throw new Refused('step_invalid', `${step}: say where with one of into, before or after.`);
			if (said[0] === 'into') return { into: idOf(edit.into, step), at: edit.at };
			const beside = placeOf(tree(), idOf(edit[said[0]], step));
			if (!beside)
				throw new Refused(
					'step_invalid',
					`${step}: nothing stands beside the whole screen. Use into.`
				);
			return { into: beside.parent.id, at: beside.index + (said[0] === 'after' ? 1 : 0) };
		};
		edits.forEach((edit, i) => {
			const step = `Step ${i + 1} (${edit?.do})`;
			const wants = STEP_KEYS[edit?.do];
			if (!wants)
				throw new Refused(
					'step_invalid',
					`Step ${i + 1}: do is one of ${Object.keys(STEP_KEYS).join(', ')}.`
				);
			const extra = Object.keys(edit).filter(
				(key) => key !== 'do' && !wants.may.includes(key) && !wants.must.includes(key)
			);
			const lacks = wants.must.filter(
				(key) => (edit as Record<string, unknown>)[key] === undefined
			);
			if (extra.length || lacks.length)
				throw new Refused(
					'step_invalid',
					`${step} is {"do":"${edit.do}",${[...wants.must.map((k) => `"${k}"`), ...wants.may.map((k) => `"${k}"?`)].join(',')}}.${lacks.length ? ` It lacks ${lacks.join(', ')}.` : ''}${extra.length ? ` It has no ${extra.join(', ')}${edit.do === 'set' ? ': what is set goes into set, a part’s props into set.props' : ''}.` : ''}`
				);
			const refuse = (problems: string[]) => {
				if (problems.length) throw new Refused('step_invalid', problems.join(' '));
			};
			switch (edit.do) {
				case 'set': {
					const id = idOf(edit.id, step);
					const node = find(root, id)!;
					const { props, children, ...rest } = edit.set as {
						props?: Record<string, Prop>;
						children?: unknown;
					} & Record<string, unknown>;
					if (children !== undefined)
						refuse([
							`${step}: set changes one thing. Use insert, move and remove for what is in it.`
						]);
					// null takes a setting away
					refuse(
						problemsOfSet(
							node.kind,
							Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null)),
							step
						)
					);
					if (props)
						refuse(
							node.kind === 'part'
								? problemsOfProps(node.part, props, step)
								: [`${step}: only a part has props.`]
						);
					root = changed(root, id, (old) => {
						const next: Record<string, unknown> = { ...old, ...rest };
						for (const [key, value] of Object.entries(rest)) if (value === null) delete next[key];
						if (props && old.kind === 'part') next.props = { ...old.props, ...props };
						return next as unknown as Node;
					});
					nodes.add(id);
					break;
				}
				case 'insert': {
					const { into, at } = placeIn(edit, step);
					if (find(root, into)!.kind !== 'box') refuse([`${step}: only a box holds other things.`]);
					refuse(problemsOf(edit.node, step));
					const node = grown(edit.node);
					root = inserted(root, into, node, at);
					nodes.add(node.id);
					if (edit.as) made[edit.as] = node.id;
					break;
				}
				case 'move': {
					const id = idOf(edit.id, step);
					// beside something: counted as if it were already taken out
					const { into, at } = placeIn(edit, step, () => removed(root, id));
					const next = moved(root, id, into, at);
					if (next === root)
						refuse([`${step}: a thing can’t be moved into itself, and the whole screen stays.`]);
					root = next;
					nodes.add(id);
					break;
				}
				case 'remove': {
					const id = idOf(edit.id, step);
					if (id === root.id) refuse([`${step}: the whole screen is removed with the screen.`]);
					nodes.add(placeOf(root, id)!.parent.id);
					root = removed(root, id);
					break;
				}
				case 'wrap': {
					const id = idOf(edit.id, step);
					refuse(problemsOfSet('box', (edit.set ?? {}) as Record<string, unknown>, step));
					const outer = id === root.id ? undefined : placeOf(root, id);
					root = wrapped(root, id, edit.set);
					const around = outer
						? (find(root, outer.parent.id) as BoxNode).children[outer.index]
						: root;
					nodes.add(around.id);
					if (edit.as) made[edit.as] = around.id;
					break;
				}
				case 'copy': {
					const id = idOf(edit.id, step);
					const place = placeOf(root, id);
					if (!place) refuse([`${step}: the whole screen is copied with the screen.`]);
					const copy = copied(find(root, id)!);
					root = inserted(root, place!.parent.id, copy, place!.index + 1);
					nodes.add(copy.id);
					if (edit.as) made[edit.as] = copy.id;
				}
			}
		});
		root = this.#led(root, screen.props);
		if (root !== screen.props.root) this.editor.updateShape(screen.id, { props: { root } });
		return { screens: [screen.id], nodes: [...nodes].filter((id) => find(root, id)), made };
	}

	/* Looking over it */

	/**
	 * Every thing on every screen that has these words, as they are written; with `put`, others are written in
	 * their place. All of it is one change.
	 */
	wordsOn(words: string, put?: string): Touched & { found: { screen: string; node: Node }[] } {
		const has = worded(words);
		const found: { screen: string; node: Node }[] = [];
		const said = (text: string) => text.replaceAll(has, put ?? has);
		for (const { id, props } of this.screens) {
			const before = found.length;
			const root = everyNode(props.root, (node) => {
				const next = resaid(node, said);
				if (!readOn(node).some((text) => text.includes(has))) return node;
				found.push({ screen: id, node: next });
				return next;
			});
			if (put !== undefined && found.length > before)
				this.editor.updateShape(id, { props: { root } });
		}
		return {
			screens: put === undefined ? [] : [...new Set(found.map((f) => f.screen))],
			nodes: put === undefined ? [] : found.map((f) => f.node.id),
			found
		};
	}

	/** What the person wrote on the table, and the screen it lies at. */
	get notes(): { text: string; at?: string }[] {
		const far = (a: ShapeRecord, s: ScreenShape) =>
			Math.hypot(
				Math.max(s.x - a.x, 0, a.x - (s.x + s.props.w)),
				Math.max(s.y - a.y, 0, a.y - (s.y + s.props.h))
			);
		return this.editor.getShapes().flatMap((shape) => {
			const text = String((shape.props as { text?: unknown }).text ?? '').trim();
			if (shape.kind === 'screen' || !text) return [];
			const near = this.screens.toSorted((a, b) => far(shape, a) - far(shape, b))[0];
			return [{ text, at: near && far(shape, near) < 400 ? near.props.name : undefined }];
		});
	}

	/** What a person would miss, each with where it is. */
	findings(): { at: string; what: string }[] {
		const ids = new Set(this.screens.map((s) => s.id));
		const example = this.app.get().name === EXAMPLE;
		// an app can be about pages itself, or has said what they are called here
		const { words } = this.app.get();
		const pages =
			!!(words.page || words.pages) ||
			this.screens.some(
				(s) =>
					!s.props.job &&
					[...walk(s.props.root)].some(
						(n) => n.kind === 'part' && n.part === 'nav' && n.props.label === 'Pages'
					)
			);
		const all: { at: string; what: string }[] = [];
		const { without } = this.app.get();
		// a place in the app's bar that has no screen: said once, not for every screen it is on
		const bare = new Map<string, string>();
		for (const s of this.screens)
			for (const box of [...walk(s.props.root)].filter((n) => n.name === PLACES))
				for (const node of walk(box))
					if (
						node.kind === 'part' &&
						node.part === 'nav' &&
						!node.props.here &&
						!this.leadsTo(s, node)
					)
						bare.set(String(node.props.label), s.id);
		for (const [label, at] of bare)
			all.push({ at, what: `“${label}” is a place in the app and has no screen of that name.` });
		for (const screen of this.screens) {
			const at = screen.id;
			const nodes = [...walk(screen.props.root)];
			for (const node of nodes) {
				const to = node.go?.to;
				const job = to?.startsWith('job:') ? jobOf(to.slice(4)) : undefined;
				if (job) {
					if (without[job.id])
						all.push({
							at,
							what: `${title(node)} on ${screen.props.name} is for “${job.title}”, which this app does without. Take it away.`
						});
				} else if (to && to !== 'back' && !ids.has(to))
					all.push({ at, what: `${title(node)} leads to a screen that is not there.` });
				if (node.kind === 'text' && !node.text.trim())
					all.push({ at, what: 'A text has no words.' });
				if (node.kind === 'part' && 'label' in node.props && !String(node.props.label).trim())
					all.push({ at, what: `${title(node)} has no words, so nobody knows what it does.` });
			}
			if (screen.props.way && !example) {
				const said = nodes.flatMap((n) =>
					n.kind === 'text'
						? n.text
						: n.kind === 'part'
							? Object.values(n.props).filter((v) => typeof v === 'string')
							: []
				);
				const over = new Set(
					said.flatMap((text) => [
						...(text.match(EXAMPLE_NAMES) ?? []),
						...(pages ? [] : (text.match(EXAMPLE_THINGS) ?? []))
					])
				);
				if (over.size)
					all.push({
						at,
						what: `${screen.props.name} still has words of the example: ${[...over].map((word) => `“${word}”`).join(', ')}.`
					});
			}
			const primary = [...inFront(screen.props.root)].filter(
				(n) =>
					n.kind === 'part' && n.part === 'button' && (n.props.variant ?? 'primary') === 'primary'
			);
			if (primary.length > 1)
				all.push({
					at,
					what: `${screen.props.name} has ${primary.length} primary buttons. One of them is the main act.`
				});
		}
		return all;
	}

	/* The file */

	file(): StudioFile {
		return {
			studio: 2,
			app: this.app.peek(),
			comments: this.comments.peek(),
			board: this.editor.getDocument()
		};
	}
}

const worded = (words: string) => {
	if (!words?.trim()) throw new Refused('words_missing', 'Say something.');
	return words.trim();
};

/** What a person can press: under a veil nothing counts. */
function* inFront(node: Node): Generator<Node> {
	yield node;
	if (node.kind !== 'box') return;
	const veil = node.children.findLastIndex(
		(child) => child.kind === 'box' && child.fill === 'veil'
	);
	for (const child of node.children.slice(veil + 1)) yield* inFront(child);
}

/** A name as it stands in an address. */
export const slug = (name: string) =>
	name
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 40);

/** Says a text with whole words put otherwise, all at once, a capital where there was one. */
function wordsOf(swap: Record<string, string>): (text: string) => string {
	const put = new Map(Object.entries(swap).map(([from, to]) => [from.toLowerCase(), to]));
	if (!put.size) return (text) => text;
	// the longer first, so that “homebook.app” is not taken for “Homebook”
	const words = [...put.keys()].sort((a, b) => b.length - a.length);
	const any = new RegExp(
		`\\b(${words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
		'gi'
	);
	return (text) =>
		text.replace(any, (was) => {
			const to = put.get(was.toLowerCase())!;
			return /^[A-Z]/.test(was) ? to.charAt(0).toUpperCase() + to.slice(1) : to;
		});
}

/** Which props of a part are read: its words, not its icon. */
const read = (part: string, key: string) =>
	partOf(part)?.fields[key]?.type === 'text' && key !== 'icon';

/** Everything that is read on one thing. */
const readOn = (node: Node): string[] =>
	node.kind === 'text'
		? [node.text]
		: node.kind === 'part'
			? Object.entries(node.props).flatMap(([key, value]) =>
					typeof value === 'string' && read(node.part, key) ? [value] : []
				)
			: [];

/** One thing with everything that is read on it said by `said`. */
function resaid(node: Node, said: (text: string) => string): Node {
	if (node.kind === 'text') return { ...node, text: said(node.text) };
	if (node.kind !== 'part') return node;
	const props = Object.entries(node.props).map(([key, value]): [string, Prop] => [
		key,
		typeof value === 'string' && read(node.part, key) ? said(value) : value
	]);
	return { ...node, props: Object.fromEntries(props) };
}

/** The tree with everything that is read in it said by `said`, and the names its ways lead to. */
const reworded = (root: Node, said: (text: string) => string): Node =>
	everyNode(root, (node) =>
		resaid(
			node.go && !node.go.to.includes(':') ? { ...node, go: { to: said(node.go.to) } } : node,
			said
		)
	);

/** What a node is called where it is listed: its name, its words, or what it is. */
export function title(node: Node): string {
	if (node.name) return node.name;
	if (node.kind === 'text')
		return node.text.length > 40
			? `${node.text.slice(0, 38).trimEnd()} …`
			: node.text || 'Empty text';
	if (node.kind === 'icon') return node.icon;
	if (node.kind === 'part') return String(node.props.label ?? node.props.title ?? '') || node.part;
	return { column: 'Column', row: 'Row', grid: 'Grid', over: 'Over each other' }[node.flow];
}

export type { Go };
