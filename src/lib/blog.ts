import { z } from 'astro/zod';
import { SITE } from '../config/site.ts';
import { TAG_SLUGS, TAGS, type Tag } from '../config/tags.ts';
import { withoutCodeBlocks } from './markdown.ts';
import { TAGS_PATH } from './paths.ts';
import { text } from './text.ts';

// YAML makes an unquoted date a Date. Coercing anything else would guess: 05/12/2026 becomes 12 May.
const date = z.date({ error: 'Write the date as YYYY-MM-DD, unquoted.' });

export const blogSchema = z
	.object({
		title: text.max(120),
		description: text.max(160),
		/** For a reader who isn't an engineer. */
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
		draft: z
			.never({ error: 'Every Blog is in every build: leave `draft` out, or keep the file out.' })
			.optional(),
		slug: z
			.never({
				error: 'A Blog is served at /blogs/<file name>: rename the file, and leave `slug` out.',
			})
			.optional(),
	})
	.refine((blog) => blog.updated === undefined || blog.updated >= blog.published, {
		error: '`updated` is before `published`.',
		path: ['updated'],
	});

export type BlogData = z.output<typeof blogSchema>;

export interface BlogEntry {
	id: string;
	data: Pick<BlogData, 'title' | 'description' | 'summary' | 'published' | 'updated' | 'tags'>;
}

export interface TagPage<B extends BlogEntry = BlogEntry> {
	tag: Tag;
	label: string;
	description: string;
	path: string;
	blogs: readonly B[];
}

export interface Blogs<B extends BlogEntry = BlogEntry> {
	all: readonly B[];
	tags: readonly TagPage<B>[];
	adjacent(blog: BlogEntry): { older: B | null; newer: B | null };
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

export function readingMinutes(body: string | undefined): number {
	const words = withoutCodeBlocks(body ?? '')
		// `a < b` in prose is not a tag.
		.replace(/<\/?[A-Za-z][^<>]*>|\{[^}]*\}/g, ' ')
		.split(/\s+/)
		.filter(Boolean).length;
	return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

// Front-matter dates are UTC midnight.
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

export function byMonth<B extends BlogEntry>(blogs: readonly B[]): { month: string; blogs: B[] }[] {
	const months = Map.groupBy(blogs, (blog) => monthFormat.format(blog.data.published));
	return [...months].map(([month, blogs]) => ({ month, blogs }));
}

export const formatDate = (date: Date): string => dateFormat.format(date);
