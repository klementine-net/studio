import { json } from '@sveltejs/kit';
import { Refused } from '#lib/core/studio.ts';
import { HOW } from '#lib/core/tools.ts';
import { nameOf, sessionOf, spoken, wasHere } from '#lib/server/agents.ts';
import { call, listed } from '#lib/server/door.ts';
import type { RequestHandler } from './$types';

/*
 * Where an agent comes in (Claude Code, Codex, any MCP client): MCP over streamable HTTP, one answer per
 * request. Nothing is kept between two calls; the session only carries the agent's name. Claude Code:
 *   claude mcp add --scope user --transport http studio http://localhost:5208/mcp
 */

interface Rpc {
	jsonrpc?: string;
	id?: string | number | null;
	method?: unknown;
	params?: {
		name?: string;
		arguments?: unknown;
		protocolVersion?: string;
		clientInfo?: { name?: string; title?: string };
	};
}

const VERSIONS = ['2025-06-18', '2025-03-26'];

const wrong = (id: Rpc['id'], code: number, message: string) => ({
	jsonrpc: '2.0',
	id: id ?? null,
	error: { code, message }
});

export const POST: RequestHandler = async ({ request, url }) => {
	const rpc = (await request.json().catch(() => undefined)) as Rpc | undefined;
	if (!rpc || Array.isArray(rpc) || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string')
		return json(wrong(rpc?.id, -32600, 'One JSON-RPC request per call.'), { status: 400 });
	// a notification wants no answer
	if (rpc.id === undefined) return new Response(null, { status: 202 });
	const { id, params } = rpc;
	const answer = (result: unknown, headers?: Record<string, string>) =>
		json({ jsonrpc: '2.0', id, result }, { headers });
	switch (rpc.method) {
		case 'initialize':
			return answer(
				{
					protocolVersion: VERSIONS.includes(params?.protocolVersion ?? '')
						? params!.protocolVersion
						: VERSIONS[0],
					capabilities: { tools: {} },
					serverInfo: { name: 'klementine-studio', title: 'Klementine Studio', version: '0.0.1' },
					instructions: HOW
				},
				{
					'mcp-session-id': sessionOf(spoken(params?.clientInfo?.title ?? params?.clientInfo?.name))
				}
			);
		case 'ping':
			return answer({});
		case 'tools/list':
			return answer({ tools: listed() });
		case 'tools/call': {
			const by = nameOf(request.headers.get('mcp-session-id'));
			wasHere(by);
			const say = (text: string, isError = false, picture?: string) =>
				answer({
					content: [
						{ type: 'text', text },
						...(picture ? [{ type: 'image', data: picture, mimeType: 'image/png' }] : [])
					],
					isError
				});
			try {
				const { text, picture } = await call(params?.name ?? '', params?.arguments, {
					by,
					origin: url.origin
				});
				return say(text, false, picture);
			} catch (e) {
				if (e instanceof Refused) return say(`${e.code}: ${e.message}`, true);
				console.error(e);
				return say('studio_failed: Something went wrong in Studio. What was made is safe.', true);
			}
		}
		default:
			return json(wrong(id, -32601, `Studio has no ${rpc.method}.`));
	}
};

/** There is nothing to listen to: every answer comes with its request. */
export const GET: RequestHandler = () =>
	new Response(null, { status: 405, headers: { allow: 'POST, DELETE' } });
/** An agent that leaves has nothing to clear up. */
export const DELETE: RequestHandler = () => new Response(null, { status: 204 });
