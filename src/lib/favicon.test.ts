import { describe, expect, it } from 'vitest';
import { faviconSvg, ico, lightFaviconSvg } from './favicon.ts';
import { palette } from './palette.ts';

const used = ['paper', 'ink', 'accent', 'accent-soft'] as const;

describe('faviconSvg', () => {
	const [light, dark] = faviconSvg.split('@media (prefers-color-scheme:dark)') as [string, string];

	it.each(used)('uses %s in each scheme', (token) => {
		expect(light).toContain(palette[token].light);
		expect(dark).toContain(palette[token].dark);
	});

	it('writes no colour that is not in the palette', () => {
		const allowed = new Set(used.flatMap((token) => [palette[token].light, palette[token].dark]));
		for (const hex of faviconSvg.match(/#[0-9a-f]{3,8}\b/gi) ?? []) expect(allowed).toContain(hex);
	});
});

describe('lightFaviconSvg', () => {
	it('is the same drawing in the light colours only', () => {
		const light = new Set(used.map((token) => palette[token].light));
		expect(new Set(lightFaviconSvg.match(/#[0-9a-f]{3,8}\b/gi))).toEqual(light);
		expect(lightFaviconSvg).not.toContain('@media');
		expect(lightFaviconSvg.replace(/<style>.*<\/style>/, '')).toBe(
			faviconSvg.replace(/<style>.*<\/style>/, ''),
		);
	});
});

describe('ico', () => {
	const read = (file: Uint8Array) => {
		const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
		const count = view.getUint16(4, true);
		return {
			reserved: view.getUint16(0, true),
			type: view.getUint16(2, true),
			images: Array.from({ length: count }, (_, index) => {
				const at = 6 + 16 * index;
				const length = view.getUint32(at + 8, true);
				const offset = view.getUint32(at + 12, true);
				return {
					width: view.getUint8(at),
					height: view.getUint8(at + 1),
					planes: view.getUint16(at + 4, true),
					bits: view.getUint16(at + 6, true),
					data: [...file.subarray(offset, offset + length)],
				};
			}),
		};
	};

	it('writes an icon header and one entry pointing at its PNG', () => {
		const file = ico(Uint8Array.of(1, 2, 3), 32);
		expect(file.length).toBe(6 + 16 + 3);
		expect(read(file)).toEqual({
			reserved: 0,
			type: 1,
			images: [{ width: 32, height: 32, planes: 1, bits: 32, data: [1, 2, 3] }],
		});
	});
});
