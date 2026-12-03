/** When something was, as it is said: “just now”, “5 minutes ago”, “3 December”. */
export function ago(at: string, now: number): string {
	const minutes = Math.round((now - +new Date(at)) / 60_000);
	if (minutes < 1) return 'just now';
	const said = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
	if (minutes < 60) return said.format(-minutes, 'minute');
	if (minutes < 24 * 60) return said.format(-Math.round(minutes / 60), 'hour');
	if (minutes < 7 * 24 * 60) return said.format(-Math.round(minutes / 60 / 24), 'day');
	return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' }).format(new Date(at));
}
