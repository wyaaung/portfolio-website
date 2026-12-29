import { z } from 'astro/zod';
import { text } from './text.ts';

/**
 * The shape of the Author's record, which data/profile.ts holds. TypeScript checks its fields as
 * they are written; the build also checks what a type can't say: no blank words, a description
 * short enough for search engines, and real addresses.
 */
export const profileSchema = z.strictObject({
	/** The Author's name, used across the site. */
	name: text,
	/** Another name the Author goes by, for search engines. */
	alternateName: text,
	/** In title case. On About, and beside the name on Cards. */
	jobTitle: text,
	/** Beside the job title at the top of About, in title case. */
	focus: text,
	/** Under the name on the home page, a line each. Not in the first person. */
	tagline: z.array(text).min(1),
	/** Over the roles on About, and in each page's description. */
	employer: z.strictObject({
		name: text,
		/** The whole time there, as About shows it. */
		period: text,
		/** The employer's site, for search engines. */
		url: z.url(),
	}),
	/**
	 * Under the name on About, a paragraph each, in the first person. Write a link as
	 * [words](/path).
	 */
	intro: z.array(text).min(1),
	/**
	 * About in plain words, shown on the glossary page (WCAG 3.1.5). A test holds it to nine years
	 * of school.
	 */
	plainly: z.strictObject({ about: text }),
	/** The words of About that are not the Author's record. */
	pages: z.strictObject({
		about: z.strictObject({
			/** For search engines and link previews. */
			description: text.max(160),
			headings: z.strictObject({
				experience: text,
				education: text,
				toolbox: text,
				credentials: text,
			}),
			/** Over the certifications. Write a link as [words](https://…). */
			verified: text,
		}),
	}),
	/** The first section of About, newest first. */
	roles: z
		.array(
			z.strictObject({
				area: text,
				/** A year or a range, as shown: "2026 – present". */
				period: text,
				/** A plain fact, with no verb such as "built" or "designed". */
				summary: text,
				/** What the Author did, a line each, under the summary. */
				points: z.array(text).min(1),
			}),
		)
		.min(1),
	/** On About. */
	education: z.strictObject({
		year: text,
		school: text,
		/** Without a full stop: About adds one. */
		degree: text,
		/** The school's site, for search engines. */
		url: z.url(),
	}),
	/** The tools, by area, on About. */
	toolbox: z.array(z.strictObject({ area: text, items: text })).min(1),
	/** The certifications, by issuer, on About. */
	credentials: z.array(z.strictObject({ group: text, items: z.array(text).min(1) })).min(1),
	/** The contact links on About and every other page. */
	contact: z.strictObject({ email: z.email(), github: z.url(), linkedin: z.url() }),
	/** Topics the Author knows, for search engines only (schema.org knowsAbout). */
	knowsAbout: z.array(text).min(1),
});

/** The Author's record. */
export type Profile = z.infer<typeof profileSchema>;

/** Checks the Author's record, or throws with the path to each bad entry. */
export function parseProfile(input: unknown): Profile {
	const result = profileSchema.safeParse(input);
	if (!result.success)
		throw new Error(`data/profile.ts is invalid:\n${z.prettifyError(result.error)}`);
	return result.data;
}
