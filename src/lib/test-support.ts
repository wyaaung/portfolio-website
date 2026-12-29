import type { BlogEntry } from './blog.ts';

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

/** Years of school the text asks for (Flesch–Kincaid). */
export const grade = (text: string) => {
	const sentences = text.split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
	const words = text.match(/[A-Za-z’'-]+/g) ?? [];
	const sounds = words.reduce((sum, word) => sum + syllables(word), 0);
	return 0.39 * (words.length / sentences) + 11.8 * (sounds / words.length) - 15.59;
};
