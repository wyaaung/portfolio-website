export const BLOGS_PATH = '/blogs';
export const TAGS_PATH = '/tags';

export const BLOGS_DIR = 'src/content/blogs';

/** Reads subfolders too, so a Blog in one fails the build instead of going missing. */
export const BLOG_PATTERN = '**/*.{md,mdx}';

/** Never `index`, which would be served at /blogs. */
const BLOG_FILE = /^(?!index\.)([a-z0-9]+(?:-[a-z0-9]+)*)\.mdx?$/;

export function blogId(file: string): string {
	const id = BLOG_FILE.exec(file)?.[1];
	if (id === undefined) {
		throw new Error(
			`${BLOGS_DIR}/${file}: name a Blog's file as its URL, in lower-case words joined by hyphens, at the top of the folder, and never index.`,
		);
	}
	return id;
}

export const blogPath = (blog: { readonly id: string }): string => `${BLOGS_PATH}/${blog.id}`;

/** '/blogs/', '/blogs.html' and '/blogs/index.html' are all '/blogs'. */
export const pathOf = (pathname: string): string =>
	pathname.replace(/(?:\/index)?\.html$|\/$/, '') || '/';
