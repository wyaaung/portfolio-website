import { type CollectionEntry, getCollection } from 'astro:content';

import kebabCase from '@/lib/utils/kebabCase';

export type Blog = CollectionEntry<'blogs'>;

export async function getBlogs(): Promise<Blog[]> {
	const blogs = await getCollection('blogs', ({ data }) => import.meta.env.DEV || !data.draft);

	return blogs.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getTagCounts(blogs: Blog[]): [tag: string, count: number][] {
	const counts = new Map<string, number>();

	for (const tag of blogs.flatMap(({ data }) => data.tags.map(kebabCase))) {
		counts.set(tag, (counts.get(tag) ?? 0) + 1);
	}

	return [...counts].sort(([a], [b]) => a.localeCompare(b));
}
