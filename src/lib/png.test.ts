import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { lightFaviconSvg } from './favicon.ts';
import { pngOf } from './png.ts';

describe('pngOf', () => {
	it('draws an SVG at the width asked for, in its own proportions', async () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 21"></svg>';
		const { format, width, height } = await sharp(await pngOf(svg, 1200)).metadata();
		expect({ format, width, height }).toEqual({ format: 'png', width: 1200, height: 630 });
	});

	it('draws it at that size, rather than enlarging a small picture of it', async () => {
		// Black on the left and white on the right of an edge that falls between two pixels.
		const svg =
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><path fill="#fff" d="M0 0h4v4H0z"/><path d="M0 0h2v4H0z"/></svg>';
		const { data } = await sharp(await pngOf(svg, 400))
			.greyscale()
			.raw()
			.toBuffer({ resolveWithObject: true });
		const row = [...data.subarray(0, 400)];
		expect(row.filter((value) => value !== 0 && value !== 255)).toEqual([]);
	});

	it('keeps what an SVG leaves clear', async () => {
		const { channels, hasAlpha } = await sharp(await pngOf(lightFaviconSvg, 32)).metadata();
		expect({ channels, hasAlpha }).toEqual({ channels: 4, hasAlpha: true });
	});
});
