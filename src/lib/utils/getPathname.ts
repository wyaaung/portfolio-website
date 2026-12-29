// Astro.url ends in .html in production builds.
const getPathname = (url: URL) =>
	url.pathname.replace(/(\/index)?\.html$/, '').replace(/\/$/, '') || '/';

export default getPathname;
