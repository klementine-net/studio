/* What is wrong with a tree somebody wrote by hand, in sentences that say what to write instead. */

import { ICONS } from './icons.ts';
import { PARTS, partOf } from './parts.ts';
import { ALIGNS, FILLS, FLOWS, INKS, JUSTIFIES, LINES, ROLES, ROUNDS, STEPS } from './tree.ts';

type Raw = Record<string, unknown>;

const list = (values: readonly unknown[]) => values.join(', ');
const one = (raw: Raw, key: string, values: readonly unknown[], at: string): string[] =>
	raw[key] === undefined || values.includes(raw[key])
		? []
		: [`${at}: ${key} is one of ${list(values)}.`];

/** The settings of a node of `kind`, checked one by one. `at` says where it is. */
export function problemsOfSet(kind: string, raw: Raw, at: string): string[] {
	const problems: string[] = [];
	for (const key of ['w', 'h'])
		if (
			raw[key] !== undefined &&
			raw[key] !== 'hug' &&
			raw[key] !== 'fill' &&
			!(typeof raw[key] === 'number' && (raw[key] as number) >= 0)
		)
			problems.push(`${at}: ${key} is hug, fill or a number of pixels.`);
	if (
		raw.go !== undefined &&
		(typeof raw.go !== 'object' || typeof (raw.go as Raw)?.to !== 'string')
	)
		problems.push(`${at}: go is { "to": "<screen id>" } or { "to": "back" }.`);
	const common = ['id', 'kind', 'name', 'w', 'h', 'go'];
	const own: Record<string, string[]> = {
		box: [
			'flow',
			'gap',
			'pad',
			'align',
			'justify',
			'columns',
			'fill',
			'line',
			'round',
			'float',
			'scroll',
			'wrap',
			'children'
		],
		text: ['text', 'role', 'ink', 'center'],
		icon: ['icon', 'ink', 'size'],
		part: ['part', 'props']
	};
	if (!own[kind]) return [`${at}: kind is one of ${list(Object.keys(own))}.`];
	for (const key of Object.keys(raw))
		if (!common.includes(key) && !own[kind].includes(key))
			problems.push(`${at}: a ${kind} has no ${key}. It has ${list(own[kind])}.`);
	if (kind === 'box') {
		problems.push(
			...one(raw, 'flow', FLOWS, at),
			...one(raw, 'gap', STEPS, at),
			...one(raw, 'align', ALIGNS, at),
			...one(raw, 'justify', JUSTIFIES, at),
			...one(raw, 'fill', FILLS, at),
			...one(raw, 'line', LINES, at),
			...one(raw, 'round', ROUNDS, at)
		);
		const pads = raw.pad === undefined ? [] : Array.isArray(raw.pad) ? raw.pad : [raw.pad];
		if (!pads.every((step) => STEPS.includes(step as never)))
			problems.push(`${at}: pad is one or two of ${list(STEPS)}.`);
	}
	if (kind === 'text') {
		if (raw.text !== undefined && typeof raw.text !== 'string')
			problems.push(`${at}: text is a string.`);
		problems.push(...one(raw, 'role', ROLES, at), ...one(raw, 'ink', INKS, at));
	}
	if (kind === 'icon')
		problems.push(
			...one(raw, 'icon', ICONS, at),
			...one(raw, 'ink', INKS, at),
			...one(raw, 'size', [16, 20, 24, 32], at)
		);
	if (kind === 'part' && raw.part !== undefined) {
		const part = partOf(String(raw.part));
		if (!part)
			problems.push(
				`${at}: there is no part "${raw.part}". There are ${list(PARTS.map((p) => p.id))}.`
			);
		else problems.push(...problemsOfProps(part.id, (raw.props as Raw) ?? {}, at));
	}
	return problems;
}

export function problemsOfProps(id: string, props: Raw, at: string): string[] {
	const part = partOf(id);
	if (!part) return [`${at}: there is no part "${id}".`];
	return Object.entries(props).flatMap(([name, value]) => {
		const field = part.fields[name];
		if (!field)
			return [
				`${at}: ${id} has no ${name}. It has ${list(Object.keys(part.fields)) || 'nothing to set'}.`
			];
		if (field.type === 'choice')
			return field.options.includes(value as string)
				? []
				: [`${at}: ${id}.${name} is one of ${list(field.options)}.`];
		if (name === 'icon' && value && !ICONS.includes(value as never))
			return [`${at}: there is no icon "${value}". There are ${list(ICONS)}.`];
		const wants =
			field.type === 'switch' ? 'boolean' : field.type === 'number' ? 'number' : 'string';
		return typeof value === wants ? [] : [`${at}: ${id}.${name} is a ${wants}.`];
	});
}

/** Everything wrong with a tree as it was written, the first twenty. */
export function problemsOf(input: unknown, at = 'root'): string[] {
	if (typeof input !== 'object' || input === null || Array.isArray(input))
		return [`${at}: a node is an object.`];
	const raw = input as Raw;
	const kind =
		(raw.kind as string) ??
		('part' in raw ? 'part' : 'icon' in raw ? 'icon' : 'text' in raw ? 'text' : 'box');
	const problems = problemsOfSet(kind, raw, at);
	if (raw.children !== undefined) {
		if (!Array.isArray(raw.children)) problems.push(`${at}: children is a list.`);
		else raw.children.forEach((child, i) => problems.push(...problemsOf(child, `${at}.${i}`)));
	}
	return problems.slice(0, 20);
}
