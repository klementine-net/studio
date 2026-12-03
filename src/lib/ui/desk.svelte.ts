import { getContext, setContext } from 'svelte';
import { defaultPlugins, migrate } from '@klementine/svelte-draw';
import type { Comment } from '../core/app.js';
import type { Act, FromWindow, Note, Work } from '../core/live.js';
import type { Device } from '../core/registry.js';
import { partOf } from '../core/parts.js';
import { TableEditor } from '../core/screen.js';
import { screenPlugin, Studio, type Edit, type StudioFile } from '../core/studio.js';
import { pictureOf } from '../canvas/picture.js';
import { find, pathTo, type Node, type Prop } from '../core/tree.js';

/** What the person points at: a thing on a screen. A whole screen is picked on the canvas itself. */
export interface Pick {
	screen: string;
	node: string;
}

/** What is open over the table: the registry at a job, or at a kind of thing. */
export type Shelf = { at: 'job'; job: string } | { at: 'frame' } | { at: 'part' };

const newId = (letter: string) => letter + Math.random().toString(36).slice(2, 9);
const RECENT = Math.random().toString(36).slice(2, 8);

/**
 * An app in this window: its document, what the person points at, and the line to the server where
 * agents work on the same one. Every change of the person goes through here, one act one undo step.
 */
export class Desk {
	readonly id: string;
	readonly studio: Studio;
	readonly plugins;
	picked = $state.raw<Pick>();
	hovered = $state.raw<Pick>();
	work = $state.raw<Work>();
	/** Who changed the app last, and when. */
	changed = $state.raw<StudioFile['changed']>();
	shelf = $state.raw<Shelf>();
	/** The screen the app is being played at. */
	playing = $state<string>();
	/** One line above the bar: what could not be done, or what was removed, with the way back. */
	notice = $state.raw<{ words: string; undo?: () => void }>();
	/** The comment whose thread is open. */
	thread = $state<string>();
	/** Answers begun and not sent, by comment: a thread that closes loses nothing. */
	begun = $state<Record<string, string>>({});
	/** The list of comments beside the table. */
	listing = $state(false);
	/** Only the screens with these words in their name or group; the others step back. */
	filter = $state('');
	/** Whether the server has everything; not, and what is done here waits. */
	line = $state<'open' | 'lost'>('open');
	/** The device new screens are for: what was used last. */
	device = $state<Device>('computer');
	/** The agent's last work is looked at: the person went on, so the orange goes. */
	#seen = $state<string>();
	#waiting: FromWindow[] = [];
	#sending = false;

	constructor(id: string, file: StudioFile, views: Record<string, unknown>) {
		this.id = id;
		// The canvas's own tools stay: notes and arrows belong between screens.
		this.plugins = [...defaultPlugins, { ...screenPlugin, views: views as never }];
		const editor = new TableEditor({ plugins: this.plugins });
		editor.loadDocument(migrate(file.board));
		this.studio = new Studio({ editor, app: file.app, comments: file.comments });
		this.changed = file.changed;
	}

	/* The line to the server */

	/** Listens and sends from now on, `version` being what it was loaded with; returns how to stop. */
	connect(version: number): () => void {
		const events = new EventSource(`/api/apps/${this.id}/live?since=${version}`);
		events.onopen = () => {
			this.line = 'open';
			void this.#send();
		};
		events.onerror = () => (this.line = 'lost');
		events.onmessage = (event) => this.#hear(JSON.parse(event.data as string) as Note);
		const quiet = this.studio.editor.store.listen((diff, source) => {
			if (source !== 'user') return;
			this.#went();
			this.#post({ type: 'diff', diff, from: RECENT });
		});
		return () => {
			events.close();
			quiet();
		};
	}

	#hear(note: Note) {
		if (note.type === 'diff') {
			if (note.from === RECENT) return;
			const { store, camera } = this.studio.editor;
			const before = this.studio.screens.length;
			const follow = !before || camera.peek() === this.#everything;
			const added = Object.values(note.diff.added).filter(
				(r) => (r as { kind?: string }).kind === 'screen'
			);
			this.#arrived = { at: performance.now(), ids: added.map((r) => r.id) };
			this.#glide();
			store.applyDiff(note.diff, 'remote');
			if (follow && this.studio.screens.length !== before)
				this.show(this.studio.screens.map((s) => s.id));
		} else if (note.type === 'whole') this.#whole(note.file);
		else if (note.type === 'picture') void this.#picture(note.asked, note.screen);
		else if (note.type === 'work') this.work = note.work;
		else if (note.type === 'changed') this.changed = { by: note.by, at: note.at };
		// what is done here and not sent yet is newer; when it is sent, everything comes again
		else if (this.#waiting.length) return;
		else if (note.type === 'app') this.studio.app.set(note.app);
		else this.studio.comments.set(note.comments);
		if (this.picked && !this.node) this.picked = undefined;
	}

	// Something was missed: the app as it is now, and on top what is done here and not sent yet.
	#whole(file: StudioFile) {
		const { store } = this.studio.editor;
		const now = migrate(file.board);
		store.transact(() => {
			store.remove(
				store.all().flatMap(({ id }) => (now.some((record) => record.id === id) ? [] : [id]))
			);
			// what is the same stays the same thing, so nothing is drawn anew for it
			store.put(now.filter((r) => JSON.stringify(store.get(r.id)) !== JSON.stringify(r)));
		}, 'remote');
		this.studio.app.set(file.app);
		this.studio.comments.set(file.comments);
		for (const message of this.#waiting)
			if (message.type === 'diff') store.applyDiff(message.diff, 'remote');
			else this.#run(message.act, message.args);
	}

	// An agent asks to see a screen. One that isn't drawn because it is out of view is drawn first.
	async #picture(asked: string, id: string) {
		const screen = this.studio.screens.find((s) => s.id === id);
		if (!screen) return;
		const { editor } = this.studio;
		const element = () =>
			document.querySelector<HTMLElement>(`.kd-world .kd-shape[data-id="${id}"] .screen`);
		const all = editor.culling.peek();
		editor.culling.set(false);
		for (let i = 0; i < 20 && !element(); i++) await new Promise(requestAnimationFrame);
		try {
			const png = await pictureOf(element()!, screen.props.w, screen.props.h);
			await fetch(`/api/apps/${this.id}/picture/${asked}`, {
				method: 'POST',
				headers: { 'content-type': 'image/png' },
				body: png
			});
		} finally {
			editor.culling.set(all);
		}
	}

	#post(message: FromWindow) {
		this.#waiting.push(message);
		void this.#send();
	}

	// One after the other, so the server has them in the order they were done.
	async #send() {
		if (this.#sending) return;
		this.#sending = true;
		while (this.#waiting.length) {
			try {
				const response = await this.#call('live', this.#waiting[0]);
				if (!response.ok && response.status >= 500) throw new Error(String(response.status));
				this.#waiting.shift();
				this.line = 'open';
			} catch {
				this.line = 'lost'; // it waits here and is tried again
				setTimeout(() => void this.#send(), 2000);
				break;
			}
		}
		this.#sending = false;
	}

	#call(path: string, body: object = {}) {
		return fetch(`/api/apps/${this.id}/${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
	}

	/* The agent */

	/** What of the agent's is shown in orange: its last work, until the person goes on. */
	get theirs(): { screens: string[]; nodes: string[] } {
		return !this.work || this.work.taken || this.work.id + this.work.at === this.#seen
			? { screens: [], nodes: [] }
			: this.work.touched;
	}

	#arrived = { at: 0, ids: [] as string[] };

	/** Its place among the screens an agent put there just now; none for one that was there before. */
	arriving(id: string): number | undefined {
		const turn = this.#arrived.ids.indexOf(id);
		return turn < 0 || performance.now() - this.#arrived.at > 400 ? undefined : Math.min(turn, 4);
	}

	/** What an agent moves goes to its new place in a way the eye can follow. */
	gliding = $state(false);
	#glided: ReturnType<typeof setTimeout> | undefined;
	#glide() {
		clearTimeout(this.#glided);
		this.gliding = true;
		this.#glided = setTimeout(() => (this.gliding = false), 300);
	}

	#went() {
		if (this.work && !this.work.going) this.#seen = this.work.id + this.work.at;
	}

	/** Takes back the agent's last piece of work. */
	async takeBack() {
		this.notice = undefined;
		try {
			const response = await this.#call('back');
			if (!response.ok) this.say(((await response.json()) as { message: string }).message);
		} catch {
			this.say('Studio’s server does not answer. Nothing was changed.');
		}
	}

	/* What the person says and writes */

	say(words: string, undo?: () => void) {
		this.notice = { words, undo };
	}

	/** Does something that is not on the canvas, here at once and then on the server. */
	do(act: Act, ...args: unknown[]): boolean {
		try {
			this.#run(act, args);
		} catch (error) {
			this.say((error as Error).message);
			return false;
		}
		this.#went();
		this.#post({ type: 'act', act, args, from: RECENT });
		return true;
	}

	#run(act: Act, args: unknown[]) {
		(this.studio[act] as (...args: unknown[]) => unknown)(...args);
	}

	get comments(): Comment[] {
		return this.studio.comments.get();
	}

	/** Comments on what is picked, or on the whole app; returns its id. */
	comment(words: string): string | undefined {
		const id = newId('c');
		const at = this.node;
		const screen = at?.screen ?? this.pickedScreen?.id;
		const on = screen ? this.studio.spot(screen, at?.node.id) : undefined;
		return this.do('comment', { id, words, on }) ? id : undefined;
	}

	/** Shows a comment where it is, with its thread open. */
	openThread(id: string) {
		const { on } = this.studio.commentOf(id);
		const there = on && this.studio.screens.some((s) => s.id === on.screen);
		if (there) {
			this.show([on.screen]);
			if (on.node && this.has(on.screen, on.node)) this.pick({ screen: on.screen, node: on.node });
			else this.pickWhole(on.screen);
		}
		this.thread = id;
	}

	removeComment(id: string) {
		const comment = this.studio.commentOf(id);
		if (this.thread === id) this.thread = undefined;
		if (this.do('removeComment', id))
			this.say('The comment was removed.', () => this.do('putComment', comment));
	}

	removePage(id: string) {
		const at = this.studio.app.peek().pages.findIndex((p) => p.id === id);
		const page = this.studio.page(id);
		if (this.do('removePage', id))
			this.say(`“${page.title}” was removed.`, () => this.do('putPage', page, at));
	}

	/* What is picked */

	/** The one screen that is picked as a whole, on the canvas. */
	get pickedScreen() {
		const shapes = this.studio.editor.getSelectedShapes();
		return shapes.length === 1 && shapes[0].kind === 'screen'
			? this.studio.screens.find((s) => s.id === shapes[0].id)
			: undefined;
	}

	/** The thing that is picked, and the screen it is on. */
	get node(): { node: Node; screen: string; path: Node[] } | undefined {
		const shape = this.picked && this.studio.editor.getShape(this.picked.screen);
		if (shape?.kind !== 'screen') return undefined;
		const root = (shape.props as { root: Node }).root;
		const path = pathTo(root, this.picked!.node);
		return path.length ? { node: path.at(-1)!, screen: shape.id, path } : undefined;
	}

	pick(pick: Pick | undefined) {
		this.picked = pick;
		if (pick) this.studio.editor.select([]);
	}

	/** What the picked thing is in, and from the screen's own box the screen. */
	pickOut() {
		const at = this.node;
		if (!at) return;
		if (at.path.length > 1) this.picked = { screen: at.screen, node: at.path.at(-2)!.id };
		else this.pickWhole(at.screen);
	}

	pickWhole(screen: string) {
		this.picked = undefined;
		this.studio.editor.select([screen]);
	}

	/* Acts */

	/** Does `change` as one step of undo; a refusal is said above the bar. */
	act<T>(change: () => T): T | undefined {
		this.notice = undefined;
		const { groups } = this.studio.app.peek();
		const said = this.comments;
		try {
			const done = this.studio.act(change);
			// what it changed beside the canvas is sent as well
			const now = this.studio.app.peek().groups;
			if (now !== groups)
				this.#post({ type: 'act', act: 'setApp', args: [{ groups: now }], from: RECENT });
			for (const c of this.studio.comments.peek())
				if (c.on !== said.find((old) => old.id === c.id)?.on)
					this.#post({ type: 'act', act: 'point', args: [c.id, c.on], from: RECENT });
			return done;
		} catch (error) {
			this.say((error as Error).message);
			return undefined;
		}
	}

	/** Changes the screen the picked thing is on. `going` joins it to the act before (typing). */
	edit(edits: Edit[], going = false) {
		const at = this.node;
		if (!at) return;
		const run = () => this.studio.edit(at.screen, edits);
		return going ? run() : this.act(run);
	}

	set(set: Record<string, unknown>, going = false) {
		if (this.picked) this.edit([{ do: 'set', id: this.picked.node, set }], going);
	}

	setProp(name: string, value: Prop, going = false) {
		this.set({ props: { [name]: value } }, going);
	}

	removePicked() {
		const at = this.node;
		if (!at) return;
		if (at.path.length === 1) return this.pickWhole(at.screen);
		const parent = at.path.at(-2)!.id;
		this.edit([{ do: 'remove', id: at.node.id }]);
		this.picked = { screen: at.screen, node: parent };
	}

	copyPicked() {
		const at = this.node;
		if (!at || at.path.length === 1) return;
		const done = this.edit([{ do: 'copy', id: at.node.id, as: 'copy' }]);
		if (done) this.picked = { screen: at.screen, node: done.made.copy };
	}

	/** Puts a part where the person points: into a box, or after a thing. */
	addPart(part: string) {
		const at = this.node;
		const whole = this.pickedScreen;
		if (!at && !whole) {
			this.say('Point at where it should go first.');
			return;
		}
		const screen = at?.screen ?? whole!.id;
		const node = at?.node ?? whole!.props.root;
		const parent = at?.path.at(-2);
		const into = node.kind === 'box' ? node : parent;
		if (into?.kind !== 'box') return;
		const index =
			node.kind === 'box' ? undefined : into.children.findIndex((c) => c.id === node.id) + 1;
		const done = this.act(() =>
			this.studio.edit(screen, [
				{
					do: 'insert',
					into: into.id,
					at: index,
					as: 'new',
					node: { part, props: partOf(part)?.example ?? {} }
				}
			])
		);
		if (done) this.pick({ screen, node: done.made.new });
	}

	/** Changes what is true of the whole app. */
	setApp(patch: Parameters<Studio['setApp']>[0]) {
		this.do('setApp', patch);
	}

	removeScreens(ids: string[]) {
		const names = ids.map((id) => this.studio.screen(id).props.name);
		this.act(() => this.studio.removeScreens(ids));
		this.say(
			names.length === 1 ? `“${names[0]}” was removed.` : `${names.length} screens were removed.`,
			() => this.studio.editor.undo()
		);
	}

	/** The screens the filter leaves; all, when there is none. */
	get left(): ReadonlySet<string> | undefined {
		const words = this.filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
		if (!words.length) return undefined;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made anew with every change
		return new Set(
			this.studio.screens
				.filter((s) => {
					const said = `${s.props.group ?? ''} ${s.props.name} ${s.props.device}`.toLowerCase();
					return words.every((word) => said.includes(word));
				})
				.map((s) => s.id)
		);
	}

	/** Puts a way on the table and shows it. */
	take(way: string, instead = false) {
		const made = this.act(() =>
			instead ? this.studio.takeWay(way, this.device) : this.studio.addWay(way, this.device)
		);
		if (!made?.length) return;
		this.shelf = undefined;
		this.show(made.map((s) => s.id));
		this.pickWhole(made[0].id);
	}

	/** Where the view stood when it last showed everything: as long as nobody moves it, it follows what an agent adds. */
	#everything: unknown;

	/** Brings screens into view. */
	show(ids: string[]) {
		const { editor } = this.studio;
		const boxes = ids.flatMap((id) => {
			const shape = editor.getShape(id);
			return shape ? [editor.getShapePageBounds(shape)] : [];
		});
		if (!boxes.length) return;
		const x = Math.min(...boxes.map((b) => b.x));
		const y = Math.min(...boxes.map((b) => b.y));
		const w = Math.max(...boxes.map((b) => b.x + b.w)) - x;
		const h = Math.max(...boxes.map((b) => b.y + b.h)) - y;
		// the room the names, the bar and the card leave
		const view = editor.viewport.peek();
		const free = { left: 32, right: 300, top: 64, bottom: 92 };
		const z = Math.min(
			1,
			(view.w - free.left - free.right) / w,
			(view.h - free.top - free.bottom) / h
		);
		const to = {
			z,
			x: free.left + (view.w - free.left - free.right - w * z) / 2 - x * z,
			y: free.top + (view.h - free.top - free.bottom - h * z) / 2 - y * z
		};
		this.#travel(to, () => {
			this.#everything =
				ids.length === this.studio.screens.length ? editor.camera.peek() : undefined;
		});
	}

	#way = 0;

	/**
	 * Takes the view there in a quarter of a second, so it is seen where one thing lies from the other. At once when
	 * a key asked for it or nothing should move; and whoever moves the table meanwhile has it.
	 */
	#travel(to: { x: number; y: number; z: number }, there: () => void) {
		cancelAnimationFrame(this.#way);
		const { camera, viewport } = this.studio.editor;
		const from = camera.peek();
		const { w, h } = viewport.peek();
		const still =
			document.documentElement.dataset.by === 'keys' ||
			matchMedia('(prefers-reduced-motion: reduce)').matches ||
			!this.#shown;
		this.#shown = true;
		if (still) {
			camera.set(to);
			return there();
		}
		// the middle of the view travels, and the zoom by equal steps
		const mid = (c: typeof from) => ({ x: (w / 2 - c.x) / c.z, y: (h / 2 - c.y) / c.z });
		const [a, b] = [mid(from), mid(to)];
		const begun = performance.now();
		let set = from;
		const step = () => {
			if (camera.peek() !== set) return;
			const t = Math.min(1, (performance.now() - begun) / 260);
			const e = t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
			const z = from.z * (to.z / from.z) ** e;
			// near by near zoom, so that it does not swing past
			const s = Math.abs(to.z - from.z) < 1e-4 ? e : (1 / z - 1 / from.z) / (1 / to.z - 1 / from.z);
			const at = { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s };
			camera.set(t === 1 ? to : { z, x: w / 2 - at.x * z, y: h / 2 - at.y * z });
			set = camera.peek();
			if (t < 1) this.#way = requestAnimationFrame(step);
			else there();
		};
		step();
	}
	#shown = false;

	has = (screen: string, node: string) => {
		const shape = this.studio.editor.getShape(screen);
		return shape?.kind === 'screen' && !!find((shape.props as { root: Node }).root, node);
	};
}

const KEY = Symbol('desk');
export const provideDesk = (desk: Desk) => setContext(KEY, desk);
export const useDesk = () => getContext<Desk>(KEY);
