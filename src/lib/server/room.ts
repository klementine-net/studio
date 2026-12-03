/*
 * An open app on the server: one document, everyone who has it in a window, and the agents. A window sends
 * what its person did and gets everything else. What an agent does happens here, in this copy, so it is in
 * every window at once, and this copy's history holds nothing but agents' changes.
 */

import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { join, resolve } from 'node:path';
import {
	corePlugins,
	Editor,
	migrate,
	type Diff,
	type DrawRecord
} from '@klementine/svelte-draw/core';
import type { App } from '../core/app.ts';
import type { Device } from '../core/registry.ts';
import type { ScreenShape } from '../core/screen.ts';
import type { Node } from '../core/tree.ts';
import { ACTS, type FromWindow, type Note, type Work } from '../core/live.ts';
import {
	Refused,
	screenPlugin,
	slug,
	Studio,
	type StudioFile,
	type Touched
} from '../core/studio.ts';
import { problemsOfArgs, type Tool } from '../core/tools.ts';

/** Where the apps are: a folder of plain files. */
export const FOLDER = resolve(process.env.STUDIO_FOLDER ?? 'data');
const ENDING = '.studio.json';
const fileOf = (id: string) => join(FOLDER, id + ENDING);
/** Where the file of a removed app waits, until somebody puts it back or empties the folder. */
const REMOVED = join(FOLDER, 'removed');
const removedOf = (id: string) => join(REMOVED, id + ENDING);

/** An id that is a file's name and nothing else. */
const ID = /^[a-z0-9][a-z0-9-]{0,60}$/;

/** An agent is no longer at it when nothing came for this long. */
const QUIET = 45_000;
/** And what it does after this long is another piece of work. */
const APART = 10 * 60_000;

export class Room {
	readonly id: string;
	readonly studio: Studio;
	work: Work | undefined;
	/** Who changed it last, and when. */
	changed: StudioFile['changed'];
	/** Goes up with every change, and starts somewhere else whenever the server does. */
	version = Date.now();
	#windows = new Set<(note: Note) => void>();
	#saving: ReturnType<typeof setTimeout> | undefined;
	#resting: ReturnType<typeof setTimeout> | undefined;
	/** The app before the agent's work, and everything as it left it: what taking back goes by. */
	#before: { app: App; after: App; left: Map<string, DrawRecord | undefined> } | undefined;
	/** The person went on since: what an agent does next is another piece of work. */
	#wentOn = false;

	constructor(id: string, file: StudioFile) {
		this.id = id;
		this.changed = file.changed;
		const editor = new Editor({ plugins: [...corePlugins, screenPlugin] });
		editor.loadDocument(migrate(file.board));
		this.studio = new Studio({ editor, app: file.app, comments: file.comments });
		editor.store.listen((diff, source) => {
			this.#save();
			// an agent's: everyone hears it. A window's own change was sent on when it came in.
			if (source !== 'user') return;
			this.#tell({ type: 'diff', diff });
			for (const id of [
				...Object.keys(diff.added),
				...Object.keys(diff.updated),
				...Object.keys(diff.removed)
			])
				this.#before?.left.set(id, editor.store.get(id));
		});
		this.studio.app.listen(() => {
			this.#save();
			this.#tell({ type: 'app', app: this.studio.app.peek() });
		});
		this.studio.comments.listen(() => {
			this.#save();
			this.#tell({ type: 'comments', comments: this.studio.comments.peek() });
		});
	}

	/** Everything that happened since version `since`, and from now on; returns how to stop listening. */
	listen(tell: (note: Note) => void, since = this.version): () => void {
		this.#windows.add(tell);
		if (since !== this.version) tell({ type: 'whole', file: this.file() });
		return () => this.#windows.delete(tell);
	}

	#tell(note: Note, except?: string) {
		if (!['work', 'picture', 'changed'].includes(note.type)) this.version++;
		for (const tell of this.#windows) tell(except ? { ...note, from: except } : note);
	}

	#save() {
		if (this.#saving) return;
		this.#saving = setTimeout(() => this.save(), 400);
	}

	/** Writes what has not been written yet. */
	save() {
		if (!this.#saving) return;
		clearTimeout(this.#saving);
		this.#saving = undefined;
		write(this.id, this.file());
	}

	file(): StudioFile {
		const { studio, ...file } = this.studio.file();
		return { studio, changed: this.changed, ...file };
	}

	#changedBy(by?: string) {
		this.changed = { ...(by ? { by } : {}), at: new Date().toISOString() };
		this.#tell({ type: 'changed', ...this.changed });
	}

	/** What a window's person did. */
	fromWindow(message: FromWindow) {
		this.#wentOn = true;
		this.#changedBy();
		if (message.type === 'diff') {
			this.studio.editor.store.applyDiff(message.diff as Diff<DrawRecord>, 'remote');
			return this.#tell(message, message.from);
		}
		if (!ACTS.includes(message.act))
			throw new Refused('act_not_found', `A window can't ask for ${String(message.act)}.`);
		// the methods check what they are given; nobody else can call them by name
		(this.studio[message.act] as (...args: unknown[]) => unknown)(...message.args);
	}

	/* An agent */

	#begin(by: string) {
		clearTimeout(this.#resting);
		this.#resting = setTimeout(() => this.rest(), QUIET);
		this.#resting.unref();
		const { work } = this;
		const now = new Date();
		const same =
			work && !work.taken && !this.#wentOn && work.by === by && +now - +new Date(work.at) < APART;
		if (same) this.work = { ...work, going: true, at: now.toISOString() };
		else {
			this.#wentOn = false;
			this.studio.editor.history.mark();
			const app = this.studio.app.peek();
			this.#before = { app, after: app, left: new Map() };
			this.work = {
				id: Math.random().toString(36).slice(2, 8),
				by,
				did: [],
				touched: { screens: [], nodes: [] },
				going: true,
				at: now.toISOString()
			};
		}
	}

	#pictures = new Map<string, (picture: string | undefined) => void>();

	/** A picture of a screen, taken by a window that has the app open; none when there is no window. */
	picture(screen: string): Promise<string | undefined> {
		if (!this.#windows.size) return Promise.resolve(undefined);
		const asked = Math.random().toString(36).slice(2, 10);
		return new Promise((done) => {
			const late = setTimeout(() => this.took(asked, undefined), 8000);
			late.unref();
			this.#pictures.set(asked, (picture) => {
				clearTimeout(late);
				done(picture);
			});
			this.#tell({ type: 'picture', asked, screen });
		});
	}

	/** A window has taken it (the first one counts). */
	took(asked: string, picture: string | undefined) {
		this.#pictures.get(asked)?.(picture);
		this.#pictures.delete(asked);
	}

	/** Runs a tool for the agent `by`. Refuses with what is wrong when it can't be done. */
	use(tool: Tool, args: unknown, by: string): string {
		const wrong = problemsOfArgs(tool.name, tool.input, args ?? {});
		if (wrong) throw new Refused('arguments_invalid', wrong);
		if (tool.looks) return tool.run(this.studio, args ?? {}, by).text;
		// a refused act is no work: everything is told only once it is done
		const before = this.work;
		const went = this.#wentOn;
		const kept = this.#before;
		this.#begin(by);
		let answer;
		try {
			answer = tool.run(this.studio, args ?? {}, by);
		} catch (e) {
			[this.work, this.#wentOn, this.#before] = [before, went, kept];
			throw e;
		}
		if (!answer.did) {
			// it only looked after all
			[this.work, this.#wentOn, this.#before] = [before, went, kept];
			return answer.text;
		}
		this.#before!.after = this.studio.app.peek();
		const add = (a: string[], b: string[]) => [...new Set([...a, ...b])];
		const touched: Touched = answer.touched ?? { screens: [], nodes: [] };
		const work = this.work!;
		this.work = {
			...work,
			did: answer.did ? [...work.did, answer.did] : work.did,
			touched: {
				screens: add(work.touched.screens, touched.screens),
				nodes: add(work.touched.nodes, touched.nodes)
			}
		};
		this.#changedBy(by);
		this.#tell({ type: 'work', work: this.work });
		return answer.text;
	}

	/** Nothing came for a while: the agent is no longer at it. */
	rest() {
		clearTimeout(this.#resting);
		if (!this.work?.going) return;
		this.work = { ...this.work, going: false };
		this.#tell({ type: 'work', work: this.work });
	}

	/** Takes back the agent's last piece of work, unless the person has gone on from it. Comments stay. */
	takeBack() {
		if (!this.work || !this.#before || this.work.taken)
			throw new Refused('nothing_to_take_back', 'There is nothing to take back.');
		const { store, history } = this.studio.editor;
		const changed =
			[...this.#before.left].some(([id, left]) => store.get(id) !== left) ||
			(this.#before.after !== this.#before.app && this.studio.app.peek() !== this.#before.after);
		if (changed)
			throw new Refused(
				'changed_since',
				`You have gone on from what ${this.work.by} did. Taking it back would take your changes with it, so use your own undo first.`
			);
		this.rest();
		if (this.#before.left.size && history.canUndo.peek()) this.studio.editor.undo();
		if (this.#before.after !== this.#before.app) this.studio.app.set(this.#before.app);
		this.#before = undefined;
		this.work = { ...this.work, taken: true, touched: { screens: [], nodes: [] } };
		this.#tell({ type: 'work', work: this.work });
	}
}

const rooms = ((globalThis as { studioRooms?: Map<string, Room> }).studioRooms ??= new Map<
	string,
	Room
>());

// Studio is closed between a change and its file: the change is written then.
if (!process.listeners('exit').some((l) => l.name === 'saveAll'))
	process.on('exit', function saveAll() {
		for (const room of rooms.values()) room.save();
	});

// Written whole, through a file of its own, so nobody ever reads half an app.
function write(id: string, file: StudioFile) {
	mkdirSync(FOLDER, { recursive: true });
	const path = fileOf(id);
	writeFileSync(`${path}.tmp`, JSON.stringify(file, null, '\t') + '\n');
	renameSync(`${path}.tmp`, path);
}

/** The app `id`, open from now on; none when there is no such file. */
export function room(id: string): Room | undefined {
	if (!ID.test(id)) return undefined;
	const open = rooms.get(id);
	if (open instanceof Room) return open;
	if (!open && !existsSync(fileOf(id))) return undefined;
	// while Studio itself is worked on, a room of the code before goes on in one of the code now
	const made = new Room(
		id,
		(open as Room | undefined)?.file() ??
			(JSON.parse(readFileSync(fileOf(id), 'utf8')) as StudioFile)
	);
	rooms.set(id, made);
	return made;
}

/** A new app with its first words, in a file of its own. */
export function create(app: Partial<App>): Room {
	const base = slug(app.name ?? '') || 'app';
	let id = base;
	const taken = (id: string) =>
		rooms.has(id) || existsSync(fileOf(id)) || existsSync(removedOf(id));
	for (let n = 2; taken(id); n++) id = `${base}-${n}`;
	write(id, new Studio({ app }).file());
	return room(id)!;
}

/** Takes an app away: its file goes into the folder for removed ones, whole. */
export function remove(id: string): boolean {
	const open = room(id);
	if (!open) return false;
	open.rest();
	open.save();
	rooms.delete(id);
	mkdirSync(REMOVED, { recursive: true });
	renameSync(fileOf(id), removedOf(id));
	return true;
}

/** And brings it back as it was. */
export function putBack(id: string): boolean {
	if (!ID.test(id) || !existsSync(removedOf(id))) return false;
	renameSync(removedOf(id), fileOf(id));
	return true;
}

export interface AppLine {
	id: string;
	name: string;
	/** The first words of its context, as plain text. */
	about: string;
	screens: number;
	/** Comments that wait for the person. */
	answered: number;
	changed: { by?: string; at: string };
	look: string;
	dark: boolean;
	/** The screen it begins with. */
	front?: { root: Node; device: Device };
}

function frontOf(file: StudioFile): AppLine['front'] {
	const screens = file.board.records.filter(
		(r): r is ScreenShape => (r as { kind?: string }).kind === 'screen'
	);
	const own = screens.filter((s) => !s.props.group);
	const first = (own.length ? own : screens).toSorted((a, b) => a.y - b.y || a.x - b.x)[0];
	return first && { root: first.props.root, device: first.props.device };
}

const aboutOf = ({ pages }: App) =>
	(pages.find((p) => /^read ?me$/i.test(p.title)) ?? pages[0])?.text
		.split('\n')
		.find((line) => /^[\p{L}\d“"*_[(]/u.test(line.trim()))
		?.replace(/[*_`]|\[([^\]]*)\]\([^)]*\)/g, '$1')
		.trim()
		.slice(0, 200) ?? '';

/** Every app in the folder, or every removed one, the one changed last first. */
export function apps(from: 'here' | 'removed' = 'here'): AppLine[] {
	const folder = from === 'here' ? FOLDER : REMOVED;
	if (!existsSync(folder)) return [];
	return readdirSync(folder)
		.filter((name) => name.endsWith(ENDING))
		.map((name) => ({ name, changed: statSync(join(folder, name)).mtimeMs }))
		.sort((a, b) => b.changed - a.changed)
		.flatMap(({ name, changed }) => {
			const id = name.slice(0, -ENDING.length);
			const open = from === 'here' ? rooms.get(id)?.file() : undefined;
			try {
				const file = open ?? (JSON.parse(readFileSync(join(folder, name), 'utf8')) as StudioFile);
				return [
					{
						id,
						name: file.app.name,
						about: aboutOf(file.app),
						screens: file.board.records.filter((r) => (r as { kind?: string }).kind === 'screen')
							.length,
						answered: file.comments.filter((c) => c.state === 'answered').length,
						changed: file.changed ?? { at: new Date(changed).toISOString() },
						look: file.app.look,
						dark: file.app.dark,
						front: frontOf(file)
					}
				];
			} catch {
				return []; // not one of ours, or damaged: never in the way of the others
			}
		});
}
