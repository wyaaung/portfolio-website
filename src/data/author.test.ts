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

	it('spells a profile out without its scheme or "www.", and email as the address', () => {
		expect(contact.github.text).toBe('github.com/wyaaung');
		expect(contact.linkedin.text).toBe('linkedin.com/in/wyaaung16');
		expect(contact.email.attrs.href).toBe(`mailto:${contact.email.text}`);
	});
});
