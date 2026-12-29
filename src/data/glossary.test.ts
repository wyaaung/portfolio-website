import { describe, expect, it } from 'vitest';
import { readBlogsIn } from '../../scripts/blogs.mjs';
import { prose } from '../lib/markdown.ts';
import { glossary } from './glossary.ts';

const words = Object.keys(glossary);
const explained = new Set([
	...words,
	...Object.values(glossary).flatMap((text) => shortForms(text)),
]);

const KNOWN = new Set('GET PUT POST OK UK US USA'.split(' '));

function shortForms(text: string): string[] {
	return [...text.matchAll(/(?<![\w-])[A-Z][A-Z0-9]*[A-Z][A-Z0-9]*(?=s?(?![\w]))/g)].map(
		([form]) => form,
	);
}

const texts = readBlogsIn().all.map(({ file, source }) => [file, prose(source)] as const);

describe('glossary', () => {
	it('is in the order a reader looks a word up: by letter, whatever its case', () => {
		const collator = new Intl.Collator('en', { sensitivity: 'base' });
		expect(words).toEqual([...words].sort(collator.compare));
	});

	it('explains each word in one or two short sentences', () => {
		for (const [word, meaning] of Object.entries(glossary)) {
			expect(meaning, word).toMatch(/^[A-Z“].*[.”]$/);
			expect(meaning.length, word).toBeLessThanOrEqual(160);
		}
	});

	it.each(texts)('has every short form in %s', (_, text) => {
		const missing = new Set(shortForms(text).filter((form) => !explained.has(form)));
		expect([...missing].filter((form) => !KNOWN.has(form))).toEqual([]);
	});
});
