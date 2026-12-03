/* An open app on the server: windows, agents, files. */

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Note } from '../src/lib/core/live.ts';

process.env.STUDIO_FOLDER = mkdtempSync(join(tmpdir(), 'studio-'));
const { apps, create, FOLDER, putBack, remove, room } = await import('../src/lib/server/room.ts');
const { Refused } = await import('../src/lib/core/studio.ts');
const { TOOLS } = await import('../src/lib/core/tools.ts');

type Room = ReturnType<typeof create>;
const refused = (code: string) => (error: unknown) =>
	error instanceof Refused && error.code === code;
/** An agent uses a tool. */
const use = (r: Room, name: string, args: object = {}, by = 'Claude Code') =>
	r.use(
		TOOLS.find((t) => t.name === name)!,
		{ app: r.id, ...args },
		by
	);
const hears = (r: Room, since?: number) => {
	const heard: Note[] = [];
	// who changed it last comes with every change; here it is about what changed
	r.listen((note) => note.type !== 'changed' && heard.push(note), since);
	return heard;
};

test('what an agent does is one piece of work: every window hears it, and one press takes it all back', () => {
	const r = create({ name: 'Homebook' });
	const heard = hears(r);
	const text = use(r, 'registry_take', { way: 'settings/dialog', device: 'computer' });
	const row = /(n\w+): part setting \{"label":"Reminders"/.exec(text)![1];
	const screen = r.studio.screens[0].id;
	use(r, 'screen_edit', {
		screen,
		steps: [{ do: 'set', id: row, set: { props: { label: 'Bell' } } }]
	});
	use(r, 'app_edit', { look: 'paper' });
	use(r, 'context_write', { title: 'Plan', text: 'First the settings.' });
	assert.match(use(r, 'screen_read', { screen }), /"label":"Bell"/);
	assert.deepEqual(r.work!.did, [
		'Took “Over your work” from the registry for settings',
		'Changed one thing on “Settings”',
		'Put on the look “Paper”',
		'Wrote the page “Plan”'
	]);
	assert.deepEqual([r.work!.by, r.work!.touched.nodes], ['Claude Code', [row]]);
	for (const type of ['diff', 'app', 'work'])
		assert.ok(
			heard.some((n) => n.type === type),
			type
		);
	r.takeBack();
	const { look, pages } = r.studio.app.peek();
	assert.deepEqual(
		[r.studio.screens.length, look, pages.length, r.work!.taken],
		[0, 'plain', 0, true]
	);
	assert.throws(() => r.takeBack(), refused('nothing_to_take_back'));
});

test('a person who does something in between parts the agent’s work in two', () => {
	const r = create({ name: 'Homebook' });
	use(r, 'registry_take', { way: 'search/over', device: 'phone' });
	const first = r.work!.id;
	use(r, 'app_edit', { look: 'paper' });
	assert.equal(r.work!.id, first);
	r.fromWindow({ from: 'w1', type: 'act', act: 'setApp', args: [{ name: 'Hearth' }] });
	use(r, 'app_edit', { look: 'grid' });
	assert.notEqual(r.work!.id, first);
	r.takeBack();
	const { look, name } = r.studio.app.peek();
	assert.deepEqual([look, name, r.studio.screens.length], ['paper', 'Hearth', 2]);
});

test('it is not taken back from under a person who went on from it', () => {
	const r = create({ name: 'Homebook' });
	use(r, 'registry_take', { way: 'settings/dialog', device: 'computer' });
	const screen = r.studio.screens[0];
	const updated = { [screen.id]: [screen, { ...screen, x: 400 }] as never };
	r.fromWindow({ from: 'w1', type: 'diff', diff: { added: {}, removed: {}, updated } });
	assert.throws(() => r.takeBack(), refused('changed_since'));
	assert.equal(r.studio.screens[0].x, 400);
	// the same for what is true of the whole app
	const s = create({ name: 'Homebook' });
	use(s, 'app_edit', { look: 'paper' });
	s.fromWindow({ from: 'w1', type: 'act', act: 'setApp', args: [{ dark: true }] });
	assert.throws(() => s.takeBack(), refused('changed_since'));
	assert.deepEqual([s.studio.app.peek().look, s.studio.app.peek().dark], ['paper', true]);
});

test('a refusal says what to write instead, changes nothing and is no work', () => {
	const r = create({ name: 'Homebook' });
	assert.throws(
		() => use(r, 'registry_take', { way: 'settings/carousel', device: 'computer' }),
		refused('way_not_found')
	);
	assert.throws(
		() => use(r, 'screen_create', { name: 'A', device: 'computer', tree: { part: 'slider' } }),
		/There are button, icon-button/
	);
	assert.throws(() => use(r, 'screen_create', { nome: 'A' }), refused('arguments_invalid'));
	use(r, 'app_read');
	assert.deepEqual([r.studio.screens.length, r.work], [0, undefined]);
});

test('a window can do what a person does, and nothing else', () => {
	const r = create({ name: 'Homebook' });
	const heard = hears(r);
	r.fromWindow({
		from: 'w1',
		type: 'act',
		act: 'writePage',
		args: [{ id: 'p1', title: 'Readme', text: 'Hello' }]
	});
	r.fromWindow({ from: 'w1', type: 'act', act: 'comment', args: [{ id: 'c1', words: 'Warmer' }] });
	assert.deepEqual(
		heard.map((n) => n.type),
		['app', 'comments']
	);
	assert.throws(
		() => r.fromWindow({ from: 'w1', type: 'act', act: 'file' as never, args: [] }),
		refused('act_not_found')
	);
	assert.throws(
		() => r.fromWindow({ from: 'w1', type: 'act', act: 'answer', args: ['c9', { words: 'x' }] }),
		refused('comment_not_found')
	);
});

test('an app is a plain file, found again, and an id can’t leave the folder', async () => {
	const r = create({ name: 'Über uns!' });
	assert.equal(r.id, 'uber-uns');
	use(r, 'registry_take', { way: 'sign-in/code', device: 'phone' });
	r.studio.writePage({ title: 'Readme', text: '# About\n\n**Who** we are.' });
	r.studio.comment({ words: 'Free?', by: 'Claude Code' });
	await new Promise((done) => setTimeout(done, 600));
	const file = JSON.parse(readFileSync(join(FOLDER, 'uber-uns.studio.json'), 'utf8'));
	assert.deepEqual([file.studio, file.comments.length], [2, 1]);
	const line = apps().find((a) => a.id === 'uber-uns')!;
	assert.deepEqual(
		[line.screens, line.about, line.answered, line.front?.device],
		[4, 'Who we are.', 1, 'phone']
	);
	assert.equal(room('../../etc/passwd'), undefined);
	r.rest();
	assert.equal(r.work!.going, false);
});

test('a removed app waits, its name is not given away, and it comes back as it was', () => {
	const r = create({ name: 'Garden' });
	use(r, 'registry_take', { way: 'sign-in/code', device: 'phone' });
	assert.equal(remove('garden'), true);
	assert.deepEqual([room('garden'), apps().some((a) => a.id === 'garden')], [undefined, false]);
	assert.equal(apps('removed').find((a) => a.id === 'garden')?.screens, 4);
	assert.equal(create({ name: 'Garden' }).id, 'garden-2');
	assert.equal(putBack('garden'), true);
	assert.equal(room('garden')!.studio.screens.length, 4);
	assert.deepEqual(
		[remove('nobody'), putBack('nobody'), putBack('../garden')],
		[false, false, false]
	);
});

test('a window that missed something gets the whole app, one that did not gets only what comes', () => {
	const r = create({ name: 'Harbour' });
	const before = r.version;
	use(r, 'registry_take', { way: 'settings/dialog', device: 'computer' });
	r.studio.comment({ words: 'Warmer' });
	const late = hears(r, before);
	const here = hears(r, r.version);
	assert.deepEqual([late.map((n) => n.type), here.length], [['whole'], 0]);
	const [whole] = late;
	assert.ok(
		whole.type === 'whole' &&
			whole.file.board.records.length > 0 &&
			whole.file.comments.length === 1
	);
	r.fromWindow({ from: 'w1', type: 'act', act: 'setApp', args: [{ look: 'paper' }] });
	assert.deepEqual([late.at(-1)!.type, here.map((n) => n.type)], ['app', ['app']]);
});
