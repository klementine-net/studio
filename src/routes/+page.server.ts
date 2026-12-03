import { agents } from '#lib/server/agents.ts';
import { greeting } from '#lib/ui/greeting.ts';
import { apps } from '#lib/server/room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	// the server is this computer, so its clock is the person's
	greeting: greeting(new Date()),
	apps: apps(),
	removed: apps('removed').map(({ id, name }) => ({ id, name })),
	agents: Object.entries(agents())
		.map(([name, at]) => ({ name, at }))
		.sort((a, b) => b.at.localeCompare(a.at))
});
