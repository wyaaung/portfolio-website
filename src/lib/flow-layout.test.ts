import { describe, expect, it } from 'vitest';
import type { FlowEdge, FlowNode } from './diagram.ts';
import { type Box, type FullFlow, fullFlow } from './flow-layout.ts';
import type { Point } from './point.ts';
import { expectInside, mainDiagramsOf } from './test-support.ts';

// The Blogs' own main Diagrams that are flows, from their front matter.
const flows = mainDiagramsOf('flow');
const corners = ({ x, y, width, height }: Box<unknown>): Point[] => [
	{ x, y },
	{ x: x + width, y: y + height },
];

const centre = ({ x, y, width, height }: Box<unknown>): Point => ({
	x: x + width / 2,
	y: y + height / 2,
});

function fullPoints(layout: FullFlow<unknown, unknown>): Point[] {
	return [
		...layout.boxes.flatMap((box) => [...corners(box), box.labelAt, box.subAt]),
		...layout.edges.flatMap((arrow) => [
			{ x: arrow.x1, y: arrow.y1 },
			{ x: arrow.x2, y: arrow.y2 },
			arrow.labelAt,
		]),
	];
}

/**
 * How far a point lies outside a box's outline, measured as the box would have to grow on every
 * side to reach it: 0 on the outline itself.
 */
function clearance(point: Point, box: Box<unknown>): number {
	const c = centre(box);
	return Math.max(
		Math.abs(point.x - c.x) - box.width / 2,
		Math.abs(point.y - c.y) - box.height / 2,
	);
}

/**
 * How much of an arrow its own label covers, from 0 to 1. The label's box is reckoned from its font
 * size, 11.5: at most 7 a character, and its outline of 2.5 on every side.
 */
function covered(
	{ x1, y1, x2, y2, labelAt }: FullFlow<unknown, unknown>['edges'][number],
	label: string,
) {
	const width = label.length * 7;
	const left = labelAt.x - (labelAt.anchor === 'middle' ? width / 2 : 0) - 2.5;
	const box = {
		left,
		right: left + width + 5,
		top: labelAt.y - 9 - 2.5,
		bottom: labelAt.y + 3 + 2.5,
	};
	const steps = Array.from({ length: 201 }, (_, i) => i / 200);
	const under = steps.filter((t) => {
		const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
		return x > box.left && x < box.right && y > box.top && y < box.bottom;
	});
	return under.length / steps.length;
}

/** The boxes of a layout by node id, and the boxes at an edge's ends. */
function endsOf<N extends { id: string }>(boxes: readonly Box<N>[]) {
	const at = new Map(boxes.map((box) => [box.node.id, box]));
	return (edge: { from: string; to: string }) => {
		const from = at.get(edge.from);
		const to = at.get(edge.to);
		if (!from || !to) throw new Error(`no box for ${edge.from} → ${edge.to}`);
		return { from, to };
	};
}

describe('fullFlow', () => {
	it('has main Diagrams that are flows to lay out', () => {
		expect(flows.length).toBeGreaterThan(0);
	});

	describe.each(flows)('the %s Diagram', (_, flow) => {
		it('lays out one box per node and one arrow per edge, inside the viewBox', () => {
			const layout = fullFlow(flow);
			expect(layout.boxes.map((box) => box.node)).toEqual(flow.nodes);
			expect(layout.edges.map((arrow) => arrow.edge)).toEqual(flow.edges);
			expectInside(layout.viewBox, fullPoints(layout));
		});

		it('starts each arrow on the edge of the box it leaves and stops it short of the box it enters', () => {
			const { boxes, edges } = fullFlow(flow);
			const ends = endsOf(boxes);
			const starts: number[] = [];
			const stops: number[] = [];
			for (const arrow of edges) {
				const { from, to } = ends(arrow.edge);
				const start = { x: arrow.x1, y: arrow.y1 };
				const end = { x: arrow.x2, y: arrow.y2 };
				starts.push(clearance(start, from));
				stops.push(clearance(end, to));
				// Both ends lie on the line between the two boxes' centres.
				const [a, b] = [centre(from), centre(to)];
				for (const point of [start, end]) {
					const cross = (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x);
					expect(cross).toBeCloseTo(0, 6);
				}
			}
			// The same small clearance on every edge, and more at the arrowhead's end.
			const [start = 0, stop = 0] = [starts[0], stops[0]];
			for (const value of starts) expect(value).toBeCloseTo(start, 9);
			for (const value of stops) expect(value).toBeCloseTo(stop, 9);
			expect(start).toBeGreaterThan(0);
			expect(stop).toBeGreaterThan(start);
			expect(stop).toBeLessThan(12);
		});
	});

	it.each([
		['level', 1, 0],
		['upright', 0, 1],
		['down to the right', 1, 1],
		['steeply down to the right', 1, 4],
		['gently down to the right', 3, 1],
	])('keeps a label off its own arrow, running %s or back', (_, col, row) => {
		const label = 'permission token';
		for (const [from, to] of [
			[
				{ col: 0, row: 0 },
				{ col, row },
			],
			[
				{ col, row: 0 },
				{ col: 0, row },
			],
			[
				{ col, row },
				{ col: 0, row: 0 },
			],
			[
				{ col: 0, row },
				{ col, row: 0 },
			],
		] as const) {
			const nodes = [
				{ id: 'a', ...from },
				{ id: 'b', ...to },
			];
			const [arrow] = fullFlow({ nodes, edges: [{ from: 'a', to: 'b' }] }).edges;
			expect(arrow && covered(arrow, label), JSON.stringify([from, to])).toBe(0);
		}
	});

	it('starts labels and sub-labels inside their boxes', () => {
		const nodes: FlowNode[] = [
			{ id: 'a', label: 'Browser', sub: 'a storefront request', col: 0, row: 0 },
			{ id: 'b', label: 'Edge', col: 1, row: 0 },
		];
		const edges: FlowEdge[] = [{ from: 'a', to: 'b', label: 'HTTPS' }];
		const { boxes, viewBox } = fullFlow({ nodes, edges });
		for (const box of boxes) {
			const points = box.node.sub ? [box.labelAt, box.subAt] : [box.labelAt];
			for (const point of points) expect(clearance(point, box)).toBeLessThan(0);
		}
		expectInside(viewBox, boxes.flatMap(corners));
	});
});

it('throws on an edge to an unknown node', () => {
	const flow = {
		nodes: [
			{ id: 'browser', col: 0, row: 0 },
			{ id: 'edge', col: 1, row: 0 },
		],
		edges: [{ from: 'browser', to: 'ghost' }],
	};
	expect(() => fullFlow(flow)).toThrow(/browser → ghost names node "ghost".*\(browser, edge\)/);
});
