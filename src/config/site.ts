/**
 * Site-level values. `url` is a placeholder until the domain is bought; everything reads it from
 * here. Facts about the Author are in data/profile.json. scripts/dist.mjs and scripts/deploy.mjs load
 * it in plain Node, which can load any module that imports nothing from `astro:*`, no `.astro` file
 * and no JSON without an import attribute, and whose imports do the same.
 */
export const SITE = {
	url: 'https://example.com',
	locale: 'en-GB',
	ogLocale: 'en_GB',
} as const;

export const absoluteUrl = (path: string): string => new URL(path, SITE.url).toString();

/** The Blogs' RSS feed, served by src/pages/rss.xml.ts. */
export const RSS_PATH = '/rss.xml';

/** The glossary, which every page's footer links. */
export const GLOSSARY_PATH = '/glossary';

/** The sitemap index that @astrojs/sitemap writes. */
export const SITEMAP_PATH = '/sitemap-index.xml';

/**
 * The site's two typefaces, self-hosted from Fontsource, each in the weights the site uses: Mukta for
 * text and labels, and Source Serif 4 for headings. Mukta's 600 is only for bold words, so only a
 * page that has some preloads it (layouts/Base.astro).
 */
export const FONTS = {
	text: { family: 'Mukta', slug: 'mukta', weights: [400, 600] },
	heading: { family: 'Source Serif 4', slug: 'source-serif-4', weights: [400] },
} as const;

/** The CSS variable a typeface is under, which styles/tokens.css names too: `--font-mukta`. */
export const fontVariable = <Slug extends string>({ slug }: { slug: Slug }) =>
	`--font-${slug}` as const;

/** A weight's Fontsource file, for browsers and for the Cards. */
export const fontFile = (slug: string, weight: number): string =>
	`@fontsource/${slug}/files/${slug}-latin-${weight}-normal.woff2`;
