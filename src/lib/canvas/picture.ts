/*
 * A picture of a screen, as it stands in this window: for the agent, which has to see what it made, and
 * for a file. The screen's own elements inside an SVG, with the styles and fonts the page has, so
 * nothing is drawn a second time.
 */

const data = async (url: string) => {
	const blob = await (await fetch(url)).blob();
	return new Promise<string>((done) => {
		const reader = new FileReader();
		reader.onload = () => done(reader.result as string);
		reader.readAsDataURL(blob);
	});
};

const fonts = new Map<string, Promise<string>>();

// Every rule of the page; a font face only for the families the screen uses, with the file in it.
async function styles(families: string[]): Promise<string> {
	const rules: (string | Promise<string>)[] = [];
	for (const sheet of document.styleSheets)
		for (const rule of sheet.cssRules) {
			if (!(rule instanceof CSSFontFaceRule)) {
				rules.push(rule.cssText);
				continue;
			}
			const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
			// the letters of the languages Studio is used in
			const latin =
				(rule.style.getPropertyValue('unicode-range') || 'U+0-FF')
					.toUpperCase()
					.includes('U+0-FF') ||
				rule.style.getPropertyValue('unicode-range').toUpperCase().includes('U+0000-00FF');
			if (!families.includes(family) || !latin) continue;
			const url = /url\(["']?([^"')]+)/.exec(rule.style.getPropertyValue('src'))?.[1];
			if (!url) continue;
			const from = new URL(url, sheet.href ?? location.href).href;
			const file = fonts.get(from) ?? data(from);
			fonts.set(from, file);
			rules.push(
				file.then(
					(inside) =>
						`@font-face{font-family:"${family}";src:url(${inside});font-weight:100 900;font-style:${rule.style.getPropertyValue('font-style') || 'normal'}}`
				)
			);
		}
	return (await Promise.all(rules)).join('\n');
}

/** `screen` (a `.screen` element) as a PNG, as large as it is drawn for. */
export async function pictureOf(
	screen: HTMLElement,
	w: number,
	h: number,
	scale = 1
): Promise<Blob> {
	const copy = screen.cloneNode(true) as HTMLElement;
	copy.removeAttribute('inert');
	// what is written in a field is not in its markup
	const fields = screen.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
	copy
		.querySelectorAll('input, textarea')
		.forEach((field, i) =>
			field instanceof HTMLTextAreaElement
				? (field.textContent = fields[i].value)
				: field.setAttribute('value', fields[i].value)
		);
	const families = ['--words', '--heads'].map((name) =>
		screen.style.getPropertyValue(name).split(',')[0].replace(/["']/g, '').trim()
	);
	const css = (await styles(families)).replace(/<\/style/g, '<\\/style');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style><![CDATA[${css}]]></style>${new XMLSerializer().serializeToString(copy)}</div></foreignObject></svg>`;
	const image = new Image();
	image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	await image.decode();
	// a font inside a picture is there a moment after the picture is
	await new Promise((done) => setTimeout(done, 60));
	const canvas = document.createElement('canvas');
	[canvas.width, canvas.height] = [w * scale, h * scale];
	const pen = canvas.getContext('2d')!;
	pen.scale(scale, scale);
	pen.drawImage(image, 0, 0, w, h);
	return new Promise((done, fail) =>
		canvas.toBlob(
			(blob) => (blob ? done(blob) : fail(new Error('No picture came out.'))),
			'image/png'
		)
	);
}
