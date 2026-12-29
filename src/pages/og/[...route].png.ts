import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { APIRoute, GetStaticPaths } from 'astro';
import satori from 'satori';
import { FONTS, fontFile } from '../../config/site.ts';
import { getBlogs } from '../../lib/content.ts';
import { CARD_SIZE, type Card, cards } from '../../lib/page-meta.ts';
import { palette } from '../../lib/palette.ts';
import { pngOf } from '../../lib/png.ts';

/**
 * Cards, rendered at build time. Which Cards exist, and their text, come from
 * page-meta.ts; the colours come from the palette.
 */

export const getStaticPaths = (async () =>
	cards(await getBlogs()).map(({ route, card }) => ({
		params: { route },
		props: card,
	}))) satisfies GetStaticPaths;

const require = createRequire(import.meta.url);
const WEIGHT = 400 as const;
const fonts = Promise.all(
	Object.values(FONTS).map(async ({ family, slug }) => ({
		name: family,
		data: await readFile(require.resolve(fontFile(slug, WEIGHT))),
		weight: WEIGHT as typeof WEIGHT,
		style: 'normal' as const,
	})),
);

const { width, height } = CARD_SIZE;
// Satori sizes boxes as content-box: the content plus this padding fills the Card exactly.
const PADDING = { x: 100, y: 72 };

// A Card is an image, so it can't follow the reader's theme: it always uses the light scheme.
const PAPER = palette.paper.light;
const INK = palette.ink.light;
const INK_3 = palette['ink-3'].light;

const node = (type: string, style: Record<string, unknown>, children?: unknown) => ({
	type,
	props: { style, children },
});

export const GET: APIRoute = async ({ props }) => {
	const { title, byline } = props as Card;
	const titleSize = title.length > 70 ? 62 : title.length > 40 ? 72 : 92;

	const svg = await satori(
		node(
			'div',
			{
				width: width - 2 * PADDING.x,
				height: height - 2 * PADDING.y,
				display: 'flex',
				flexDirection: 'column',
				alignItems: 'center',
				justifyContent: 'center',
				padding: `${PADDING.y}px ${PADDING.x}px`,
				background: PAPER,
				color: INK,
				textAlign: 'center',
			},
			[
				node(
					'div',
					{
						fontFamily: FONTS.heading.family,
						fontSize: titleSize,
						lineHeight: 1.18,
						letterSpacing: -0.5,
						// Keeps a last word from standing alone.
						textWrap: 'balance',
					},
					title,
				),
				node(
					'div',
					{ marginTop: 44, fontFamily: FONTS.text.family, fontSize: 32, color: INK_3 },
					byline,
				),
			],
		) as Parameters<typeof satori>[0],
		{
			width,
			height,
			fonts: await fonts,
			// Satori asks for a font for each character ours lack, and draws an empty box without one.
			loadAdditionalAsset: async (_code, segment) => {
				throw new Error(`The Card "${title}" needs "${segment}", which its font doesn't have.`);
			},
		},
	);

	return new Response(await pngOf(svg, width), { headers: { 'Content-Type': 'image/png' } });
};
