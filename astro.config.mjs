// @ts-check

import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
	site: 'https://wyaaung.vercel.app',

	trailingSlash: 'never',
	build: {
		format: 'file',
	},

	prefetch: {
		prefetchAll: true,
	},

	markdown: {
		syntaxHighlight: 'prism',
		processor: satteri({ features: { smartPunctuation: false } }),
	},

	vite: {
		plugins: [tailwindcss()],
	},

	integrations: [mdx()],
});
