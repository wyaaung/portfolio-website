import { describe, expect, it } from 'vitest';
import { contact, contactLinks, sameAs } from './author.ts';

describe('contact links', () => {
	it('puts rel="me" on the Author’s own profiles and nowhere else', () => {
		expect(contact.github.attrs.rel).toBe('me');
		expect(contact.linkedin.attrs.rel).toBe('me');
		expect(contact.email.attrs).not.toHaveProperty('rel');
	});

	it('names exactly the rel="me" profiles as the Person’s sameAs', () => {
		expect(sameAs).toEqual(['https://github.com/wyaaung', 'https://www.linkedin.com/in/wyaaung16']);
		for (const { attrs } of contactLinks) {
			expect(sameAs.includes(attrs.href), attrs.href).toBe(attrs.rel === 'me');
		}
	});
});
