import type { FromWindow, Note } from '#lib/core/live.ts';
import { bodyOf, refusing, roomOf } from '#lib/server/answer.ts';
import type { RequestHandler } from './$types';

/**
 * Everything that happens to the app, one event after the other, each with the app's version. A
 * window says which one it has: the one it was loaded with, or, after its line was cut, the last it
 * heard (browsers send that by themselves).
 */
export const GET: RequestHandler = ({ params, request, url }) => {
	const room = roomOf(params);
	const since = Number(request.headers.get('last-event-id') ?? url.searchParams.get('since'));
	const line = new TextEncoder();
	let stop = () => {};
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const send = (text: string) => {
				try {
					controller.enqueue(line.encode(text));
				} catch {
					stop(); // the window is gone
				}
			};
			const say = (note: Note) => send(`id: ${room.version}\ndata: ${JSON.stringify(note)}\n\n`);
			send(': open\n\n');
			const quiet = room.listen(say, since || undefined);
			const alive = setInterval(() => send(': still here\n\n'), 20_000);
			stop = () => {
				clearInterval(alive);
				quiet();
			};
			request.signal.addEventListener('abort', stop);
			if (room.work) say({ type: 'work', work: room.work });
		},
		cancel: () => stop()
	});
	return new Response(stream, {
		headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }
	});
};

/** What the person in one window changed. */
export const POST: RequestHandler = async ({ params, request }) => {
	const room = roomOf(params);
	const message = await bodyOf<FromWindow>(request);
	await refusing(() => room.fromWindow(message));
	return new Response(null, { status: 204 });
};
