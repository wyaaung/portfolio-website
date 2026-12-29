import sharp from 'sharp';

export async function pngOf(svg: string, width: number): Promise<Uint8Array<ArrayBuffer>> {
	const source = Buffer.from(svg);
	// Draws the SVG at its final size, not enlarged from a small one.
	const { width: own } = await sharp(source).metadata();
	const drawn = sharp(source, { density: (72 * width) / own }).resize({ width });
	return new Uint8Array(await drawn.png({ palette: true }).toBuffer());
}
