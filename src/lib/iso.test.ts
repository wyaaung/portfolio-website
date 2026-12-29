import { describe, expect, it } from 'vitest';
import { round, slabBetween, type Vec3 } from './iso.ts';
import type { Point } from './point.ts';
import { vertices } from './test-support.ts';

/** Square Slabs as the layouts stand them: on the axis, and off it, as a parallel row's are. */
const squares: readonly (readonly [name: string, from: Vec3, to: Vec3, size: number])[] = [
	['a stack Diagram’s', [0, 0, 100], [150, 150, 110], 150],
	['an alternative’s in the Stack', [-145.5, 5.5, -9], [-5.5, 145.5, 0], 140],
];

/** A point as a path in the drawing has it, to two decimal places. */
const inPath = ({ x, y }: Point): Point => ({ x: round(x), y: round(y) });

describe.each(squares)('%s Slab', (_, from, to, size) => {
	const slab = slabBetween(from, to);
	const { top, bottom } = slab;

	it('names each corner for where it sits on screen, at its top and at its bottom', () => {
		for (const corners of [top, bottom]) {
			const all = Object.values(corners);
			expect(corners.back.y).toBe(Math.min(...all.map(({ y }) => y)));
			expect(corners.front.y).toBe(Math.max(...all.map(({ y }) => y)));
			expect(corners.left.x).toBe(Math.min(...all.map(({ x }) => x)));
			expect(corners.right.x).toBe(Math.max(...all.map(({ x }) => x)));
		}
	});

	it('stands each top corner straight above the bottom one of its name, as far as the Slab is thick', () => {
		for (const name of ['back', 'right', 'front', 'left'] as const) {
			expect(top[name].x).toBeCloseTo(bottom[name].x, 9);
			expect(bottom[name].y - top[name].y).toBeCloseTo(to[2] - from[2], 9);
		}
	});

	it('draws each face through the named corners it shows, in order', () => {
		const face = (corners: Point[]) => corners.map(inPath);
		expect(vertices(slab.faces.top)).toEqual(face([top.back, top.right, top.front, top.left]));
		expect(vertices(slab.faces.left)).toEqual(
			face([top.left, top.front, bottom.front, bottom.left]),
		);
		expect(vertices(slab.faces.right)).toEqual(
			face([top.right, top.front, bottom.front, bottom.right]),
		);
	});

	it('outlines its bottom with its bottom left, front and right corners', () => {
		expect(slab.outline).toEqual([bottom.left, bottom.front, bottom.right]);
	});

	it('centres its top face between its back and front corners, and its left and right ones', () => {
		for (const [a, b] of [
			[top.back, top.front],
			[top.left, top.right],
		] as const) {
			expect(slab.centre.x).toBeCloseTo((a.x + b.x) / 2, 9);
			expect(slab.centre.y).toBeCloseTo((a.y + b.y) / 2, 9);
		}
	});

	it('is 2 · size · cos 30° wide on screen, from its left corner to its right', () => {
		expect(slab.width).toBeCloseTo(2 * size * Math.cos(Math.PI / 6), 9);
		expect(slab.width).toBeCloseTo(top.right.x - top.left.x, 9);
	});

	it('starts its leader 4 right of its top face’s right corner, level with it, rounded once', () => {
		expect(slab.leader).toEqual(inPath(slab.leader));
		expect(Math.abs(slab.leader.x - (top.right.x + 4))).toBeLessThanOrEqual(0.005);
		expect(Math.abs(slab.leader.y - top.right.y)).toBeLessThanOrEqual(0.005);
	});
});
