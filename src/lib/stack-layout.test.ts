import { describe, expect, it } from 'vitest';
import type { StackLayer } from './diagram.ts';
import type { Point } from './point.ts';
import { type FullStack, fullStack } from './stack-layout.ts';
import { expectInside, mainDiagramsOf, vertices } from './test-support.ts';

// The Blogs' own main Diagrams that are stacks, from their front matter.
const stacks = mainDiagramsOf('stack').map(([blog, { layers }]) => [blog, layers] as const);

function slabPoints(layout: FullStack<unknown>): Point[] {
	return layout.slabs.flatMap((slab) =>
		[slab.faces.top, slab.faces.left, slab.faces.right, ...slab.marks].flatMap(vertices),
	);
}

function fullPoints(layout: FullStack<unknown>): Point[] {
	const { requestPath } = layout;
	return [
		...slabPoints(layout),
		...layout.slabs.flatMap((slab) => [
			slab.hop,
			{ x: slab.leader.x1, y: slab.leader.y },
			{ x: slab.leader.x2, y: slab.leader.y },
			{ x: slab.words.x, y: slab.words.y },
			{ x: slab.words.x + slab.words.width, y: slab.words.y + slab.words.height },
		]),
		{ x: requestPath.x, y: requestPath.y1 },
		{ x: requestPath.x, y: requestPath.y2 },
	];
}

const markCount = ({ pattern }: Pick<StackLayer, 'pattern'>) => {
	if (pattern?.kind === 'cells') return pattern.cols * pattern.rows;
	if (pattern?.kind === 'lines') return pattern.count;
	return 0;
};

it('has main Diagrams that are stacks to lay out', () => {
	expect(stacks.length).toBeGreaterThan(0);
});

describe.each(stacks)('the %s stack', (_, layers) => {
	it('is laid out bottom Slab first, with its pattern on each', () => {
		const { slabs } = fullStack(layers);
		expect(slabs.map((slab) => slab.layer)).toEqual([...layers].reverse());
		expect(slabs.map((slab) => slab.level)).toEqual(layers.map((_, i) => i));
		expect(slabs.map((slab) => slab.marks.length)).toEqual([...layers].reverse().map(markCount));
	});

	it('keeps every Slab, hop, leader and room for words inside its viewBox', () => {
		const layout = fullStack(layers);
		expectInside(layout.viewBox, fullPoints(layout));
	});

	it('gives each Layer’s words room of their own, level with its leader and above the next one’s', () => {
		const { slabs } = fullStack(layers);
		for (const [i, { words, leader }] of slabs.entries()) {
			expect(words.x).toBeGreaterThan(leader.x2);
			expect(words.y).toBeLessThan(leader.y);
			expect(words.y + words.height).toBeGreaterThan(leader.y);
			const lower = slabs[i - 1];
			if (lower) expect(words.y + words.height).toBeLessThanOrEqual(lower.words.y);
		}
	});

	// The gap rule: gap > size / 2 + thick, or the Slab above hides the hop.
	it('keeps each hop visible below the Slab above it', () => {
		const { slabs } = fullStack(layers);
		for (const [i, upper] of slabs.entries()) {
			const lower = slabs[i - 1];
			if (!lower) continue;
			const upperBottom = Math.max(
				...[upper.faces.left, upper.faces.right].flatMap(vertices).map((point) => point.y),
			);
			expect(lower.hop.y).toBeGreaterThan(upperBottom);
		}
	});
});

describe('the lines pattern', () => {
	const linesOf = (count: number) => {
		const [slab] = fullStack([{ label: 'Layer', pattern: { kind: 'lines', count } }]).slabs;
		if (!slab) throw new Error('no slab');
		return { hop: slab.hop, lines: slab.marks.map(vertices) };
	};
	const midpoint = ([a, b]: Point[]): Point | undefined =>
		a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : undefined;

	it('draws a single line through the centre of the top face', () => {
		const { hop, lines } = linesOf(1);
		expect(lines).toHaveLength(1);
		const middle = midpoint(lines[0] ?? []);
		expect(middle?.x).toBeCloseTo(hop.x, 1);
		expect(middle?.y).toBeCloseTo(hop.y, 1);
	});

	it('spreads more lines evenly, symmetric about the centre of the top face', () => {
		const { hop, lines } = linesOf(4);
		const middles = lines.map(midpoint);
		const [first, last] = [middles.at(0), middles.at(-1)];
		expect(((first?.x ?? 0) + (last?.x ?? 0)) / 2).toBeCloseTo(hop.x, 1);
		expect(((first?.y ?? 0) + (last?.y ?? 0)) / 2).toBeCloseTo(hop.y, 1);
	});
});
