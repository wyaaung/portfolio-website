import { z } from 'astro/zod';
import { SITE } from '../config/site.ts';
import { TAG_SLUGS, TAGS, type Tag } from '../config/tags.ts';
import { mainDiagramSchema } from './diagram.ts';
import { withoutCodeBlocks } from './markdown.ts';
import { TAGS_PATH } from './paths.ts';
import { text } from './text.ts';

/**
 * The Blog module: `blogSchema`, the front matter every Blog must have, and `readBlogs`, which takes
 * Blog entries from Astro's collection, from the files or from a test and returns the Blogs, whose
 * lists already obey every rule: newest first, and a page only for a Tag with a Blog. No `astro:*`
 * import, so it runs in plain Node.
 */

// YAML reads an unquoted `2026-12-05` as a Date. Any other kind of value is refused, not guessed at:
// coercing would turn an empty one into 1 January 1970 and `05/12/2026` into 12 May. YAML has already
// made a real day of `2026-02-31`, so scripts/blogs.mjs refuses that, from what was typed.
const date = z.date({ error: 'Write the date as YYYY-MM-DD, unquoted.' });

/** A Blog's front matter. A Blog may keep its main Diagram in it. */
export const blogSchema = z
	.object({
		/** Its Card, which sets it in at most five lines, has room for this many. */
		title: text.max(120),
		/** For search results and shared links, in the Blog's own technical words. */
		description: text.max(160),
		/**
		 * What the Blog is about in plain words, for a reader who isn't an engineer (WCAG 3.1.5): shown
		 * under its title in every list, so it is kept to a few lines.
		 */
		summary: text.max(200),
		published: date,
		updated: date.optional(),
		tags: z
			.array(z.enum(TAG_SLUGS))
			.min(1)
			.max(4)
			.superRefine((tags, ctx) => {
				for (const tag of new Set(tags.filter((tag, i) => tags.indexOf(tag) !== i))) {
					ctx.addIssue({ code: 'custom', message: `The Tag "${tag}" is given twice.` });
				}
			}),
		/** Refused, not ignored: whoever writes it expects it to hide the Blog, and nothing does. */
		draft: z
			.never({ error: 'Every Blog is in every build: leave `draft` out, or keep the file out.' })
			.optional(),
		/** Refused, not ignored: a Blog is at /blogs/<file name> (ADR 0004), whatever `slug` says. */
		slug: z
			.never({
				error: 'A Blog is served at /blogs/<file name>: rename the file, and leave `slug` out.',
			})
			.optional(),
		/**
		 * Minutes to read it, only for a Blog whose words come from data, as the Stack's do: its body
		 * doesn't show them to be counted. stack.test.ts holds the Stack's to its words.
		 */
		minutes: z.number().int().positive().optional(),
		/** The Blog's main Diagram, kept once: the body draws it from `frontmatter.diagram`. */
		diagram: mainDiagramSchema.optional(),
	})
	.refine((blog) => blog.updated === undefined || blog.updated >= blog.published, {
		error: '`updated` is before `published`.',
		path: ['updated'],
	});

/** A Blog's front matter, as blogSchema returns it. */
export type BlogData = z.output<typeof blogSchema>;

/**
 * A Blog entry: the fields of its front matter that this module, the page metadata (page-meta.ts)
 * and the feed (rss.xml.ts) read, as blogSchema returns them. An entry of the `blogs` collection
 * has them, as does one from scripts/blogs.mjs; tests build one with blogEntry (test-support.ts).
 */
export interface BlogEntry {
	id: string;
	data: Pick<BlogData, 'title' | 'description' | 'summary' | 'published' | 'updated' | 'tags'>;
}

/** A Tag with at least one Blog, and so a page. */
export interface TagPage<B extends BlogEntry = BlogEntry> {
	tag: Tag;
	label: string;
	description: string;
	/** Only a TagPage carries a Tag's path, so every tag link leads to a page that is built. */
	path: string;
	/** Its Blogs, newest first. */
	blogs: readonly B[];
}

export interface Blogs<B extends BlogEntry = BlogEntry> {
	/** Every Blog, newest first; Blogs published the same day go by title. */
	all: readonly B[];
	/** Tags with at least one Blog, in TAGS order: exactly those whose pages are built. */
	tags: readonly TagPage<B>[];
	/** The Blogs either side of `blog`. Null past either end, and for a Blog not among them. */
	adjacent(blog: BlogEntry): { older: B | null; newer: B | null };
	/** The pages of `blog`'s own Tags, in its order. A Tag without a page is left out. */
	tagsOf(blog: BlogEntry): readonly TagPage<B>[];
}

const newestFirst = (a: BlogEntry, b: BlogEntry) =>
	b.data.published.valueOf() - a.data.published.valueOf() ||
	a.data.title.localeCompare(b.data.title);

export function readBlogs<B extends BlogEntry>(entries: readonly B[]): Blogs<B> {
	const blogs = [...entries].sort(newestFirst);
	const tags = TAG_SLUGS.map((tag) => ({
		tag,
		label: TAGS[tag].label,
		description: TAGS[tag].description,
		path: `${TAGS_PATH}/${tag}`,
		blogs: blogs.filter((blog) => blog.data.tags.includes(tag)),
	})).filter((page) => page.blogs.length > 0);

	const position = new Map(blogs.map((blog, index) => [blog.id, index]));
	const pageOf = new Map(tags.map((page) => [page.tag, page]));

	return {
		all: blogs,
		tags,
		adjacent(blog) {
			const index = position.get(blog.id);
			if (index === undefined) return { older: null, newer: null };
			return { older: blogs[index + 1] ?? null, newer: blogs[index - 1] ?? null };
		},
		tagsOf: (blog) => blog.data.tags.flatMap((tag) => pageOf.get(tag) ?? []),
	};
}

const WORDS_PER_MINUTE = 230;

/** Minutes to read a Blog's body, at least 1. Code blocks, HTML tags and MDX expressions don't count. */
export function readingMinutes(body: string | undefined): number {
	const words = withoutCodeBlocks(body ?? '')
		// A tag opens with `<` and a letter or `/`, so prose such as `a < b` is not taken for one.
		.replace(/<\/?[A-Za-z][^<>]*>|\{[^}]*\}/g, ' ')
		.split(/\s+/)
		.filter(Boolean).length;
	return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

// In UTC, whatever the build machine's zone: front-matter dates are UTC midnight, and `datetime`
// attributes, RSS and JSON-LD all write UTC.
const dateFormat = new Intl.DateTimeFormat(SITE.locale, {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC',
});

const monthFormat = new Intl.DateTimeFormat(SITE.locale, {
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC',
});

/** `blogs`, which are newest first, by the month each was published, such as "December 2026". */
export function byMonth<B extends BlogEntry>(blogs: readonly B[]): { month: string; blogs: B[] }[] {
	const months = Map.groupBy(blogs, (blog) => monthFormat.format(blog.data.published));
	return [...months].map(([month, blogs]) => ({ month, blogs }));
}

/** "5 December 2026". */
export const formatDate = (date: Date): string => dateFormat.format(date);
