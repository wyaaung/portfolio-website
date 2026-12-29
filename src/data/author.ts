import { profile } from './profile.ts';

interface ContactLink {
	label: string;
	attrs: { href: string; rel?: 'me' };
}

const { email, github, linkedin } = profile.contact;

const ownProfile = (label: string, href: string): ContactLink => ({
	label,
	attrs: { href, rel: 'me' },
});

export const contact = {
	email: { label: 'Email', attrs: { href: `mailto:${email}` } },
	github: ownProfile('GitHub', github),
	linkedin: ownProfile('LinkedIn', linkedin),
} as const satisfies Record<string, ContactLink>;

export const contactLinks: readonly ContactLink[] = Object.values(contact);

export const sameAs: readonly string[] = contactLinks
	.filter(({ attrs }) => attrs.rel === 'me')
	.map(({ attrs }) => attrs.href);

const { name, alternateName, jobTitle, focus, education, knowsAbout } = profile;
export const author = { name, alternateName, jobTitle, focus, education, knowsAbout };
