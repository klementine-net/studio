/** The line Home begins with: by the time of day, the same all day. */
const LINES: [until: number, lines: string[]][] = [
	[5, ['Still drawing?', 'The night shift. Good.']],
	[11, ['Morning. Pencils are sharp.', 'A clean table. Enjoy it.', 'Coffee first, then pixels.']],
	[14, ['Half a day left to draw.', 'Lunch is also a user need.']],
	[18, ['Already afternoon?', 'One more screen, then tea.', 'Things are taking shape.']],
	[22, ['An evening for good ideas.', 'Just one screen. Sure.']],
	[24, ['Late ideas count too.', 'The last one to leave saves.']]
];

export function greeting(now: Date): string {
	const [, lines] = LINES.find(([until]) => now.getHours() < until)!;
	return lines[(now.getDate() + now.getMonth()) % lines.length];
}
