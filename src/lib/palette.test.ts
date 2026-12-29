import { describe, expect, it } from 'vitest';
import { palette, paletteCss, type Scheme } from './palette.ts';

/** WCAG 2 relative luminance of a #rrggbb colour. */
const luminance = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
	return (hi + 0.05) / (lo + 0.05);
};

describe('palette', () => {
	const schemes: Scheme[] = ['light', 'dark'];
	const texts = ['ink', 'ink-2', 'ink-3', 'accent'] as const;
	const papers = ['paper', 'paper-2', 'accent-soft'] as const;
	const pairs = schemes.flatMap((scheme) =>
		texts.flatMap((text) => papers.map((paper) => ({ scheme, text, paper }))),
	);

	it.each(pairs)(
		'$text on $paper meets WCAG AAA for text in $scheme',
		({ scheme, text, paper }) => {
			expect(contrast(palette[text][scheme], palette[paper][scheme])).toBeGreaterThanOrEqual(7);
		},
	);

	it('gives the reference contrast for black on white', () => {
		expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
	});

	it('writes every colour, and only those, into the CSS as a light-dark() pair', () => {
		expect(paletteCss).toContain(
			`--paper:light-dark(${palette.paper.light},${palette.paper.dark});`,
		);
		const declared = [...paletteCss.matchAll(/--([\w-]+):light-dark\((#\w+),(#\w+)\)/g)].map(
			([, token, light, dark]) => [token, { light, dark }],
		);
		expect(Object.fromEntries(declared)).toEqual(palette);
		expect(paletteCss.match(/--/g)).toHaveLength(Object.keys(palette).length);
	});

	it('lets light-dark() pick either side unless a theme is chosen', () => {
		expect(paletteCss).toMatch(/^:root\{color-scheme:light dark;[^{}]*\}$/);
	});
});
