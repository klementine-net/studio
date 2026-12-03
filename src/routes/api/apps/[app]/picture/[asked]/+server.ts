import { roomOf } from '#lib/server/answer.ts';
import type { RequestHandler } from './$types';

/** The picture a window was asked for. */
export const POST: RequestHandler = async ({ params, request }) => {
	roomOf(params).took(params.asked, Buffer.from(await request.arrayBuffer()).toString('base64'));
	return new Response(null, { status: 204 });
};
