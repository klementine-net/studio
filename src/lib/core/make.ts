/* Short hands for writing a tree: what the registry's ways are written with. */

import type { BoxNode, IconNode, NodeInput, PartNode, Prop, Role, TextNode } from './tree.ts';

type Box = Omit<BoxNode, 'id' | 'kind' | 'children' | 'flow'>;

export const box = (flow: BoxNode['flow'], set: Box, ...children: NodeInput[]): NodeInput => ({
	kind: 'box',
	flow,
	...set,
	children
});
export const col = (set: Box, ...children: NodeInput[]) => box('column', set, ...children);
export const row = (set: Box, ...children: NodeInput[]) =>
	box('row', { align: 'middle', ...set }, ...children);
export const grid = (columns: number, set: Box, ...children: NodeInput[]) =>
	box('grid', { columns, ...set }, ...children);
export const over = (set: Box, ...children: NodeInput[]) => box('over', set, ...children);

export const words = (
	role: Role,
	text: string,
	set: Partial<Omit<TextNode, 'kind' | 'text' | 'role'>> = {}
): NodeInput => ({ kind: 'text', role, text, ...set });

export const icon = (
	name: string,
	set: Partial<Omit<IconNode, 'kind' | 'icon'>> = {}
): NodeInput => ({
	kind: 'icon',
	icon: name,
	...set
});

export const part = (
	id: string,
	props: Record<string, Prop> = {},
	set: Partial<Omit<PartNode, 'kind' | 'part' | 'props'>> = {}
): NodeInput => ({ kind: 'part', part: id, props, ...set });

/** Leads to a screen of the same way by its name, to a job's first (`job:help`), to the app's first (`start`), or `back`. */
export const to = (screen: string) => ({ go: { to: screen } });

/** Room that pushes what follows to the other end. */
export const room = (): NodeInput => ({
	kind: 'box',
	flow: 'column',
	w: 'fill',
	h: 'fill',
	name: 'Room',
	children: []
});
