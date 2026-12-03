/** The time, every half a minute: for everything that says how long ago it was. */
class Clock {
	now = $state(Date.now());
	constructor() {
		if (typeof window !== 'undefined') setInterval(() => (this.now = Date.now()), 30_000);
	}
}
export const clock = new Clock();
