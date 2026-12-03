/*
 * How the screens lie on the table: a group is a lane, with its name above it. First the screens
 * without a group, in rows of their own, then group after group, beside each other where they fit. The
 * table gets about as wide as a window is, so from far away it can be read like a map.
 */

import type { ScreenShape } from './screen.ts';

/** The room above a screen: its group's name, its own, and air to the row before. */
export const LANE = 300;
const APART = 80;
/** Between two things an app does, inside a group. */
const STORIES_APART = 160;
const LANES_APART = 280;

const wideFor = (screens: ScreenShape[]) =>
	Math.max(
		5200,
		1.35 * Math.sqrt(screens.reduce((sum, s) => sum + (s.props.w + APART) * (s.props.h + LANE), 0))
	);

const laneOf = (s: ScreenShape) => `${s.props.group ?? ''}|${s.props.device}`;

/** The groups that have a screen, in the order they stand: the app's own order first, then as they came. */
export function groupsOf(screens: ScreenShape[], order: string[]): string[] {
	const there = [...new Set(screens.flatMap((s) => s.props.group ?? []))];
	// a group inside another one stands with it, wherever it came from
	const rank = (group: string) => {
		const at = order.findIndex((g) => g === group);
		return at < 0 ? order.length + there.indexOf(group) : at;
	};
	const tops = [...new Set(there.map((g) => g.split(' / ')[0]))];
	const topRank = (top: string) =>
		Math.min(
			...there.filter((g) => g.split(' / ')[0] === top).map(rank),
			order.includes(top) ? rank(top) : Infinity
		);
	return tops
		.sort((a, b) => topRank(a) - topRank(b))
		.flatMap((top) =>
			there
				.filter((g) => g.split(' / ')[0] === top)
				.sort((a, b) => Number(b === top) - Number(a === top) || rank(a) - rank(b))
		);
}

/** Where every screen lies when all are laid out, the first one at 0, 0. `screens` are in their order. */
export function laid(
	screens: ScreenShape[],
	order: string[]
): { id: string; x: number; y: number }[] {
	const most = wideFor(screens);
	const places: { id: string; x: number; y: number }[] = [];
	let [x, y, high] = [0, 0, 0];
	const below = () => ([x, y, high] = [0, high ? y + high + LANE : y, 0]);
	const gap = (a: ScreenShape, b: ScreenShape) =>
		a.props.job === b.props.job ? APART : STORIES_APART;
	const lay = (lane: ScreenShape[], alone: boolean) => {
		const wide = lane.reduce((sum, s, i) => sum + s.props.w + (i ? gap(lane[i - 1], s) : 0), 0);
		if (x && (alone || x + wide > most)) below();
		lane.forEach((s, i) => {
			if (i) x += gap(lane[i - 1], s);
			// a lane longer than the table goes on in the next row
			if (i && x + s.props.w > most) below();
			places.push({ id: s.id, x, y });
			x += s.props.w;
			high = Math.max(high, s.props.h);
		});
		if (alone || wide > most) below();
		else x += LANES_APART;
	};
	const lanes = Map.groupBy(screens, laneOf);
	for (const group of ['', ...groupsOf(screens, order)])
		for (const [key, lane] of lanes) if (key.startsWith(`${group}|`)) lay(lane, !group);
	return places;
}

/** Where one more screen goes on a table somebody arranged by hand: after the last of its group, if there is room. */
export function beside(all: ScreenShape[], made: ScreenShape): { x: number; y: number } {
	const others = all.filter((s) => s.id !== made.id);
	const last = others.filter((s) => laneOf(s) === laneOf(made)).at(-1);
	const { w, h } = made.props;
	const free = (x: number, y: number) =>
		others.every(
			(s) =>
				x + w + APART <= s.x || s.x + s.props.w + APART <= x || y + h <= s.y || s.y + s.props.h <= y
		);
	if (last && free(last.x + last.props.w + APART, last.y))
		return { x: last.x + last.props.w + APART, y: last.y };
	return {
		x: Math.min(...others.map((s) => s.x)),
		y: Math.max(...others.map((s) => s.y + s.props.h)) + LANE
	};
}
