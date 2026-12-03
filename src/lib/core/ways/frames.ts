import { col, part, room, row, to, words } from '../make.ts';
import type { Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';

/* How an app stands: its places, the bar and the content. The example is one household's notes. */

const PLACES: [string, string][] = [
	['Pages', 'note'],
	['Lists', 'list'],
	['Reminders', 'bell'],
	['People', 'users']
];

/** The column with the places, for a computer. `open` is the place that is open. */
export const side = (open = 'Pages'): NodeInput =>
	col(
		{ w: 232, h: 'fill', pad: 12, gap: 16, fill: 'quiet', line: 'right', name: 'Places' },
		row({ pad: [4, 12] }, words('heading', 'Homebook')),
		part('search', { label: 'Search' }, to('job:search')),
		col(
			{ w: 'fill', gap: 4 },
			...PLACES.map(([label, icon]) => part('nav', { label, icon, here: label === open }))
		),
		room(),
		row(
			{ w: 'fill', gap: 8, pad: [4, 8] },
			part('avatar', { name: 'Nora Hale', size: 'small' }),
			words('label', 'Nora Hale', { w: 'fill' }),
			part('icon-button', { icon: 'bell', label: 'What happened' }, to('job:notify')),
			part(
				'icon-button',
				{ icon: 'gear', label: 'Settings' },
				{ name: 'Open settings', ...to('job:settings') }
			)
		)
	);

/** The row with the places at the lower edge, for a phone. */
export const tabs = (open = 'Pages'): NodeInput =>
	row(
		{ w: 'fill', pad: [8, 8], fill: 'surface', line: 'top', name: 'Places' },
		...PLACES.map(([label, icon]) =>
			part('nav', { label, icon, here: label === open, form: 'tab' })
		)
	);

export const pages: NodeInput[] = [
	part(
		'row',
		{ title: 'Moving day', hint: 'Nora, 10 minutes ago', act: 'more' },
		to('job:edit-save')
	),
	part(
		'row',
		{ title: 'Kitchen quotes', hint: 'Jonas, yesterday', act: 'more' },
		to('job:edit-save')
	),
	part(
		'row',
		{ title: 'Household insurance', hint: 'Nora, on Monday', act: 'more' },
		to('job:edit-save')
	),
	part(
		'row',
		{ title: 'Paint colours', hint: 'Jonas, 14 November', act: 'more' },
		to('job:edit-save')
	)
];

/** The bar of a phone's screen: where Back leads, the title, what can be done here. */
export const phoneBar = (title: string, back?: string, ...end: NodeInput[]): NodeInput =>
	row(
		{ w: 'fill', h: 56, pad: [0, 16], gap: 8, name: 'Bar' },
		...(back
			? [
					part(
						'icon-button',
						{ icon: 'caret-left', label: `Back to ${back}` },
						{ go: { to: 'back' } }
					)
				]
			: []),
		words('title', title, { w: 'fill' }),
		...end
	);

export const FRAMES: Way[] = [
	{
		id: 'side',
		title: 'Places at the side',
		form: 'A column with the places, the content beside it; on a phone a row at the lower edge',
		when: 'Three to seven places people go back and forth between: most tools.',
		costs: 'A fifth of the window. Not for something people only read.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'Pages',
				root:
					device === 'computer'
						? row(
								{ w: 'fill', h: 'fill', align: 'stretch', fill: 'ground' },
								side(),
								col(
									{ w: 'fill', h: 'fill', pad: [24, 32], gap: 16, scroll: true, name: 'Content' },
									row(
										{ w: 'fill', gap: 12 },
										words('title', 'Pages', { w: 'fill' }),
										part('button', { label: 'New page', icon: 'plus' }, to('job:create'))
									),
									col({ w: 'fill', name: 'List' }, ...pages)
								)
							)
						: col(
								{ w: 'fill', h: 'fill', fill: 'ground' },
								phoneBar(
									'Pages',
									undefined,
									part('icon-button', { icon: 'search', label: 'Search' }, to('job:search')),
									part('icon-button', { icon: 'bell', label: 'What happened' }, to('job:notify')),
									part('icon-button', { icon: 'plus', label: 'New page' }, to('job:create')),
									part(
										'avatar',
										{ name: 'Nora Hale', size: 'small' },
										{ name: 'You', ...to('job:settings') }
									)
								),
								col({ w: 'fill', h: 'fill', pad: [0, 16], scroll: true, name: 'List' }, ...pages),
								tabs()
							)
			}
		]
	},
	{
		id: 'split',
		title: 'A list beside one thing',
		form: 'The list at the side, the open thing next to it; on a phone one after the other',
		when: 'People go through many things one by one: mail, notes, requests.',
		costs: 'Two things want the width. A thing that needs a wide table wants a page of its own.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const page = col(
				{
					w: 'fill',
					h: 'fill',
					pad: device === 'computer' ? [32, 48] : [8, 16],
					gap: 12,
					scroll: true,
					name: 'Page'
				},
				...(device === 'computer' ? [words('title', 'Moving day')] : []),
				words('caption', 'Nora, 10 minutes ago', { ink: 'quiet' }),
				words(
					'body',
					'The van comes at 8. Keys for the old flat go to Mrs Okafor on the second floor before noon.'
				),
				words('heading', 'Still to do'),
				part('row', { title: 'Read the meters', act: 'done' }),
				part('row', { title: 'Tell the landlord the new address', act: 'done' })
			);
			const list = col(
				{
					w: device === 'computer' ? 300 : 'fill',
					h: 'fill',
					pad: 12,
					gap: 12,
					line: device === 'computer' ? 'right' : 'none',
					name: 'List'
				},
				part('search', { label: 'Search pages' }),
				col(
					{ w: 'fill' },
					part('row', {
						title: 'Moving day',
						hint: 'Nora, 10 minutes ago',
						picked: device === 'computer'
					}),
					part('row', { title: 'Kitchen quotes', hint: 'Jonas, yesterday' }),
					part('row', { title: 'Household insurance', hint: 'Nora, on Monday' }),
					part('row', { title: 'Paint colours', hint: 'Jonas, 14 November' })
				)
			);
			return device === 'computer'
				? [
						{
							name: 'Pages',
							root: row({ w: 'fill', h: 'fill', align: 'stretch', fill: 'ground' }, list, page)
						}
					]
				: [
						{
							name: 'Pages',
							root: col({ w: 'fill', h: 'fill', fill: 'ground' }, phoneBar('Pages'), list, tabs())
						},
						{
							name: 'Moving day',
							root: col(
								{ w: 'fill', h: 'fill', fill: 'ground' },
								phoneBar('Moving day', 'Pages'),
								page
							)
						}
					];
		}
	}
];
