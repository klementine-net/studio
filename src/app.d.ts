declare global {
	namespace App {
		interface Error {
			message: string;
			/** A refusal's stable code; the page branches on it, never on the words. */
			code?: string;
		}
	}
}

export {};
