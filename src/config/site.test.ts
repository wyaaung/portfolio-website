import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { FONTS, fontVariable } from './site.ts';

it('names each typeface’s variable as styles/tokens.css does, or its text would fall back', async () => {
	const tokens = await readFile(new URL('../styles/tokens.css', import.meta.url), 'utf8');
	expect(tokens).toContain(`--font-sans: var(${fontVariable(FONTS.text)});`);
	expect(tokens).toContain(`--font-serif: var(${fontVariable(FONTS.heading)});`);
});
