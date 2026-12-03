import { error, isHttpError } from '@sveltejs/kit';
import { Refused } from '../core/studio.ts';
import { room, type Room } from './room.ts';

/** The app a request is about. */
export function roomOf(params: { app: string }): Room {
	return room(params.app) ?? error(404, 'There is no such app.', { code: 'app_not_found' });
}

/** What `run` gives; a refusal becomes a 422 with its own code next to the words. */
export async function refusing<T>(run: () => T | Promise<T>): Promise<T> {
	try {
		return await run();
	} catch (e) {
		if (e instanceof Refused) error(422, e.message, { code: e.code });
		if (isHttpError(e)) throw e;
		console.error(e);
		error(500, 'Something went wrong in Studio. What you made is safe.', { code: 'studio_failed' });
	}
}

/** The request's JSON, or a refusal. */
export const bodyOf = async <T>(request: Request): Promise<T> => {
	const body: unknown = await request.json().catch(() => undefined);
	if (typeof body !== 'object' || body === null)
		error(400, 'The request has no JSON object in it.', { code: 'body_invalid' });
	return body as T;
};
