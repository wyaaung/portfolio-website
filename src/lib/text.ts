import { z } from 'astro/zod';

export const text = z.string().trim().min(1);

/** Splits out links written as [words](address). */
export function linkParts(source: string): { text: string; href?: string }[] {
	return source
		.split(/(\[[^\]]+\]\([^)\s]+\))/)
		.filter((part) => part !== '')
		.map((part) => {
			const [, words, href] = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? [];
			return words && href ? { text: words, href } : { text: part };
		});
}
