/*
 * A screen as a shape on svelte-draw's canvas. The canvas gives it what every shape has: a place,
 * several at once, snapping, notes and arrows around it, undo. What is in it is a tree (`tree.ts`).
 * It is taken by its name or its edge; inside, the things in it are picked.
 */

import {
	box,
	Editor,
	polygon,
	ShapeUtil,
	type Box,
	type ResizeResult,
	type ShapePatch,
	type ShapeRecord,
	type Vec
} from '@klementine/svelte-draw/core';
import { DEVICES, type Device } from './registry.ts';
import type { Node } from './tree.ts';

export type ScreenProps = {
	w: number;
	h: number;
	name: string;
	device: Device;
	/** The group it stands in, as a path: `Settings / Members`. */
	group?: string;
	/** The ordinary job it is for; none for a screen of the app's own idea. */
	job?: string;
	/** Jobs it settles besides, like the language on the one page of settings. */
	also?: string[];
	/** The way it came from, so another can be tried. */
	way?: string;
	root: Node;
};
export type ScreenShape = ShapeRecord<'screen', ScreenProps>;

/** The strip above a screen where its name is (page units). */
export const NAME_HEIGHT = 32;

export class ScreenUtil extends ShapeUtil<ScreenShape> {
	static override kind = 'screen';
	override readonly styles = [];

	defaultProps(): ScreenProps {
		const { w, h } = DEVICES.computer;
		return {
			w,
			h,
			name: 'Screen',
			device: 'computer',
			root: { id: 'root', kind: 'box', flow: 'column', w: 'fill', h: 'fill', children: [] }
		};
	}

	bounds(shape: ScreenShape): Box {
		return { x: 0, y: 0, w: shape.props.w, h: shape.props.h };
	}

	override hitTest(shape: ScreenShape, point: Vec, margin: number): boolean {
		const name = { x: 0, y: -NAME_HEIGHT, w: Math.max(160, shape.props.w * 0.6), h: NAME_HEIGHT };
		return (
			box.contains(name, point) ||
			polygon.distance(box.corners(this.bounds(shape)), point) <= margin + 1
		);
	}

	/** A screen stands upright: turning it changes nothing. */
	override rotate(): ShapePatch {
		return {};
	}

	resize(shape: ScreenShape, target: Box): ResizeResult<ScreenShape> {
		return {
			x: target.x,
			y: target.y,
			props: {
				...shape.props,
				w: Math.max(240, Math.round(target.w)),
				h: Math.max(240, Math.round(target.h))
			}
		};
	}
}

/** The canvas's editor, without the handle for turning where a screen is picked. */
export class TableEditor extends Editor {
	override canRotateSelection(): boolean {
		return super.canRotateSelection() && !this.getSelectedShapes().some((s) => s.kind === 'screen');
	}
}
