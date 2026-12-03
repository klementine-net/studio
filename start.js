// The built Studio, for this computer only: `pnpm build`, then `pnpm start`.
import { createServer } from 'node:http';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 5208);

// Studio has to know the address it is seen under, for the links it gives to agents. Nothing lies between it and the
// window, unless somebody put a lock in front of it, which then says so itself.
process.env.PROTOCOL_HEADER ??= 'x-forwarded-proto';
const { handler } = await import('./build/handler.js');

createServer((request, response) => {
	request.headers['x-forwarded-proto'] ??= 'http';
	handler(request, response);
})
	.on('error', (error) => {
		console.error(
			error.code === 'EADDRINUSE'
				? `Something already runs at port ${port}. Another one: PORT=5300 pnpm start`
				: error.message
		);
		process.exit(1);
	})
	.listen(port, host, () => console.log(`Studio runs at http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
