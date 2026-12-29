/**
 * The Author module: facts about the person the site belongs to, each written once. Code that
 * builds a string about the Author (a meta description, a Card, structured data) reads them from
 * here; prose written by hand stays as written. Contact links carry the one rel="me" rule: a link
 * to one of the Author's own profiles has it wherever it appears, and those same profiles are the
 * Person's sameAs in structured data. The facts themselves are in profile.json, read through
 * profile.ts. Site-level values (url, locale) are in config/site.ts.
 */
import { profile } from './profile.ts';

interface ContactLink {
	/** Its short name: "GitHub". */
	label: string;
	/** Spelled out: the address, or the profile's URL without its scheme and "www.". */
	text: string;
	/** Spread onto the <a>, so no page chooses rel: rel="me" on the Author's own profiles only. */
	attrs: { href: string; rel?: 'me' };
}

const { email, github, linkedin } = profile.contact;

/** One of the Author's own profiles on another site. */
const ownProfile = (label: string, href: string): ContactLink => ({
	label,
	text: href.replace(/^https?:\/\/(?:www\.)?/, ''),
	attrs: { href, rel: 'me' },
});

/** Ways to reach the Author, by name. */
export const contact = {
	email: { label: 'Email', text: email, attrs: { href: `mailto:${email}` } },
	github: ownProfile('GitHub', github),
	linkedin: ownProfile('LinkedIn', linkedin),
} as const satisfies Record<string, ContactLink>;

/** The same links in their usual order: email first, then profiles. */
export const contactLinks: readonly ContactLink[] = Object.values(contact);

/** The Author's own profiles: exactly the links that carry rel="me". */
export const sameAs: readonly string[] = contactLinks
	.filter(({ attrs }) => attrs.rel === 'me')
	.map(({ attrs }) => attrs.href);

/** Who the Author is. */
const { name, alternateName, jobTitle, focus, employer, education, knowsAbout } = profile;
export const author = { name, alternateName, jobTitle, focus, employer, education, knowsAbout };
