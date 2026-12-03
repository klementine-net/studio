import { col, over, part, row, words } from '../make.ts';
import type { Device } from '../registry.ts';
import type { NodeInput } from '../tree.ts';
import { phoneBar, side, tabs } from './frames.ts';

/* How the screens of a way stand: in the app, alone, or as a window over it. */

/** Leads to where the person was. */
export const back = { go: { to: 'back' } };

export const computer = (open: string, ...content: NodeInput[]): NodeInput =>
	row({ w: 'fill', h: 'fill', align: 'stretch', fill: 'ground' }, side(open), ...content);
export const content = (...children: NodeInput[]): NodeInput =>
	col({ w: 'fill', h: 'fill', pad: [24, 32], gap: 16, scroll: true, name: 'Content' }, ...children);
export const phone = (...children: NodeInput[]): NodeInput =>
	col({ w: 'fill', h: 'fill', fill: 'ground' }, ...children);
export const body = (...children: NodeInput[]): NodeInput =>
	col({ w: 'fill', h: 'fill', pad: [8, 16], gap: 16, scroll: true, name: 'Content' }, ...children);
/** One thing to do in the middle of the window; the whole width of a phone. */
export const alone = (device: Device, ...children: NodeInput[]): NodeInput =>
	col(
		{
			w: 'fill',
			h: 'fill',
			fill: 'ground',
			align: 'middle',
			justify: device === 'computer' ? 'middle' : 'start',
			pad: device === 'computer' ? 32 : [48, 24]
		},
		col(
			{
				w: device === 'computer' ? 380 : 'fill',
				h: device === 'computer' ? 'hug' : 'fill',
				gap: 16,
				name: 'Step'
			},
			...children
		)
	);
/** A window over the work. */
export const modal = (behind: NodeInput, window: NodeInput): NodeInput =>
	over(
		{ w: 'fill', h: 'fill', align: 'middle', justify: 'middle' },
		behind,
		col({ w: 'fill', h: 'fill', fill: 'veil', name: 'Veil' }),
		window
	);

/** A place in the app, with its title and what can be done there. `open` is the place it belongs to. */
export const place = (
	device: Device,
	set: { title: string; back?: string; open?: string; end?: NodeInput },
	...children: NodeInput[]
): NodeInput =>
	device === 'computer'
		? computer(
				set.open ?? '',
				content(
					col(
						{ w: 620, gap: 16, name: 'Column' },
						...(set.back
							? [
									row(
										{},
										part(
											'button',
											{ label: set.back, icon: 'caret-left', variant: 'quiet', size: 'small' },
											back
										)
									)
								]
							: []),
						row(
							{ w: 'fill', gap: 12 },
							words('title', set.title, { w: 'fill' }),
							...(set.end ? [set.end] : [])
						),
						...children
					)
				)
			)
		: phone(
				phoneBar(set.title, set.back, ...(set.end ? [set.end] : [])),
				body(...children),
				...(set.open ? [tabs(set.open)] : [])
			);

/** A question or a short form over the work: in the middle of a window, at the lower edge of a phone. */
export const window = (device: Device, behind: NodeInput, ...children: NodeInput[]): NodeInput =>
	device === 'computer'
		? modal(
				behind,
				col(
					{
						w: 440,
						pad: 24,
						gap: 16,
						fill: 'surface',
						round: 'large',
						line: 'all',
						float: true,
						name: 'Window'
					},
					...children
				)
			)
		: over(
				{ w: 'fill', h: 'fill', align: 'middle', justify: 'end' },
				behind,
				col({ w: 'fill', h: 'fill', fill: 'veil', name: 'Veil' }),
				col(
					{
						w: 'fill',
						pad: [24, 16],
						gap: 16,
						fill: 'surface',
						round: 'large',
						float: true,
						name: 'Window'
					},
					...children
				)
			);

/** The acts at the foot of such a window: side by side, or one under the other on a phone, the main one first. */
export const acts = (device: Device, main: NodeInput, other: NodeInput): NodeInput =>
	device === 'computer'
		? row({ w: 'fill', gap: 8, justify: 'end' }, other, main)
		: col(
				{ w: 'fill', gap: 8, name: 'Acts' },
				{ ...main, w: 'fill' } as NodeInput,
				{ ...other, w: 'fill' } as NodeInput
			);

export const quiet = (text: string): NodeInput => words('body', text, { ink: 'quiet' });
