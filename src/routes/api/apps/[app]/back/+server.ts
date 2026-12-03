import { refusing, roomOf } from '#lib/server/answer.ts';
import type { RequestHandler } from './$types';

/** Takes back an agent's last piece of work. */
export const POST: RequestHandler = async ({ params }) => {
	const room = roomOf(params);
	await refusing(() => room.takeBack());
	return new Response(null, { status: 204 });
};
