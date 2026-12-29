import { z } from 'astro/zod';
import { text } from './text.ts';

export const profileSchema = z.strictObject({
	name: text,
	alternateName: text,
	jobTitle: text,
	focus: text,
	tagline: z.array(text).min(1),
	/** First person. Write a link as [words](/path). */
	intro: z.array(text).min(1),
	plainly: z.strictObject({ about: text }),
	pages: z.strictObject({
		about: z.strictObject({
			description: text.max(160),
			headings: z.strictObject({
				education: text,
				toolbox: text,
				credentials: text,
			}),
			/** Write a link as [words](https://…). */
			verified: text,
		}),
	}),
	education: z.strictObject({
		year: text,
		school: text,
		/** Without a full stop. */
		degree: text,
		url: z.url(),
	}),
	toolbox: z.array(z.strictObject({ area: text, items: text })).min(1),
	credentials: z.array(z.strictObject({ group: text, items: z.array(text).min(1) })).min(1),
	contact: z.strictObject({ email: z.email(), github: z.url(), linkedin: z.url() }),
	/** For search engines only. */
	knowsAbout: z.array(text).min(1),
});

export type Profile = z.infer<typeof profileSchema>;

export function parseProfile(input: unknown): Profile {
	const result = profileSchema.safeParse(input);
	if (!result.success)
		throw new Error(`data/profile.ts is invalid:\n${z.prettifyError(result.error)}`);
	return result.data;
}
