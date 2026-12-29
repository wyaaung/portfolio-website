/**
 * What tests share: fixture Blog entries, for tests of the modules that take them, and the reading
 * level of a text. Only tests import this module.
 */
import type { BlogEntry } from './blog.ts';

/**
 * A fixture Blog entry, the test adapter in place of Astro's `blogs` collection: a Blog
 * titled `Title of <id>`, tagged kubernetes, published on 1 June 2026, with `data` over those.
 */
export const blogEntry = (id: string, data: Partial<BlogEntry['data']> = {}): BlogEntry => ({
	id,
	data: {
		title: `Title of ${id}`,
		description: `About ${id}.`,
		published: new Date('2026-06-01'),
		summary: `${id} in short.`,
		tags: ['kubernetes'],
		...data,
	},
});

/** Syllables in a word, near enough: its groups of vowels, less a silent last e. */
const syllables = (word: string) =>
	Math.max(
		1,
		(
			word
				.toLowerCase()
				.replace(/e$/, '')
				.match(/[aeiouy]+/g) ?? []
		).length,
	);

/** The years of school `text` asks for, by Flesch and Kincaid's formula. */
export const grade = (text: string) => {
	const sentences = text.split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
	const words = text.match(/[A-Za-z’'-]+/g) ?? [];
	const sounds = words.reduce((sum, word) => sum + syllables(word), 0);
	return 0.39 * (words.length / sentences) + 11.8 * (sounds / words.length) - 15.59;
};
