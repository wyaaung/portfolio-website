// @ts-check

import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	// The public address. Canonical links, robots.txt and sitemap.xml all use it.
	site: 'https://wyaaung.vercel.app',

	// Keeps URLs without a trailing slash, such as /about.
	trailingSlash: 'never',
	build: {
		format: 'file',
	},

	prefetch: {
		prefetchAll: true,
	},

	markdown: {
		// Colours are in src/css/prism.css.
		syntaxHighlight: 'prism',
		// Keeps quotes in posts straight, as they were written.
		processor: satteri({ features: { smartPunctuation: false } }),
	},

	vite: {
		plugins: [tailwindcss()],
	},

	integrations: [mdx()],
});
