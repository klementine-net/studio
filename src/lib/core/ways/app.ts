import { col, part, row, to, words } from '../make.ts';
import type { Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { pages } from './frames.ts';
import { acts, alone, back, place, quiet, window } from './stand.ts';

/* The app itself: how it looks, how it reaches you, what it does when something fails, its small print. */

const look: Way[] = [
	{
		id: 'device',
		title: 'As the device, until you say otherwise',
		form: 'Look, language and size of text, each set to the device’s own, changed while you watch',
		when: 'Always. With one page of settings it is a group on it.',
		costs: 'Nothing. Every screen has to work in all of them.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Look and language',
				root: place(
					device,
					{ title: 'Look and language', back: 'Settings' },
					col(
						{ w: 'fill' },
						part('setting', {
							label: 'Look',
							control: 'choice',
							value: 'Same as this device\nLight\nDark'
						}),
						part('setting', {
							label: 'Language',
							hint: 'What you write is not translated.',
							control: 'choice',
							value: 'English\nSame as this device\nDeutsch',
							differs: true
						}),
						part('setting', {
							label: 'Size of text',
							control: 'choice',
							value: 'Larger\nSame as this device\nSmaller',
							differs: true,
							state: 'saved'
						})
					),
					words('heading', 'It looks like this'),
					col(
						{
							w: 'fill',
							pad: [8, 16],
							fill: 'surface',
							line: 'all',
							round: 'medium',
							name: 'An example'
						},
						...pages.slice(0, 2)
					)
				)
			}
		]
	}
];

const notify: Way[] = [
	{
		id: 'list',
		title: 'A list, and what may ring',
		form: 'What happened in one place; for each kind of thing whether it rings, writes or keeps still',
		when: 'Whenever the app has something to say while it is closed.',
		costs: 'Every kind more is one more thing to switch off. Start with few.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const settings = (...above: NodeInput[]): NodeInput =>
				place(
					device,
					{ title: 'What may reach you', back: 'Settings' },
					...above,
					col(
						{ w: 'fill' },
						part('setting', {
							label: 'Reminders',
							hint: 'At the time that was set.',
							control: 'choice',
							value: 'Rings on this device\nBy email\nOnly in the list'
						}),
						part('setting', {
							label: 'Somebody asks you something',
							control: 'choice',
							value: 'Rings on this device\nBy email\nOnly in the list'
						}),
						part('setting', {
							label: 'Somebody changed a page',
							control: 'choice',
							value: 'Only in the list\nRings on this device\nBy email'
						}),
						part('setting', {
							label: 'Quiet hours',
							hint: 'What comes then waits until they are over.',
							control: 'choice',
							value: '22:00 to 7:00\nNone'
						})
					)
				);
			return [
				{
					name: 'What happened',
					root: place(
						device,
						{
							title: 'What happened',
							back: 'Pages',
							end: part('button', { label: 'Read all', variant: 'quiet', size: 'small' })
						},
						words('label', 'New'),
						col(
							{ w: 'fill' },
							part(
								'row',
								{
									title: 'Jonas asks: who has the meter readings?',
									hint: 'On “Moving day”, 10 minutes ago',
									icon: 'chat',
									act: 'opens'
								},
								to('job:edit-save')
							),
							part('row', {
								title: 'Put the bins out',
								hint: 'Reminder, today 19:00',
								icon: 'bell',
								act: 'done'
							})
						),
						words('label', 'Earlier'),
						col(
							{ w: 'fill' },
							part('row', {
								title: 'Mia has not answered your invitation',
								hint: 'On Monday',
								icon: 'users'
							}),
							part('row', {
								title: 'Jonas changed “Kitchen quotes”',
								hint: 'On Monday',
								icon: 'note',
								act: 'opens'
							})
						),
						row(
							{},
							part(
								'button',
								{
									label: 'What may reach you',
									icon: 'sliders',
									variant: 'quiet',
									size: 'small'
								},
								to('What may reach you')
							)
						)
					)
				},
				{
					name: 'Nothing happened',
					root: place(
						device,
						{ title: 'What happened', back: 'Pages' },
						part('empty', {
							icon: 'bell',
							title: 'Nothing new',
							hint: 'Reminders, questions and changes by the others come together here.',
							act: ''
						})
					)
				},
				{ name: 'What may reach you', root: settings() },
				{
					name: 'Switched off outside',
					root: settings(
						part('notice', {
							title:
								device === 'phone'
									? 'Your phone lets nothing through'
									: 'Your browser lets nothing through',
							hint: 'Reminders don’t ring, they only stand in the list. You can allow it again in its settings.',
							act: 'Show me how',
							tone: 'danger'
						})
					)
				}
			];
		}
	}
];

const permission: Way[] = [
	{
		id: 'at-the-moment',
		title: 'When it is needed',
		form: 'Right at the act that needs it, with what it is for; a no is fine and can be changed',
		when: 'Always. The device asks only once, so ask yourself first.',
		costs: 'A press more for the ones who would have said yes.',
		devices: ['phone', 'computer'],
		screens: (device) => {
			const list = (...above: NodeInput[]): NodeInput =>
				place(
					device,
					{
						title: 'Reminders',
						open: 'Reminders',
						end: part('icon-button', { icon: 'plus', label: 'New reminder' })
					},
					...above,
					col(
						{ w: 'fill' },
						part('row', { title: 'Put the bins out', hint: 'Today, 19:00', act: 'done' }),
						part('row', { title: 'Pay the electricity bill', hint: 'Friday, 9:00', act: 'done' })
					)
				);
			return [
				{
					name: 'Before it is asked',
					root: window(
						device,
						list(),
						words('heading', 'Should it ring at 19:00?'),
						quiet(
							`Then Homebook has to be allowed to send you something. Your ${device === 'phone' ? 'phone' : 'browser'} asks you next. It is only for reminders and questions, never for news.`
						),
						acts(
							device,
							part('button', { label: 'Yes, let it ring' }, to('back')),
							part('button', { label: 'Without ringing', variant: 'outline' }, back)
						)
					)
				},
				{
					name: 'After a no',
					root: list(
						part('notice', {
							title: 'Reminders don’t ring',
							hint: 'They stand here and in the list of what happened. You can allow ringing at any time.',
							act: 'Allow it'
						})
					)
				}
			];
		}
	}
];

const failed: Way[] = [
	{
		id: 'in-place',
		title: 'Said where it happened',
		form: 'Offline over the work, a fault on the thing itself, and a whole page only when nothing works',
		when: 'Always.',
		costs: 'Every act needs its own answer to: and if not?',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const list = (first: NodeInput[], ...above: NodeInput[]): NodeInput =>
				place(
					device,
					{
						title: 'Pages',
						open: 'Pages',
						end: part('icon-button', { icon: 'plus', label: 'New page' })
					},
					...above,
					col({ w: 'fill', name: 'List' }, ...first, ...pages.slice(1))
				);
			return [
				{
					name: 'Offline',
					root: list(
						[
							part('row', {
								title: 'Moving day',
								hint: 'You, not sent yet',
								icon: 'cloud-slash',
								act: 'more'
							})
						],
						part('notice', {
							title: 'You are offline',
							hint: 'Go on as always. What you change is kept here and sent when you are back.'
						})
					)
				},
				{
					name: 'One thing failed',
					root: list([
						col(
							{ w: 'fill', pad: [8, 0], gap: 8, name: 'What failed' },
							words('label', 'Moving day'),
							words('caption', 'Could not be removed. Nothing was changed.', {
								ink: 'danger'
							}),
							row(
								{ gap: 8 },
								part('button', { label: 'Try again', variant: 'outline', size: 'small' }),
								part('button', { label: 'Leave it', variant: 'quiet', size: 'small' })
							)
						)
					])
				},
				{
					name: 'It takes long',
					root: list(
						[],
						part('notice', {
							title: 'This takes longer than usual',
							hint: 'We are still at it. What you see is from 9:12.'
						})
					)
				},
				{
					name: 'Nothing works',
					root: alone(
						device,
						words('title', 'Homebook can’t be reached'),
						quiet('It is our fault, not yours, and we are at it. Your pages are safe.'),
						part('button', { label: 'Try again', size: 'large' }, { w: 'fill' }),
						part('button', { label: 'See how it is going', variant: 'quiet' }, { w: 'fill' }),
						words('caption', 'If you write to us, say 7KQ2-18. Then we find it.', { ink: 'quiet' })
					)
				}
			];
		}
	}
];

const help: Way[] = [
	{
		id: 'write',
		title: 'Answers, and a person',
		form: 'The few questions most people have, and below them a letter to somebody who reads it',
		when: 'From the first day. A small team answers itself.',
		costs: 'Somebody has to answer. Say how long it takes, and keep to it.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Help',
				root: place(
					device,
					{ title: 'Help', back: 'Settings' },
					part('search', { label: 'What do you want to do?' }),
					col(
						{ w: 'fill' },
						part('row', { title: 'Bring somebody into your home', act: 'opens' }, to('job:invite')),
						part('row', { title: 'Get back something you removed', act: 'opens' }, to('Removed')),
						part('row', { title: 'Change or end your plan', act: 'opens' }, to('job:plan'))
					),
					part('divider'),
					words('heading', 'Not answered?'),
					quiet('Write to us. A person reads it and answers, usually within a day.'),
					row({}, part('button', { label: 'Write to us', icon: 'envelope' }, to('Write to us'))),
					words('caption', 'Homebook 2.4, of 1 December', { ink: 'quiet' })
				)
			},
			{
				name: 'Write to us',
				root: place(
					device,
					{ title: 'Write to us', back: 'Help' },
					part('field', {
						label: 'What happened, or what would you like?',
						long: true,
						value: 'The reminder for the bins came twice yesterday.'
					}),
					part('checkbox', { label: 'Send along what helps us find it', on: true }),
					words(
						'caption',
						'That is version 2.4, your kind of device and the last fault. None of your pages.',
						{ ink: 'quiet' }
					),
					part('field', { label: 'We answer to', kind: 'email', value: 'nora@example.com' }),
					row({}, part('button', { label: 'Send' }, to('Sent')))
				)
			},
			{
				name: 'Sent',
				root: place(
					device,
					{ title: 'Help', back: 'Settings' },
					part('notice', {
						title: 'Thank you, we have it',
						hint: 'The answer comes to nora@example.com, usually within a day.'
					}),
					words('heading', 'What you wrote to us'),
					col(
						{ w: 'fill' },
						part('row', {
							title: 'The reminder for the bins came twice',
							hint: 'Just now',
							act: 'opens'
						})
					)
				)
			}
		]
	}
];

const legal: Way[] = [
	{
		id: 'short-first',
		title: 'The short version first',
		form: 'What it means in five lines, the whole text below; cookies only when there are any to ask about',
		when: 'Always. It has to be readable before somebody signs up.',
		costs: 'Somebody who knows the law has to write it. This is only where it stands.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const page = place(
				device,
				{ title: 'Your data', back: 'Settings' },
				quiet('The short version. The whole text is below, and it is the one that counts.'),
				col(
					{ w: 'fill' },
					part('row', {
						title: 'We keep what you write',
						hint: 'On servers in the EU, until you delete it',
						icon: 'lock'
					}),
					part('row', {
						title: 'Nobody reads along',
						hint: 'Only you and the people in your home',
						icon: 'users'
					}),
					part('row', {
						title: 'We sell nothing',
						hint: 'You pay for the app, not with your data',
						icon: 'heart'
					}),
					part('row', {
						title: 'You can take it all and go',
						hint: 'In Settings, at any time',
						icon: 'download'
					})
				),
				part('divider'),
				col(
					{ w: 'fill' },
					part('row', {
						title: 'Privacy, the whole text',
						hint: 'Last changed on 2 May',
						act: 'opens'
					}),
					part('row', { title: 'Terms', hint: 'Last changed on 2 May', act: 'opens' }),
					part('row', { title: 'Who we are', hint: 'Name, address, how to reach us', act: 'opens' })
				)
			);
			return [
				{ name: 'Your data', root: page },
				{
					name: 'Cookies',
					root: window(
						device,
						page,
						words('heading', 'May we count visits?'),
						quiet(
							'It shows us what helps and what nobody finds. Homebook works the same without it, and you can change it under “Your data”.'
						),
						// the same size and the same weight: a no is as easy as a yes
						row(
							{ w: 'fill', gap: 8 },
							part('button', { label: 'No', variant: 'outline' }, { w: 'fill' }),
							part('button', { label: 'Yes', variant: 'outline' }, { w: 'fill' })
						)
					)
				},
				{
					name: 'The terms changed',
					root: place(
						device,
						{ title: 'New terms', back: 'Pages' },
						words('heading', 'What changes on 1 February'),
						col(
							{ w: 'fill', gap: 12 },
							words(
								'body',
								'You can end your plan on any day, no longer only at the end of a month.'
							),
							words('body', 'What you remove is gone for good after 30 days. Until now it was 90.')
						),
						quiet(
							'If that is not all right for you, take your data with you and delete your account until then.'
						),
						row(
							{ gap: 8 },
							part('button', { label: 'All right' }),
							part('button', { label: 'Read the whole text', variant: 'outline' })
						)
					)
				}
			];
		}
	}
];

const limit: Way[] = [
	{
		id: 'before',
		title: 'A word before, and ways on',
		form: 'Said in time, and at the limit what still works and two ways on',
		when: 'Wherever a plan has an end: people, room, things.',
		costs: 'Somebody can stay at the limit for years. Everything they have must go on working.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Nearly full',
				root: place(
					device,
					{ title: 'Files', open: 'Pages' },
					col(
						{
							w: 'fill',
							pad: 16,
							gap: 8,
							fill: 'quiet',
							round: 'medium',
							name: 'How much is left'
						},
						row(
							{ w: 'fill' },
							words('label', '4.6 of 5 GB are used', { w: 'fill' }),
							part('button', { label: 'See what is large', variant: 'quiet', size: 'small' })
						),
						part('progress', { label: 'Used', value: 92 }),
						words('caption', 'Enough for about 100 more pictures.', { ink: 'quiet' })
					),
					col(
						{ w: 'fill' },
						part('row', {
							title: 'Rental contract.pdf',
							hint: 'Nora, yesterday, 2 MB',
							icon: 'file',
							act: 'more'
						}),
						part('row', {
							title: 'Kitchen plan.pdf',
							hint: 'Jonas, on Monday, 14 MB',
							icon: 'file',
							act: 'more'
						})
					)
				)
			},
			{
				name: 'Full',
				root: window(
					device,
					place(
						device,
						{ title: 'Files', open: 'Pages' },
						col(
							{ w: 'fill' },
							part('row', {
								title: 'Rental contract.pdf',
								hint: 'Nora, yesterday, 2 MB',
								icon: 'file',
								act: 'more'
							})
						)
					),
					row(
						{ w: 'fill' },
						words('heading', 'There is no room for this file', { w: 'fill' }),
						part('icon-button', { icon: 'x', label: 'Close' }, back)
					),
					quiet(
						'Your 5 GB are full. Everything that is here stays, and you can go on writing. Only new files have to wait.'
					),
					part(
						'row',
						{
							title: 'Home, €4 a month',
							hint: '100 GB for everyone who lives there',
							icon: 'arrow-up',
							act: 'opens'
						},
						to('job:plan')
					),
					part('row', {
						title: 'Make room',
						hint: 'The 10 largest files have 3.1 GB',
						icon: 'trash',
						act: 'opens'
					}),
					part('button', { label: 'Take Home' }, { ...to('job:plan'), w: 'fill' })
				)
			}
		]
	}
];

export const app = {
	look: {
		ways: look,
		rules: [
			'The device decides until the person does, and the person wins.',
			'It changes while you watch, without a reload.',
			'Larger text makes nothing overlap and cuts nothing off.',
			'A language is called by its own name.'
		]
	},
	notify: {
		ways: notify,
		rules: [
			'Everything that rang also stands in the list.',
			'News and advertising never ring.',
			'Pressing it opens the very thing it is about.',
			'When the device lets nothing through, say so where it is set.'
		]
	},
	permission: {
		ways: permission,
		rules: [
			'Ask at the act that needs it, never at the start.',
			'Say what for, in a sentence, before the device asks.',
			'After a no everything else works, and it isn’t asked again by itself.'
		]
	},
	failed: {
		ways: failed,
		rules: [
			'Say it where it happened, not in a box in the middle.',
			'Say what is still there and what to do now.',
			'Nothing typed is lost.',
			'Trying again is one press, and goes on by itself when the line is back.'
		]
	},
	help: {
		ways: help,
		rules: [
			'From every screen in two presses.',
			'Say how long an answer takes.',
			'Say which version this is, where somebody can copy it.',
			'What is sent along is said before it is sent.'
		]
	},
	legal: {
		ways: legal,
		rules: [
			'Readable without an account.',
			'A no is as easy as a yes: same size, same place, one press.',
			'A change is said before it counts, with what changes.',
			'The texts themselves need somebody who knows the law.'
		]
	},
	limit: {
		ways: limit,
		rules: [
			'A word before it, not only at it.',
			'What is there stays and goes on working.',
			'Paying is one way on, never the only one.'
		]
	}
} satisfies Record<string, { ways: Way[]; rules: string[] }>;
