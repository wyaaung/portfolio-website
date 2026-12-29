/**
 * The layout of a flow (boxes on a grid, joined by edges), as a deep module: nodes and edges go in,
 * and every box, edge and the viewBox come out. Its interface is the seam between layout and
 * drawing: Flow.astro draws `fullFlow`. `clashes` says where that drawing would mislead, for the
 * schema (diagram.ts) to refuse.
 */
import type { FlowEdge, FlowNode } from './diagram.ts';
import type { Point } from './point.ts';

/** What the layout reads from a node and an edge. The rest passes through untouched. */
type NodeInput = Pick<FlowNode, 'id' | 'col' | 'row' | 'sub'>;
type EdgeInput = Pick<FlowEdge, 'from' | 'to'>;

export interface Box<N> {
	/** The node as given, for its words and tone. */
	node: N;
	x: number;
	y: number;
	width: number;
	height: number;
}

interface LabelledBox<N> extends Box<N> {
	/** Where the label is centred, and the sub-label under it. */
	labelAt: Point;
	subAt: Point;
}

/** A straight arrow between two boxes' edges. */
interface Arrow<E> {
	/** The edge as given, for its label and tone. */
	edge: E;
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	/** Above a level arrow, and beside any other, clear of the line. */
	labelAt: Point & { anchor: 'start' | 'middle' };
}

export interface FullFlow<N, E> {
	viewBox: string;
	boxes: LabelledBox<N>[];
	edges: Arrow<E>[];
}

interface Flow<N, E> {
	nodes: readonly N[];
	edges: readonly E[];
}

interface Grid {
	box: { width: number; height: number };
	/** From one box's top-left corner to the next box's, across and down. */
	pitch: { x: number; y: number };
	/** Room between the outermost boxes and the viewBox's edge. */
	margin: Point;
}

/** Each box is centred in a 250 × 112 cell, 12 in from the viewBox's edge. */
const GRID: Grid = {
	box: { width: 176, height: 64 },
	pitch: { x: 250, y: 112 },
	margin: { x: 12 + (250 - 176) / 2, y: 12 + (112 - 64) / 2 },
};
/** Clearance between an arrow and the box it leaves, and the box it points at (room for the head). */
const START_GAP = 6;
const END_GAP = 9;

/**
 * Places each node's box, and finds the boxes at each edge's ends. The viewBox starts at 0 0 and
 * holds every box. Throws if an edge names a node that isn't in `nodes`, which `flowSchema` rejects
 * first.
 */
function place<N extends NodeInput, E extends EdgeInput>({ nodes, edges }: Flow<N, E>) {
	const { box, pitch, margin } = GRID;
	const boxes = new Map(
		nodes.map((node): [string, Box<N>] => [
			node.id,
			{
				node,
				x: margin.x + node.col * pitch.x,
				y: margin.y + node.row * pitch.y,
				...box,
			},
		]),
	);
	const boxOf = (id: string, edge: E): Box<N> => {
		const found = boxes.get(id);
		if (!found) {
			throw new Error(
				`Flow edge ${edge.from} → ${edge.to} names node "${id}", which isn't one of its nodes (${[...boxes.keys()].join(', ')}).`,
			);
		}
		return found;
	};
	const ends = edges.map((edge) => ({
		edge,
		from: boxOf(edge.from, edge),
		to: boxOf(edge.to, edge),
	}));

	const cols = Math.max(...nodes.map((node) => node.col)) + 1;
	const rows = Math.max(...nodes.map((node) => node.row)) + 1;
	const width = (cols - 1) * pitch.x + box.width + margin.x * 2;
	const height = (rows - 1) * pitch.y + box.height + margin.y * 2;

	return { boxes: [...boxes.values()], ends, viewBox: `0 0 ${width} ${height}` };
}

const centre = (box: Box<unknown>): Point => ({
	x: box.x + box.width / 2,
	y: box.y + box.height / 2,
});

/** Where the segment from a box's centre towards `target` leaves the box, `gap` outside it. */
function exitPoint(box: Box<unknown>, target: Point, gap: number): Point {
	const c = centre(box);
	const dx = target.x - c.x;
	const dy = target.y - c.y;
	const scale = Math.min(
		dx === 0 ? Number.POSITIVE_INFINITY : (box.width / 2 + gap) / Math.abs(dx),
		dy === 0 ? Number.POSITIVE_INFINITY : (box.height / 2 + gap) / Math.abs(dy),
	);
	return { x: c.x + dx * scale, y: c.y + dy * scale };
}

/** A straight arrow between two boxes, from just outside one's edge to just short of the other's. */
function arrowBetween(from: Box<unknown>, to: Box<unknown>): [start: Point, end: Point] {
	return [exitPoint(from, centre(to), START_GAP), exitPoint(to, centre(from), END_GAP)];
}

/**
 * Where an arrow's label goes, by its middle: over a level arrow, right of an upright one, and right
 * of a sloped one on the side it falls away from, above where it runs down to the right and below
 * where it runs down to the left. So the label's outline, in the paper's colour, hides none of it.
 */
function labelOn(start: Point, end: Point): Arrow<unknown>['labelAt'] {
	const [dx, dy] = [end.x - start.x, end.y - start.y];
	const [x, y] = [(start.x + end.x) / 2, (start.y + end.y) / 2];
	if (dy === 0) return { x, y: y - 8, anchor: 'middle' };
	if (dx === 0) return { x: x + 8, y: y + 4, anchor: 'start' };
	return { x: x + 10, y: dx * dy > 0 ? y - 6 : y + 14, anchor: 'start' };
}

/** Whether the line from `start` to `end` enters `box`: whether it still has length once cut to it. */
function enters([start, end]: [Point, Point], box: Box<unknown>): boolean {
	let [from, to] = [0, 1];
	for (const [axis, size] of [
		['x', 'width'],
		['y', 'height'],
	] as const) {
		const [at, by] = [start[axis], end[axis] - start[axis]];
		const [near, far] = [box[axis] - at, box[axis] + box[size] - at];
		if (by === 0) {
			if (near >= 0 || far <= 0) return false;
			continue;
		}
		from = Math.max(from, Math.min(near / by, far / by));
		to = Math.min(to, Math.max(near / by, far / by));
	}
	return from < to;
}

/**
 * Where a flow's arrows mislead, each as a sentence naming the edges: one that runs behind a box it
 * doesn't join, so it reads as joining it, and two between the same boxes, which draw one line.
 */
export function clashes(flow: Flow<NodeInput, EdgeInput>): string[] {
	const { boxes, ends } = place(flow);
	const name = ({ from, to }: EdgeInput) => `${from} → ${to}`;
	const behind = ends.flatMap(({ edge, from, to }) =>
		boxes
			.filter((box) => box !== from && box !== to && enters(arrowBetween(from, to), box))
			.map((box) => `Edge ${name(edge)} runs behind node "${box.node.id}".`),
	);
	const doubled = flow.edges.flatMap((one, i) =>
		flow.edges
			.slice(i + 1)
			.filter(
				(other) =>
					(one.from === other.from && one.to === other.to) ||
					(one.from === other.to && one.to === other.from),
			)
			.map((other) => `Edges ${name(one)} and ${name(other)} draw one line.`),
	);
	return [...behind, ...doubled];
}

/** Lays out a flow with arrows and words. The viewBox holds every box, arrow and start of a label. */
export function fullFlow<N extends NodeInput, E extends EdgeInput>(
	flow: Flow<N, E>,
): FullFlow<N, E> {
	const { boxes, ends, viewBox } = place(flow);
	return {
		viewBox,
		boxes: boxes.map((box): LabelledBox<N> => {
			const { x, y } = centre(box);
			return {
				...box,
				labelAt: { x, y: box.node.sub ? y - 4 : y + 5 },
				subAt: { x, y: y + 15 },
			};
		}),
		edges: ends.map(({ edge, from, to }): Arrow<E> => {
			const [start, end] = arrowBetween(from, to);
			return {
				edge,
				x1: start.x,
				y1: start.y,
				x2: end.x,
				y2: end.y,
				labelAt: labelOn(start, end),
			};
		}),
	};
}
