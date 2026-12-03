/*
 * The parts: living controls and the small groups every app has. Here is what each one is and
 * what can be set on it, as data, for the panel, the AI and the checks; how it looks is
 * `src/lib/parts/`. The names and variants are shadcn's where shadcn has the part.
 */

import type { Prop } from './tree.ts';

export type Field =
	| { type: 'text'; title: string; standard: string; long?: boolean }
	| { type: 'choice'; title: string; standard: string; options: string[] }
	| { type: 'switch'; title: string; standard: boolean }
	| { type: 'number'; title: string; standard: number; min: number; max: number };

export interface Part {
	id: string;
	title: string;
	/** What it is for, in one line. */
	line: string;
	group: 'Act' | 'Choose' | 'Write' | 'Show' | 'Say' | 'Rows';
	fields: Record<string, Field>;
	/** Takes the whole width of what it is in when nothing else is said. */
	fills?: boolean;
	/** What it is shown with, and added with by hand: words that must not be there unasked. */
	example?: Record<string, Prop>;
}

const text = (title: string, standard: string, long?: boolean): Field => ({
	type: 'text',
	title,
	standard,
	...(long ? { long } : {})
});
const choice = (title: string, options: string[], standard = options[0]): Field => ({
	type: 'choice',
	title,
	options,
	standard
});
const onOff = (title: string, standard = false): Field => ({ type: 'switch', title, standard });

export const PARTS: Part[] = [
	{
		id: 'button',
		title: 'Button',
		line: 'One act, named by its verb. One primary per screen.',
		group: 'Act',
		fields: {
			label: text('Words', 'Continue'),
			variant: choice('Kind', ['primary', 'outline', 'quiet', 'danger']),
			icon: text('Icon', ''),
			size: choice('Size', ['medium', 'small', 'large']),
			busy: onOff('Working'),
			off: onOff('Switched off')
		}
	},
	{
		id: 'icon-button',
		title: 'Icon button',
		line: 'An act so well known that its sign is enough: close, search, more.',
		group: 'Act',
		fields: {
			icon: text('Icon', 'x'),
			label: text('Said aloud', 'Close'),
			variant: choice('Kind', ['quiet', 'outline', 'primary'])
		}
	},
	{
		id: 'switch',
		title: 'Switch',
		line: 'On or off, and it counts at once.',
		group: 'Choose',
		fields: { label: text('Said aloud', 'Reminders'), on: onOff('On', true) }
	},
	{
		id: 'checkbox',
		title: 'Checkbox',
		line: 'One of several things to tick, sent together.',
		group: 'Choose',
		fields: { label: text('Words', 'I have read the terms'), on: onOff('Ticked') }
	},
	{
		id: 'select',
		title: 'Choice',
		line: 'One of a few. The first option is the one that is set.',
		group: 'Choose',
		fields: {
			label: text('Said aloud', 'Summary by email'),
			options: text('Options, one per line', 'On Mondays\nEvery day\nNever', true)
		}
	},
	{
		id: 'tabs',
		title: 'Tabs',
		line: 'Two to five views of the same thing, side by side.',
		group: 'Choose',
		fields: {
			options: text('Names, one per line', 'All\nMine\nDone', true),
			current: { type: 'number', title: 'Which is open', standard: 1, min: 1, max: 6 }
		}
	},
	{
		id: 'choice-card',
		title: 'Choice card',
		line: 'One of a few that need a sentence each: a plan, an answer.',
		group: 'Choose',
		fills: true,
		fields: {
			title: text('Words', 'With my family'),
			hint: text('A line under it', ''),
			picked: onOff('Picked')
		}
	},
	{
		id: 'field',
		title: 'Field',
		line: 'One thing to write, in one line or several, with its name above, and what is wrong below.',
		group: 'Write',
		fills: true,
		fields: {
			label: text('Name', 'Name'),
			value: text('What is in it', ''),
			placeholder: text('Example', ''),
			kind: choice('For', ['words', 'email', 'number', 'day', 'time', 'place', 'password']),
			hint: text('A line under it', ''),
			error: text('What is wrong', ''),
			long: onOff('Several lines')
		}
	},
	{
		id: 'search',
		title: 'Search',
		line: 'Finds in everything below it.',
		group: 'Write',
		fills: true,
		fields: { label: text('Example', 'Search'), value: text('What is in it', '') }
	},
	{
		id: 'code',
		title: 'Code',
		line: 'Six digits from an email or a message, taken as one paste.',
		group: 'Write',
		fills: true,
		fields: { value: text('What is in it', '482'), error: text('What is wrong', '') }
	},
	{
		id: 'avatar',
		title: 'Person',
		line: 'Somebody, by their first letters.',
		group: 'Show',
		fields: { name: text('Name', 'Nora Hale'), size: choice('Size', ['medium', 'small', 'large']) }
	},
	{
		id: 'people',
		title: 'People',
		line: 'Several at once: who is coming, who lives here.',
		group: 'Show',
		fields: {
			names: text('Names, one per line', 'Nora Hale\nJonas Reich\nMia Koch', true),
			more: { type: 'number', title: 'And more', standard: 0, min: 0, max: 999 }
		}
	},
	{
		id: 'picture',
		title: 'Picture',
		line: 'A place for a photo, with what will be on it in words. Give it a height.',
		group: 'Show',
		fills: true,
		fields: { shows: text('What is on it', 'The kitchen, from the door') }
	},
	{
		id: 'map',
		title: 'Map',
		line: 'Where something is, or a way between two places. Give it a height.',
		group: 'Show',
		fills: true,
		fields: {
			place: text('What it shows', 'Boathouse, Stadtpark'),
			shows: choice('With', ['a pin', 'several pins', 'a route'])
		}
	},
	{
		id: 'bars',
		title: 'Bars',
		line: 'A few amounts side by side: the days of a week, the months.',
		group: 'Show',
		fills: true,
		fields: {
			values: text(
				'Name and amount, one per line',
				'Mon 4\nTue 8\nWed 0\nThu 6\nFri 3\nSat 15\nSun 5',
				true
			),
			unit: text('Of what', 'km')
		}
	},
	{
		id: 'badge',
		title: 'Badge',
		line: 'One or two words about the thing beside it. Not for decoration.',
		group: 'Show',
		fields: { label: text('Words', 'Owner'), tone: choice('Tone', ['quiet', 'accent', 'danger']) }
	},
	{
		id: 'progress',
		title: 'Progress',
		line: 'How far something has come, when that is known.',
		group: 'Show',
		fills: true,
		fields: {
			label: text('Said aloud', 'Uploading'),
			value: { type: 'number', title: 'Percent', standard: 40, min: 0, max: 100 }
		}
	},
	{
		id: 'waiting',
		title: 'Waiting',
		line: 'The shape of what is coming, while it loads.',
		group: 'Show',
		fills: true,
		fields: {
			shape: choice('Shape', ['rows', 'words', 'card']),
			count: { type: 'number', title: 'How many', standard: 4, min: 1, max: 8 }
		}
	},
	{
		id: 'divider',
		title: 'Line',
		line: 'Between two groups that space alone does not part.',
		group: 'Show',
		fills: true,
		fields: {}
	},
	{
		id: 'empty',
		title: 'Nothing here',
		line: 'What will be here, and the way to the first one.',
		group: 'Say',
		fills: true,
		fields: {
			title: text('Words', 'No pages yet'),
			hint: text('What will be here', '', true),
			act: text('The way on', ''),
			icon: text('Icon', 'note')
		},
		example: {
			hint: 'Everything you write down together shows up here.',
			act: 'Write the first page'
		}
	},
	{
		id: 'notice',
		title: 'Notice',
		line: 'Something about the whole screen: offline, paused, a payment that failed.',
		group: 'Say',
		fills: true,
		fields: {
			title: text('Words', 'You are offline'),
			hint: text('A line under it', ''),
			act: text('The way on', ''),
			tone: choice('Tone', ['quiet', 'accent', 'danger'])
		},
		example: { hint: 'What you write is kept and sent later.' }
	},
	{
		id: 'toast',
		title: 'Just happened',
		line: 'What was just done, with Undo. Goes by itself.',
		group: 'Say',
		fields: { label: text('Words', 'Moved to Removed'), act: text('The way back', 'Undo') }
	},
	{
		id: 'setting',
		title: 'Setting',
		line: 'One thing to set, its control, and how the last change went, on the row itself.',
		group: 'Rows',
		fills: true,
		fields: {
			label: text('Name', 'Reminders'),
			hint: text('A line under it', ''),
			control: choice('Control', ['switch', 'choice', 'text']),
			value: text('Set to; a choice has one per line', 'on', true),
			state: choice('Last change', ['none', 'saved', 'failed']),
			differs: onOff('Can be set back')
		}
	},
	{
		id: 'nav',
		title: 'Place to go',
		line: 'One place in a side column or a row at the lower edge.',
		group: 'Rows',
		fills: true,
		fields: {
			label: text('Name', 'Pages'),
			icon: text('Icon', ''),
			here: onOff('Is open'),
			count: text('How many', ''),
			form: choice('Form', ['row', 'tab', 'opens'])
		}
	},
	{
		id: 'row',
		title: 'Row',
		line: 'One thing in a list: its name, a line about it, and its one act.',
		group: 'Rows',
		fills: true,
		fields: {
			title: text('Name', 'Moving day'),
			hint: text('A line under it', ''),
			icon: text('Icon', ''),
			end: text('At the end', ''),
			act: choice('Its act', ['none', 'more', 'opens', 'done', 'ticked', 'put back']),
			picked: onOff('Picked')
		},
		example: { hint: 'Nora, yesterday' }
	}
];

export const partOf = (id: string): Part | undefined => PARTS.find((part) => part.id === id);

/** A part's props with its standards filled in. */
export function propsOf(part: Part, props: Record<string, Prop>): Record<string, Prop> {
	const standards = Object.fromEntries(
		Object.entries(part.fields).map(([name, field]) => [name, field.standard])
	);
	return { ...standards, ...props };
}
