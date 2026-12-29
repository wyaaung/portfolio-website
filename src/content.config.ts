import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { blogSchema } from './lib/blog.ts';
import { BLOG_PATTERN, BLOGS_DIR, blogId } from './lib/paths.ts';

/**
 * Blogs, as .md or .mdx. lib/blog.ts defines the front matter each must have, and lib/paths.ts
 * where they are and the id each file gives it. Subfolders are read too, so a Blog put in one fails
 * the build instead of going missing. scripts/blogs.mjs walks the same folder with the same
 * pattern and validates the front matter with the same schema, so the scripts and tests see the
 * Blogs this loader sees, and refuse what it refuses, and impossible dates too. Only the build
 * renders a Blog's body, so only it refuses a bad inline Diagram or MDX that doesn't compile.
 */
const blogs = defineCollection({
	loader: glob({
		pattern: BLOG_PATTERN,
		base: BLOGS_DIR,
		generateId: ({ entry }) => blogId(entry),
	}),
	schema: blogSchema,
});

export const collections = { blogs };
