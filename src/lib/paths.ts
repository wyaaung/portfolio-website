/**
 * Where things are served and which file is which Blog (ADR 0004). The build, the scripts and the
 * tests all read these rules from here. The scripts do so in plain Node, which can load any module
 * that imports nothing from `astro:*`, no `.astro` file and no JSON without an import attribute, and
 * whose imports do the same.
 */

export const BLOGS_PATH = '/blogs';
export const TAGS_PATH = '/tags';

/** The folder the `blogs` collection loads Blogs from, relative to the repo root. */
export const BLOGS_DIR = 'src/content/blogs';

/**
 * The files under BLOGS_DIR the collection loads as Blogs (src/content.config.ts). Subfolders are
 * read too, so a Blog put in one fails blogId instead of going missing. As in any glob, a name that
 * starts with a dot, such as an editor's lock file, is no Blog.
 */
export const BLOG_PATTERN = '**/*.{md,mdx}';

/**
 * A Blog's file name: lower-case words joined by hyphens, then .md or .mdx. Never `index`, whose page
 * would be served at /blogs.
 */
const BLOG_FILE = /^(?!index\.)([a-z0-9]+(?:-[a-z0-9]+)*)\.mdx?$/;

/**
 * A Blog's id, and so the last segment of its URL (ADR 0004): its file name without the extension.
 * `file` is its path under BLOGS_DIR. A file in a subfolder, or with any other kind of name, is
 * refused, and so is a `slug` in front matter (blogSchema), so every Blog is at /blogs/<file name>.
 */
export function blogId(file: string): string {
	const id = BLOG_FILE.exec(file)?.[1];
	if (id === undefined) {
		throw new Error(
			`${BLOGS_DIR}/${file}: name a Blog's file as its URL, in lower-case words joined by hyphens, at the top of the folder, and never index.`,
		);
	}
	return id;
}

/**
 * The Blog that holds the Stack, the site's one page with a script of its own, by its id. The gate
 * scripts give it its own JavaScript budget and try its Layers.
 */
export const STACK_ID = 'the-e-commerce-stack';

/** A Blog's page. Hold only Blogs from readBlogs, and this always leads to a page that is built. */
export const blogPath = (blog: { readonly id: string }): string => `${BLOGS_PATH}/${blog.id}`;

/** The page of the Stack's Blog. */
export const STACK_PATH = blogPath({ id: STACK_ID });

/**
 * The site path a URL pathname names: '/blogs', '/blogs/', '/blogs.html' and '/blogs/index.html'
 * are all '/blogs', and '/index.html' is '/'. Any other file keeps its name, so '/rss.xml' is
 * itself. The one place a pathname is normalised.
 */
export const pathOf = (pathname: string): string =>
	pathname.replace(/(?:\/index)?\.html$|\/$/, '') || '/';
