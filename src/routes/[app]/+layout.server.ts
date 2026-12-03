import { error } from '@sveltejs/kit';
import { agents } from '#lib/server/agents.ts';
import { room } from '#lib/server/room.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ params }) => {
	const open = room(params.app) ?? error(404, 'There is no such app.', { code: 'app_not_found' });
	return {
		id: open.id,
		file: open.file(),
		version: open.version,
		connected: Object.keys(agents()).length > 0
	};
};
