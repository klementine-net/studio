import { col, part, row, to, words } from '../make.ts';
import type { Device, Way } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { pages } from './frames.ts';
import { acts, back, place, quiet, window } from './stand.ts';

/* One thing somebody makes: its beginning, writing in it, the files with it. */

const add = part('icon-button', { icon: 'plus', label: 'New page' }, to('job:create'));
const list = (device: Device, ...above: NodeInput[]): NodeInput =>
	place(
		device,
		{ title: 'Pages', open: 'Pages', end: add },
		...above,
		col({ w: 'fill', name: 'List' }, ...pages)
	);

const create: Way[] = [
	{
		id: 'at-once',
		title: 'It is there at once',
		form: 'One press opens an empty one, ready to write in; it gets its name on the way',
		when: 'The thing can be empty at first: a page, a list, a note.',
		costs: 'Empty ones would pile up, so one without a word is not kept.',
		devices: ['computer', 'phone'],
		screens: (device) => [
			{
				name: 'A new page',
				root: place(
					device,
					{ title: 'New page', back: 'Pages', open: device === 'computer' ? 'Pages' : undefined },
					words('caption', 'In Pages, for everyone at home', { ink: 'quiet' }),
					part('field', { label: 'Name', placeholder: 'What is it about?' }),
					part('field', {
						label: 'Page',
						placeholder: 'Write something. It is saved as you go.',
						long: true
					})
				)
			},
			{
				name: 'Left without a word',
				root: list(device, part('notice', { title: 'The new page was empty, so it was not kept' }))
			}
		]
	},
	{
		id: 'few-fields',
		title: 'Two or three things first',
		form: 'A small form with everything it can’t be without, the rest filled in',
		when: 'The thing makes no sense without them: an appointment, an invoice, an event.',
		costs: 'Every field more keeps somebody from making one.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const form = (error: string): NodeInput =>
				window(
					device,
					list(device),
					row(
						{ w: 'fill' },
						words('heading', 'New reminder', { w: 'fill' }),
						part('icon-button', { icon: 'x', label: 'Close' }, back)
					),
					part('field', { label: 'What', value: error ? '' : 'Put the bins out', error }),
					row(
						{ w: 'fill', gap: 12 },
						part('field', { label: 'Day', kind: 'day', value: 'Tomorrow' }),
						part('field', { label: 'Time', kind: 'time', value: '19:00' })
					),
					part('setting', {
						label: 'For',
						control: 'choice',
						value: 'Everyone at home\nOnly me\nJonas'
					}),
					acts(
						device,
						part('button', { label: 'Add the reminder' }, to('start')),
						part('button', { label: 'Cancel', variant: 'outline' }, back)
					)
				);
			return [
				{ name: 'New reminder', root: form('') },
				{ name: 'Something is missing', root: form('Say what it is about. One word is enough.') }
			];
		}
	}
];

const editSave: Way[] = [
	{
		id: 'by-itself',
		title: 'It saves itself',
		form: 'No Save button: a quiet line says that it is saved, and who else is there',
		when: 'Almost always: what somebody writes belongs to them the moment it stands there.',
		costs: 'Everybody sees half a thought. It needs a way back to an earlier version.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const writing = (state: string, ...above: NodeInput[]): NodeInput =>
				place(
					device,
					{
						title: 'Moving day',
						back: 'Pages',
						open: device === 'computer' ? 'Pages' : undefined,
						end: part(
							'icon-button',
							{ icon: 'more', label: 'More' },
							to('job:rename-remove-get-back')
						)
					},
					...above,
					words('caption', state, { ink: 'quiet' }),
					part('field', {
						label: 'Page',
						long: true,
						value:
							'The van comes at 8. Keys for the old flat go to Mrs Okafor on the second floor before noon.'
					}),
					words('heading', 'Still to do'),
					col(
						{ w: 'fill' },
						part('row', { title: 'Read the meters', act: 'done' }),
						part('row', {
							title: 'Tell the landlord the new address',
							hint: 'Jonas, just now',
							act: 'done'
						})
					)
				);
			return [
				{ name: 'Saved', root: writing('Saved just now') },
				{
					name: 'Two at once',
					root: writing(
						'Saved just now',
						row(
							{ w: 'fill', gap: 8 },
							part('people', { names: 'Nora Hale\nJonas Reich' }),
							words('caption', 'Jonas is writing in “Still to do”', { ink: 'quiet' })
						)
					)
				},
				{
					name: 'Not saved yet',
					root: writing(
						'Not sent yet',
						part('notice', {
							title: 'You are offline',
							hint: 'What you write is kept on this device and sent by itself when you are back.'
						})
					)
				}
			];
		}
	},
	{
		id: 'save',
		title: 'With Save',
		form: 'Changes wait in a bar until somebody saves or drops them',
		when: 'A change reaches others at once: a price, opening hours, something published.',
		costs: 'It can be forgotten. Leaving has to ask, and a crash must not lose it.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const bar = row(
				{
					w: 'fill',
					pad: [12, 16],
					gap: 8,
					fill: 'surface',
					line: 'all',
					round: 'medium',
					float: true,
					name: 'Not saved'
				},
				words('label', 'Not saved yet', { w: 'fill' }),
				part('button', { label: 'Drop it', variant: 'quiet', size: 'small' }),
				part('button', { label: 'Save', size: 'small' })
			);
			const form = (...above: NodeInput[]): NodeInput =>
				place(
					device,
					{ title: 'Your home', back: 'Settings' },
					...above,
					part('field', { label: 'Name', value: 'Lindenstrasse 12, left' }),
					part('field', {
						label: 'Address',
						kind: 'place',
						value: 'Lindenstrasse 12, 10969 Berlin'
					}),
					part('setting', {
						label: 'Who can invite',
						control: 'choice',
						value: 'Only owners\nEveryone'
					}),
					bar
				);
			return [
				{ name: 'Changed', root: form() },
				{
					name: 'Leaving half way',
					root: window(
						device,
						form(),
						words('heading', 'Save what you changed?'),
						quiet(
							'You changed the name of your home. The others see the old one until it is saved.'
						),
						acts(
							device,
							part('button', { label: 'Save' }),
							part('button', { label: 'Drop it', variant: 'outline' })
						),
						part('button', { label: 'Stay here', variant: 'quiet' }, { ...back, w: 'fill' })
					)
				},
				{
					name: 'Somebody was faster',
					root: form(
						part('notice', {
							title: 'Jonas changed the address while you were here',
							hint: 'Yours is still in the field. Saving puts it in place of “Lindenstr. 14”.',
							act: 'See both',
							tone: 'accent'
						})
					)
				}
			];
		}
	}
];

const files: Way[] = [
	{
		id: 'in-place',
		title: 'Where it belongs',
		form: 'Dropped or chosen right on the thing it goes with, each with its own progress',
		when: 'Always when files go with something.',
		costs: 'A large one takes time, so it has to go on while somebody does something else.',
		devices: ['computer', 'phone'],
		screens: (device) => {
			const drop = col(
				{
					w: 'fill',
					pad: 24,
					gap: 8,
					align: 'middle',
					line: 'all',
					round: 'medium',
					fill: 'quiet',
					name: 'Drop here'
				},
				words(
					'label',
					device === 'computer' ? 'Drop files here' : 'Pictures and papers for this page'
				),
				words('caption', 'Pictures, PDFs and anything else up to 100 MB', { ink: 'quiet' }),
				device === 'computer'
					? part('button', {
							label: 'Choose files',
							variant: 'outline',
							icon: 'upload',
							size: 'small'
						})
					: row(
							{ gap: 8 },
							part('button', {
								label: 'Take a picture',
								variant: 'outline',
								icon: 'camera',
								size: 'small'
							}),
							part('button', { label: 'Choose', variant: 'outline', icon: 'upload', size: 'small' })
						)
			);
			const screen = (...rows: NodeInput[]): NodeInput =>
				place(
					device,
					{ title: 'Moving day', back: 'Pages', open: device === 'computer' ? 'Pages' : undefined },
					words('heading', 'Files'),
					...(rows.length ? [col({ w: 'fill', name: 'Files' }, ...rows)] : []),
					drop
				);
			const coming = (title: string, hint: string, value: number): NodeInput =>
				col(
					{ w: 'fill', pad: [8, 0], gap: 8 },
					row(
						{ w: 'fill', gap: 8 },
						words('label', title, { w: 'fill' }),
						words('caption', hint, { ink: 'quiet' }),
						part('icon-button', { icon: 'x', label: `Stop ${title}` })
					),
					part('progress', { label: title, value })
				);
			const there = part('row', {
				title: 'Rental contract.pdf',
				hint: 'Nora, yesterday, 2 MB',
				icon: 'file',
				act: 'more'
			});
			return [
				{ name: 'No files yet', root: screen() },
				{
					name: 'On the way',
					root: screen(
						there,
						coming('Meter readings.jpg', '3 of 8 MB', 38),
						coming('Walk through the flat.mp4', 'Waits for the one before', 0)
					)
				},
				{
					name: 'One did not work',
					root: screen(
						there,
						part('row', {
							title: 'Meter readings.jpg',
							hint: 'Just now, 8 MB',
							icon: 'file',
							act: 'more'
						}),
						part('notice', {
							title: 'Walk through the flat.mp4 is too large',
							hint: 'It has 340 MB, and up to 100 MB work. A link to it works at any size.',
							act: 'Add a link',
							tone: 'danger'
						})
					)
				}
			];
		}
	}
];

export const things = {
	create: {
		ways: create,
		rules: [
			'One press from where the things are, and it is ready to write in.',
			'It says where it lands and who sees it.',
			'It has a name without anybody giving one: its first words, or the day.',
			'An empty one is not kept, and that is said once.'
		]
	},
	'edit-save': {
		ways: editSave,
		rules: [
			'It always says whether it is saved, in the same place, quietly.',
			'Nothing written is lost: not by leaving, not by a crash, not offline.',
			'Two at once see each other before they write over each other.'
		]
	},
	files: {
		ways: files,
		rules: [
			'Say what works and how large before somebody chooses.',
			'Each file has its own progress, its own fault and its own way to stop it.',
			'It goes on while somebody does something else.'
		]
	}
};
