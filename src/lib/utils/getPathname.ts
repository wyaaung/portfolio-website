/** The page's public path. Astro adds .html to it in builds that use the "file" format. */
const getPathname = (url: URL) =>
	url.pathname.replace(/(\/index)?\.html$/, '').replace(/\/$/, '') || '/';

export default getPathname;
