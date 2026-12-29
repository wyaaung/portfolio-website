import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { FONTS, fontVariable } from './site.ts';

it('names each typeface’s variable as styles/global.css does, or its text would fall back', async () => {
	const css = await readFile(new URL('../styles/global.css', import.meta.url), 'utf8');
	expect(css).toContain(`--font-sans: var(${fontVariable(FONTS.text)});`);
	expect(css).toContain(`--font-serif: var(${fontVariable(FONTS.heading)});`);
});
