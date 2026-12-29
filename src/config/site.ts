/** `url` is the Cloudflare Worker’s address until there is a custom domain. */
export const SITE = {
	url: 'https://portfolio.wyaaung.workers.dev',
	locale: 'en-GB',
	ogLocale: 'en_GB',
} as const;

export const absoluteUrl = (path: string): string => new URL(path, SITE.url).toString();

export const GLOSSARY_PATH = '/glossary';

export const SITEMAP_PATH = '/sitemap-index.xml';

export const FONTS = {
	text: { family: 'Mukta', slug: 'mukta', weights: [400, 600] },
	heading: { family: 'Source Serif 4', slug: 'source-serif-4', weights: [400] },
} as const;

export const fontVariable = <Slug extends string>({ slug }: { slug: Slug }) =>
	`--font-${slug}` as const;

export const fontFile = (slug: string, weight: number): string =>
	`@fontsource/${slug}/files/${slug}-latin-${weight}-normal.woff2`;
