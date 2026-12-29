// @ts-check

import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import { FONTS, fontFile, fontVariable, SITE } from './src/config/site.ts';
import { finishCsp } from './src/lib/csp.ts';
import { inkTheme } from './src/lib/shiki-ink-theme.ts';

/**
 * @param {string} slug
 * @param {number} weight
 */
const variant = (slug, weight) => ({
	weight,
	style: /** @type {const} */ ('normal'),
	src: /** @type {[string]} */ ([fontFile(slug, weight)]),
});

/** @type {import('astro').AstroIntegration} */
const csp = {
	name: 'finish-csp',
	hooks: {
		'astro:build:done': ({ dir }) => {
			for (const path of globSync('**/*.html', { cwd: dir })) {
				const file = new URL(path, dir);
				writeFileSync(file, finishCsp(readFileSync(file, 'utf8')));
			}
		},
	},
};

export default defineConfig({
	site: SITE.url,

	trailingSlash: 'never',
	build: {
		format: 'file',
	},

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

	security: {
		csp: {
			directives: [
				"default-src 'self'",
				"base-uri 'none'",
				"form-action 'none'",
				"object-src 'none'",
			],
			// Code blocks colour their words with style attributes.
			styleDirective: { resources: [{ resource: "'unsafe-inline'", kind: 'attribute' }] },
		},
	},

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

	integrations: [mdx(), sitemap(), csp],
});
