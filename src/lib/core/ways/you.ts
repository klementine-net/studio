import { col, part, room, row, to, words } from '../make.ts';
import type { Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { alone, back, place, quiet } from './stand.ts';

/* Yourself: getting back in, and who others see. */

const backIn: Way[] = [
	{
		id: 'address',
		title: 'When the mailbox is gone',
		form: 'Another way in that was set up before, and a day in which the old address can say no',
		when: 'People sign in with a code by email: the only thing they can lose is the address.',
		costs: 'Somebody has to ask for a second address while everything still works.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Another way in',
				root: alone(
					device,
					row(
						{},
						part(
							'button',
							{ label: 'Back', icon: 'caret-left', variant: 'quiet', size: 'small' },
							back
						)
					),
					words('title', 'You can’t get into your mailbox?'),
					quiet('Then prove that it is you in another way.'),
					col(
						{ w: 'fill', gap: 8 },
						part('choice-card', {
							title: 'A code to my other address',
							hint: 'n•••@example.org',
							picked: true
						}),
						part('choice-card', {
							title: 'Somebody in my home lets me in',
							hint: 'Jonas gets a question on the phone'
						}),
						part('choice-card', {
							title: 'I have neither',
							hint: 'We look at it together. It takes about two days'
						})
					),
					...(device === 'phone' ? [room()] : []),
					part(
						'button',
						{ label: 'Continue', size: 'large' },
						{ ...to('A new address'), w: 'fill' }
					)
				)
			},
			{
				name: 'A new address',
				root: alone(
					device,
					words('title', 'Which address from now on?'),
					quiet('We send the codes there.'),
					part('field', { label: 'New email address', kind: 'email', value: 'nora@example.net' }),
					...(device === 'phone' ? [room()] : []),
					part(
						'button',
						{ label: 'Use this address', size: 'large' },
						{ ...to('From tomorrow'), w: 'fill' }
					)
				)
			},
			{
				name: 'From tomorrow',
				root: alone(
					device,
					words('title', 'You are in tomorrow at 10:20'),
					quiet(
						'We wrote to both addresses. Whoever reads the old one has a day to say that it wasn’t you. After that, nora@example.net is yours to sign in with.'
					),
					part('notice', {
						title: 'Your pages are safe',
						hint: 'Nobody sees or changes them in the meantime.'
					}),
					...(device === 'phone' ? [room()] : []),
					part('button', { label: 'It wasn’t me, stop this', variant: 'outline' }, { w: 'fill' })
				)
			}
		]
	},
	{
		id: 'password',
		title: 'A new password',
		form: 'A link by email, a new password, and you are in',
		when: 'People sign in with a password.',
		costs: 'Whoever can read the mailbox can get in.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Forgotten',
				root: alone(
					device,
					row(
						{},
						part(
							'button',
							{ label: 'Sign in', icon: 'caret-left', variant: 'quiet', size: 'small' },
							back
						)
					),
					words('title', 'A new password'),
					quiet('We send you a link to set one.'),
					part('field', { label: 'Email address', kind: 'email', value: 'nora@example.com' }),
					part(
						'button',
						{ label: 'Send the link', size: 'large' },
						{ ...to('On its way'), w: 'fill' }
					)
				)
			},
			{
				name: 'On its way',
				root: alone(
					device,
					words('title', 'Look into your mailbox'),
					quiet(
						'If nora@example.com has an account, the link is there in a minute. It works for an hour.'
					),
					part('button', { label: 'Send it again', variant: 'outline' }, { w: 'fill' }),
					part(
						'button',
						{ label: 'I can’t get into my mailbox', variant: 'quiet' },
						{ ...to('job:help'), w: 'fill' }
					)
				)
			},
			{
				name: 'Your new password',
				root: alone(
					device,
					words('title', 'Your new password'),
					part('field', {
						label: 'New password',
						kind: 'password',
						value: '••••••••',
						error: 'Too short: it takes 12 characters. Four words are easy to remember.'
					}),
					part('checkbox', { label: 'Sign out everywhere else', on: true }),
					part('button', { label: 'Save and go in', size: 'large' }, { ...to('start'), w: 'fill' })
				)
			},
			{
				name: 'An old link',
				root: alone(
					device,
					words('title', 'This link no longer works'),
					quiet(
						'Links work for an hour and only once. Your old password is still the one that counts.'
					),
					part(
						'button',
						{ label: 'Send a new link', size: 'large' },
						{ ...to('On its way'), w: 'fill' }
					)
				)
			}
		]
	}
];

const profile: Way[] = [
	{
		id: 'page',
		title: 'As others see you',
		form: 'Name and picture, and below them how they look to the others',
		when: 'Always when people see each other.',
		costs:
			'Nothing. Without a picture the letters of the name stand there, so nobody has to have one.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const screen = (wrong?: string): NodeInput =>
				place(
					device,
					{ title: 'Your name and picture', back: 'Settings' },
					row(
						{ w: 'fill', gap: 16 },
						part('avatar', { name: 'Nora Hale', size: 'large' }),
						col(
							{ w: 'fill', gap: 8 },
							row(
								{ gap: 8 },
								part('button', { label: 'Choose a picture', variant: 'outline', size: 'small' }),
								part('button', {
									label: 'Take it away',
									variant: 'quiet',
									size: 'small',
									off: !wrong
								})
							),
							words(
								'caption',
								wrong ?? 'Any picture up to 20 MB. You choose the part that shows.',
								{ ink: wrong ? 'danger' : 'quiet' }
							)
						)
					),
					part('field', { label: 'Name', value: 'Nora Hale' }),
					part('field', {
						label: 'What you like to be called',
						value: 'Nora',
						hint: 'Used in reminders and greetings.'
					}),
					part('divider'),
					words('heading', 'How the others see you'),
					col(
						{
							w: 'fill',
							pad: 16,
							gap: 12,
							fill: 'surface',
							line: 'all',
							round: 'medium',
							name: 'How others see you'
						},
						row(
							{ w: 'fill', gap: 12 },
							part('avatar', { name: 'Nora Hale', size: 'small' }),
							words('label', 'Nora changed “Moving day”', { w: 'fill' }),
							words('caption', 'Just now', { ink: 'quiet' })
						)
					),
					words('caption', 'Only the people in your home see it. Saved as you change it.', {
						ink: 'quiet'
					})
				);
			return [
				{ name: 'Your name and picture', root: screen() },
				{
					name: 'Too large a picture',
					root: screen(
						'This picture has 48 MB, and up to 20 MB work. Choose another one; the old one is still there.'
					)
				}
			];
		}
	}
];

export const you = {
	'back-in': {
		ways: backIn,
		rules: [
			'It never tells a stranger whether an address has an account.',
			'The old address hears about it and can stop it.',
			'Whoever gets back in can sign out everywhere else at once.',
			'What was there before is there afterwards.'
		]
	},
	profile: {
		ways: profile,
		rules: [
			'It shows where others see it, while you change it.',
			'Without a picture the letters of the name stand there.',
			'A picture that doesn’t work leaves the old one in its place and says what works.'
		]
	}
};
