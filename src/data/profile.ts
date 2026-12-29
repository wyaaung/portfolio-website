/**
 * The Author's record, for /about and /cv, read from profile.json: edit that file to change what
 * they say. Dates come from repository history. A mistake in the file fails the build with the
 * path to the bad entry. author.ts takes who the Author is and the contact details from here.
 */
import { z } from 'astro/zod';
import { text } from '../lib/text.ts';
import file from './profile.json' with { type: 'json' };

const period = text.describe('A year or a range, as shown: "2026 – present".');

/** What a page about the Author says of itself: for search engines, and over its sections. */
const page = {
	description: text.max(160).describe('For search engines and link previews.'),
	headings: z
		.object({ experience: text, education: text, toolbox: text, credentials: text })
		.strict(),
};

/** The shape of profile.json; profile.schema.json is generated from it for editors. */
export const profileFileSchema = z
	.object({
		$schema: z.string().optional(),
		name: text.describe('The Author’s name, used across the site.'),
		alternateName: text.describe('Another name the Author goes by, for search engines.'),
		jobTitle: text.describe('In title case. On the CV, and beside the name on Cards.'),
		focus: text.describe('Beside the job title at the top of the CV, in title case.'),
		tagline: z
			.array(text)
			.min(1)
			.describe('Under the name on the home page, a line each. Not in the first person.'),
		employer: z
			.object({
				name: text,
				period: text.describe('The whole time there, as the CV shows it.'),
				url: z.url().describe('The employer’s site, for search engines.'),
			})
			.strict()
			.describe('Over the roles on the CV, and in each page’s description.'),
		intro: z
			.array(text)
			.min(1)
			.describe(
				'Under the name on About, a paragraph each, in the first person. Write a link as [words](/path).',
			),
		plainly: z
			.object({ about: text, cv: text })
			.strict()
			.describe(
				'About and the CV in plain words, shown on the glossary page (WCAG 3.1.5). A test holds each to nine years of school.',
			),
		pages: z
			.object({
				about: z.object(page).strict(),
				cv: z
					.object({
						...page,
						savePdf: text.describe('Under the contact links, on screen only.'),
						verified: text.describe('Over the certifications. Write a link as [words](https://…).'),
					})
					.strict(),
			})
			.strict()
			.describe('The words of About and the CV that are not the Author’s record.'),
		roles: z
			.array(
				z
					.object({
						area: text,
						period,
						summary: text.describe('A plain fact, with no verb such as "built" or "designed".'),
						points: z.array(text).min(1).describe('Shown on the CV only: what the Author did.'),
					})
					.strict(),
			)
			.min(1)
			.describe('The first section of About and the CV, newest first.'),
		education: z
			.object({
				year: text,
				school: text,
				degree: text.describe('Without a full stop: About adds one.'),
				url: z.url().describe('The school’s site, for search engines.'),
			})
			.strict()
			.describe('On About and the CV.'),
		toolbox: z
			.array(z.object({ area: text, items: text }).strict())
			.min(1)
			.describe('The tools, by area, on About and the CV.'),
		credentials: z
			.array(z.object({ group: text, items: z.array(text).min(1) }).strict())
			.min(1)
			.describe('The certifications, by issuer, on About and the CV.'),
		contact: z
			.object({ email: z.email(), github: z.url(), linkedin: z.url() })
			.strict()
			.describe('The contact links on About, the CV and every other page.'),
		knowsAbout: z
			.array(text)
			.min(1)
			.describe('Topics the Author knows, for search engines only (schema.org knowsAbout).'),
	})
	.strict();

/** Validates profile.json's contents. */
export function parseProfile(input: unknown) {
	const result = profileFileSchema.safeParse(input);
	if (!result.success)
		throw new Error(`profile.json is invalid:\n${z.prettifyError(result.error)}`);
	return result.data;
}

export const profile = parseProfile(file);

export const { tagline, intro, plainly, pages, roles, toolbox, credentials } = profile;
