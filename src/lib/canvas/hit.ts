/*
 * What is under the pointer, and where things stand. The screens on the canvas are still, so they
 * take no pointer; they are the browser's own layout, so each thing is asked where it is.
 */

import type { Pick } from '../ui/desk.svelte.js';

const within = (box: DOMRect, x: number, y: number) =>
	x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

const screenOf = (shape: Element) => shape.querySelector<HTMLElement>('.screen');

/** The screen whose inside is under the pointer, the one on top first. */
export function screenAt(
	canvas: Element,
	x: number,
	y: number
): { id: string; element: HTMLElement } | undefined {
	for (const shape of [
		...canvas.querySelectorAll<HTMLElement>('.kd-shape[data-kind="screen"]')
	].reverse()) {
		const element = screenOf(shape);
		if (element && within(element.getBoundingClientRect(), x, y))
			return { id: shape.dataset.id!, element };
	}
	return undefined;
}

/** The innermost thing at a point of a screen. What lies over others comes later, so it is asked first. */
function innermost(node: HTMLElement, x: number, y: number): HTMLElement {
	for (const child of [...node.children].reverse())
		if (
			child instanceof HTMLElement &&
			child.dataset.node &&
			within(child.getBoundingClientRect(), x, y)
		)
			return innermost(child, x, y);
	return node;
}

export function pickAt(canvas: Element, x: number, y: number): Pick | undefined {
	const screen = screenAt(canvas, x, y);
	const root = screen?.element.querySelector(':scope > [data-node]');
	if (!screen || !(root instanceof HTMLElement)) return undefined;
	return { screen: screen.id, node: innermost(root, x, y).dataset.node! };
}

export const elementOf = (canvas: Element, pick: Pick) =>
	canvas.querySelector<HTMLElement>(
		`.kd-shape[data-id="${pick.screen}"] [data-node="${pick.node}"]`
	) ?? undefined;

export interface Place {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Where a thing stands, from the canvas's top left. */
export function placeOf(canvas: Element, element: Element): Place {
	const [at, from] = [element.getBoundingClientRect(), canvas.getBoundingClientRect()];
	return { x: at.left - from.left, y: at.top - from.top, w: at.width, h: at.height };
}

/** Where something dragged would land: in which box, before which of its things, and the line that shows it. */
export function dropAt(
	canvas: Element,
	dragged: Pick,
	x: number,
	y: number
): { into: Pick; index: number; line: Place } | undefined {
	const over = pickAt(canvas, x, y);
	const self = elementOf(canvas, dragged);
	let box = over && elementOf(canvas, over);
	// nothing goes into itself, and a part or a text holds nothing
	while (box && (self?.contains(box) || !box.dataset.box))
		box = box.parentElement?.closest<HTMLElement>('[data-node]') ?? undefined;
	if (!over || !box) return undefined;
	const children = [...box.children].filter(
		(c): c is HTMLElement => c instanceof HTMLElement && !!c.dataset.node && c !== self
	);
	const row = box.dataset.box === 'row';
	const middle = (r: DOMRect) => (row ? r.left + r.width / 2 : r.top + r.height / 2);
	const at = row ? x : y;
	const index = children.filter((c) => middle(c.getBoundingClientRect()) < at).length;
	const own = placeOf(canvas, box);
	const before = children[index - 1] && placeOf(canvas, children[index - 1]);
	const after = children[index] && placeOf(canvas, children[index]);
	const line: Place = row
		? {
				x:
					before && after
						? (before.x + before.w + after.x) / 2
						: after
							? after.x - 3
							: before
								? before.x + before.w + 3
								: own.x + 4,
				y: own.y + 2,
				w: 0,
				h: own.h - 4
			}
		: {
				x: own.x + 2,
				y:
					before && after
						? (before.y + before.h + after.y) / 2
						: after
							? after.y - 3
							: before
								? before.y + before.h + 3
								: own.y + 4,
				w: own.w - 4,
				h: 0
			};
	return { into: { screen: over.screen, node: box.dataset.node! }, index, line };
}
