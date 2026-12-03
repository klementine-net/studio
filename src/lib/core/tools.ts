/*
 * What an agent can do, as tools over MCP: the same acts the person has, with words. There is no
 * “run this code”: a tool either does one thing that the person could do and take back, or says what is
 * wrong and what to write instead. They are named after what they work on, as in Tiles.
 *
 * Claude Code cuts a tool's description, and what a server says about itself, after 2,048 characters
 * (`tests/door.test.ts` counts them).
 */

import { partOf } from './parts.ts';
import { ICONS } from './icons.ts';
import { DEVICES, jobOf, LOOKS, searched, wayOf, type Device, type Entry } from './registry.ts';
import { Refused, type Edit, type Studio, type Touched } from './studio.ts';
import type { Comment, Page } from './app.ts';
import {
	ALIGNS,
	FILLS,
	FLOWS,
	INKS,
	JUSTIFIES,
	LINES,
	ROLES,
	ROUNDS,
	STEPS,
	walk,
	type Node,
	type NodeInput
} from './tree.ts';

export interface Answer {
	/** What the agent reads. */
	text: string;
	/** What it did, for the person: “Took ‘Over your work’ from the registry”. None when it only looked. */
	did?: string;
	touched?: Touched;
}

type Args = Record<string, unknown>;

export interface Tool {
	name: string;
	/** When to use it and what comes back. */
	description: string;
	input: {
		type: 'object';
		properties: Record<string, object>;
		required: string[];
		additionalProperties: false;
	};
	/** It only looks: nothing changes. */
	looks?: true;
	// Its shape is checked against `input` (`problemsOfArgs`), what is in it by `Studio`.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	run: (studio: Studio, args: any, by: string) => Answer;
}

const obj = (properties: Record<string, object>, required: string[] = []): Tool['input'] => ({
	type: 'object',
	properties,
	required,
	additionalProperties: false
});
const str = (description: string, options?: readonly string[]) => ({
	type: 'string',
	description,
	...(options ? { enum: options } : {})
});
const list = (description: string, items: object = { type: 'string' }) => ({
	type: 'array',
	items,
	description
});
const APP = { app: str('The app, by its id (apps_list)') };
const SCREEN = str('The screen, by id, or by name when only one has it');

/** What is wrong with what a tool was given, in a sentence with the shape it wants. */
export function problemsOfArgs(
	name: string,
	input: Tool['input'],
	args: unknown
): string | undefined {
	const { properties, required } = input as {
		properties: Record<string, { type: string }>;
		required: string[];
	};
	const shape = `${name} takes ${JSON.stringify(Object.fromEntries(Object.entries(properties).map(([key, p]) => [required.includes(key) ? key : `${key}?`, p.type])))}.`;
	if (typeof args !== 'object' || args === null || Array.isArray(args)) return shape;
	const lacks = required.filter((key) => (args as Args)[key] === undefined);
	const extra = Object.keys(args).filter((key) => !properties[key]);
	const wrong = Object.entries(args)
		.filter(
			([key, value]) =>
				properties[key] &&
				value !== undefined &&
				(Array.isArray(value) ? 'array' : typeof value) !== properties[key].type
		)
		.map(([key]) => key);
	if (!lacks.length && !extra.length && !wrong.length) return undefined;
	return [
		shape,
		...(lacks.length ? [`It lacks ${lacks.join(', ')}.`] : []),
		...(extra.length ? [`It has no ${extra.join(', ')}.`] : []),
		...(wrong.length
			? [`${wrong.join(', ')} ${wrong.length === 1 ? 'is' : 'are'} of another type.`]
			: [])
	].join(' ');
}

/** A screen as an indented list, each thing with its id: short enough to read whole. */
export function outline(node: Node, depth = 0): string {
	const set = Object.entries(node)
		.filter(
			([key]) => !['id', 'kind', 'children', 'part', 'text', 'icon', 'props', 'name'].includes(key)
		)
		.map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`);
	const what =
		node.kind === 'box'
			? `box${node.name ? ` "${node.name}"` : ''}`
			: node.kind === 'text'
				? `text ${JSON.stringify(node.text)}`
				: node.kind === 'icon'
					? `icon ${node.icon}`
					: `part ${node.part} ${JSON.stringify(node.props)}`;
	const line = `${'  '.repeat(depth)}${node.id}: ${what}${set.length ? ` ${set.join(' ')}` : ''}`;
	return node.kind === 'box'
		? [line, ...node.children.map((child) => outline(child, depth + 1))].join('\n')
		: line;
}

const whole = (studio: Studio, id: string) => {
	const { props } = studio.screen(id);
	return `${studio.screen(id).id} "${props.name}" (${props.device}, ${props.w} x ${props.h}${props.group ? `, in ${props.group}` : ''})\n${outline(props.root)}`;
};

const who = (by: string | undefined) => by ?? 'the person';

const told = (page: Page) =>
	`“${page.title}” (id ${page.id}, rev ${page.rev}, last written by ${who(page.by)})`;

const said = (c: Comment) =>
	[
		`Comment ${c.n}, id ${c.id} (${c.state === 'open' ? 'open, your turn' : c.state === 'answered' ? 'waits for the person' : 'resolved'}), ${c.on ? `on ${c.on.about} (screen ${c.on.screen}${c.on.node ? `, thing ${c.on.node}` : ''})` : 'about the whole app'}`,
		`  ${who(c.by)}: ${c.words}`,
		...c.answers.map((a) => `  ${who(a.by)}: ${a.words}`)
	].join('\n');

/** The app as it is, in the order an agent needs it. */
function seen(studio: Studio): string {
	const app = studio.app.peek();
	const readme = app.pages.find((p) => /^read ?me$/i.test(p.title)) ?? app.pages[0];
	const rest = app.pages.filter((p) => p !== readme);
	const findings = studio.findings();
	const undone = studio.undone;
	const screens = studio.screens;
	const line = (s: (typeof screens)[number]) =>
		`- ${s.id} "${s.props.name}" (${s.props.device}${s.props.job ? `, job ${s.props.job}` : ''}${s.props.also ? `, also ${s.props.also.join(', ')}` : ''}${s.props.way ? `, from ${s.props.way}` : ''})`;
	const own = screens.filter((s) => !s.props.group);
	const open = studio.comments.peek().filter((c) => c.state === 'open');
	return [
		`App “${app.name}”. Look: ${app.look}, ${app.dark ? 'dark' : 'light'}.`,
		readme
			? `\nContext, read this first: ${told(readme)}\n${readme.text.length > 6000 ? `${readme.text.slice(0, 6000)}\n… (context_read has all of it)` : readme.text || '(empty)'}`
			: '\nContext: none yet. Write a page called Readme with context_write: what the app is, for whom, and what was decided.',
		...(rest.length ? [`More context (context_read): ${rest.map(told).join('; ')}`] : []),
		open.length
			? `\nComments of the person, your turn:\n${open.map(said).join('\n')}`
			: '\nComments: none open.',
		...(studio.notes.length
			? [
					`Notes on the table: ${studio.notes.map((n) => `“${n.text}”${n.at ? ` (at “${n.at}”)` : ''}`).join('; ')}`
				]
			: []),
		`\nScreens, by group:${screens.length ? '' : ' none yet.'}`,
		...(own.length ? own.map(line) : []),
		...studio.groups.flatMap((group) => [
			`# ${group}`,
			...screens.filter((s) => s.props.group === group).map(line)
		]),
		`\nWhat a person would miss on them: ${
			findings
				.slice(0, 15)
				.map((f) => f.what)
				.join(' ') || 'nothing.'
		}${findings.length > 15 ? ` And ${findings.length - 15} more.` : ''}`,
		...(undone.length
			? [
					'\nOrdinary jobs with no screen yet. Most apps need them, and they are what gets forgotten: draw each one that is needed, or say why this app does without it (app_edit, without).',
					...undone.map(
						(job) =>
							`- ${job.id}: ${job.title}${job.when ? `, when ${job.when}` : ', every app'}${job.first === 'later' ? ', can come later' : ''}${job.ways.length ? '' : ' (no way in the registry, draw it yourself)'}`
					)
				]
			: ['\nEvery ordinary job has a screen or was left out with a reason.']),
		...(Object.keys(app.without).length
			? [
					`Left out: ${Object.entries(app.without)
						.map(([id, why]) => `${id} (${why})`)
						.join('; ')}`
				]
			: [])
	].join('\n');
}

const TREE = `A tree of nodes: {flow,children,...} is a box, {text,role,ink} words, {icon} an icon, {part,props} a part (registry_find kind part).
Box: flow ${FLOWS.join('|')} (over: one on top of the other, for a window over the work); gap and pad one of ${STEPS.join(',')} (pad also [vertical, horizontal]); align ${ALIGNS.join('|')} (across the flow); justify ${JUSTIFIES.join('|')} (along it); columns for a grid; fill ${FILLS.join('|')}; line ${LINES.join('|')}; round ${ROUNDS.join('|')}; float (a shadow); scroll.
Every node: w and h hug|fill|pixels; name (for the important boxes); go {"to": a screen's id or name, "job:help" for a job's first screen, "start", or "back"}. A nav leads to the screen with its name by itself.
Words: role ${ROLES.join('|')}, ink ${INKS.join('|')}. Icons: registry_read icons.
No colours and no free sizes: the look decides them.`;

/** What the registry says about one entry. It belongs to no app. */
export function readEntry(id: string): string {
	if (id === 'icons') return `Icons: ${ICONS.join(', ')}.`;
	if (id === 'tree') return TREE;
	const found = wayOf(id);
	if (found) {
		const { way, job } = found;
		return `${id}: ${way.title}. ${way.form}. Take it when: ${way.when} What it costs: ${way.costs} ${way.devices
			.map(
				(d) =>
					`On a ${d}: ${way
						.screens(d)
						.map((s) => `“${s.name}”`)
						.join(', ')}.`
			)
			.join(
				' '
			)}${job ? ` Rules: ${job.rules.join(' ')}` : ' Its box called Places holds the app’s places: what you take afterwards gets the same ones.'}`;
	}
	const job = jobOf(id);
	if (job)
		return [
			`${job.title} (job ${job.id}${job.when ? `, when ${job.when}` : ''}). It covers: ${job.covers}.`,
			job.ways.length
				? `Ways, the first is the one to take when nothing speaks for another:\n${job.ways.map((w) => `- ${job.id}/${w.id}: ${w.title}. ${w.form}. When: ${w.when} Costs: ${w.costs}`).join('\n')}`
				: 'No way is written yet: draw it with screen_create, from the parts, with every state it covers.',
			...(job.rules.length ? [`Rules:\n${job.rules.map((r) => `- ${r}`).join('\n')}`] : [])
		].join('\n');
	const part = partOf(id);
	if (part)
		return `${part.title} (part ${part.id}). ${part.line} Props: ${
			Object.entries(part.fields)
				.map(
					([name, f]) =>
						`${name} (${f.type === 'choice' ? f.options.join('|') : f.type}, ${JSON.stringify(f.standard)})`
				)
				.join('; ') || 'none'
		}.`;
	const look = LOOKS.find((l) => l.id === id);
	if (look) return `${look.title} (look ${look.id}). ${look.idea}`;
	throw new Refused(
		'entry_not_found',
		`The registry has nothing called "${id}". Search it with registry_find.`
	);
}

export function findEntries(words: string | undefined, kind: Entry['kind'] | undefined): string {
	const hits = searched(words ?? '', kind);
	return (
		hits
			.map(
				(e) =>
					`- ${e.kind} ${e.id}: ${e.title}. ${e.line}${e.ways?.length ? ` Ways: ${e.ways.join(', ')}` : ''}`
			)
			.join('\n') || 'Nothing has all of these words. Try fewer, or list a kind.'
	);
}

/** The tools that work on one app. The server adds the ones that don't (`server/door.ts`). */
export const TOOLS: Tool[] = [
	{
		name: 'app_read',
		looks: true,
		description:
			'The app as it is: its context (the Readme whole), the person’s open comments, its screens by group with their ids, what a person would miss on them, and which ordinary jobs have no screen yet. Start here every time, and look again when you think you are done.',
		input: obj(APP, ['app']),
		run: (studio) => ({ text: seen(studio) })
	},
	{
		name: 'app_edit',
		description:
			'What is true of the whole app: its name, its look, light or dark, the order of its groups, and the ordinary jobs it does without, each with its reason ({"files": "Households keep words, not documents."}; null takes the reason back).',
		input: obj(
			{
				...APP,
				name: str('Its name'),
				look: str(
					'Its look',
					LOOKS.map((l) => l.id)
				),
				dark: { type: 'boolean' },
				groups: list('Groups in the order they stand'),
				without: { type: 'object', description: 'Job id: why this app does without it' }
			},
			['app']
		),
		run: (studio, { name, look, dark, groups, without }) => {
			const patch = Object.fromEntries(
				Object.entries({ name, look, dark, groups, without }).filter(
					([, value]) => value !== undefined
				)
			);
			if (!Object.keys(patch).length)
				throw new Refused(
					'nothing_said',
					'Say what should change: name, look, dark, groups or without.'
				);
			studio.setApp(patch);
			if (groups) studio.tidy();
			const did = look
				? `Put on the look “${LOOKS.find((l) => l.id === look)!.title}”`
				: name
					? `Named the app “${name}”`
					: without
						? `Left out ${Object.keys(without).length === 1 ? 'a job' : `${Object.keys(without).length} jobs`}, with the reasons`
						: groups
							? 'Put the groups in order'
							: `Made it ${dark ? 'dark' : 'light'}`;
			return { text: 'Done.', did };
		}
	},
	{
		name: 'context_read',
		looks: true,
		description: 'One page of the app’s context, whole, with the revision you need to write it.',
		input: obj({ ...APP, page: str('The page, by id or title') }, ['app', 'page']),
		run: (studio, { page }) => {
			const found = studio.page(page);
			return { text: `${told(found)}\n\n${found.text}` };
		}
	},
	{
		name: 'context_write',
		description:
			'Writes a page of the app’s context as Markdown: a Readme (what it is, for whom, what makes it different, what was decided), a plan, anything the next one who works on it has to know. The person reads and changes it too, so write it for a person. Without page a new one begins. With page and the rev you read, its whole text is replaced.',
		input: obj(
			{
				...APP,
				page: str('The page to write over, by id or title; leave out for a new one'),
				rev: { type: 'number', description: 'The revision you read; needed with page' },
				title: str('Its title, e.g. Readme'),
				text: str('The whole page, as Markdown, without its title')
			},
			['app', 'text']
		),
		run: (studio, { page, rev, title, text }, by) => {
			const same =
				!page &&
				title &&
				studio.app.peek().pages.find((p) => p.title.toLowerCase() === title.trim().toLowerCase());
			if (same)
				throw new Refused(
					'page_exists',
					`There is a page ${told(same)} already. Read it, then write it with page and rev.`
				);
			if (!page && !title?.trim()) throw new Refused('title_missing', 'A new page needs a title.');
			const old = page ? studio.page(page) : undefined;
			if (old && rev === undefined)
				throw new Refused(
					'rev_missing',
					`Say which revision you read. “${old.title}” is at ${old.rev}; context_read gives you its text.`
				);
			const made = studio.writePage({ id: old?.id, rev, title, text, by });
			return {
				text: `Written: ${told(made)}`,
				did: `${old ? 'Changed' : 'Wrote'} the page “${made.title}”`
			};
		}
	},
	{
		name: 'context_remove',
		description:
			'Takes a page out of the app’s context. Only one that you wrote, or that the person asked you to remove.',
		input: obj({ ...APP, page: str('The page, by id or title') }, ['app', 'page']),
		run: (studio, { page }) => ({
			text: 'Done.',
			did: `Removed the page “${studio.removePage(page).title}”`
		})
	},
	{
		name: 'screen_read',
		looks: true,
		description:
			'One screen as an indented list: every thing on it with its id and what is set on it. Read it before you change it.',
		input: obj({ ...APP, screen: SCREEN }, ['app', 'screen']),
		run: (studio, { screen }) => ({ text: whole(studio, screen) })
	},
	{
		name: 'screen_create',
		description: `A new screen of your own, for what the registry doesn’t have: above all the app’s own idea. Give job when it is for an ordinary one. ${TREE}`,
		input: obj(
			{
				...APP,
				name: str('What it is called'),
				device: str('For which window', Object.keys(DEVICES)),
				group: str('Where it stands, e.g. Lists, or a path like Settings / Members'),
				job: str('The ordinary job it is for; leave out for the app’s own idea'),
				tree: { type: 'object', description: 'The screen’s own box with everything in it' }
			},
			['app', 'name', 'device', 'tree']
		),
		run: (studio, { name, device, group, job, tree }) => {
			const s = studio.addScreen({
				name,
				device: device as Device,
				group,
				job,
				root: tree as NodeInput
			});
			return {
				text: whole(studio, s.id),
				did: `Drew “${name}”`,
				touched: { screens: [s.id], nodes: [] }
			};
		}
	},
	{
		name: 'screen_edit',
		description: `Changes one screen in one go, and its name or job. Steps, done in order, all or none: {"do":"set","id","set":{...}} with only what changes, a part’s props inside it: {"do":"set","id":"n4k","set":{"props":{"label":"Send"},"go":{"to":"back"}}}; null takes a setting away; {"do":"insert","node","after"|"before"|"into","as"}; {"do":"move","id","after"|"before"|"into"}; {"do":"remove","id"}; {"do":"wrap","id","set","as"}; {"do":"copy","id","as"}. "as" names what a step makes, for later steps. A thing is called by its id, or by its name when only one on the screen has it; into puts it at the end of a box, or at its place "at", counted from 0. What a node can be: see screen_create.`,
		input: obj(
			{
				...APP,
				screen: SCREEN,
				steps: list('The steps, in order', { type: 'object' }),
				name: str('Its new name'),
				job: str('The ordinary job it is for; empty for the app’s own idea'),
				also: list(
					'Other jobs it settles besides, all of them: the language, when it is set on the page of settings'
				)
			},
			['app', 'screen']
		),
		run: (studio, { screen, steps = [], name, job, also }) => {
			const { id } = studio.screen(screen);
			if (!steps.length && name === undefined && job === undefined && also === undefined)
				throw new Refused(
					'steps_missing',
					'Give steps with at least one step, or another name, job or also.'
				);
			const { made, ...touched } = steps.length
				? studio.edit(id, steps as Edit[])
				: { made: {}, screens: [id], nodes: [] };
			if (name !== undefined || job !== undefined || also !== undefined)
				studio.setScreen(id, { name, job, also });
			const n = steps.length;
			return {
				text: `Done.${Object.keys(made).length ? ` Made: ${JSON.stringify(made)}` : ''}\n${whole(studio, id)}`,
				did: n
					? `Changed ${n === 1 ? 'one thing' : `${n} things`} on “${studio.screen(id).props.name}”`
					: name
						? `Named “${name}”`
						: `Said what “${studio.screen(id).props.name}” is for`,
				touched
			};
		}
	},
	{
		name: 'screen_same',
		description:
			'Makes every box with the same name on the other screens for that window like this one: the app’s places, a bar. Change it on one screen, then call this. Each screen keeps the place that is open there. (What you take from the registry gets the app’s places by itself.)',
		input: obj(
			{ ...APP, screen: SCREEN, box: str('The box as it should be, by id or name, e.g. Places') },
			['app', 'screen', 'box']
		),
		run: (studio, { screen, box }) => {
			const nodes = [...walk(studio.screen(screen).props.root)];
			const node = nodes.find((n) => n.id === box) ?? nodes.find((n) => n.name === box);
			const touched = studio.spread(studio.screen(screen).id, node?.id ?? box);
			return {
				text: `Done on ${touched.screens.length} screens.`,
				did: `Made “${node!.name}” the same on ${touched.screens.length} screens`,
				touched
			};
		}
	},
	{
		name: 'screens_find',
		description:
			'Every thing on every screen that has these words, as they are written (large and small letters count). With put, other words are written in their place, everywhere in one go: “EUR” becomes “€”. Look first without put.',
		input: obj(
			{
				...APP,
				words: str('The words to look for'),
				put: str('What to write in their place; leave out to only look')
			},
			['app', 'words']
		),
		run: (studio, { words, put }) => {
			const { found, ...touched } = studio.wordsOn(words, put);
			const on = Map.groupBy(found, (f) => f.screen);
			const text = [...on]
				.map(
					([id, all]) =>
						`${id} "${studio.screen(id).props.name}"\n${all.map(({ node }) => outline(node, 1)).join('\n')}`
				)
				.join('\n');
			return {
				text: found.length
					? `${put === undefined ? 'Found' : 'Changed'} on ${on.size === 1 ? 'one screen' : `${on.size} screens`}:\n${text}`
					: 'Nothing on any screen has these words.',
				...(put === undefined || !found.length
					? {}
					: {
							did: `Wrote “${put}” for “${words}” on ${on.size === 1 ? 'one screen' : `${on.size} screens`}`,
							touched
						})
			};
		}
	},
	{
		name: 'screens_arrange',
		description:
			'Puts screens into groups, in the order you name them, so the person finds their way: on the table a group is a lane with its name above it, in the list a folder. Name groups after what people do in this app, in its own words. A group can be in another one: “Settings / Members”. Leave group out for the screens that stand first, the heart of the app. What you don’t name stays where it is, after these.',
		input: obj(
			{
				...APP,
				groups: list('The groups, in order', {
					type: 'object',
					properties: {
						group: { type: 'string' },
						screens: { type: 'array', items: { type: 'string' } }
					},
					required: ['screens']
				})
			},
			['app', 'groups']
		),
		run: (studio, { groups }) => {
			if (!groups.every((g: { screens?: unknown }) => Array.isArray(g?.screens)))
				throw new Refused(
					'groups_invalid',
					'groups is [{"group":"Lists","screens":["Groceries", …]}, …].'
				);
			const ids = studio.arrange(groups);
			return {
				text: `Done. Groups now: ${studio.groups.join('; ') || 'none'}.`,
				did: `Put ${ids.length === 1 ? 'a screen' : `${ids.length} screens`} into groups`
			};
		}
	},
	{
		name: 'screens_remove',
		description:
			'Takes screens off the table. Only what you made, or what the person asked you to remove.',
		input: obj({ ...APP, screens: list('The screens, by id or name') }, ['app', 'screens']),
		run: (studio, { screens }) => {
			const names = (screens as string[]).map((id) => studio.screen(id).props.name);
			studio.removeScreens(screens);
			return { text: 'Done.', did: `Removed ${names.map((n) => `“${n}”`).join(', ')}` };
		}
	},
	{
		name: 'registry_take',
		description:
			'Puts a way or a frame of the registry on the table, with all its screens, and returns them. They are about an example, a household’s pages: say in words what those are called here, and change by hand what is still not this app’s. With instead it takes the place of the screens that job has now.',
		input: obj(
			{
				...APP,
				way: str('e.g. settings/dialog or frame/side (registry_find)'),
				device: str('For which window', Object.keys(DEVICES)),
				group: str('Where they stand; without it, where the registry has them'),
				instead: { type: 'boolean', description: 'Take the place of the screens this job has now' },
				words: {
					type: 'object',
					description:
						'What the example calls things, and what this app calls them: {"page":"run","pages":"runs","home":"club","Lindenstrasse 12":"Rudel Nord"}. Whole words, small as inside a sentence. Say them once: they count for all you take later. The app’s name is put in by itself.'
				}
			},
			['app', 'way', 'device']
		),
		run: (studio, { way, device, group, instead, words }) => {
			if (words) studio.setApp({ words });
			const made = instead
				? studio.takeWay(way, device as Device)
				: studio.addWay(way, device as Device, group);
			const { way: w, job } = wayOf(way)!;
			return {
				text:
					made.map((s) => whole(studio, s.id)).join('\n\n') +
					(job?.rules.length ? `\n\nRules: ${job.rules.join(' ')}` : ''),
				did: `Took “${w.title}” from the registry${job ? ` for ${job.title.toLowerCase()}` : ''}`,
				touched: { screens: made.map((s) => s.id), nodes: [] }
			};
		}
	},
	{
		name: 'comments_read',
		looks: true,
		description:
			'What the person said about things, screens and the whole app, each with what it is on and the answers so far. Open ones are for you to do.',
		input: obj(
			{
				...APP,
				state: str('Only these; without it all that aren’t resolved', [
					'open',
					'answered',
					'resolved'
				])
			},
			['app']
		),
		run: (studio, { state }) => {
			const all = studio.comments
				.peek()
				.filter((c) => (state ? c.state === state : c.state !== 'resolved'));
			return { text: all.map(said).join('\n\n') || 'None.' };
		}
	},
	{
		name: 'comment_write',
		description:
			'Answers a comment, or leaves one of your own. Answer every open comment when you have done it: one or two sentences on what you changed, or what you need to know. The person then looks and puts it away. A comment of your own, on a screen or a thing, is for a question only the person can decide.',
		input: obj(
			{
				...APP,
				comment: str('The comment you answer, by id'),
				words: str('What you say'),
				screen: str('For one of your own: the screen it is on'),
				thing: str('And the thing on it, by id or name')
			},
			['app', 'words']
		),
		run: (studio, { comment, words, screen, thing }, by) => {
			if (comment) {
				studio.answer(comment, { words, by });
				const { on } = studio.commentOf(comment);
				return {
					text: 'Answered. The person decides whether it is done.',
					did: `Answered a comment${on ? ` on ${on.about}` : ''}`
				};
			}
			if (thing && !screen)
				throw new Refused('screen_missing', 'Say on which screen the thing is.');
			const made = studio.comment({
				words,
				by,
				on: screen ? studio.spot(screen, thing) : undefined
			});
			return {
				text: `Left as ${made.id}.`,
				did: `Asked you something${made.on ? ` on ${made.on.about}` : ''}`
			};
		}
	}
];

/** How to work here, for whoever comes in. */
export const HOW = `Klementine Studio: a canvas on which a person and you design a whole app together. Every screen is made of living parts. You work through these tools, the person looks on in a window, changes things by hand and leaves comments. Your changes show up there at once, marked as yours, and can be taken back.

How to work:
1. apps_list, then app_read. It has the Readme, the person’s open comments and all screens. For a new app: app_create, then write a Readme with what the person told you and what you assumed.
2. Do the open comments first. Change what the comment is on and nothing else (what it says of “everywhere”: screens_find), then answer it with comment_write.
3. In a new app, the app’s own idea comes first. Take a frame (registry_find kind frame), give it this app’s places (the box called Places), and draw its own screens with believable words.
4. Then the ordinary jobs that get forgotten: app_read lists those without a screen. Find them in the registry, take the way that fits with this app’s words, and change what is still the example’s. Leave one out only with a reason (app_edit, without).
5. Put the screens into groups named in this app’s words (screens_arrange).
6. Keep to a job’s rules. One primary button per screen. Phone and computer are designed apart. Every list has its four screens (loading, nothing yet, nothing found, could not load).
7. Look at what you drew with screen_picture. app_read again before you stop, and repair what a person would miss.

Write on the screens like a finished product: kind, plain, whole sentences, no placeholder text. Give the person the app’s link.`;
