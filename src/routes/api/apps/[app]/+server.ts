import { error } from '@sveltejs/kit';
import { putBack, remove } from '#lib/server/room.ts';
import type { RequestHandler } from './$types';

const missing = () => error(404, 'There is no such app.', { code: 'app_not_found' });

/** Takes the app away. Its file waits in the folder for removed ones. */
export const DELETE: RequestHandler = ({ params }) => {
	if (!remove(params.app)) missing();
	return new Response(null, { status: 204 });
};

/** Puts a removed app back as it was. */
export const POST: RequestHandler = ({ params }) => {
	if (!putBack(params.app)) missing();
	return new Response(null, { status: 204 });
};
