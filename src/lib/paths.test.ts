import { describe, expect, it } from 'vitest';
import { blogId, blogPath, pathOf } from './paths.ts';

describe('blogId', () => {
	it('is the file name without its extension', () => {
		expect(blogId('edge-platform-two-clouds.mdx')).toBe('edge-platform-two-clouds');
		expect(blogId('http3.md')).toBe('http3');
	});

	it.each([
		'series/edge.md',
		'edge/index.mdx',
		'index.md',
		'Edge.md',
		'edge_platform.md',
		'edge platform.md',
		'edge--platform.md',
		'-edge.md',
		'edge.markdown',
	])('refuses %s, whose URL would not be its file name', (file) => {
		expect(() => blogId(file)).toThrow(`src/content/blogs/${file}: name a Blog's file`);
	});
});

describe('blogPath', () => {
	it('puts a Blog under /blogs', () => {
		expect(blogPath({ id: 'draining' })).toBe('/blogs/draining');
	});
});

describe('pathOf', () => {
	it('names one site path however the URL spells it', () => {
		expect(['/', '/index.html'].map(pathOf)).toEqual(['/', '/']);
		expect(['/blogs', '/blogs/', '/blogs.html', '/blogs/index.html'].map(pathOf)).toEqual(
			Array(4).fill('/blogs'),
		);
		expect(pathOf('/blogs/first.html')).toBe('/blogs/first');
	});

	it('strips only a whole index.html, and keeps the name of a file that is not a page', () => {
		expect(pathOf('/blogs/search-index.html')).toBe('/blogs/search-index');
		expect(pathOf('/robots.txt')).toBe('/robots.txt');
		expect(pathOf('/og/blogs/first.png')).toBe('/og/blogs/first.png');
	});
});
