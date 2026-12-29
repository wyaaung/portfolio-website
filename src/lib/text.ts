import { z } from 'astro/zod';

/**
 * Words the site shows, as front matter, stack.json, profile.json or a Diagram gives them: trimmed, and never
 * blank. Every schema takes its words through this, so a field left empty fails the build.
 */
export const text = z.string().trim().min(1);

/** `source` cut at its links, each written `[words](address)`, for a page to draw as <a>. */
export function linkParts(source: string): { text: string; href?: string }[] {
	return source
		.split(/(\[[^\]]+\]\([^)\s]+\))/)
		.filter((part) => part !== '')
		.map((part) => {
			const [, words, href] = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? [];
			return words && href ? { text: words, href } : { text: part };
		});
}
