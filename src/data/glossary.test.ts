import { describe, expect, it } from 'vitest';
import { readBlogsIn } from '../../scripts/blogs.mjs';
import { readingOrder } from '../lib/layer-tree.ts';
import { prose } from '../lib/markdown.ts';
import { glossary } from './glossary.ts';
import { credentials, intro, pages, plainly, roles, tagline, toolbox } from './profile.ts';
import { stack } from './stack.ts';

/** Each word the glossary explains, and the short forms its entries spell out or name in passing. */
const words = Object.keys(glossary);
const explained = new Set([
	...words,
	...Object.values(glossary).flatMap((text) => shortForms(text)),
]);

/**
 * Short forms no reader looks up: a certificate's own code beside its name, "CI/CD"'s second half,
 * a keyword of a language or a protocol in a code sample's prose, and common English.
 */
const KNOWN = new Set('BSc CKA CKAD CKS KCNA KCSA CD GET PUT POST OK UK US USA'.split(' '));

/** The short forms in `text`: two capitals or more, with digits and a plural "s" allowed. */
function shortForms(text: string): string[] {
	return [...text.matchAll(/(?<![\w-])[A-Z][A-Z0-9]*[A-Z][A-Z0-9]*(?=s?(?![\w]))/g)].map(
		([form]) => form,
	);
}

/** Every text of the site whose words come from its Blogs or its data, by where it is. */
const texts: [where: string, text: string][] = [
	...readBlogsIn().all.map(({ file, source }): [string, string] => [file, prose(source)]),
	...readingOrder(stack).map(({ layer }): [string, string] => [
		`Layer ${layer.id}`,
		[layer.label, layer.sub, ...(layer.details ?? []), ...(layer.tech ?? [])].join('\n'),
	]),
	['tagline', tagline.join('\n')],
	['intro', intro.join('\n')],
	['pages', JSON.stringify(pages)],
	['plainly', Object.values(plainly).join('\n')],
	['roles', roles.flatMap(({ area, summary, points }) => [area, summary, ...points]).join('\n')],
	['toolbox', toolbox.map(({ items }) => items).join('\n')],
	['credentials', credentials.map(({ group }) => group).join('\n')],
];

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
