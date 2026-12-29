import { type CollectionEntry, getCollection } from 'astro:content';
import { type Blogs as BlogsOf, readBlogs, type TagPage as TagPageOf } from './blog.ts';

export type Blog = CollectionEntry<'blogs'>;
export type TagPage = TagPageOf<Blog>;
export type Blogs = BlogsOf<Blog>;

export const getBlogs = async (): Promise<Blogs> => readBlogs(await getCollection('blogs'));
