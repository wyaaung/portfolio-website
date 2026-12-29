// @ts-check

import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import { FONTS, fontFile, fontVariable, SITE } from './src/config/site.ts';
import { inkTheme } from './src/lib/shiki-ink-theme.ts';

/**
 * A typeface's weight, from its Fontsource package in node_modules.
 * @param {string} slug
 * @param {number} weight
 */
const variant = (slug, weight) => ({
	weight,
	style: /** @type {const} */ ('normal'),
	src: /** @type {[string]} */ ([fontFile(slug, weight)]),
});

export default defineConfig({
	site: SITE.url,

	trailingSlash: 'never',
	build: {
		format: 'file',
	},

	// Each page's <Font> (src/layouts/Base.astro) looks its typeface up here.
	fonts: [
		{
			provider: fontProviders.local(),
			name: FONTS.text.family,
			cssVariable: fontVariable(FONTS.text),
			fallbacks: ['sans-serif'],
			options: {
				variants: [variant(FONTS.text.slug, 400), variant(FONTS.text.slug, 600)],
			},
		},
		{
			provider: fontProviders.local(),
			name: FONTS.heading.family,
			cssVariable: fontVariable(FONTS.heading),
			fallbacks: ['serif'],
			options: { variants: [variant(FONTS.heading.slug, 400)] },
		},
	],

	prefetch: {
		prefetchAll: true,
	},

	markdown: {
		shikiConfig: { theme: inkTheme },
		processor: satteri({ features: { smartPunctuation: false } }),
	},

	vite: {
		plugins: [tailwindcss()],
	},

	integrations: [mdx(), sitemap()],
});
