import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blogs = defineCollection({
	loader: glob({ pattern: '**/*.mdx', base: './src/content/blogs' }),
	schema: z.object({
		title: z.string(),
		date: z.coerce.date(),
		lastmod: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		draft: z.boolean().default(false),
		summary: z.string().optional(),
	}),
});

const author = defineCollection({
	loader: glob({ pattern: '**/*.mdx', base: './src/content/author' }),
	schema: ({ image }) =>
		z.object({
			name: z.string(),
			avatar: image(),
			occupation: z.string(),
			company: z.string(),
			email: z.string().optional(),
		}),
});

export const collections = { blogs, author };
