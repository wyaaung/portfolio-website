import sharp from 'sharp';

/**
 * `svg` drawn as a PNG `width` px wide, for the Cards and /favicon.ico. Neither has text left to set:
 * Satori writes a Card's text as paths.
 */
export async function pngOf(svg: string, width: number): Promise<Uint8Array<ArrayBuffer>> {
	const source = Buffer.from(svg);
	// At 72 dots per inch an SVG is drawn at its own size, and only then resized.
	const { width: own } = await sharp(source).metadata();
	const drawn = sharp(source, { density: (72 * width) / own }).resize({ width });
	// With few colours a palette holds them all but exactly, in about a third of the bytes.
	return new Uint8Array(await drawn.png({ palette: true }).toBuffer());
}
