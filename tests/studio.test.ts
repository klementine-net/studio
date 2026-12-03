import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Refused, Studio, title } from '../src/lib/core/studio.ts';
import { find, walk } from '../src/lib/core/tree.ts';

const withSettings = () => {
	const studio = new Studio();
	const [screen] = studio.addWay('settings/dialog');
	return {
		studio,
		screen,
		row: (label: string) =>
			[...walk(studio.screen(screen.id).props.root)].find(
				(n) => n.kind === 'part' && n.part === 'setting' && n.props.label === label
			)!
	};
};
const refused = (code: string) => (error: unknown) =>
	error instanceof Refused && error.code === code;

test('a way of the registry becomes screens, and its job is no longer undone', () => {
	const studio = new Studio();
	const undone = (id: string) => studio.undone.some((job) => job.id === id);
	assert.deepEqual([undone('settings'), undone('search')], [true, true]);
	assert.equal(studio.addWay('settings/dialog').length, 2);
	assert.deepEqual([undone('settings'), undone('search')], [false, true]);
	studio.setApp({ without: { search: 'Ten things fit on one screen.' } });
	assert.equal(undone('search'), false);
	studio.setApp({ without: { search: null } });
	assert.equal(undone('search'), true);
});

const apart = (studio: Studio) => {
	for (const a of studio.screens)
		for (const b of studio.screens)
			if (a.id < b.id)
				assert.ok(
					a.x + a.props.w <= b.x ||
						b.x + b.props.w <= a.x ||
						a.y + a.props.h <= b.y ||
						b.y + b.props.h <= a.y,
					`${a.props.name} lies on ${b.props.name}`
				);
};

test('a group is a lane: the ones without a group first, phone and computer apart, none on another', () => {
	const studio = new Studio();
	const a = studio.addWay('sign-in/code', 'phone', 'Getting in');
	assert.equal(new Set(a.map((s) => studio.screen(s.id).y)).size, 1);
	studio.addWay('settings/dialog', 'computer', 'Settings');
	studio.addWay('nothing-here/four', 'phone');
	studio.addWay('nothing-here/four');
	studio.addScreen({ name: 'Own', device: 'phone' });
	studio.addScreen({ name: 'Own too', device: 'phone' });
	studio.addScreen({ name: 'No code came', device: 'phone', group: 'Getting in' });
	apart(studio);
	assert.deepEqual(studio.untidy(), []);
	assert.deepEqual(
		studio.screens.slice(0, 2).map((s) => s.props.name),
		['Own', 'Own too']
	);
	assert.deepEqual(studio.groups, ['Getting in', 'Settings', 'Finding things']);
	const inside = studio.screens.filter((s) => s.props.group === 'Getting in');
	assert.equal(inside.at(-1)!.props.name, 'No code came');
	const width =
		Math.max(...studio.screens.map((s) => s.x + s.props.w)) -
		Math.min(...studio.screens.map((s) => s.x));
	assert.ok(width < 9000, String(width));
});

test('a table somebody arranged by hand is left as it is, and a new screen finds a free place', () => {
	const studio = new Studio();
	const [first, second] = studio.addWay('sign-in/code', 'phone');
	studio.editor.updateShape(second.id, { x: 3000, y: 2000 });
	const before = studio.screens.map((s) => [s.id, s.x, s.y]);
	studio.addScreen({
		name: 'One more',
		device: 'phone',
		group: studio.screen(first.id).props.group
	});
	apart(studio);
	for (const [id, x, y] of before)
		assert.deepEqual([studio.screen(id as string).x, studio.screen(id as string).y], [x, y]);
});

test('screens are put into groups, in this order, and a group has a way through others', () => {
	const studio = new Studio();
	for (const name of ['A', 'B', 'C', 'D', 'E']) studio.addScreen({ name, device: 'phone' });
	studio.arrange([
		{ group: 'Settings/ Members ', screens: ['D'] },
		{ group: 'Lists', screens: ['C', 'A'] }
	]);
	const order = () => studio.screens.map((s) => `${s.props.group ?? ''}:${s.props.name}`);
	assert.deepEqual(order(), [':B', ':E', 'Settings / Members:D', 'Lists:C', 'Lists:A']);
	assert.deepEqual(studio.untidy(), []);
	// one group is put in order inside and stays where it stood
	studio.arrange([{ group: 'Lists', screens: ['A', 'C', 'B'] }]);
	assert.deepEqual(order(), [':E', 'Settings / Members:D', 'Lists:A', 'Lists:C', 'Lists:B']);
	studio.setApp({ groups: ['Lists', 'Settings'] });
	studio.tidy();
	assert.deepEqual(studio.groups, ['Lists', 'Settings / Members']);
	studio.renameGroup('Settings', 'Set up');
	assert.deepEqual(studio.groups, ['Lists', 'Set up / Members']);
	studio.renameGroup('Set up', undefined);
	assert.deepEqual(studio.groups, ['Lists', 'Members']);
	assert.throws(
		() =>
			studio.arrange([
				{ group: 'X', screens: ['A'] },
				{ group: 'Y', screens: ['A'] }
			]),
		refused('screen_twice')
	);
	assert.throws(
		() => studio.arrange([{ group: 'X', screens: ['Z'] }]),
		refused('screen_not_found')
	);
	studio.act(() => studio.arrange([{ screens: ['A'] }]));
	assert.equal(studio.screen('A').props.group, undefined);
	studio.editor.undo();
	assert.equal(studio.screen('A').props.group, 'Lists');
});

test('a page is written by one and then the other, never over what was not read', () => {
	const studio = new Studio();
	const page = studio.writePage({ title: 'Readme', text: 'One' });
	studio.writePage({ id: page.id, text: 'Two', rev: 1, by: 'Claude Code' });
	assert.deepEqual(
		[studio.page('readme').text, studio.page('readme').by, studio.page('readme').rev],
		['Two', 'Claude Code', 2]
	);
	assert.throws(
		() => studio.writePage({ id: page.id, text: 'Three', rev: 1 }),
		refused('page_changed')
	);
	const second = studio.writePage({ title: 'Plan', text: '' });
	const gone = studio.removePage(page.id);
	assert.throws(() => studio.page('Readme'), refused('page_not_found'));
	studio.putPage(gone, 0);
	assert.deepEqual(
		studio.app.peek().pages.map((p) => p.id),
		[page.id, second.id]
	);
});

test('a comment says whose turn it is, and keeps its number and what it was about', () => {
	const { studio, screen, row } = withSettings();
	const on = studio.spot(screen.id, row('Quiet hours').id);
	assert.equal(on.about, '“Quiet hours” on “Settings”');
	const c = studio.comment({ words: ' Shorter ', on });
	const state = () => studio.commentOf(c.id).state;
	assert.deepEqual([c.n, c.words, state()], [1, 'Shorter', 'open']);
	studio.answer(c.id, { words: 'Done.', by: 'Claude Code' });
	assert.equal(state(), 'answered');
	studio.resolve(c.id);
	assert.equal(state(), 'resolved');
	studio.resolve(c.id, false);
	assert.equal(state(), 'answered');
	studio.answer(c.id, { words: 'Not quite.' });
	assert.equal(state(), 'open');
	studio.reword(c.id, 'Much shorter');
	assert.equal(studio.commentOf(c.id).words, 'Much shorter');
	assert.throws(() => studio.comment({ words: ' ' }), refused('words_missing'));
	const gone = studio.removeComment(c.id);
	assert.equal(studio.comment({ words: 'Another' }).n, 1);
	studio.putComment(gone);
	assert.equal(studio.comments.peek().length, 2);
	// undo is the canvas's: it takes no comment away
	studio.editor.undo();
	assert.equal(studio.comments.peek().length, 2);
});

test('what was said about a screen is about the one that takes its place', () => {
	const { studio, screen, row } = withSettings();
	const c = studio.comment({ words: 'Shorter', on: studio.spot(screen.id, row('Quiet hours').id) });
	const [page] = studio.takeWay('settings/page');
	assert.deepEqual(studio.commentOf(c.id).on, {
		screen: page.id,
		about: '“Quiet hours” on “Settings”'
	});
});

test('what is taken gets the app’s own places, and a change to them can be made the same everywhere', () => {
	const studio = new Studio();
	const [own] = studio.addWay('frame/side', 'phone');
	const labels = (id: string) =>
		[...walk(studio.screen(id).props.root)].flatMap((n) =>
			n.kind === 'part' && n.part === 'nav' ? [`${n.props.label}${n.props.here ? '*' : ''}`] : []
		);
	const second = [...walk(own.props.root)].filter((n) => n.kind === 'part' && n.part === 'nav')[1];
	studio.edit(own.id, [{ do: 'set', id: second.id, set: { props: { label: 'Runs' } } }]);
	const [loading] = studio.addWay('nothing-here/four', 'phone');
	assert.deepEqual(labels(loading.id), ['Pages*', 'Runs', 'Reminders', 'People']);
	const [people] = studio.addWay('invite/link', 'phone');
	assert.deepEqual(labels(people.id), ['Pages', 'Runs', 'Reminders', 'People*']);
	studio.edit(own.id, [{ do: 'set', id: second.id, set: { props: { label: 'Club' } } }]);
	studio.spread(
		own.id,
		[...walk(studio.screen(own.id).props.root)].find((n) => n.name === 'Places')!.id
	);
	assert.deepEqual(labels(people.id), ['Pages', 'Club', 'Reminders', 'People*']);
	assert.throws(() => studio.spread(own.id, second.id), refused('node_without_name'));
});

test('a step in the wrong shape is told its right one, and a thing answers to its name', () => {
	const { studio, screen, row } = withSettings();
	const bad = (step: object) => () => studio.edit(screen.id, [step as never]);
	assert.throws(
		bad({ do: 'set', id: row('Reminders').id, props: { hint: 'x' } }),
		/is \{"do":"set","id","set"\}\. It lacks set\. It has no props: .* a part’s props into set\.props/
	);
	assert.throws(bad({ do: 'paint' }), /do is one of set, insert/);
	studio.edit(screen.id, [{ do: 'insert', into: 'What can be set', node: { text: 'Hello' } }]);
	assert.throws(bad({ do: 'remove', id: 'Nobody' }), refused('node_not_found'));
});

test('a change is several steps in one, can name what it makes, and is one step of undo', () => {
	const { studio, screen, row } = withSettings();
	const list = [...walk(screen.props.root)].find((n) => n.name === 'What can be set')!;
	const { made, nodes } = studio.act(() =>
		studio.edit(screen.id, [
			{ do: 'set', id: row('Reminders').id, set: { props: { hint: 'Only on this device.' } } },
			{
				do: 'insert',
				into: list.id,
				at: 0,
				as: 'sound',
				node: { part: 'setting', props: { label: 'Sound' } }
			},
			{ do: 'set', id: 'sound', set: { props: { value: 'off' } } },
			{ do: 'remove', id: row('Quiet hours').id }
		])
	);
	assert.equal(
		(find(studio.screen(screen.id).props.root, made.sound) as { props: { value: string } }).props
			.value,
		'off'
	);
	assert.ok(nodes.includes(made.sound) && !row('Quiet hours'));
	studio.editor.undo();
	assert.ok(row('Quiet hours') && !row('Sound'));
});

test('a change that can’t be done whole is not done at all, and says what to write instead', () => {
	const { studio, screen, row } = withSettings();
	const before = studio.screen(screen.id).props.root;
	assert.throws(
		() =>
			studio.edit(screen.id, [
				{ do: 'set', id: row('Reminders').id, set: { props: { hint: 'x' } } },
				{ do: 'set', id: 'nothing', set: {} }
			]),
		refused('node_not_found')
	);
	assert.throws(
		() =>
			studio.edit(screen.id, [
				{ do: 'set', id: row('Reminders').id, set: { props: { colour: 'red' } } }
			]),
		/setting has no colour. It has label/
	);
	assert.throws(
		() =>
			studio.edit(screen.id, [
				{ do: 'insert', into: before.id, node: { flow: 'column', gap: 13 as 12 } }
			]),
		/gap is one of 0, 4, 8/
	);
	assert.equal(studio.screen(screen.id).props.root, before);
});

test('nothing is moved into itself, and the screen keeps its own box', () => {
	const { studio, screen } = withSettings();
	const root = studio.screen(screen.id).props.root;
	const window = [...walk(root)].find((n) => n.name === 'Window')!;
	const inside = [...walk(window)].at(-1)!;
	assert.throws(
		() => studio.edit(screen.id, [{ do: 'move', id: window.id, into: inside.id }]),
		refused('step_invalid')
	);
	assert.throws(
		() => studio.edit(screen.id, [{ do: 'remove', id: root.id }]),
		refused('step_invalid')
	);
});

test('another way takes the place of the one before, where it was', () => {
	const { studio, screen } = withSettings();
	const [page] = studio.act(() => studio.takeWay('settings/page'));
	assert.equal(studio.screens.length, 2);
	assert.deepEqual([page.x, page.y, page.props.way], [screen.x, screen.y, 'settings/page']);
	studio.editor.undo();
	assert.equal(studio.screens[0].props.way, 'settings/dialog');
});

test('the app refuses what is not there, and to leave something out without a reason', () => {
	const studio = new Studio();
	assert.throws(() => studio.setApp({ look: 'neon' }), refused('look_not_found'));
	assert.throws(() => studio.setApp({ without: { search: ' ' } }), refused('reason_missing'));
	assert.throws(() => studio.setApp({ without: { coffee: 'No.' } }), refused('job_not_found'));
	assert.throws(() => studio.setApp({ words: { page: 3 as never } }), refused('words_invalid'));
});

test('a thing is called by its name, its words, or what it is', () => {
	assert.equal(title({ id: 'a', kind: 'part', part: 'button', props: { label: 'Join' } }), 'Join');
	assert.equal(title({ id: 'a', kind: 'box', flow: 'row', children: [] }), 'Row');
	assert.equal(title({ id: 'a', kind: 'box', flow: 'row', name: 'Bar', children: [] }), 'Bar');
});

test('a thing goes beside another one, also when it moves within the same box', () => {
	const { studio, screen, row } = withSettings();
	const labels = () =>
		[...walk(studio.screen(screen.id).props.root)].flatMap((n) =>
			n.kind === 'part' && n.part === 'setting' ? [n.props.label] : []
		);
	const [first, second, third, fourth] = labels();
	studio.edit(screen.id, [{ do: 'move', id: row(String(first)).id, after: row(String(third)).id }]);
	assert.deepEqual(labels(), [second, third, first, fourth]);
	studio.edit(screen.id, [
		{
			do: 'insert',
			before: row(String(second)).id,
			node: { part: 'setting', props: { label: 'New' } }
		}
	]);
	assert.deepEqual(labels(), ['New', second, third, first, fourth]);
	assert.throws(
		() =>
			studio.edit(screen.id, [
				{ do: 'move', id: row('New').id, into: 'Content', after: row(String(first)).id }
			]),
		refused('step_invalid')
	);
	assert.throws(
		() =>
			studio.edit(screen.id, [
				{ do: 'insert', after: studio.screen(screen.id).props.root.id, node: { text: 'x' } }
			]),
		refused('step_invalid')
	);
});

test('a screen answers to its name, and what leads to one that comes later finds it', () => {
	const studio = new Studio();
	const list = studio.addScreen({
		name: 'Runs',
		root: { children: [{ part: 'row', props: { title: 'Saturday' }, go: { to: 'One run' } }] }
	});
	assert.ok(studio.findings().some((f) => f.what.includes('leads to a screen that is not there')));
	const run = studio.addScreen({
		name: 'One run',
		root: { children: [{ part: 'button', props: { label: 'All runs' }, go: { to: 'Runs' } }] }
	});
	const goes = (id: string) =>
		[...walk(studio.screen(id).props.root)].flatMap((n) => (n.go ? [n.go.to] : []));
	assert.deepEqual([goes('Runs'), goes('One run')], [[run.id], [list.id]]);
	studio.setScreen('One run', { name: 'A run' });
	assert.deepEqual(goes(list.id), [run.id]);
});

test('a screen can settle another job besides its own', () => {
	const studio = new Studio();
	const look = () => studio.undone.some((job) => job.id === 'look');
	const [screen] = studio.addWay('settings/single', 'phone');
	assert.equal(look(), false);
	for (const { id } of studio.screens) studio.setScreen(id, { also: [] });
	assert.equal(look(), true);
	assert.throws(() => studio.setScreen(screen.id, { also: ['coffee'] }), refused('job_not_found'));
});

test('words of the example left in another app are found', () => {
	const studio = new Studio({ app: { name: 'Rudel' } });
	const [people] = studio.addWay('invite/link', 'phone');
	studio.edit(people.id, [
		{ do: 'insert', into: 'Content', node: { text: 'See homebook.app/help' } }
	]);
	const left = () =>
		studio
			.findings()
			.filter((f) => f.at === people.id && f.what.includes('example'))
			.map((f) => f.what);
	assert.match(left()[0], /homebook\.app/);
	studio.setApp({ name: 'Homebook' });
	assert.deepEqual(left(), []);
});

test('tidied up, screens lie in rows, and one undo brings them back', () => {
	const studio = new Studio();
	studio.addWay('sign-in/code', 'phone');
	studio.addWay('settings/dialog');
	const own = studio.addScreen({ name: 'Own', device: 'phone' });
	studio.act(() =>
		studio.editor.updateShapes(studio.screens.map((s, i) => ({ id: s.id, x: i * 30, y: i * 2000 })))
	);
	const before = studio.screens.map((s) => [s.id, s.x, s.y]);
	assert.ok(studio.untidy().length);
	studio.act(() => studio.tidy());
	assert.deepEqual(studio.untidy(), []);
	apart(studio);
	assert.equal(studio.screens[0].id, own.id);
	studio.editor.undo();
	assert.deepEqual(
		studio.screens.map((s) => [s.id, s.x, s.y]),
		before
	);
});

test('what is taken speaks the app’s own words, said once, and nothing but whole words is changed', () => {
	const studio = new Studio({ app: { name: 'Rudel' } });
	const said = (way: string) =>
		JSON.stringify(studio.addWay(way, 'phone').map((s) => [s.props.name, s.props.root]));
	studio.setApp({ words: { 'Lindenstrasse 12': 'Rudel Nord', pages: 'runs' } });
	const invite = said('invite/link');
	assert.match(invite, /rudel\.app\/in/);
	assert.match(invite, /Nora invites you to Rudel Nord/);
	assert.match(invite, /the same runs, lists/);
	studio.setApp({ words: { page: 'run' } });
	const create = said('create/at-once');
	assert.match(create, /"New run"/);
	assert.match(create, /"Runs"/);
	assert.ok(!/homebook|lindenstrasse|\bpages?\b/i.test(invite + create));
});

test('a note on the table is read together with the screen it lies at', () => {
	const studio = new Studio();
	const a = studio.addScreen({ name: 'Runs' });
	studio.addScreen({ name: 'One run' });
	studio.editor.createShape({
		kind: 'note',
		x: a.x + 40,
		y: a.y + a.props.h + 60,
		props: { text: 'Show the weather too' }
	});
	assert.deepEqual(studio.notes, [{ text: 'Show the weather too', at: 'Runs' }]);
});
