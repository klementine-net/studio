/** How Studio itself looks on this device: as the device, light or dark. The app on the table has its own look. */
type Theme = 'light' | 'dark';

class Appearance {
	#set = $state<Theme>();
	#device = $state<Theme>('light');

	/** Reads what was chosen; called once by the layout. */
	begin(): () => void {
		const device = matchMedia('(prefers-color-scheme: dark)');
		const follow = () => (this.#device = device.matches ? 'dark' : 'light');
		follow();
		try {
			const kept = localStorage.getItem('studio.theme');
			if (kept === 'light' || kept === 'dark') this.#set = kept;
		} catch {
			// a private window keeps nothing
		}
		device.addEventListener('change', follow);
		return () => device.removeEventListener('change', follow);
	}

	get theme(): Theme {
		return this.#set ?? this.#device;
	}

	/** The theme that was chosen against the device's, for the page's root. */
	get chosen() {
		return this.#set;
	}

	toggle() {
		const next = this.theme === 'dark' ? 'light' : 'dark';
		this.#set = next === this.#device ? undefined : next;
		try {
			if (this.#set) localStorage.setItem('studio.theme', this.#set);
			else localStorage.removeItem('studio.theme');
		} catch {
			// it holds until the window is closed
		}
	}
}
export const appearance = new Appearance();
