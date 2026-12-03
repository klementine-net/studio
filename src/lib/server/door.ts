/*
 * The agents' door: every tool there is, for whichever app it is about. The tools that work on one app are
 * `core/tools.ts`; here are the ones that need the server (the list of apps, a new one, a picture).
 */

import { LOOKS, type Entry } from '../core/registry.ts';
import { Refused } from '../core/studio.ts';
import { findEntries, problemsOfArgs, readEntry, TOOLS, type Tool } from '../core/tools.ts';
import { apps, create, room, type Room } from './room.ts';

/** What a tool gives back: words, and for a picture the picture. */
export interface Called {
	text: string;
	/** A PNG in base64. */
	picture?: string;
}

type Input = Tool['input'];
interface Door {
	name: string;
	description: string;
	input: Input;
	run: (args: never, caller: { by: string; origin: string }) => Called | Promise<Called>;
}

const input = (properties: Record<string, object>, required: string[] = []): Input => ({
	type: 'object',
	properties,
	required,
	additionalProperties: false
});
const text = (description: string, options?: string[]) => ({
	type: 'string',
	description,
	...(options ? { enum: options } : {})
});

function roomOf(id: string): Room {
	const found = room(id);
	if (found) return found;
	const all = apps();
	throw new Refused(
		'app_not_found',
		`There is no app “${id}”. There are ${all.map((a) => `${a.id} (${a.name})`).join(', ') || 'none yet: app_create makes one'}.`
	);
}

const BEFORE: Door[] = [
	{
		name: 'apps_list',
		description:
			'The apps in Studio with their ids, the one changed last first, each with its link for the person.',
		input: input({}),
		run: (_, { origin }) => ({
			text:
				apps()
					.map(
						(a) =>
							`- ${a.id}: “${a.name}”, ${a.screens} screens, ${origin}/${a.id}${a.about ? `. ${a.about}` : ''}`
					)
					.join('\n') || 'None yet. app_create makes one.'
		})
	},
	{
		name: 'app_create',
		description:
			'Begins a new app and returns its id and its link: give the person the link, so they can look on. Write into readme what they told you and what you assumed: what the app is, for whom, what makes it different.',
		input: input(
			{
				name: text('What it is called'),
				readme: text('Its Readme, as Markdown, without a title'),
				look: text(
					'How it looks; plain is right for the first days',
					LOOKS.map((l) => l.id)
				)
			},
			['name', 'readme']
		),
		run: (
			{ name, readme, look }: { name: string; readme: string; look?: string },
			{ by, origin }
		) => {
			if (!name.trim()) throw new Refused('name_missing', 'An app needs a name.');
			const made = create({ name: name.trim() });
			made.studio.writePage({ title: 'Readme', text: readme, by });
			if (look) made.studio.setApp({ look });
			return {
				text: `Made “${name.trim()}”: its id is ${made.id}, its link ${origin}/${made.id}. Next: registry_find with kind frame, for how it stands.`
			};
		}
	}
];

const AFTER: Door[] = [
	{
		name: 'screen_picture',
		description:
			'A picture of a screen as the person sees it. Look at every screen you drew or changed a lot: is anything cut off, crowded, empty by accident, not lined up? Then repair it. A window that has the app open takes it.',
		input: input({ app: text('The app, by its id'), screen: text('The screen, by id or name') }, [
			'app',
			'screen'
		]),
		run: async ({ app, screen }: { app: string; screen: string }, { origin }) => {
			const open = roomOf(app);
			const { id, props } = open.studio.screen(screen);
			const picture = await open.picture(id);
			if (!picture)
				throw new Refused(
					'no_window',
					`No window has this app open, so nobody can take a picture. Ask the person to open ${origin}/${app}, or go by screen_read.`
				);
			return { text: `“${props.name}”, ${props.w} x ${props.h}.`, picture };
		}
	},
	{
		name: 'registry_find',
		description:
			'Searches the registry: frames (how an app stands), jobs (what most apps have, in up to three ways), parts and looks. Without words it lists everything of a kind. Always look here before you draw something yourself.',
		input: input({
			words: text('What you look for, in plain words'),
			kind: text('Only this kind', ['frame', 'job', 'part', 'look'])
		}),
		run: ({ words, kind }: { words?: string; kind?: Entry['kind'] }) => ({
			text: findEntries(words, kind)
		})
	},
	{
		name: 'registry_read',
		description:
			'One entry of the registry whole: a job with its ways, when to take which, and its rules; a way; a part with everything that can be set on it; a look; icons (all names); tree (how a screen is written).',
		input: input({ id: text('e.g. settings, settings/dialog, setting, paper, icons') }, ['id']),
		run: ({ id }: { id: string }) => ({ text: readEntry(id) })
	}
];

/** The tools as an agent gets them listed. */
export const listed = () =>
	[...BEFORE, ...TOOLS, ...AFTER].map(({ name, description, input }) => ({
		name,
		description,
		inputSchema: input
	}));

/** Runs a tool. Refuses with what to write instead. */
export async function call(
	name: string,
	args: unknown,
	caller: { by: string; origin: string }
): Promise<Called> {
	const tool = TOOLS.find((t) => t.name === name);
	if (tool) {
		const app = (args as { app?: unknown } | undefined)?.app;
		// without an app there is no room to check the rest in
		if (typeof app !== 'string')
			throw new Refused(
				'arguments_invalid',
				problemsOfArgs(name, tool.input, args ?? {}) ?? 'app is its id.'
			);
		return { text: roomOf(app).use(tool, args, caller.by) };
	}
	const own = [...BEFORE, ...AFTER].find((t) => t.name === name);
	if (!own)
		throw new Refused(
			'tool_not_found',
			`There is no tool “${name}”. There are ${listed()
				.map((t) => t.name)
				.join(', ')}.`
		);
	const wrong = problemsOfArgs(name, own.input, args ?? {});
	if (wrong) throw new Refused('arguments_invalid', wrong);
	return own.run((args ?? {}) as never, caller);
}
