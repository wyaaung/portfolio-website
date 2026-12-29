import { describe, expect, it } from 'vitest';
import { linkParts } from './text.ts';

describe('linkParts', () => {
	it('cuts a text at its links and keeps the spaces around them', () => {
		expect(linkParts('The [blogs](/blogs) show how.')).toEqual([
			{ text: 'The ' },
			{ text: 'blogs', href: '/blogs' },
			{ text: ' show how.' },
		]);
	});

	it('leaves a text with no link whole', () => {
		expect(linkParts('Plain [words] (here).')).toEqual([{ text: 'Plain [words] (here).' }]);
	});
});
