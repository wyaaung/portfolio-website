import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { blogSchema } from './lib/blog.ts';
import { BLOG_PATTERN, BLOGS_DIR, blogId } from './lib/paths.ts';

const blogs = defineCollection({
	loader: glob({
		pattern: BLOG_PATTERN,
		base: BLOGS_DIR,
		generateId: ({ entry }) => blogId(entry),
	}),
	schema: blogSchema,
});

export const collections = { blogs };
