import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FOLDER } from './room.ts';

/*
 * Which agents were here. They need no account: whoever is on this computer may come in. An agent says
 * its name when it connects, and gets it back as its session, which it sends with every call.
 */

const FILE = join(FOLDER, 'agents.json');

/** The agents that have done something, by name, with when they were last here. */
export const agents = (): Record<string, string> => {
	try {
		return existsSync(FILE)
			? (JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>)
			: {};
	} catch {
		return {};
	}
};

let last = '';
export function wasHere(name: string) {
	const now = new Date().toISOString().slice(0, 16);
	if (last === name + now) return; // once a minute is enough
	last = name + now;
	mkdirSync(FOLDER, { recursive: true });
	writeFileSync(
		FILE,
		JSON.stringify({ ...agents(), [name]: new Date().toISOString() }, null, '\t') + '\n'
	);
}

const KNOWN: Record<string, string> = {
	'claude-code': 'Claude Code',
	'claude-ai': 'Claude',
	'codex-mcp-client': 'Codex'
};

/** A client's name as a person says it: `claude-code` is “Claude Code”. */
export const spoken = (client: unknown): string => {
	const name = typeof client === 'string' ? client.trim().slice(0, 40) : '';
	if (!name) return 'An agent';
	return (
		KNOWN[name] ??
		(/[A-Z ]/.test(name)
			? name
			: name.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()))
	);
};

const random = () => Math.random().toString(36).slice(2, 10);
export const sessionOf = (name: string) => `${encodeURIComponent(name)}.${random()}`;
/** Who sends a session id; somebody who kept none is an agent without a name. */
export const nameOf = (session: string | null): string => {
	try {
		return spoken(decodeURIComponent(session?.replace(/\.[^.]*$/, '') ?? ''));
	} catch {
		return 'An agent';
	}
};
