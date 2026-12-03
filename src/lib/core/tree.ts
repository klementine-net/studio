/*
 * What a screen is made of: a tree of boxes, words, icons and parts. Layout is the browser's own
 * (rows, columns, a grid, things over each other), and every value is a step or a role, never a
 * free number or colour, so a screen can't fall out of its look. A part is a living control.
 *
 * Plain data and pure functions: the canvas draws it, the AI writes it, a test reads it.
 */

/** Space, in pixels. The one scale for gaps and padding. */
export const STEPS = [0, 4, 8, 12, 16, 24, 32, 48, 64] as const;
export type Step = (typeof STEPS)[number];

/** As wide (or high) as what is in it, as the room there is, or so many pixels. */
export type Size = 'hug' | 'fill' | number;

export const FLOWS = ['column', 'row', 'grid', 'over'] as const;
export type Flow = (typeof FLOWS)[number];

export const ALIGNS = ['start', 'middle', 'end', 'stretch'] as const;
export type Align = (typeof ALIGNS)[number];

export const JUSTIFIES = ['start', 'middle', 'end', 'between'] as const;
export type Justify = (typeof JUSTIFIES)[number];

/** What a box is painted with: roles of the look, not colours. */
export const FILLS = [
	'none',
	'ground',
	'surface',
	'quiet',
	'accent',
	'primary',
	'danger',
	'veil'
] as const;
export type Fill = (typeof FILLS)[number];

export const LINES = ['none', 'all', 'top', 'bottom', 'left', 'right'] as const;
export type Line = (typeof LINES)[number];

export const ROUNDS = ['none', 'small', 'medium', 'large', 'full'] as const;
export type Round = (typeof ROUNDS)[number];

/** What the words are, which decides their size and weight. */
export const ROLES = ['display', 'title', 'heading', 'body', 'label', 'caption'] as const;
export type Role = (typeof ROLES)[number];

export const INKS = ['ink', 'quiet', 'primary', 'danger', 'on-primary'] as const;
export type Ink = (typeof INKS)[number];

/** Where a press on something leads while the app is played. */
export interface Go {
	/**
	 * A screen's id, or `back` to the one before. It can be written as a screen's name, as
	 * `job:help` (the first screen of that job) or as `start` (the first of the app's own): as soon
	 * as there is such a screen it becomes its id, so another name breaks nothing.
	 */
	to: string;
}

interface Common {
	id: string;
	/** What it is called in the list of things; else it is called by what it is. */
	name?: string;
	w?: Size;
	h?: Size;
	go?: Go;
}

export interface BoxNode extends Common {
	kind: 'box';
	flow: Flow;
	gap?: Step;
	/** Space inside: on every side, or above and below, then left and right. */
	pad?: Step | [Step, Step];
	align?: Align;
	justify?: Justify;
	/** How many columns a grid has. */
	columns?: number;
	fill?: Fill;
	line?: Line;
	round?: Round;
	/** Lies above the rest, with a shadow: a window, a menu. */
	float?: boolean;
	/** Cut off at its edge; what is longer scrolls. */
	scroll?: boolean;
	/** Goes on to a next line when there is no room. */
	wrap?: boolean;
	children: Node[];
}

export interface TextNode extends Common {
	kind: 'text';
	text: string;
	role?: Role;
	ink?: Ink;
	center?: boolean;
}

export interface IconNode extends Common {
	kind: 'icon';
	icon: string;
	ink?: Ink;
	size?: 16 | 20 | 24 | 32;
}

export type Prop = string | number | boolean;

export interface PartNode extends Common {
	kind: 'part';
	/** Which part of the registry (`parts.ts`). */
	part: string;
	props: Record<string, Prop>;
}

export type Node = BoxNode | TextNode | IconNode | PartNode;

/** A node as somebody writes it: ids come by themselves. */
export type NodeInput =
	| (Omit<BoxNode, 'id' | 'children' | 'kind'> & { kind?: 'box'; children?: NodeInput[] })
	| (Omit<TextNode, 'id' | 'kind'> & { kind?: 'text' })
	| (Omit<IconNode, 'id' | 'kind'> & { kind?: 'icon' })
	| (Omit<PartNode, 'id' | 'kind' | 'props'> & { kind?: 'part'; props?: Record<string, Prop> });

export const newId = () => 'n' + Math.random().toString(36).slice(2, 8);

const kindOf = (input: Record<string, unknown>): Node['kind'] => {
	if (typeof input.kind === 'string') return input.kind as Node['kind'];
	if ('part' in input) return 'part';
	if ('icon' in input) return 'icon';
	if ('text' in input) return 'text';
	return 'box';
};

/** `input` as a node with fresh ids all the way down. */
export function grown(input: NodeInput): Node {
	const raw = input as Record<string, unknown>;
	const kind = kindOf(raw);
	if (kind === 'box')
		return {
			...(raw as unknown as BoxNode),
			kind,
			id: newId(),
			flow: (raw.flow as Flow) ?? 'column',
			children: ((raw.children as NodeInput[]) ?? []).map(grown)
		};
	if (kind === 'part')
		return {
			...(raw as unknown as PartNode),
			kind,
			id: newId(),
			props: (raw.props as PartNode['props']) ?? {}
		};
	return { ...(raw as unknown as TextNode | IconNode), kind, id: newId() } as Node;
}

/** Every node of the tree, parents first. */
export function* walk(node: Node): Generator<Node> {
	yield node;
	if (node.kind === 'box') for (const child of node.children) yield* walk(child);
}

export function find(root: Node, id: string): Node | undefined {
	for (const node of walk(root)) if (node.id === id) return node;
	return undefined;
}

/** The nodes from the root down to `id`, with it; empty when it isn't in the tree. */
export function pathTo(root: Node, id: string): Node[] {
	if (root.id === id) return [root];
	if (root.kind !== 'box') return [];
	for (const child of root.children) {
		const rest = pathTo(child, id);
		if (rest.length) return [root, ...rest];
	}
	return [];
}

/** The box `id` is in, and its place there. */
export function placeOf(root: Node, id: string): { parent: BoxNode; index: number } | undefined {
	const parent = pathTo(root, id).at(-2);
	if (parent?.kind !== 'box') return undefined;
	return { parent, index: parent.children.findIndex((child) => child.id === id) };
}

/**
 * The tree with node `id` replaced by what `change` makes of it (nothing: it is taken out). Every
 * box on the way is new, the rest is the same object, so a change is cheap to see.
 */
export function changed(root: Node, id: string, change: (node: Node) => Node | undefined): Node {
	if (root.id === id) return change(root) ?? root;
	if (root.kind !== 'box') return root;
	let touched = false;
	const children = root.children.flatMap((child) => {
		if (child.id === id) {
			touched = true;
			return change(child) ?? [];
		}
		const next = changed(child, id, change);
		if (next !== child) touched = true;
		return next;
	});
	return touched ? { ...root, children } : root;
}

/** The tree with `node` put into box `parentId`, at `index` (the end when left out). */
export const inserted = (root: Node, parentId: string, node: Node, index?: number): Node =>
	changed(root, parentId, (parent) => {
		if (parent.kind !== 'box') return parent;
		const children = [...parent.children];
		children.splice(index ?? children.length, 0, node);
		return { ...parent, children };
	});

export const removed = (root: Node, id: string): Node => changed(root, id, () => undefined);

/** The tree with node `id` moved into box `parentId` at `index`, counted without it. */
export function moved(root: Node, id: string, parentId: string, index?: number): Node {
	const node = find(root, id);
	// never into itself, and the screen's own box stays where it is
	if (!node || id === root.id || find(node, parentId)) return root;
	return inserted(removed(root, id), parentId, node, index);
}

/** The tree with node `id` inside a new box around it. */
export const wrapped = (root: Node, id: string, around: Partial<BoxNode> = {}): Node =>
	changed(root, id, (node) => ({
		flow: 'column',
		...around,
		kind: 'box',
		id: newId(),
		children: [node]
	}));

/** The tree with every node as `change` gives it back; what stays the same stays the same object. */
export function everyNode(node: Node, change: (node: Node) => Node): Node {
	const next = change(node);
	if (next.kind !== 'box') return next;
	const children = next.children.map((child) => everyNode(child, change));
	return children.every((child, i) => child === next.children[i]) ? next : { ...next, children };
}

/** The same tree with ids of its own, for a copy. */
export const copied = (node: Node): Node =>
	node.kind === 'box'
		? { ...node, id: newId(), children: node.children.map(copied) }
		: { ...node, id: newId() };
