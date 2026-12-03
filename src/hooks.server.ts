import { json } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';

/*
 * Studio is a program on your own computer: it answers this computer and nobody else. A page on
 * the web can point a name of its own at 127.0.0.1, so the name the request came to is looked at;
 * and it can send something here unseen, so a request that says it comes from another page is not
 * taken. An agent or a script says nothing about where it comes from.
 */
const HOME = new Set([
	'localhost',
	'127.0.0.1',
	'[::1]',
	...(process.env.STUDIO_HOSTS?.split(',') ?? [])
]);

export const handle: Handle = ({ event, resolve }) => {
	const refuse = (code: string, message: string, status: number) =>
		json({ code, message }, { status });
	if (!HOME.has(event.url.hostname))
		return refuse('host_unknown', 'Studio only answers this computer.', 421);
	const from = event.request.headers.get('origin');
	if (from && URL.parse(from)?.host !== event.url.host)
		return refuse('origin_unknown', 'Studio only listens to its own windows.', 403);
	return resolve(event);
};
