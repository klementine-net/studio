import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARTS, partOf } from '../src/lib/core/parts.ts';
import {
	DEVICES,
	FRAMES,
	JOBS,
	JOB_GROUPS,
	LOOKS,
	searched,
	wayOf
} from '../src/lib/core/registry.ts';
import { ICONS } from '../src/lib/core/icons.ts';
import { Studio } from '../src/lib/core/studio.ts';
import { grown, walk } from '../src/lib/core/tree.ts';

test('every way has screens for each device it says, made of parts that exist', () => {
	const ways = [
		...FRAMES.map((w) => [`frame/${w.id}`, w] as const),
		...JOBS.flatMap((j) => j.ways.map((w) => [`${j.id}/${w.id}`, w] as const))
	];
	assert.ok(ways.length >= 14);
	for (const [id, way] of ways) {
		assert.equal(wayOf(id)?.way, way);
		for (const device of way.devices) {
			const screens = way.screens(device);
			assert.ok(screens.length, id);
			for (const screen of screens)
				for (const node of walk(grown(screen.root))) {
					if (node.kind === 'icon')
						assert.ok(ICONS.includes(node.icon as never), `${id}: icon ${node.icon}`);
					if (node.kind !== 'part') continue;
					const part = partOf(node.part);
					assert.ok(part, `${id}: part ${node.part}`);
					for (const [name, value] of Object.entries(node.props)) {
						const field = part.fields[name];
						assert.ok(field, `${id}: ${node.part} has no ${name}`);
						if (field.type === 'choice')
							assert.ok(
								field.options.includes(value as string),
								`${id}: ${node.part}.${name} = ${value}`
							);
						if (name === 'icon' && value)
							assert.ok(ICONS.includes(value as never), `${id}: icon ${value}`);
					}
				}
		}
	}
});

test('a job is in a group, says which apps need it, and two ways of it say different things', () => {
	assert.equal(JOBS.length, 38);
	for (const job of JOBS) {
		assert.equal(JOB_GROUPS.find((g) => g.id === job.group)?.title, job.place, job.id);
		// it is read after “when”, or it is for every app
		assert.match(job.when, /^($|it |people |several |strangers )/, job.id);
		assert.equal(new Set(job.ways.map((w) => w.when)).size, job.ways.length, job.id);
		assert.ok(job.ways.length <= 3, job.id);
		if (job.ways.length) assert.ok(job.rules.length, `${job.id} has ways and no rules`);
	}
});

test('the search finds a job by what it covers, and a part by its name first', () => {
	const undo = searched('undo').map((e) => e.id);
	assert.ok(undo.includes('rename-remove-get-back') && undo.includes('toast'));
	assert.equal(searched('switch', 'part')[0].id, 'switch');
	assert.equal(searched('settings', 'job')[0].id, 'settings');
	assert.deepEqual(searched('zebra'), []);
});

test('parts and looks are named once, and the looks read on their ground', () => {
	assert.equal(new Set(PARTS.map((p) => p.id)).size, PARTS.length);
	assert.ok(DEVICES.phone.w < DEVICES.computer.w);
	const light = (hex: string) => {
		const [r, g, b] = [1, 3, 5]
			.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
			.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const contrast = (a: string, b: string) => {
		const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
		return (x + 0.05) / (y + 0.05);
	};
	for (const look of LOOKS)
		for (const mode of [0, 1])
			for (const [ink, on] of [
				['ink', 'ground'],
				['ink', 'surface'],
				['ink', 'quiet'],
				['ink-quiet', 'ground'],
				['ink-quiet', 'surface'],
				['ink-quiet', 'quiet'],
				['on-primary', 'primary'],
				['on-accent', 'accent'],
				['danger', 'surface'],
				['danger', 'ground']
			] as const) {
				const c = contrast(look.colors[ink][mode], look.colors[on][mode]);
				assert.ok(
					c >= 4.5,
					`${look.id} ${mode ? 'dark' : 'light'}: ${ink} on ${on} is ${c.toFixed(2)}`
				);
			}
});

test('taken together, the jobs of a whole app lead to each other and nothing leads nowhere', () => {
	for (const device of ['phone', 'computer'] as const) {
		const studio = new Studio({ app: { name: 'Homebook' } });
		studio.addWay('frame/side', device);
		for (const job of JOBS.filter((j) => j.ways.length))
			studio.addWay(`${job.id}/${job.ways[0].id}`, device);
		for (const name of ['Lists', 'Reminders']) studio.addScreen({ name, device });
		const ids = new Set(studio.screens.map((s) => s.id));
		for (const screen of studio.screens)
			for (const { go } of walk(screen.props.root))
				assert.ok(!go || go.to === 'back' || ids.has(go.to), `${screen.props.name}: ${go?.to}`);
		assert.deepEqual(
			studio.findings().filter((f) => /leads to|is a place|example|primary/.test(f.what)),
			[]
		);
		// what a person reaches by pressing, from the welcome and from the app's first screen
		const first = studio.screens.find((s) => s.props.job === 'first-run')!;
		const seen = new Set([studio.screens[0].id, first.id]);
		for (const id of seen)
			for (const node of walk(studio.screen(id).props.root)) {
				const to = studio.leadsTo(studio.screen(id), node);
				if (to && to !== 'back') seen.add(to);
			}
		const jobs = new Set([...seen].map((id) => studio.screen(id).props.job));
		// the others are there when something happens: a fault, a limit, an empty list, a question of the device
		const happen = ['nothing-here', 'permission', 'failed', 'limit', 'files', 'report'];
		for (const { id: job } of JOBS.filter((j) => j.ways.length && !happen.includes(j.id)))
			assert.ok(jobs.has(job), `nobody gets to ${job} on a ${device}`);
	}
});
