/* The door agents come in by: MCP, as a client speaks it. */

import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

process.env.STUDIO_FOLDER = mkdtempSync(join(tmpdir(), 'studio-'));
const { room } = await import('../src/lib/server/room.ts');
const { agents, spoken } = await import('../src/lib/server/agents.ts');
const { HOW } = await import('../src/lib/core/tools.ts');
const { POST } = await import('../src/routes/mcp/+server.ts');

let session = '';
async function rpc(method: string, params?: unknown, id: number | null = 1) {
	const url = new URL('http://localhost:5208/mcp');
	const request = new Request(url, {
		method: 'POST',
		headers: session ? { 'mcp-session-id': session } : {},
		body: JSON.stringify({ jsonrpc: '2.0', id: id ?? undefined, method, params })
	});
	const response = await POST({ request, url } as never);
	session = response.headers.get('mcp-session-id') ?? session;
	const said = await response.text();
	return { status: response.status, ...(said ? JSON.parse(said) : {}) };
}
const use = async (name: string, args: unknown = {}) => {
	const { result } = await rpc('tools/call', { name, arguments: args });
	return { ok: !result.isError, text: result.content[0].text as string };
};

test('an agent says who it is, gets the tools, and hears how to work here', async () => {
	const hello = await rpc('initialize', {
		protocolVersion: '2025-03-26',
		clientInfo: { name: 'claude-code', version: '2' }
	});
	assert.equal(hello.result.protocolVersion, '2025-03-26');
	assert.equal(hello.result.instructions, HOW);
	assert.match(session, /^Claude%20Code\./);
	assert.deepEqual(await rpc('notifications/initialized', {}, null), { status: 202 });
	const { tools } = (await rpc('tools/list')).result as {
		tools: { name: string; description: string; inputSchema: { type: string } }[];
	};
	assert.equal(new Set(tools.map((t) => t.name)).size, tools.length);
	for (const tool of tools) {
		assert.match(tool.name, /^[a-z]+_[a-z]+$/);
		assert.equal(tool.inputSchema.type, 'object');
		// Claude Code cuts what is longer
		assert.ok(tool.description.length <= 2048, `${tool.name}: ${tool.description.length}`);
	}
	assert.ok(HOW.length <= 2048, String(HOW.length));
	assert.deepEqual(['my-agent', 'Cursor', '', undefined].map(spoken), [
		'My Agent',
		'Cursor',
		'An agent',
		'An agent'
	]);
});

test('it makes an app, writes its context, draws and groups, all under its name', async () => {
	const made = await use('app_create', {
		name: 'Rudel',
		readme: 'A running club. Nobody runs alone.'
	});
	assert.match(made.text, /id is rudel, its link http:\/\/localhost:5208\/rudel/);
	assert.ok(
		(
			await use('registry_take', {
				app: 'rudel',
				way: 'frame/side',
				device: 'phone',
				words: { page: 'run', pages: 'runs' }
			})
		).ok
	);
	assert.ok(
		(
			await use('registry_take', {
				app: 'rudel',
				way: 'sign-in/code',
				device: 'phone',
				group: 'Getting in'
			})
		).ok
	);
	assert.ok(
		(
			await use('screens_arrange', {
				app: 'rudel',
				groups: [{ group: 'Getting in / By email', screens: ['The code', 'Your address'] }]
			})
		).ok
	);
	const seen = (await use('app_read', { app: 'rudel' })).text;
	assert.match(seen, /Nobody runs alone/);
	assert.match(seen, /"Runs" \(phone/);
	assert.match(seen, /# Getting in \/ By email\n- \S+ "The code"/);
	assert.match(seen, /- settings: Settings, every app/);
	assert.match(seen, /- invite: .*, when people sign in and several people use it/);
	const { work, studio } = room('rudel')!;
	assert.deepEqual([work!.by, work!.going], ['Claude Code', true]);
	assert.equal(studio.page('readme').by, 'Claude Code');
	assert.ok(agents()['Claude Code']);
});

test('a job is drawn, or left out with a reason, and then no longer asked for', async () => {
	assert.match(
		(await use('app_edit', { app: 'rudel', without: { files: ' ' } })).text,
		/^reason_missing/
	);
	await use('app_edit', { app: 'rudel', without: { files: 'A run has no papers.' } });
	const seen = (await use('app_read', { app: 'rudel' })).text;
	assert.doesNotMatch(seen, /- files:/);
	assert.match(seen, /Left out: files \(A run has no papers\.\)/);
});

test('it does not write over a page the person changed', async () => {
	const { studio, fromWindow } = room('rudel')!;
	void fromWindow;
	const read = (await use('context_read', { app: 'rudel', page: 'Readme' })).text;
	assert.match(read, /rev 1/);
	assert.match(
		(await use('context_write', { app: 'rudel', title: 'README', text: 'x' })).text,
		/^page_exists/
	);
	assert.match(
		(await use('context_write', { app: 'rudel', page: 'Readme', text: 'x' })).text,
		/^rev_missing/
	);
	studio.writePage({ id: studio.page('Readme').id, text: 'A running club in Berlin.' });
	assert.match(
		(await use('context_write', { app: 'rudel', page: 'Readme', rev: 1, text: 'x' })).text,
		/^page_changed/
	);
	assert.ok(
		(
			await use('context_write', {
				app: 'rudel',
				page: 'Readme',
				rev: 2,
				text: 'A running club in Berlin. Free.'
			})
		).ok
	);
});

test('it does a comment and answers it, and the person puts it away', async () => {
	const r = room('rudel')!;
	const runs = r.studio.screen('Runs');
	r.fromWindow({
		from: 'w1',
		type: 'act',
		act: 'comment',
		args: [{ id: 'c1', words: 'Show who runs', on: r.studio.spot(runs.id, 'List') }]
	});
	assert.match(
		(await use('app_read', { app: 'rudel' })).text,
		/Comment 1, id c1 \(open, your turn\), on “List” on “Runs”.*\n {2}the person: Show who runs/
	);
	assert.match(
		(await use('comment_write', { app: 'rudel', comment: 'c9', words: 'x' })).text,
		/^comment_not_found/
	);
	await use('comment_write', {
		app: 'rudel',
		comment: 'c1',
		words: 'Faces stand on every run now.'
	});
	assert.equal(r.studio.commentOf('c1').state, 'answered');
	assert.match((await use('app_read', { app: 'rudel' })).text, /Comments: none open/);
	r.fromWindow({
		from: 'w1',
		type: 'act',
		act: 'answer',
		args: ['c1', { words: 'Larger, please.' }]
	});
	assert.equal(r.studio.commentOf('c1').state, 'open');
	r.fromWindow({ from: 'w1', type: 'act', act: 'resolve', args: ['c1'] });
	assert.match((await use('comments_read', { app: 'rudel' })).text, /^None/);
	// one of its own waits for the person
	await use('comment_write', { app: 'rudel', words: 'Is a run free for guests?', screen: 'Runs' });
	assert.deepEqual(
		r.studio.comments.peek().map((c) => [c.by, c.state]),
		[
			[undefined, 'resolved'],
			['Claude Code', 'answered']
		]
	);
});

test('what is wrong comes back as words to act on', async () => {
	const said = async (name: string, args?: unknown) => {
		const { ok, text } = await use(name, args);
		assert.equal(ok, false, text);
		return text;
	};
	assert.match(
		await said('screen_read', { app: 'rudel' }),
		/^arguments_invalid: screen_read takes .* It lacks screen\./
	);
	assert.match(await said('screen_read', {}), /^arguments_invalid/);
	assert.match(await said('app_read', { app: 'nobody' }), /^app_not_found: .*rudel \(Rudel\)/);
	assert.match(await said('registry_read', { id: 'carousel' }), /^entry_not_found/);
	assert.match(await said('dance'), /^tool_not_found/);
	assert.match(
		await said('screen_picture', { app: 'rudel', screen: 'Runs' }),
		/^no_window: .*http:\/\/localhost:5208\/rudel/
	);
	assert.equal((await rpc('resources/list')).error.code, -32601);
	const url = new URL('http://localhost:5208/mcp');
	assert.equal(
		(await POST({ url, request: new Request(url, { method: 'POST', body: '{' }) } as never)).status,
		400
	);
});

test('words are found on every screen, and put otherwise in one go', async () => {
	const { studio } = room('rudel')!;
	const work = room('rudel')!.work!.did.length;
	assert.match((await use('screens_find', { app: 'rudel', words: 'zebra' })).text, /^Nothing/);
	assert.match(
		(await use('screens_find', { app: 'rudel', words: 'code' })).text,
		/^Found on \d screens:\n\S+ "/
	);
	assert.equal(room('rudel')!.work!.did.length, work);
	const { text } = await use('screens_find', {
		app: 'rudel',
		words: 'Send the code',
		put: 'Email me a code'
	});
	assert.match(text, /^Changed on one screen:\n.*"Your address"\n.*"label":"Email me a code"/);
	assert.equal(studio.wordsOn('Send the code').found.length, 0);
	assert.equal(
		room('rudel')!.work!.did.at(-1),
		'Wrote “Email me a code” for “Send the code” on one screen'
	);
});
