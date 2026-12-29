import { type CollectionEntry, getCollection } from 'astro:content';
import { type Blogs as BlogsOf, readBlogs, type TagPage as TagPageOf } from './blog.ts';

/**
 * The adapter between Astro's `blogs` collection and the Blog module (./blog.ts). It reads the
 * collection and hands it to `readBlogs`. Every rule about Blogs lives in ./blog.ts; tests fill the
 * same seam with fixture entries. Pages import pure helpers from ./blog.ts (date formats) and
 * ./paths.ts (paths), so only a page that reads the Blogs loads this one.
 */

export type Blog = CollectionEntry<'blogs'>;
export type TagPage = TagPageOf<Blog>;
export type Blogs = BlogsOf<Blog>;

/** The Blogs. */
export const getBlogs = async (): Promise<Blogs> => readBlogs(await getCollection('blogs'));
