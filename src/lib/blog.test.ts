import { describe, expect, it } from 'vitest';
import { readBlogsIn } from '../../scripts/blogs.mjs';
import { TAGS } from '../config/tags.ts';
import {
	type BlogEntry,
	blogSchema,
	byMonth,
	formatDate,
	readBlogs,
	readingMinutes,
} from './blog.ts';
import { blogEntry, grade } from './test-support.ts';

const ids = (blogs: readonly BlogEntry[]) => blogs.map((blog) => blog.id);

describe('readBlogs', () => {
	it('orders Blogs newest first, and Blogs published the same day by title', () => {
		const blogs = readBlogs([
			blogEntry('oldest', { published: new Date('2026-01-01') }),
			// The tie: ids and input order put `a` first, but the title puts `b` first.
			blogEntry('a', { title: 'Zulu', published: new Date('2026-03-01') }),
			blogEntry('newest', { published: new Date('2026-05-01') }),
			blogEntry('b', { title: 'Alpha', published: new Date('2026-03-01') }),
		]);
		expect(ids(blogs.all)).toEqual(['newest', 'b', 'a', 'oldest']);
	});

	it('gives each Blog its older and newer neighbours, with none past either end', () => {
		const newest = blogEntry('newest', { published: new Date('2026-03-01') });
		const middle = blogEntry('middle', { published: new Date('2026-02-01') });
		const oldest = blogEntry('oldest', { published: new Date('2026-01-01') });
		const blogs = readBlogs([oldest, newest, middle]);

		expect(blogs.adjacent(newest)).toEqual({ older: middle, newer: null });
		expect(blogs.adjacent(middle)).toEqual({ older: oldest, newer: newest });
		expect(blogs.adjacent(oldest)).toEqual({ older: null, newer: middle });
		// A Blog that isn't among them.
		expect(blogs.adjacent(blogEntry('other'))).toEqual({ older: null, newer: null });
	});

	it('gives a page, and so a link, only to Tags with a Blog', () => {
		const older = blogEntry('older', {
			tags: ['security', 'edge'],
			published: new Date('2026-01-01'),
		});
		const newer = blogEntry('newer', { tags: ['edge'], published: new Date('2026-02-01') });
		const blogs = readBlogs([older, newer]);

		// In TAGS order, each with its Blogs newest first.
		expect(blogs.tags.map((page) => [page.tag, ids(page.blogs)])).toEqual([
			['edge', ['newer', 'older']],
			['security', ['older']],
		]);
		expect(blogs.tags[0]).toMatchObject({
			label: TAGS.edge.label,
			description: TAGS.edge.description,
		});

		// A Blog's own Tags, in its order, and only those with a page.
		expect(blogs.tagsOf(older).map((page) => page.path)).toEqual(['/tags/security', '/tags/edge']);
		const other = blogEntry('other', { tags: ['java', 'edge'] });
		expect(blogs.tagsOf(other).map((page) => page.path)).toEqual(['/tags/edge']);
	});
});

describe('blogSchema', () => {
	// As Astro hands it over: YAML reads an unquoted `published: 2026-12-05` as a Date.
	const frontMatter = {
		title: 'A Blog',
		description: 'What it is about.',
		published: new Date('2026-12-05'),
		summary: 'What it is about, in plain words.',
		tags: ['edge'],
	};
	const accepts = (data: Record<string, unknown>) => blogSchema.safeParse(data).success;

	it('accepts a Blog', () => {
		expect(accepts(frontMatter)).toBe(true);
	});

	it('refuses `draft`, whatever it says: every Blog is in every build', () => {
		for (const draft of [true, false]) {
			const result = blogSchema.safeParse({ ...frontMatter, draft });
			expect(result.error?.issues).toMatchObject([
				{ path: ['draft'], message: expect.stringContaining('Every Blog is in every build') },
			]);
		}
	});

	it('needs a summary, short enough for a list', () => {
		const { summary: _, ...without } = frontMatter;
		expect(accepts(without)).toBe(false);
		expect(accepts({ ...frontMatter, summary: 'a'.repeat(200) })).toBe(true);
		expect(accepts({ ...frontMatter, summary: 'a'.repeat(201) })).toBe(false);
	});

	it('keeps a title short enough for its Card', () => {
		expect(accepts({ ...frontMatter, title: 'a'.repeat(120) })).toBe(true);
		expect(accepts({ ...frontMatter, title: 'a'.repeat(121) })).toBe(false);
	});

	it('takes only a date for `published` and `updated`, not what `new Date()` would make of a typo', () => {
		// Empty, a boolean, dashes forgotten, day and month in either order, quoted.
		for (const typo of [null, true, 20261205, '05/12/2026', '2026-12-05']) {
			expect(accepts({ ...frontMatter, published: typo })).toBe(false);
			expect(accepts({ ...frontMatter, updated: typo })).toBe(false);
		}
		expect(accepts({ ...frontMatter, updated: new Date('2026-12-06') })).toBe(true);
	});

	it('refuses a `slug`, which would otherwise be ignored, with a message', () => {
		const result = blogSchema.safeParse({ ...frontMatter, slug: 'another-url' });
		expect(result.error?.issues).toMatchObject([
			{ path: ['slug'], message: expect.stringContaining('/blogs/<file name>') },
		]);
	});

	it.each(['title', 'description', 'summary'])('refuses a blank `%s`', (field) => {
		for (const blank of ['', ' ']) expect(accepts({ ...frontMatter, [field]: blank })).toBe(false);
		expect(blogSchema.parse({ ...frontMatter, [field]: ' Words ' })).toMatchObject({
			[field]: 'Words',
		});
	});

	it('refuses a Tag given twice, naming it', () => {
		const result = blogSchema.safeParse({ ...frontMatter, tags: ['edge', 'java', 'edge'] });
		expect(result.error?.issues).toMatchObject([
			{ path: ['tags'], message: 'The Tag "edge" is given twice.' },
		]);
	});

	it('rejects an `updated` date before `published`', () => {
		expect(accepts({ ...frontMatter, updated: new Date('2026-12-04') })).toBe(false);
		expect(accepts({ ...frontMatter, updated: new Date('2026-12-05') })).toBe(true);
	});

	it("checks a Blog's main Diagram", () => {
		const withDiagram = (diagram: unknown) => ({ ...frontMatter, diagram });
		const layers = [{ label: 'Top' }, { label: 'Bottom' }];
		expect(accepts(withDiagram({ kind: 'stack', layers }))).toBe(true);
		expect(accepts(withDiagram({ kind: 'stack', layers: [] }))).toBe(false);
		expect(accepts(withDiagram(null))).toBe(false);
	});
});

describe('readingMinutes', () => {
	const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ');

	it('reads 230 words a minute, rounded, and never less than a minute', () => {
		expect(readingMinutes(undefined)).toBe(1);
		expect(readingMinutes('')).toBe(1);
		expect(readingMinutes(words(230))).toBe(1);
		expect(readingMinutes(words(690))).toBe(3);
		expect(readingMinutes(words(800))).toBe(3);
		expect(readingMinutes(words(830))).toBe(4);
	});

	it('leaves out code blocks, HTML tags and MDX expressions', () => {
		const body = [
			words(460),
			`\`\`\`ts\n${words(1000)}\n\`\`\``,
			`<Flow nodes="${words(5)}" />`,
			`{${words(5)}}`,
		].join('\n\n');
		expect(readingMinutes(body)).toBe(2);
	});

	it('counts prose that uses < and > as words, not as a tag', () => {
		expect(readingMinutes(`a < b and ${words(460)} c > d`)).toBe(2);
	});

	it('leaves out every fenced code block: ~~~ fences, nested fences, and a fence never closed', () => {
		const code = words(1000);
		expect(readingMinutes(`${words(460)}\n\n~~~\n${code}\n~~~\n`)).toBe(2);
		// Only a fence of the same character, at least as long, closes one.
		expect(readingMinutes(`${words(460)}\n\n~~~~md\n\`\`\`\n~~~\n${code}\n~~~~\n`)).toBe(2);
		expect(readingMinutes(`${words(460)}\n\n\`\`\`ts\n${code}`)).toBe(2);
	});

	it('takes no inline code for a fence, and finds one indented under a list item', () => {
		// Inline code in three backticks may open a line. A fence's info string has no backtick.
		expect(readingMinutes(`\`\`\`npm ci\`\`\` installs.\n\n${words(460)}`)).toBe(2);
		const item = `10. Then:\n\n    \`\`\`ts\n    ${words(1000)}\n    \`\`\`\n`;
		expect(readingMinutes(`${words(460)}\n\n${item}`)).toBe(2);
	});
});

describe('date formats', () => {
	it('writes a full date', () => {
		const date = new Date('2026-12-05T12:00:00Z');
		expect(formatDate(date)).toBe('5 December 2026');
	});

	it('writes the UTC date, as `datetime` does, in any time zone', () => {
		// Front-matter dates are UTC midnight: a zone west of UTC would show the day before.
		const midnight = new Date('2026-01-01');
		expect(formatDate(midnight)).toBe('1 January 2026');
		// Late in the UTC day: British Summer Time, or any zone east of UTC, would show the day after.
		const lateEvening = new Date('2026-06-30T23:30:00Z');
		expect(formatDate(lateEvening)).toBe('30 June 2026');
	});
});

describe('byMonth', () => {
	it('groups Blogs by the month they were published, each month once, newest first', () => {
		const { all } = readBlogs([
			blogEntry('a', { published: new Date('2026-12-05') }),
			blogEntry('b', { published: new Date('2025-12-31') }),
			blogEntry('c', { published: new Date('2026-12-28') }),
			blogEntry('d', { published: new Date('2026-11-30') }),
		]);
		expect(byMonth(all).map(({ month, blogs }) => [month, ids(blogs)])).toEqual([
			['December 2026', ['c', 'a']],
			['November 2026', ['d']],
			['December 2025', ['b']],
		]);
	});
});

describe('the Blogs’ front matter', () => {
	// Markdown curls the quotes in a Blog's body, and nothing does in its front matter.
	it.each(readBlogsIn().all)('$id: curly apostrophes and quotes', ({ data }) => {
		const { title, description, summary } = data;
		expect([title, description, summary].join('\n')).not.toMatch(/['"]/);
	});

	// WCAG 3.1.5: text that asks for more than nine years of school has a version that doesn't.
	it.each(readBlogsIn().all)(
		'$id: a summary for at most nine years of school',
		({ data: { summary } }) => {
			expect(grade(summary)).toBeLessThanOrEqual(9);
		},
	);
});
