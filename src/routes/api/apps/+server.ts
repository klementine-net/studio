import { json } from '@sveltejs/kit';
import { NEW_APP } from '#lib/core/app.ts';
import { bodyOf, refusing } from '#lib/server/answer.ts';
import { create } from '#lib/server/room.ts';
import type { RequestHandler } from './$types';

/** A new app, from the window. */
export const POST: RequestHandler = async ({ request }) => {
	const { name } = await bodyOf<{ name?: string }>(request);
	const made = await refusing(() => create({ name: name?.trim() || NEW_APP.name }));
	return json({ id: made.id }, { status: 201 });
};
