/**
 * The Blogs, read from their files in plain Node, for the tests: the same folder, file pattern, ids
 * and schema as Astro's `blogs` collection (src/content.config.ts), so they see the Blogs the build
 * sees and refuse what it refuses. An impossible date is refused here only: YAML makes a real day of
 * `2026-02-31`, so the build can't tell.
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import { parseDocument } from 'yaml';
import { blogSchema, readBlogs } from '../src/lib/blog.ts';
import { BLOG_PATTERN, BLOGS_DIR, blogId } from '../src/lib/paths.ts';

const FRONT_MATTER = /^\uFEFF?\s*---\r?\n([\s\S]*?\r?\n)?---[^\S\n]*(?:\r?\n|$)/;

/** As Astro reads front matter: an unquoted date is a Date. */
const YAML_OPTIONS = /** @type {const} */ ({
	customTags: ['timestamp'],
	merge: true,
	schema: 'core',
});

/**
 * One Blog. `source` is its text after the front matter, and `body` the same under the name Astro
 * gives it.
 * @param {string} dir
 * @param {string} name its path under `dir`
 */
function readBlog(dir, name) {
	const id = blogId(name);
	const file = join(dir, name);
	/** @param {string} problem */
	const refuse = (problem) => new Error(`${file} is invalid:\n${problem}`);

	const content = readFileSync(file, 'utf8');
	const [block = '', yaml = ''] = FRONT_MATTER.exec(content) ?? [];
	const document = parseDocument(yaml, YAML_OPTIONS);
	if (document.errors[0]) throw refuse(document.errors[0].message);

	const result = blogSchema.safeParse(document.toJS() ?? {});
	if (!result.success) throw refuse(z.prettifyError(result.error));

	for (const field of /** @type {const} */ (['published', 'updated'])) {
		const typed = /** @type {{ source?: string } | undefined} */ (document.get(field, true))
			?.source;
		const day = result.data[field]?.toISOString().slice(0, 10);
		if (day && !typed?.startsWith(day)) throw refuse(`\`${field}\`: there is no ${typed}.`);
	}

	const source = content.slice(block.length);
	return { id, file, source, body: source, data: result.data };
}

/** Every Blog in `dir`, in the order and with the Tags that readBlogs gives them. */
export const readBlogsIn = (dir = BLOGS_DIR) =>
	readBlogs(globSync(BLOG_PATTERN, { cwd: dir }).map((name) => readBlog(dir, name)));
