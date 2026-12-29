import { beforeEach, describe, expect, it } from 'vitest';
import { stack } from '../data/stack.ts';
import {
	COLUMN,
	type LayerRef,
	type LayersLayout,
	layersDrawing,
	layersLayout,
	type Placement,
	ROW,
} from './layers-layout.ts';
import { layerRefs } from './layers-markup.ts';
import type { Point } from './point.ts';
import { expectInside, vertices } from './test-support.ts';

// A test that checks nothing for some state is left out for it, not run empty.
beforeEach(() => {
	expect.hasAssertions();
});

/** The stack, as the build lays it out. */
const stackLayers = layerRefs(stack);

/** Trees the layout must handle beyond the stack itself. */
const trees: [string, LayerRef[]][] = [
	['the stack', stackLayers],
	[
		'three alternatives, the middle one holding Layers',
		[
			{ id: 'top' },
			{ id: 'top1', parent: 'top' },
			{ id: 'p', parallel: true },
			{ id: 'p1', parent: 'p' },
			{ id: 'p2', parent: 'p' },
			{ id: 'p2a', parent: 'p2' },
			{ id: 'p2b', parent: 'p2' },
			{ id: 'p3', parent: 'p' },
			{ id: 'end' },
			{ id: 'end1', parent: 'end' },
		],
	],
	[
		'a parallel Layer first, and one inside a fold',
		[
			{ id: 'p', parallel: true },
			{ id: 'p1', parent: 'p' },
			{ id: 'p1a', parent: 'p1' },
			{ id: 'p1b', parent: 'p1' },
			{ id: 'p2', parent: 'p' },
			{ id: 'mid' },
			{ id: 'q', parent: 'mid', parallel: true },
			{ id: 'q1', parent: 'q' },
			{ id: 'q2', parent: 'q' },
			{ id: 'mid2', parent: 'mid' },
			{ id: 'end' },
		],
	],
];

/** Every branch a reader can open, starting from the closed stack and picking shown Layers. */
function reachableStates(layout: LayersLayout): string[][] {
	const seen = new Map<string, string[]>([['', []]]);
	const queue: string[][] = [[]];
	for (let open = queue.shift(); open; open = queue.shift()) {
		for (const id of layout.place(open).shown) {
			const next = layout.select(open, id);
			const key = next.join('/');
			if (!seen.has(key)) {
				seen.set(key, next);
				queue.push(next);
			}
		}
	}
	return [...seen.values()];
}

/** `layout`'s user units for `px` pixels of the drawing at the default text size. */
const units = (layout: LayersLayout, px: number) => (px * layout.view.width) / COLUMN;

const NUMBER = String.raw`(-?[\d.]+(?:e[-+]?\d+)?)`;
const LEADER = new RegExp(`^M${NUMBER} ${NUMBER}(?:H${NUMBER}V${NUMBER})?H${NUMBER}$`);

/**
 * A leader's corners, from its path in its Slab's drawing: from the Slab across to its elbow, up
 * or down to its label's line, then across to the label. One that runs level has no elbow.
 */
function leaderCorners(d: string): Point[] {
	const match = d.match(LEADER);
	if (!match) throw new Error(`Not a leader: ${d}`);
	const [x1 = 0, y1 = 0, elbow = 0, run = 0, x2 = 0] = match.slice(1).map(Number);
	if (match[3] === undefined) {
		return [
			{ x: x1, y: y1 },
			{ x: x2, y: y1 },
		];
	}
	return [
		{ x: x1, y: y1 },
		{ x: elbow, y: y1 },
		{ x: elbow, y: run },
		{ x: x2, y: run },
	];
}

/** Each point with the next: a path's segments, or with `closed`, a polygon's edges too. */
const segments = (points: readonly Point[], closed = false): [Point, Point][] =>
	points.flatMap((p, i) => {
		const q = points[i + 1] ?? (closed ? points[0] : undefined);
		return q ? [[p, q] as [Point, Point]] : [];
	});

/** Whether two convex polygons overlap by more than a touch along an edge. */
function overlap(a: Point[], b: Point[]): boolean {
	for (const [p, q] of [...segments(a, true), ...segments(b, true)]) {
		const normal = { x: q.y - p.y, y: p.x - q.x };
		const length = Math.hypot(normal.x, normal.y);
		if (length === 0) continue;
		const along = (points: Point[]) =>
			points.map((r) => (r.x * normal.x + r.y * normal.y) / length);
		const [pa, pb] = [along(a), along(b)];
		if (Math.max(...pa) <= Math.min(...pb) + 0.01 || Math.max(...pb) <= Math.min(...pa) + 0.01) {
			return false;
		}
	}
	return true;
}

/** Whether `point` is strictly inside the convex polygon `poly`. */
function inside(point: Point, poly: Point[]): boolean {
	let side = 0;
	for (const [p, q] of segments(poly, true)) {
		const cross = (q.x - p.x) * (point.y - p.y) - (q.y - p.y) * (point.x - p.x);
		if (Math.abs(cross) < 1e-6) return false;
		if (side === 0) side = Math.sign(cross);
		else if (Math.sign(cross) !== side) return false;
	}
	return true;
}

/** Which side of the line pq the point r is on. */
const turn = (p: Point, q: Point, r: Point) =>
	Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));

/** Whether segments ab and cd cross, each passing through the other's line. */
const cross = ([a, b]: [Point, Point], [c, d]: [Point, Point]) =>
	turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

/** The distance from `p` to the segment ab. */
function toSegment(p: Point, [a, b]: [Point, Point]): number {
	const [dx, dy] = [b.x - a.x, b.y - a.y];
	const length = dx * dx + dy * dy;
	const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
	return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** How near a path comes to a polygon's outline: 0 where it crosses it. */
const gap = (path: readonly Point[], poly: readonly Point[]) =>
	Math.min(
		...segments(path).flatMap((one) =>
			segments(poly, true).map((edge) =>
				cross(one, edge)
					? 0
					: Math.min(...one.map((p) => toSegment(p, edge)), ...edge.map((p) => toSegment(p, one))),
			),
		),
	);

/** How far two segments run along each other, each level or upright, less than a unit apart. */
function alongside([a, b]: [Point, Point], [c, d]: [Point, Point]): number {
	const level = (p: Point, q: Point) => Math.abs(p.y - q.y) < 1e-9;
	const upright = (p: Point, q: Point) => Math.abs(p.x - q.x) < 1e-9;
	const shared = (p: number, q: number, r: number, s: number) =>
		Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s));
	if (level(a, b) && level(c, d) && Math.abs(a.y - c.y) < 1) return shared(a.x, b.x, c.x, d.x);
	if (upright(a, b) && upright(c, d) && Math.abs(a.x - c.x) < 1) return shared(a.y, b.y, c.y, d.y);
	return 0;
}

const centroid = (points: Point[]): Point => ({
	x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
	y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/** The width and height of the box around `points`. */
function extent(points: Point[]) {
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

describe.each(trees)('layersLayout, with %s', (_, layers) => {
	const stack = layersLayout(layers);
	const drawn = layersDrawing(layers);
	const parentOf = new Map(layers.map(({ id, parent }) => [id, parent]));
	const parallel = new Set(layers.flatMap(({ id, parallel }) => (parallel ? [id] : [])));
	const childrenOf = (id: string) => layers.filter((layer) => layer.parent === id).map((l) => l.id);
	const isAlternative = (id: string) => parallel.has(parentOf.get(id) ?? '');
	const depthOf = (id: string) => {
		let n = 0;
		for (let up = parentOf.get(id); up !== undefined; up = parentOf.get(up)) n++;
		return n;
	};
	const states = reachableStates(stack);
	const cases = states.map((open): [string, string[]] => [
		open.length ? open.join(' > ') : 'the closed stack',
		open,
	]);

	const anchor = (placement: Placement, id: string) => placement.y.get(id) ?? Number.NaN;
	const slabAt = (placement: Placement, id: string) => placement.slab.get(id) ?? Number.NaN;
	/** A Layer's faces, moved down to its Slab anchor. */
	const faces = (placement: Placement, id: string): Point[][] => {
		const shape = drawn.drawing(id).faces;
		const at = slabAt(placement, id);
		return shape
			? [shape.top, shape.left, shape.right].map((d) =>
					vertices(d).map((p) => ({ x: p.x, y: p.y + at })),
				)
			: [];
	};
	const lowest = (points: Point[]) => Math.max(...points.map((p) => p.y));
	/** How thick a Layer's drawing is: from its top face's lowest corner to its sides' lowest. */
	const thickness = (id: string) => {
		const shape = drawn.drawing(id).faces;
		if (!shape) return 0;
		return lowest([shape.left, shape.right].flatMap(vertices)) - lowest(vertices(shape.top));
	};
	/** The right edge of the widest row, wherever it stands. */
	const rightmost = Math.max(
		...layers.flatMap(({ id }) => {
			const shape = drawn.drawing(id).faces;
			return shape ? vertices(shape.right).map((p) => p.x) : [];
		}),
	);
	/** The shown Layers, top first: the order the labels read on screen. */
	const shownInOrder = (placement: Placement) =>
		drawn.order.filter((id) => placement.shown.has(id));
	/** The shown Layers, top first, with each parallel row as one storey: its floor and alternatives. */
	const storeys = (placement: Placement) => {
		const out: string[][] = [];
		for (const id of shownInOrder(placement)) {
			if (isAlternative(id)) out.at(-1)?.push(id);
			else out.push([id]);
		}
		return out;
	};
	/** A storey's thickness: a Slab's, or for a parallel row its alternatives'. */
	const storeyThickness = ([first, ...alternatives]: string[]) =>
		(first ? thickness(first) : 0) + Math.max(0, ...alternatives.map(thickness));
	/**
	 * A shown Layer's leader, as its corners: from the Slab across to its elbow, up or down to its
	 * label's line, then across to the label.
	 */
	const leaderPath = (placement: Placement, id: string): Point[] => {
		const d = placement.leader.get(id);
		const at = slabAt(placement, id);
		return d ? leaderCorners(d).map(({ x, y }) => ({ x, y: y + at })) : [];
	};
	/** Points along a shown Layer's leader. */
	const leaderPoints = (placement: Placement, id: string): Point[] =>
		leaderPath(placement, id).flatMap((a, i, path) => {
			const b = path[i + 1];
			if (!b) return [a];
			return Array.from({ length: 10 }, (_, j) => ({
				x: a.x + ((b.x - a.x) * j) / 10,
				y: a.y + ((b.y - a.y) * j) / 10,
			}));
		});
	/** The faces of every shown Layer painted after `id`, so drawn over it. */
	const paintedOver = (placement: Placement, id: string, except: readonly string[] = []) =>
		drawn.paint
			.slice(drawn.paint.indexOf(id) + 1)
			.filter((other) => placement.shown.has(other) && !except.includes(other))
			.flatMap((other) => faces(placement, other));
	/** The faces of every shown Layer painted before `id`, so drawn under it. */
	const paintedUnder = (placement: Placement, id: string) =>
		drawn.paint
			.slice(0, drawn.paint.indexOf(id))
			.filter((other) => placement.shown.has(other))
			.flatMap((other) => faces(placement, other));
	/** The alternatives standing right of `id` in its parallel row: its leader passes behind them. */
	const rightOf = (id: string) => {
		const row = parentOf.get(id);
		if (!row || !parallel.has(row)) return [];
		const alternatives = childrenOf(row);
		return alternatives.slice(alternatives.indexOf(id) + 1);
	};

	it('reaches every Layer that folds others inside it', () => {
		const opened = new Set(states.flat());
		const holders = new Set(
			layers.flatMap(({ parent }) => (parent && !parallel.has(parent) ? [parent] : [])),
		);
		expect(opened).toEqual(holders);
	});

	it('lists and paints every Layer once', () => {
		const ids = layers.map(({ id }) => id).sort();
		expect([...drawn.order].sort()).toEqual(ids);
		expect([...drawn.paint].sort()).toEqual(ids);
	});

	it('gives the labels a column of their own, a gutter clear of the Slabs, and indents each level', () => {
		const top = drawn.drawing(drawn.order[0] ?? '');
		// 240 pixels at the default text size: the longest name fits on a line or two.
		const column = stack.view.x + stack.view.width - top.labelX;
		expect(column).toBeGreaterThanOrEqual(units(stack, 240) - 1);
		// Room between the widest row and the brackets for leaders to turn in lanes.
		const brackets = Math.min(...layers.map(({ id }) => drawn.drawing(id).bracketX));
		expect(brackets - rightmost).toBeGreaterThanOrEqual(24);
		// Each level's labels start further right; a bracket and a leader stop short of the label.
		const { leader } = stack.place([]);
		for (const { id, parent } of layers) {
			const { labelX, bracketX } = drawn.drawing(id);
			expect(labelX - bracketX, id).toBeGreaterThanOrEqual(4);
			const d = leader.get(id);
			const end = d ? leaderCorners(d).at(-1) : undefined;
			if (end) expect(labelX - end.x, id).toBeGreaterThanOrEqual(4);
			if (parent) expect(labelX - drawn.drawing(parent).labelX, id).toBeGreaterThanOrEqual(8);
		}
	});

	describe.each(cases)('with %s open', (_, open) => {
		const placement = stack.place(open);
		/** Half the height of a label's target, in user units. */
		const half = units(stack, 22);

		it('places every Layer, and shows the top level, the open Layers’ children and every shown parallel row', () => {
			const openSet = new Set(open);
			for (const { id, parent } of layers) {
				expect(Number.isFinite(placement.y.get(id))).toBe(true);
				expect(Number.isFinite(placement.slab.get(id))).toBe(true);
				const expected =
					parent === undefined ||
					((openSet.has(parent) || parallel.has(parent)) && placement.shown.has(parent));
				expect(placement.shown.has(id)).toBe(expected);
			}
		});

		it('keeps every Slab, leader, label and bracket inside the drawing, with air at its edges', () => {
			const { x, width } = stack.view;
			const { height } = placement;
			const shown = shownInOrder(placement);
			const slabs = shown.flatMap((id) => faces(placement, id).flat());
			const labels = shown.flatMap((id) => {
				const { labelX } = drawn.drawing(id);
				const at = anchor(placement, id);
				return [
					{ x: labelX, y: at - half },
					{ x: labelX, y: at + half },
				];
			});
			const points = [...slabs, ...labels, ...shown.flatMap((id) => leaderPoints(placement, id))];
			for (const [id, length] of placement.span) {
				const { bracketX } = drawn.drawing(id);
				const at = anchor(placement, id);
				points.push({ x: bracketX, y: at }, { x: bracketX, y: at + length });
			}
			expectInside(`${x} 0 ${width} ${height}`, points);
			// Room for a Slab's stroke at the left and at the bottom.
			expect(Math.min(...slabs.map((p) => p.x)) - x).toBeGreaterThanOrEqual(4);
			expect(height - Math.max(...points.map((p) => p.y))).toBeGreaterThanOrEqual(4);
		});

		it('keeps the Slabs apart and each one in sight below the one above it', () => {
			const shown = storeys(placement);
			for (const [i, upper] of shown.entries()) {
				const lower = shown[i + 1];
				if (!lower) continue;
				const [top = '', bottom = ''] = [upper[0], lower[0]];
				// A Slab anchor is the height of the Slab's top face, as a rise on screen: the lower
				// storey's top must sit under the upper storey's underside.
				expect(slabAt(placement, bottom) - slabAt(placement, top)).toBeGreaterThanOrEqual(
					storeyThickness(upper),
				);
				// On screen: the lower storey's front shows below the upper one's.
				const front = (ids: string[]) => lowest(ids.flatMap((id) => faces(placement, id).flat()));
				expect(front(lower)).toBeGreaterThan(front(upper));
			}
		});

		it('keeps every Slab left of the labels, so no label sits on one', () => {
			const column = Math.min(...layers.map(({ id }) => drawn.drawing(id).bracketX));
			const under = shownInOrder(placement).flatMap((id) =>
				faces(placement, id)
					.flat()
					.filter((p) => p.x >= column)
					.map((p) => ({ id, ...p })),
			);
			expect(under).toEqual([]);
		});

		it('keeps every leader in sight, but where an alternative’s passes behind the ones right of it', () => {
			const covered = shownInOrder(placement).flatMap((id) => {
				const over = paintedOver(placement, id, rightOf(id));
				return leaderPoints(placement, id)
					.filter((point) => over.some((face) => inside(point, face)))
					.map((point) => ({ id, ...point }));
			});
			expect(covered).toEqual([]);
		});

		it('never draws a leader across a Slab’s face', () => {
			const across = shownInOrder(placement).flatMap((id) => {
				const under = paintedUnder(placement, id);
				return leaderPoints(placement, id)
					.filter((point) => under.some((face) => inside(point, face)))
					.map((point) => ({ id, ...point }));
			});
			expect(across).toEqual([]);
		});

		it('keeps every leader a little clear of its own Slab and the Slabs drawn over it', () => {
			const near = shownInOrder(placement).flatMap((id) => {
				const path = leaderPath(placement, id);
				const over = drawn.paint
					.slice(drawn.paint.indexOf(id) + 1)
					.filter((other) => placement.shown.has(other) && !rightOf(id).includes(other));
				// An alternative led from its back edge starts on its own Slab.
				const slabs = rightOf(id).length > 0 ? over : [id, ...over];
				return path.length === 0
					? []
					: slabs
							.filter((other) => faces(placement, other).some((face) => gap(path, face) < 2))
							.map((other) => `${id} by ${other}`);
			});
			expect(near).toEqual([]);
		});

		it('never crosses one leader with another, or runs one along another', () => {
			const runs = shownInOrder(placement).flatMap((id) =>
				segments(leaderPath(placement, id)).map((segment) => ({ id, segment })),
			);
			const clashes = runs.flatMap((one, i) =>
				runs
					.slice(i + 1)
					.filter(
						(other) =>
							one.id !== other.id &&
							(cross(one.segment, other.segment) || alongside(one.segment, other.segment) > 0.5),
					)
					.map((other) => `${one.id} × ${other.id}`),
			);
			expect(clashes).toEqual([]);
		});

		const elbows = shownInOrder(placement).flatMap((id) => {
			const [, elbow, turned] = leaderPath(placement, id);
			return elbow && turned && Math.abs(elbow.y - turned.y) > 0.5 ? [elbow.x] : [];
		});
		if (elbows.length > 0) {
			it('turns leaders that run off level in the gutter, between the widest row and the labels', () => {
				const brackets = Math.min(...layers.map(({ id }) => drawn.drawing(id).bracketX));
				for (const x of elbows) {
					expect(x).toBeGreaterThanOrEqual(rightmost + 4);
					expect(x).toBeLessThanOrEqual(brackets - 2);
				}
			});
		}

		it('lists the labels at one even pitch, room for a 44px target each', () => {
			const at = shownInOrder(placement).map((id) => anchor(placement, id));
			for (const [i, y] of at.entries()) {
				expect(y - (at[0] ?? 0)).toBeCloseTo(i * units(stack, ROW), 1);
			}
			expect(ROW).toBeGreaterThanOrEqual(44);
		});

		it('stands each Slab level with its own label, and a parallel row amid its alternatives’', () => {
			for (const id of shownInOrder(placement)) {
				if (isAlternative(id)) continue;
				if (!parallel.has(id)) {
					expect(slabAt(placement, id), id).toBe(anchor(placement, id));
					continue;
				}
				const labels = childrenOf(id).map((child) => anchor(placement, child));
				expect(slabAt(placement, id), id).toBeGreaterThan(Math.min(...labels));
				expect(slabAt(placement, id), id).toBeLessThan(Math.max(...labels));
			}
		});

		it('runs each open Layer’s bracket from its anchor to the last Layer inside it', () => {
			for (const id of [...open, ...parallel]) {
				const last = childrenOf(id).at(-1);
				if (!last || !placement.shown.has(id)) continue;
				expect(placement.span.get(id)).toBe(anchor(placement, last) - anchor(placement, id));
			}
		});

		describe('a parallel row', () => {
			const rows = [...parallel].filter((id) => placement.shown.has(id));

			it('shows every alternative, at the row’s height, in sight', () => {
				for (const row of rows) {
					for (const id of childrenOf(row)) {
						expect(placement.shown.has(id)).toBe(true);
						expect(slabAt(placement, id)).toBe(slabAt(placement, row));
						// Where its leader leaves it, and the middle of its top face, are not covered.
						const [top = []] = faces(placement, id);
						const [corner = { x: 0, y: 0 }] = leaderPath(placement, id);
						for (const face of paintedOver(placement, id)) {
							expect(inside(corner, face), id).toBe(false);
							expect(inside(centroid(top), face), id).toBe(false);
						}
					}
				}
			});

			it('keeps the side-by-side Slabs from overlapping', () => {
				for (const row of rows) {
					const alternatives = childrenOf(row);
					for (const [i, a] of alternatives.entries()) {
						for (const b of alternatives.slice(i + 1)) {
							for (const faceA of faces(placement, a)) {
								for (const faceB of faces(placement, b)) expect(overlap(faceA, faceB)).toBe(false);
							}
						}
					}
				}
			});

			it('lists the row’s label, then each alternative’s, apart and in order', () => {
				for (const row of rows) {
					const ids = [row, ...childrenOf(row)];
					for (const [i, id] of ids.entries()) {
						const next = ids[i + 1];
						if (!next) continue;
						expect(anchor(placement, next)).toBeGreaterThan(anchor(placement, id));
					}
					// Each alternative's leader runs lower than the one before, so none cross.
					const runs = childrenOf(row).map((id) => anchor(placement, id));
					expect(runs).toEqual([...runs].sort((a, b) => a - b));
				}
			});

			const opened = open.filter(isAlternative);
			if (opened.length > 0) {
				it('hangs an open alternative’s Layers below the row, on the axis', () => {
					for (const alternative of opened) {
						const row = parentOf.get(alternative) ?? '';
						const lastLabel = Math.max(...childrenOf(row).map((id) => anchor(placement, id)));
						for (const id of childrenOf(alternative)) {
							const [top = []] = faces(placement, id);
							expect(centroid(top).x).toBeCloseTo(0, 1);
							expect(slabAt(placement, id) - slabAt(placement, alternative)).toBeGreaterThanOrEqual(
								thickness(alternative),
							);
							expect(anchor(placement, id)).toBeGreaterThan(lastLabel);
						}
					}
				});
			}
		});
	});

	it('centres every Slab on one axis, and mirrors each parallel row’s alternatives about it', () => {
		for (const open of states) {
			const placement = stack.place(open);
			for (const id of shownInOrder(placement)) {
				const [top] = faces(placement, id);
				if (!top || isAlternative(id)) continue;
				expect(centroid(top).x, id).toBeCloseTo(0, 6);
			}
			for (const row of parallel) {
				const middles = childrenOf(row).map((id) => centroid(faces(placement, id)[0] ?? []));
				for (const [i, middle] of middles.entries()) {
					const mirror = middles[middles.length - 1 - i];
					expect(middle.x + (mirror?.x ?? Number.NaN)).toBeCloseTo(0, 6);
					expect(middle.y).toBeCloseTo(mirror?.y ?? Number.NaN, 6);
				}
			}
		}
	});

	it('hides a closed Layer’s children at its Slab, so they open out of it', () => {
		const placement = stack.place([]);
		for (const { id, parent } of layers) {
			if (parent === undefined || placement.shown.has(id)) continue;
			let top = parent;
			for (let up = parentOf.get(top); up !== undefined; up = parentOf.get(top)) top = up;
			expect(slabAt(placement, id)).toBe(slabAt(placement, top));
		}
	});

	if (parallel.size > 0) {
		it('draws each alternative as large as a Slab at its row’s depth, side by side, a gap apart', () => {
			const placement = stack.place([]);
			for (const row of parallel) {
				const depth = depthOf(row);
				// A plain stack, `depth` deep, to measure a Slab at that depth.
				const chain = Array.from({ length: depth + 1 }, (_, i) => ({
					id: `l${i}`,
					parent: i ? `l${i - 1}` : undefined,
				}));
				const shape = layersDrawing(chain).drawing(`l${depth}`).faces;
				const size = extent(shape ? [shape.top, shape.left, shape.right].flatMap(vertices) : []);
				const alternatives = childrenOf(row);
				for (const id of alternatives) {
					const box = extent(faces(placement, id).flat());
					expect(box.width).toBeCloseTo(size.width, 1);
					expect(box.height).toBeCloseTo(size.height, 1);
				}
				// Side by side on screen, level, with a clear gap between corners, so they never meet.
				const middles = alternatives.map((id) => centroid(faces(placement, id)[0] ?? []));
				for (const [i, middle] of middles.entries()) {
					const next = middles[i + 1];
					if (!next) continue;
					expect(next.y).toBeCloseTo(middle.y, 6);
					expect(next.x - middle.x - size.width).toBeGreaterThanOrEqual(8);
				}
			}
		});
	}
});

describe('layersLayout, the stack', () => {
	it('fits the closed stack on a laptop’s screen', () => {
		const { view, place } = layersLayout(stackLayers);
		expect((place([]).height * COLUMN) / view.width).toBeLessThanOrEqual(500);
	});
});

describe('layersLayout select', () => {
	const tree = layersLayout([
		{ id: 'a' },
		{ id: 'a1', parent: 'a' },
		{ id: 'a1x', parent: 'a1' },
		{ id: 'a2', parent: 'a' },
		{ id: 'b' },
		{ id: 'b1', parent: 'b' },
		{ id: 'c' },
	]);

	it('opens a closed Layer and closes every other branch', () => {
		expect(tree.select([], 'a')).toEqual(['a']);
		expect(tree.select(['a', 'a1'], 'b')).toEqual(['b']);
	});

	it('opens a Layer inside the open one', () => {
		expect(tree.select(['a'], 'a1')).toEqual(['a', 'a1']);
	});

	it('closes an open Layer and everything inside it, one level up', () => {
		expect(tree.select(['a', 'a1'], 'a1')).toEqual(['a']);
		expect(tree.select(['a', 'a1'], 'a')).toEqual([]);
	});

	it('leaves the branch as it is for a Layer that holds none', () => {
		expect(tree.select(['a', 'a1'], 'a2')).toEqual(['a', 'a1']);
		expect(tree.select(['a', 'a1'], 'c')).toEqual(['a', 'a1']);
	});

	it('opens nothing inside a closed Layer, whatever it is asked', () => {
		const placement = tree.place(['a1']);
		expect([...placement.shown]).toEqual(['a', 'b', 'c']);
		expect(placement.span.size).toBe(0);
	});
});

describe('layersLayout and layersDrawing, a parallel Layer', () => {
	const layers: LayerRef[] = [
		{ id: 'a' },
		{ id: 'p', parallel: true },
		{ id: 'p1', parent: 'p' },
		{ id: 'p1x', parent: 'p1' },
		{ id: 'p2', parent: 'p' },
		{ id: 'p2x', parent: 'p2' },
		{ id: 'b' },
		{ id: 'b1', parent: 'b' },
	];
	const tree = layersLayout(layers);
	const drawn = layersDrawing(layers);
	const plain = layersDrawing([{ id: 'a' }, { id: 'a1', parent: 'a' }]);

	it('lists its alternatives straight after it, before the Layers inside them', () => {
		expect(drawn.order).toEqual(['a', 'p', 'p1', 'p2', 'p1x', 'p2x', 'b', 'b1']);
	});

	it('paints the Layers inside its alternatives first, then the alternatives, back to front', () => {
		expect(drawn.paint).toEqual(['b1', 'b', 'p2x', 'p1x', 'p', 'p1', 'p2', 'a']);
	});

	it('folds nothing, while each other Layer that holds some folds them, an alternative too', () => {
		expect(drawn.order.filter((id) => drawn.drawing(id).folds)).toEqual(['p1', 'p2', 'b']);
	});

	it('draws no Slab for itself, and a Slab and leader for each alternative', () => {
		const { leader } = tree.place([]);
		expect(drawn.drawing('p').faces).toBeUndefined();
		expect(leader.has('p')).toBe(false);
		for (const id of ['p1', 'p2']) {
			expect(drawn.drawing(id).faces).toBeDefined();
			expect(leader.has(id)).toBe(true);
		}
	});

	it('widens the drawing on both sides for its alternatives, and moves every label right of them', () => {
		const { view } = layersLayout([{ id: 'a' }, { id: 'a1', parent: 'a' }]);
		expect(tree.view.x).toBeLessThan(view.x);
		expect(tree.view.x + tree.view.width).toBeGreaterThan(view.x + view.width);
		// The Slabs' share of the drawing ends before its labels start.
		expect(tree.view.x + tree.view.slabs).toBeLessThan(drawn.drawing('a').labelX);
		expect(drawn.drawing('a').labelX).toBeGreaterThan(plain.drawing('a').labelX);
		// Each level's labels still start a step further right than the level above's.
		expect(drawn.drawing('p1').labelX - drawn.drawing('a').labelX).toBe(
			plain.drawing('a1').labelX - plain.drawing('a').labelX,
		);
	});

	it('shows its alternatives whatever is open', () => {
		expect([...tree.place([]).shown]).toEqual(['a', 'p', 'p1', 'p2', 'b']);
		expect([...tree.place(['b']).shown]).toEqual(['a', 'p', 'p1', 'p2', 'b', 'b1']);
	});

	it('is selected without folding anything or closing the open branch', () => {
		expect(tree.select([], 'p')).toEqual([]);
		expect(tree.select(['b'], 'p')).toEqual(['b']);
		expect(tree.select(['p2'], 'p')).toEqual(['p2']);
	});

	it('opens an alternative that holds Layers and closes every other branch, the other alternative’s too', () => {
		expect(tree.select([], 'p1')).toEqual(['p1']);
		expect(tree.select(['p1'], 'p2')).toEqual(['p2']);
		expect(tree.select(['b'], 'p2')).toEqual(['p2']);
	});

	it('closes an open alternative in one step, as Esc does', () => {
		expect(tree.select(['p2'], 'p2')).toEqual([]);
	});
});
