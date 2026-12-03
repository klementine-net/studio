import { col, grid, over, part, room, row, to, words } from '../make.ts';
import type { ScreenDraft, Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { app } from './app.ts';
import { pages, phoneBar, tabs } from './frames.ts';
import { others } from './others.ts';
import {
	acts,
	alone,
	back,
	body,
	computer,
	content,
	modal,
	phone,
	place,
	window
} from './stand.ts';
import { things } from './things.ts';
import { you } from './you.ts';

/*
 * The ways written so far. A way is whole screens with believable words, which the person or the
 * AI then makes their own. Two ways of one job differ in when to take them, never only in looks;
 * the first one is the one to take when nothing speaks for another.
 */

/* Settings */

const SECTIONS: [string, [string, string][]][] = [
	[
		'You',
		[
			['Profile', 'job:profile'],
			['Notifications', 'Notifications'],
			['Look and language', 'job:look'],
			['Account', 'job:leave']
		]
	],
	[
		'Everyone in this home',
		[
			['Members', 'job:roles'],
			['Plan', 'job:plan'],
			['Removed', 'Removed']
		]
	],
	[
		'Homebook',
		[
			['Help', 'job:help'],
			['Your data', 'job:legal']
		]
	]
];
const sections = (open?: string, form = 'row'): NodeInput =>
	col(
		{ w: 'fill', gap: 16, name: 'Sections' },
		...SECTIONS.map(([group, places]) =>
			col(
				{ w: 'fill' },
				row({ pad: form === 'opens' ? 0 : [4, 12] }, words('caption', group, { ink: 'quiet' })),
				...places.map(([label, where]) =>
					part('nav', { label, here: label === open, form }, label === open ? {} : to(where))
				)
			)
		)
	);
const notifications = (failed = false): NodeInput[] => [
	part('setting', {
		label: 'Reminders',
		hint: 'On this device, at the time you set.',
		control: 'switch',
		value: 'on'
	}),
	part('setting', {
		label: 'Comments on your pages',
		control: 'switch',
		value: 'off',
		state: 'saved',
		differs: true
	}),
	part('setting', {
		label: 'Summary by email',
		control: 'choice',
		value: 'On Mondays\nEvery day\nNever',
		...(failed ? { state: 'failed' } : {})
	}),
	part('setting', {
		label: 'Quiet hours',
		hint: 'Reminders wait until they are over.',
		control: 'choice',
		value: '22:00 to 7:00\nNone',
		differs: true
	})
];
const settingsPanes = (closing: boolean, failed: boolean): NodeInput[] => [
	col(
		{ w: 232, h: 'fill', pad: 16, gap: 16, fill: 'quiet', line: 'right', name: 'All sections' },
		row({ pad: [0, 12] }, words('heading', 'Settings')),
		part('search', { label: 'Search' }),
		sections('Notifications')
	),
	col(
		{ w: 'fill', h: 'fill', pad: [16, 24], gap: 8, scroll: true, name: 'Open section' },
		row(
			{ w: 'fill' },
			words('heading', 'Notifications', { w: 'fill' }),
			...(closing
				? [part('icon-button', { icon: 'x', label: 'Close settings' }, { go: { to: 'back' } })]
				: [])
		),
		col({ w: 'fill', name: 'What can be set' }, ...notifications(failed))
	)
];
const NOT_SAVED = 'A change not saved';
const settingsPhone = (): ScreenDraft[] => [
	{
		name: 'Settings',
		root: phone(
			phoneBar('Settings', 'Pages'),
			body(part('search', { label: 'Search settings' }), sections(undefined, 'opens'))
		)
	},
	...[false, true].map((failed) => ({
		name: failed ? NOT_SAVED : 'Notifications',
		root: phone(
			phoneBar('Notifications', 'Settings'),
			body(col({ w: 'fill' }, ...notifications(failed)))
		)
	}))
];

const settings: Way[] = [
	{
		id: 'dialog',
		title: 'Over your work',
		form: 'A window over the app, with the sections at its side',
		when: 'Most settings are one person’s, changed in passing: notes, an editor, a chat.',
		costs: 'Long tables get cramped. Members, roles and invoices want a page.',
		devices: ['computer', 'phone'],
		screens: (device) =>
			device === 'phone'
				? settingsPhone()
				: [false, true].map((failed) => ({
						name: failed ? NOT_SAVED : 'Settings',
						root: modal(
							computer('Pages', content(words('title', 'Pages'), col({ w: 'fill' }, ...pages))),
							row(
								{
									w: 780,
									h: 580,
									align: 'stretch',
									fill: 'surface',
									round: 'large',
									line: 'all',
									float: true,
									name: 'Window'
								},
								...settingsPanes(true, failed)
							)
						)
					}))
	},
	{
		id: 'page',
		title: 'A place of its own',
		form: 'A page with the sections at its side',
		when: 'Settings are work in themselves: a team with members, roles and invoices.',
		costs: 'You leave what you were doing, so the way back has to lead to exactly there.',
		devices: ['computer', 'phone'],
		screens: (device) =>
			device === 'phone'
				? settingsPhone()
				: [false, true].map((failed) => ({
						name: failed ? NOT_SAVED : 'Settings',
						root: col(
							{ w: 'fill', h: 'fill', fill: 'ground' },
							row(
								{ w: 'fill', pad: [8, 12], line: 'bottom' },
								part(
									'button',
									{ label: 'Moving day', icon: 'caret-left', variant: 'quiet' },
									{ go: { to: 'back' } }
								)
							),
							row({ w: 'fill', h: 'fill', align: 'stretch' }, ...settingsPanes(false, failed))
						)
					}))
	},
	{
		id: 'single',
		title: 'One page',
		form: 'Everything on one page, under headings',
		when: 'All of it fits on one page: about ten settings.',
		costs: 'It has to become one of the others when it grows.',
		devices: ['computer', 'phone'],
		also: ['look'],
		screens: (device) => {
			const all = (failed: boolean) => [
				words('heading', 'Notifications'),
				col({ w: 'fill' }, ...notifications(failed)),
				words('heading', 'Look and language'),
				col(
					{ w: 'fill' },
					part('setting', {
						label: 'Look',
						control: 'choice',
						value: 'Same as this device\nLight\nDark'
					}),
					part('setting', {
						label: 'Language',
						control: 'choice',
						value: 'Same as this device\nEnglish\nDeutsch'
					}),
					part('setting', {
						label: 'Size of text',
						control: 'choice',
						value: 'Same as this device\nSmaller\nLarger'
					})
				),
				words('heading', 'More'),
				col(
					{ w: 'fill' },
					part('nav', { label: 'Profile', form: 'opens' }, to('job:profile')),
					part('nav', { label: 'Members', form: 'opens' }, to('job:roles')),
					part('nav', { label: 'Plan', form: 'opens' }, to('job:plan')),
					part('nav', { label: 'Removed', form: 'opens' }, to('Removed')),
					part('nav', { label: 'Help', form: 'opens' }, to('job:help')),
					part('nav', { label: 'Your data', form: 'opens' }, to('job:legal')),
					part('nav', { label: 'Account', form: 'opens' }, to('job:leave'))
				)
			];
			return [false, true].map((failed) => ({
				name: failed ? NOT_SAVED : 'Settings',
				root:
					device === 'phone'
						? phone(phoneBar('Settings', 'Pages'), body(...all(failed)))
						: col(
								{
									w: 'fill',
									h: 'fill',
									fill: 'ground',
									align: 'middle',
									scroll: true,
									pad: [24, 32]
								},
								col(
									{ w: 620, gap: 16 },
									row(
										{},
										part(
											'button',
											{ label: 'Moving day', icon: 'caret-left', variant: 'quiet' },
											{ go: { to: 'back' } }
										)
									),
									words('title', 'Settings'),
									...all(failed)
								)
							)
			}));
		}
	}
];

/* Getting in */

const firstRun: Way[] = [
	{
		id: 'try',
		title: 'Try it first',
		form: 'Straight into the app with an example to play with; the account comes when there is something to keep',
		when: 'People understand it by using it: an editor, a list, a tool.',
		costs: 'Somebody can leave with work that was never kept. Say so once, where they are.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const start: NodeInput[] = [
				words('display', 'Everything your home has to remember.'),
				words('body', 'Notes, lists and reminders for the people you live with.', { ink: 'quiet' }),
				part(
					'button',
					{ label: 'Look around', size: 'large' },
					{ ...to('The example'), w: 'fill' }
				),
				part(
					'button',
					{ label: 'I have an account', variant: 'quiet' },
					{ ...to('job:sign-in'), w: 'fill' }
				)
			];
			const keep = part(
				'notice',
				{
					title: 'This is an example',
					hint: 'Change anything. Nothing here is kept until you make it yours.',
					act: 'Make it mine',
					tone: 'accent'
				},
				to('job:sign-in')
			);
			return [
				{ name: 'Welcome', root: alone(device, ...(device === 'phone' ? [room()] : []), ...start) },
				{
					name: 'The example',
					root:
						device === 'computer'
							? computer(
									'Pages',
									content(keep, words('title', 'Pages'), col({ w: 'fill' }, ...pages))
								)
							: phone(phoneBar('Pages'), body(keep, col({ w: 'fill' }, ...pages)), tabs())
				}
			];
		}
	},
	{
		id: 'questions',
		title: 'A few questions',
		form: 'One question per screen, each with a reason, and a Skip',
		when: 'The answers change what the person sees first.',
		costs: 'Every question loses people. Ask only what is used on the next screen.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const step = (n: number, ask: string, why: string, ...rest: NodeInput[]): NodeInput =>
				alone(
					device,
					row(
						{ w: 'fill' },
						words('caption', `${n} of 2`, { ink: 'quiet', w: 'fill' }),
						part('button', { label: 'Skip', variant: 'quiet', size: 'small' })
					),
					words('title', ask),
					words('body', why, { ink: 'quiet' }),
					...rest,
					...(device === 'phone' ? [room()] : []),
					part('button', { label: 'Continue', size: 'large' }, { w: 'fill' })
				);
			return [
				{
					name: 'Who is it for',
					root: step(
						1,
						'Who do you live with?',
						'It decides whether you share pages from the start.',
						col(
							{ w: 'fill', gap: 8 },
							part('choice-card', { title: 'My family', picked: true }),
							part('choice-card', { title: 'A shared flat' }),
							part('choice-card', { title: 'I live alone' })
						)
					)
				},
				{
					name: 'Your home',
					root: step(
						2,
						'What do you call your home?',
						'The people you invite see this name.',
						part('field', { label: 'Name of your home', value: 'Lindenstrasse 12' })
					)
				}
			];
		}
	}
];

const signIn: Way[] = [
	{
		id: 'code',
		title: 'A code by email',
		form: 'The address, then six digits. New and known people take the same way',
		when: 'Almost always: nobody has to think up or remember a password.',
		costs: 'It needs the mailbox at hand, and emails that arrive fast.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			// readable before anybody signs up
			const terms = col(
				{ w: 'fill', gap: 4 },
				words('caption', 'By going on you accept the terms.', { ink: 'quiet' }),
				row(
					{},
					part(
						'button',
						{ label: 'Terms and your data', variant: 'quiet', size: 'small' },
						to('job:legal')
					)
				)
			);
			const email = (error = ''): NodeInput =>
				alone(
					device,
					words('title', 'Sign in or start'),
					words('body', 'We send you a code. No password.', { ink: 'quiet' }),
					part('field', {
						label: 'Email address',
						kind: 'email',
						value: 'nora@example.com',
						error
					}),
					part(
						'button',
						{ label: 'Send the code', size: 'large' },
						{ ...to('The code'), w: 'fill' }
					),
					terms
				);
			const code = (value: string, error = ''): NodeInput =>
				alone(
					device,
					row(
						{},
						part(
							'button',
							{ label: 'Another address', icon: 'caret-left', variant: 'quiet', size: 'small' },
							{ go: { to: 'back' } }
						)
					),
					words('title', 'Look into your mailbox'),
					words('body', 'We sent six digits to nora@example.com.', { ink: 'quiet' }),
					part('code', { value, error }),
					part('button', { label: 'Continue', size: 'large' }, { w: 'fill', ...to('start') }),
					part('button', { label: 'Send a new code', variant: 'quiet' }, { w: 'fill' }),
					part(
						'button',
						{ label: 'I can’t get into my mailbox', variant: 'quiet' },
						{ w: 'fill', ...to('job:back-in') }
					)
				);
			return [
				{ name: 'Your address', root: email() },
				{ name: 'The code', root: code('482') },
				{
					name: 'A wrong code',
					root: code('482913', 'That is not the code we sent. Look again, or ask for a new one.')
				},
				{
					name: 'Signed out while working',
					root: window(
						device,
						place(
							device,
							{
								title: 'Moving day',
								back: 'Pages',
								open: device === 'computer' ? 'Pages' : undefined
							},
							part('field', {
								label: 'Page',
								long: true,
								value: 'The van comes at 8. Keys for the old flat go to Mrs Okafor'
							})
						),
						words('heading', 'You were signed out'),
						words('body', 'What you wrote is still here and goes on as soon as you are back.', {
							ink: 'quiet'
						}),
						part('field', { label: 'Email address', kind: 'email', value: 'nora@example.com' }),
						part('button', { label: 'Send me a code' }, { w: 'fill', ...to('The code') })
					)
				}
			];
		}
	},
	{
		id: 'password',
		title: 'A password',
		form: 'Address and password, with the way back in under it',
		when: 'People sign in many times a day on shared machines, or have no mailbox at hand.',
		costs: 'A forgotten password is a job of its own, with its own screens.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Sign in',
				root: alone(
					device,
					words('title', 'Sign in'),
					part('field', { label: 'Email address', kind: 'email', value: 'nora@example.com' }),
					part('field', { label: 'Password', kind: 'password', value: '••••••••••' }),
					part('button', { label: 'Sign in', size: 'large' }, { ...to('start'), w: 'fill' }),
					part(
						'button',
						{ label: 'I forgot my password', variant: 'quiet' },
						{ ...to('job:back-in'), w: 'fill' }
					),
					part('divider'),
					part('button', { label: 'Start a new account', variant: 'outline' }, { w: 'fill' })
				)
			}
		]
	}
];

const leave: Way[] = [
	{
		id: 'settings',
		title: 'At the end of the profile',
		form: 'Take the data first, then delete, and it says what goes and what stays',
		when: 'Always. The app stores ask for it, and the law does.',
		costs: 'Nothing. What others still need has to be decided before.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const all: NodeInput[] = [
				words('heading', 'Take your data with you'),
				words('body', 'Every page as a text file, every picture as it is.', { ink: 'quiet' }),
				row(
					{},
					part('button', { label: 'Download everything', variant: 'outline', icon: 'download' })
				),
				part('divider'),
				words('heading', 'Delete your account'),
				words(
					'body',
					'Your 14 own pages are deleted for good. The 6 you share stay with the others in Lindenstrasse 12.',
					{ ink: 'quiet' }
				),
				words(
					'body',
					'You pay for Home. It ends at once, and nothing more is taken from your card.',
					{ ink: 'quiet' }
				),
				row({}, part('button', { label: 'Delete account', variant: 'danger' }, to('Delete: asks')))
			];
			const ask = col(
				{
					w: device === 'computer' ? 400 : 327,
					pad: 24,
					gap: 12,
					fill: 'surface',
					round: 'large',
					line: 'all',
					float: true,
					name: 'Window'
				},
				words('heading', 'Delete your account?'),
				words('body', 'This can’t be undone. 14 pages go, 6 stay with the others.', {
					ink: 'quiet'
				}),
				row(
					{ w: 'fill', gap: 8, justify: 'end' },
					part('button', { label: 'Keep it', variant: 'outline' }, { go: { to: 'back' } }),
					part('button', { label: 'Delete account', variant: 'danger' })
				)
			);
			const under =
				device === 'computer'
					? computer('', content(words('title', 'Your account'), ...all))
					: phone(phoneBar('Your account', 'Settings'), body(...all));
			return [
				{ name: 'Your account', root: under },
				{ name: 'Delete: asks', root: modal(under, ask) }
			];
		}
	}
];

/* Things */

const getBack: Way[] = [
	{
		id: 'undo',
		title: 'Do it, then Undo',
		form: 'It goes at once, with Undo, and waits thirty days in a place of its own',
		when: 'Almost always: what can be taken back needs no question.',
		costs: 'Something that others lose as well still has to ask first.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const left = pages.slice(0, 3);
			const toast = part('toast', { label: 'Paint colours was removed', act: 'Undo' });
			const gone: NodeInput[] = [
				words('body', 'What you remove waits here for 30 days.', { ink: 'quiet' }),
				col(
					{ w: 'fill' },
					part('row', {
						title: 'Paint colours',
						hint: 'Removed just now, 30 days left',
						act: 'put back'
					}),
					part('row', {
						title: 'Old address list',
						hint: 'Removed by Jonas, 12 days left',
						act: 'put back'
					})
				)
			];
			const sheet: ScreenDraft = {
				name: 'Rename or remove',
				root: window(
					device,
					place(device, { title: 'Pages', open: 'Pages' }, col({ w: 'fill' }, ...pages)),
					row(
						{ w: 'fill' },
						words('heading', 'Paint colours', { w: 'fill' }),
						part('icon-button', { icon: 'x', label: 'Close' }, back)
					),
					part('field', {
						label: 'Name',
						value: 'Paint colours',
						hint: 'Links to it go on working.'
					}),
					acts(
						device,
						part('button', { label: 'Done' }, back),
						part(
							'button',
							{ label: 'Remove it', icon: 'trash', variant: 'outline' },
							to('Just removed')
						)
					)
				)
			};
			return device === 'computer'
				? [
						sheet,
						{
							name: 'Just removed',
							root: over(
								{ w: 'fill', h: 'fill', align: 'middle', justify: 'end' },
								computer('Pages', content(words('title', 'Pages'), col({ w: 'fill' }, ...left))),
								col({ pad: 24 }, toast)
							)
						},
						{ name: 'Removed', root: computer('', content(words('title', 'Removed'), ...gone)) }
					]
				: [
						sheet,
						{
							name: 'Just removed',
							root: over(
								{ w: 'fill', h: 'fill', align: 'middle', justify: 'end' },
								phone(phoneBar('Pages'), body(col({ w: 'fill' }, ...left)), tabs()),
								col({ pad: [64, 16] }, col({ pad: [16, 0] }, toast))
							)
						},
						{ name: 'Removed', root: phone(phoneBar('Removed', 'Pages'), body(...gone)) }
					];
		}
	}
];

const nothingHere: Way[] = [
	{
		id: 'four',
		title: 'Four screens, never one',
		form: 'Loading, nothing yet, nothing found, could not load: each says something else',
		when: 'Wherever there is a list.',
		costs: 'Nothing. One screen for all four is the most common fault there is.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const screen = (...inside: NodeInput[]): NodeInput =>
				device === 'computer'
					? computer('Pages', content(words('title', 'Pages'), ...inside))
					: phone(phoneBar('Pages'), body(...inside), tabs());
			return [
				{ name: 'Loading', root: screen(part('waiting', { shape: 'rows', count: 4 })) },
				{
					name: 'Nothing yet',
					root: screen(
						part(
							'empty',
							{
								title: 'No pages yet',
								hint: 'Everything you write down together shows up here.',
								act: 'Write the first page'
							},
							to('job:create')
						)
					)
				},
				{
					name: 'Nothing found',
					root: screen(
						part('search', { value: 'plumber' }),
						part('empty', {
							icon: 'search',
							title: 'No page has “plumber” in it',
							hint: 'Titles and words were searched, removed pages were not.',
							act: 'Clear the search'
						})
					)
				},
				{
					name: 'Could not load',
					root: screen(
						part('empty', {
							icon: 'cloud-slash',
							title: 'Your pages could not be loaded',
							hint: 'They are safe. Look at your connection and try again.',
							act: 'Try again'
						})
					)
				}
			];
		}
	}
];

const search: Way[] = [
	{
		id: 'over',
		title: 'Over your work',
		form: 'One field over the app, results as you type, the keys go up and down',
		when: 'People know what they look for and go straight there.',
		costs: 'No room for filters or long results.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const all = words(
				'caption',
				'Pages, lists and reminders were searched, also what is in them. What was removed was not.',
				{ ink: 'quiet' }
			);
			const results: NodeInput[] = [
				part('row', {
					title: 'Moving day',
					hint: '… keys for the old flat go to Mrs Okafor …',
					icon: 'note',
					picked: true
				}),
				part('row', { title: 'Keys and codes', hint: 'Page, Jonas, in March', icon: 'note' }),
				part('row', { title: 'Copy the keys', hint: 'Reminder, Saturday 10:00', icon: 'bell' })
			];
			const typo: NodeInput[] = [
				words('body', 'Nothing has “keyys” in it. This has “keys”:'),
				...results
			];
			return (
				[
					['Search', 'keys', results],
					['A slip of the finger', 'keyys', typo]
				] as const
			).map(([name, value, found]) => ({
				name,
				root:
					device === 'phone'
						? phone(
								row(
									{ w: 'fill', pad: [8, 16], gap: 8 },
									part('search', { value }),
									part('button', { label: 'Cancel', variant: 'quiet' }, { go: { to: 'back' } })
								),
								body(col({ w: 'fill' }, ...found), all)
							)
						: over(
								{ w: 'fill', h: 'fill', align: 'middle', justify: 'start' },
								computer('Pages', content(words('title', 'Pages'), col({ w: 'fill' }, ...pages))),
								col({ w: 'fill', h: 'fill', fill: 'veil', name: 'Veil' }),
								col(
									{ pad: [64, 0] },
									col(
										{
											w: 560,
											pad: 12,
											gap: 8,
											fill: 'surface',
											round: 'large',
											line: 'all',
											float: true,
											name: 'Window'
										},
										part('search', { value }),
										col({ w: 'fill' }, ...found),
										all
									)
								)
							)
			}));
		}
	}
];

/* Other people, and money */

const invite: Way[] = [
	{
		id: 'link',
		title: 'A link to send',
		form: 'A link for a week, and who was invited so far',
		when: 'People know each other and write to each other anyway.',
		costs: 'Whoever has the link can come in. It has to run out and be taken back.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const all: NodeInput[] = [
				words('body', 'Send this link to the people you live with. It works for a week.', {
					ink: 'quiet'
				}),
				row(
					{ w: 'fill', gap: 8, align: 'end' },
					part('field', { label: 'Link', value: 'homebook.app/in/7KQ2' }),
					part('button', { label: 'Copy', icon: 'copy' })
				),
				row(
					{},
					part(
						'button',
						{ label: 'Who may do what', icon: 'sliders', variant: 'quiet', size: 'small' },
						to('job:roles')
					)
				),
				words('heading', 'In this home'),
				col(
					{ w: 'fill' },
					part('row', { title: 'Nora Hale', hint: 'You, owner', act: 'none' }),
					part('row', { title: 'Jonas Reich', hint: 'Since March', act: 'more' }),
					part('row', {
						title: 'Mia Sand',
						hint: 'Invited, not here yet',
						end: '5 days left',
						act: 'more'
					})
				)
			];
			const joined = alone(
				device,
				part('avatar', { name: 'Nora Hale', size: 'large' }),
				words('title', 'Nora invites you to Lindenstrasse 12'),
				words(
					'body',
					'You see and change the same pages, lists and reminders as the two who live there.',
					{ ink: 'quiet' }
				),
				...(device === 'phone' ? [room()] : []),
				part('button', { label: 'Join', size: 'large' }, { ...to('start'), w: 'fill' }),
				part('button', { label: 'Not now', variant: 'quiet' }, { w: 'fill' })
			);
			return [
				{
					name: 'People',
					root:
						device === 'computer'
							? computer('People', content(words('title', 'People'), ...all))
							: phone(phoneBar('People'), body(...all), tabs('People'))
				},
				{ name: 'The invitation', root: joined },
				{
					name: 'An old invitation',
					root: alone(
						device,
						words('title', 'This invitation has run out'),
						words(
							'body',
							'It worked until Sunday. Ask Nora for a new link; it takes a moment. You need no new account for it.',
							{ ink: 'quiet' }
						),
						part('button', { label: 'Ask Nora', size: 'large' }, { w: 'fill' }),
						part(
							'button',
							{ label: 'I have an account', variant: 'quiet' },
							{ w: 'fill', ...to('job:sign-in') }
						)
					)
				}
			];
		}
	}
];

const pay: Way[] = [
	{
		id: 'two',
		title: 'What you have, and one more',
		form: 'The plan you are on beside the next one, with the one difference that counts',
		when: 'Two plans. With more, show the one above yours first.',
		costs: 'Cancelling has to be as easy to find as paying.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const plan = (
				title: string,
				price: string,
				what: string,
				act: NodeInput,
				picked = false
			): NodeInput =>
				col(
					{
						w: 'fill',
						pad: 24,
						gap: 12,
						fill: 'surface',
						line: 'all',
						round: 'large',
						name: title
					},
					row(
						{ w: 'fill' },
						words('heading', title, { w: 'fill' }),
						...(picked ? [part('badge', { label: 'You have this' })] : [])
					),
					words('title', price),
					words('body', what, { ink: 'quiet' }),
					act
				);
			const two = (has: 'Free' | 'Home') => [
				plan(
					'Free',
					'€0',
					'For two people. Everything is in it.',
					has === 'Free'
						? part('button', { label: 'Stay on this', variant: 'outline' }, { w: 'fill', ...back })
						: part(
								'button',
								{ label: 'Go back to Free', variant: 'outline' },
								{ w: 'fill', ...to('End the plan') }
							),
					has === 'Free'
				),
				plan(
					'Home',
					'€4 a month',
					'For everyone who lives there. One person pays for all. Tax is in it.',
					has === 'Home'
						? part('button', { label: 'Stay on this', variant: 'outline' }, { w: 'fill', ...back })
						: part('button', { label: 'Take Home' }, { w: 'fill', ...to('Pay') }),
					has === 'Home'
				)
			];
			const all = words('body', 'You can go back to Free at any time. Nothing is lost.', {
				ink: 'quiet'
			});
			const screen = (title: string, ...inside: NodeInput[]): NodeInput =>
				device === 'computer'
					? computer('', content(words('title', title), ...inside))
					: phone(phoneBar(title, 'Settings'), body(...inside));
			const beside = (...plans: NodeInput[]): NodeInput[] =>
				device === 'computer' ? [grid(2, { w: 'fill', gap: 16 }, ...plans)] : plans;
			const choose = screen('Your plan', all, ...beside(...two('Free')));
			const have = screen(
				'Your plan',
				words('heading', 'Home, €4 a month'),
				col(
					{ w: 'fill' },
					part('row', {
						title: 'Next payment on 3 January',
						hint: 'Card ending in 6411',
						icon: 'credit-card',
						act: 'opens'
					}),
					part('row', {
						title: 'For Lindenstrasse 12',
						hint: 'Nora pays for everyone',
						icon: 'house'
					})
				),
				words('heading', 'Receipts'),
				col(
					{ w: 'fill' },
					part('row', {
						title: '3 December',
						hint: '€4.00, tax included',
						icon: 'file',
						end: 'PDF'
					})
				),
				row({}, part('button', { label: 'End the plan', variant: 'outline' }, to('End the plan')))
			);
			return [
				{ name: 'Your plan', root: choose },
				{
					name: 'Pay',
					root: window(
						device,
						choose,
						row(
							{ w: 'fill' },
							words('heading', 'Home, €4 a month', { w: 'fill' }),
							part('icon-button', { icon: 'x', label: 'Close' }, back)
						),
						words('body', 'Today €4, then €4 on the 3rd of every month until you end it.', {
							ink: 'quiet'
						}),
						part('field', {
							label: 'Card number',
							kind: 'number',
							placeholder: '0000 0000 0000 0000'
						}),
						row(
							{ w: 'fill', gap: 12 },
							part('field', { label: 'Valid until', placeholder: '01/30' }),
							part('field', { label: 'Code on the back', placeholder: '000' })
						),
						words('caption', 'The payment service takes it. Homebook never sees the number.', {
							ink: 'quiet'
						}),
						part('button', { label: 'Pay €4' }, { w: 'fill', ...to('What you pay for') })
					)
				},
				{ name: 'What you pay for', root: have },
				{
					name: 'A payment failed',
					root: screen(
						'Your plan',
						part('notice', {
							title: 'Your card was declined',
							hint: 'Nothing changes until 14 December. Try another card until then.',
							act: 'Use another card',
							tone: 'danger'
						}),
						...beside(...two('Home'))
					)
				},
				{
					name: 'End the plan',
					root: window(
						device,
						have,
						words('heading', 'Go back to Free?'),
						words(
							'body',
							'Home stays until 3 January, as you have paid for it. After that two people can write and everybody else can still read. Nothing is deleted.',
							{ ink: 'quiet' }
						),
						acts(
							device,
							part('button', { label: 'End on 3 January' }, back),
							part('button', { label: 'Keep Home', variant: 'outline' }, back)
						)
					)
				}
			];
		}
	}
];

export const WAYS: Record<string, { ways: Way[]; rules: string[] }> = {
	...you,
	...things,
	...others,
	...app,
	settings: {
		ways: settings,
		rules: [
			'Every section has an address: a link opens it, a reload stays there, Back closes it.',
			'A switch or a choice counts at once, without a Save button. Text counts when you leave the field.',
			'A change that could not be saved says so on its own row, shows what is true, and offers to try again.',
			'On a phone the list of sections comes first and one section opens at a time. It is never hidden.',
			'The groups say who is affected: yours first, then everyone’s.',
			'What belongs to one thing is set on that thing, never in Settings.'
		]
	},
	'first-run': {
		ways: firstRun,
		rules: [
			'It can be skipped, and carries on where it was left.',
			'Ask for a permission only at the moment it is used.',
			'It ends with something useful done, not with a tour.'
		]
	},
	'sign-in': {
		ways: signIn,
		rules: [
			'The same way for new and known people, so nobody has to know which they are.',
			'A wrong code keeps what was typed and says what to do.',
			'Signed out while working: what was written is still there afterwards.'
		]
	},
	leave: {
		ways: leave,
		rules: [
			'Say how many things go and how many stay.',
			'It asks, because it can’t be undone.',
			'It ends what is still being paid for.'
		]
	},
	'rename-remove-get-back': {
		ways: getBack,
		rules: [
			'Removing needs no question when it can be taken back. Ask when others lose something too.',
			'Undo puts everything back as it was: the place in the list, the links, the pin.',
			'The place for removed things is always there and says how long they stay.'
		]
	},
	'nothing-here': {
		ways: nothingHere,
		rules: [
			'Loading has the shape of what comes.',
			'Empty says what will be here, with the way to the first one.',
			'Nothing found is not empty: it names what was searched and clears it.',
			'An error says what to do, not who is to blame.'
		]
	},
	search: {
		ways: search,
		rules: [
			'It is reached from every screen.',
			'It says what it searched, and what it did not.',
			'The last search is still there when it opens again.'
		]
	},
	invite: {
		ways: invite,
		rules: [
			'An invitation runs out, and can be taken back before.',
			'Somebody with an account and somebody without take the same link.',
			'A link that no longer works says why and whom to ask.'
		]
	},
	plan: {
		ways: pay,
		rules: [
			'The price is the whole price, with the tax.',
			'A failed payment leaves time and says until when.',
			'After cancelling, everything stays readable.'
		]
	}
};
