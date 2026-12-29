/**
 * What tests share: geometry in a drawing's user units; each Blog's main Diagram as blogSchema
 * parses it, from the real Blogs as scripts/blogs.mjs reads them, so the tests lay out the real
 * Diagrams rather than copies; fixture Blog entries, for tests of the modules that take them; and
 * fixture Layers of the Stack, with the dataset its buttons give the script. Only tests import
 * this module.
 */
import { expect } from 'vitest';
import { readBlogsIn } from '../../scripts/blogs.mjs';
import type { Layer } from '../data/stack.ts';
import type { BlogEntry } from './blog.ts';
import type { MainDiagram } from './diagram.ts';
import type { Point } from './point.ts';

/**
 * The vertices of a path, in order, for the commands the layouts draw with: absolute M, L, H and V,
 * and relative h. A closing Z adds none.
 */
export function vertices(d: string): Point[] {
	const points: Point[] = [];
	let x = 0;
	let y = 0;
	for (const [, command, args = ''] of d.matchAll(/([MLHVh])([^MLHVhZ]*)/g)) {
		const [a = 0, b = 0] = args.trim().split(/\s+/).map(Number);
		if (command === 'M' || command === 'L') [x, y] = [a, b];
		else if (command === 'H') x = a;
		else if (command === 'V') y = a;
		else if (command === 'h') x += a;
		points.push({ x, y });
	}
	return points;
}

/** Expects at least one point, and every point inside the viewBox `x y width height` or on its edge. */
export function expectInside(viewBox: string, points: readonly Point[]) {
	const [x = 0, y = 0, width = 0, height = 0] = viewBox.split(' ').map(Number);
	expect(points.length).toBeGreaterThan(0);
	const outside = points.filter(
		(point) => point.x < x || point.x > x + width || point.y < y || point.y > y + height,
	);
	expect(outside).toEqual([]);
}

/**
 * A fixture Blog entry, the test adapter in place of Astro's `blogs` collection: a Blog
 * titled `Title of <id>`, tagged edge, published on 1 June 2026, with `data` over those.
 */
export const blogEntry = (id: string, data: Partial<BlogEntry['data']> = {}): BlogEntry => ({
	id,
	data: {
		title: `Title of ${id}`,
		description: `About ${id}.`,
		published: new Date('2026-06-01'),
		summary: `${id} in short.`,
		tags: ['edge'],
		...data,
	},
});

/** The Blogs' main Diagrams of one kind, by their Blog's id, as blogSchema parses them. */
export function mainDiagramsOf<K extends MainDiagram['kind']>(
	kind: K,
): [blog: string, diagram: Extract<MainDiagram, { kind: K }>][] {
	type Of = Extract<MainDiagram, { kind: K }>;
	const isOf = (diagram: MainDiagram | undefined): diagram is Of => diagram?.kind === kind;
	return readBlogsIn().all.flatMap(({ id, data: { diagram } }): [string, Of][] =>
		isOf(diagram) ? [[id, diagram]] : [],
	);
}

/** A fixture Layer of the Stack, with words of its own from its id, and `more` over those. */
export const layer = (id: string, more: Partial<Layer> = {}): Layer => ({
	id,
	label: `Label ${id}`,
	sub: `What ${id} does`,
	...more,
});

/**
 * An element's dataset, from the attributes the build writes on it, such as a label's in the Stack:
 * each `data-` attribute that is set, by its name in camel case, as the browser gives it.
 */
export const dataset = (attributes: Record<string, string | undefined>) =>
	Object.fromEntries(
		Object.entries(attributes).flatMap(([name, value]) =>
			name.startsWith('data-') && value !== undefined
				? [[name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), value]]
				: [],
		),
	);

/** Syllables in a word, near enough: its groups of vowels, less a silent last e. */
const syllables = (word: string) =>
	Math.max(
		1,
		(
			word
				.toLowerCase()
				.replace(/e$/, '')
				.match(/[aeiouy]+/g) ?? []
		).length,
	);

/** The years of school `text` asks for, by Flesch and Kincaid's formula. */
export const grade = (text: string) => {
	const sentences = text.split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
	const words = text.match(/[A-Za-z’'-]+/g) ?? [];
	const sounds = words.reduce((sum, word) => sum + syllables(word), 0);
	return 0.39 * (words.length / sentences) + 11.8 * (sounds / words.length) - 15.59;
};
