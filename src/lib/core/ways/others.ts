import { col, part, row, to, words } from '../make.ts';
import type { Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { acts, back, place, quiet, window } from './stand.ts';

/* Other people: what they may do, and what to do about one who does harm. */

const roles: Way[] = [
	{
		id: 'few',
		title: 'Two or three, in plain words',
		form: 'The people, each with a role that says what they may do; removing says what stays',
		when: 'Up to some dozens of people, and everybody knows everybody.',
		costs: 'Somebody will want an exception. A fourth role is better than a table of rights.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const person = (name: string, hint: string, role: string): NodeInput =>
				row(
					{ w: 'fill', gap: 12, pad: [4, 0] },
					part('avatar', { name, size: 'small' }),
					part('row', { title: name, hint }),
					part('select', { label: `What ${name} may do`, options: role })
				);
			const people = (...above: NodeInput[]): NodeInput =>
				place(
					device,
					{ title: 'Who may do what', back: 'Settings' },
					...above,
					col(
						{ w: 'fill', name: 'People' },
						person('Nora Hale', 'You', 'Owner\nCan change\nCan read'),
						person('Jonas Reich', 'Since March', 'Can change\nOwner\nCan read\nRemove from here'),
						person(
							'Mia Sand',
							'Invited, not here yet',
							'Can read\nOwner\nCan change\nRemove from here'
						)
					),
					col(
						{ w: 'fill', gap: 4, name: 'What the words mean' },
						words('caption', 'Owners invite, remove and pay.', { ink: 'quiet' }),
						words('caption', 'Who can change writes, ticks and adds.', { ink: 'quiet' }),
						words('caption', 'Who can read sees everything and changes nothing.', { ink: 'quiet' })
					)
				);
			return [
				{ name: 'Who may do what', root: people() },
				{
					name: 'Remove somebody',
					root: window(
						device,
						people(),
						words('heading', 'Remove Jonas from this home?'),
						quiet(
							'The 12 pages Jonas wrote stay here. 3 pages only Jonas can see go along. Jonas gets an email about it.'
						),
						acts(
							device,
							part('button', { label: 'Remove Jonas', variant: 'danger' }),
							part('button', { label: 'Keep', variant: 'outline' }, back)
						)
					)
				},
				{
					name: 'The last owner',
					root: people(
						part('notice', {
							title: 'You are the only owner',
							hint: 'Make somebody else an owner first. Then you can change your own role or leave.'
						})
					)
				}
			];
		}
	}
];

const report: Way[] = [
	{
		id: 'one-sheet',
		title: 'From the thing itself',
		form: 'In the menu of every post and person: say what it is, and don’t see them again',
		when: 'Always where strangers write. The app stores ask for both.',
		costs: 'Somebody has to read it, the same day.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const post = (gone = false): NodeInput =>
				place(
					device,
					{ title: 'Around Lindenstrasse', back: 'Places' },
					...(gone
						? [
								part('notice', {
									title: 'You don’t see Kai any more',
									hint: 'Kai doesn’t hear about it.',
									act: 'Undo'
								})
							]
						: []),
					...[
						['Ana Ruiz', 'Does anybody have a drill to lend until Sunday?'],
						...(gone ? [] : [['Kai', 'Buy followers cheap, link in my profile']]),
						['Tom Berg', 'The bakery on the corner is open on Sundays again.']
					].map(([name, text]) =>
						col(
							{
								w: 'fill',
								pad: 16,
								gap: 8,
								fill: 'surface',
								line: 'all',
								round: 'medium',
								name: `From ${name}`
							},
							row(
								{ w: 'fill', gap: 8 },
								part('avatar', { name, size: 'small' }),
								words('label', name, { w: 'fill' }),
								part(
									'icon-button',
									{ icon: 'more', label: `More about what ${name} wrote` },
									to('Report')
								)
							),
							words('body', text)
						)
					)
				);
			return [
				{
					name: 'Report',
					root: window(
						device,
						post(),
						row(
							{ w: 'fill' },
							words('heading', 'What is wrong with it?', { w: 'fill' }),
							part('icon-button', { icon: 'x', label: 'Close' }, back)
						),
						col(
							{ w: 'fill', gap: 8 },
							part('choice-card', { title: 'Advertising or fraud', picked: true }),
							part('choice-card', { title: 'It is against a person' }),
							part('choice-card', {
								title: 'Somebody is in danger',
								hint: 'Call the police first. We look at it at once'
							}),
							part('choice-card', { title: 'Something else' })
						),
						part('checkbox', { label: 'I don’t want to see Kai again', on: true }),
						part('button', { label: 'Report it' }, { ...to('Reported'), w: 'fill' })
					)
				},
				{ name: 'Reported', root: post(true) },
				{
					name: 'People you don’t see',
					root: place(
						device,
						{ title: 'People you don’t see', back: 'Settings' },
						quiet(
							'They don’t hear about it. You don’t see what they write, and they can’t write to you.'
						),
						col(
							{ w: 'fill' },
							row(
								{ w: 'fill' },
								part('row', { title: 'Kai', hint: 'Since today' }),
								part('button', { label: 'See again', variant: 'outline', size: 'small' })
							)
						),
						words('heading', 'What you reported'),
						col(
							{ w: 'fill' },
							part('row', {
								title: 'Something Kai wrote',
								hint: 'Taken down after two hours. Thank you',
								icon: 'check'
							})
						)
					)
				}
			];
		}
	}
];

export const others = {
	roles: {
		ways: roles,
		rules: [
			'A role says what somebody may do, not what they are called.',
			'There is always an owner: the last one can’t leave or be lowered.',
			'Removing says what stays, what goes along, and that the person hears about it.'
		]
	},
	report: {
		ways: report,
		rules: [
			'On every post and every person, in the same menu.',
			'Whoever was reported never learns by whom.',
			'Whoever reported hears how it ended.',
			'Not seeing somebody can be taken back, in Settings.'
		]
	}
};
