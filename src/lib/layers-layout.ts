/**
 * The geometry of the Stack (ADR 0003): for any open branch, `place` says where every Layer sits and
 * `select` which branch a pick opens. The browser runs both, so what only the build needs,
 * `layersDrawing`, stays out of `layersLayout`. A module apart from stack-layout.ts, which lays out a
 * short, flat stack once and bakes each Slab's height into its paths; here each Slab is drawn once,
 * with its top face at height 0, and moved.
 *
 * Every label is one row of a list, ROW tall, so nothing is measured, and the build and the browser
 * give the same places. Units are SVG user units.
 *
 * A parallel Layer draws no Slab of its own: its alternatives stand side by side at one height, level
 * with the middle of their labels. The rightmost one's leader leaves its right corner; the others'
 * leave their back right edges and pass behind the ones to their right. As those leaders meet labels
 * off their level, each turns in a gutter before the labels, in order, so no two cross.
 */
import { type Leader, round, type Slab, type SlabFaces, slabBetween } from './iso.ts';
import type { Point } from './point.ts';

/** The drawing's width with the labels beside it, in CSS pixels at the default text size: 35rem. */
export const COLUMN = 560;
/** The labels' share of it, at the top level: room for the longest name on one line. */
const LABELS = 240;
/** From one label's middle to the next one's: a 44px target (WCAG 2.5.5), and a little air. */
export const ROW = 47;

/** Each depth's Slabs: the side of the square, 20 narrower at each, so it nests inside the one above. */
const LEVELS: readonly { size: number; thick: number }[] = [
	{ size: 140, thick: 9 },
	{ size: 120, thick: 6 },
	{ size: 100, thick: 4 },
];

/** How many levels deep the stack may go. */
export const DEPTHS = LEVELS.length;

/** Room left of the leftmost Slab corner, right of the rightmost, and below the lowest. */
const AIR = 8;
/** From the widest row's right corner to where the top level's labels start: room for elbows. */
const GUTTER = 40;
/** How much further right each level's labels start. */
const LABEL_STEP = 16;

/** The gap between a parallel row's alternatives, corner to corner on screen. */
const TIP_GAP = 16;
/**
 * How far above the corners where the alternatives meet each one's leader runs, a step per
 * alternative to its right, so each runs apart from the next one's.
 */
const RUN_STEP = 12;
/** How many alternatives a parallel row can stand side by side. */
export const ALTERNATIVES = { min: 2, max: 3 } as const;

/** The first label's anchor, and so the top Slab's: its back corner sits just inside the drawing. */
const TOP = 76;
/** How far apart leaders turn in the gutter. */
const LANE = 5;

function levelAt(depth: number) {
	const level = LEVELS[depth];
	if (!level) throw new RangeError(`The Stack has no level at depth ${depth}.`);
	return level;
}

/** A Layer as the layout reads it. */
export interface LayerRef {
	id: string;
	/** The Layer it sits inside; none at the top level. */
	parent?: string | undefined;
	/** Its children are alternatives, side by side in its place, rather than folded inside it. */
	parallel?: boolean | undefined;
}

interface SlabDrawing {
	/** A parallel Layer has none. */
	faces?: SlabFaces;
	labelX: number;
	/** Where an open Layer's bracket runs down beside the labels of the Layers inside it. */
	bracketX: number;
	folds: boolean;
}

/** The drawing's left edge and width, in user units: the Slabs, then the labels' column. */
interface View {
	readonly x: number;
	readonly width: number;
	/** How much of the width the Slabs take, which is all there is of it where the names are a list. */
	readonly slabs: number;
}

export interface Placement {
	/** Each Layer's label anchor, at its middle. A hidden Layer sits at its parent's. */
	y: ReadonlyMap<string, number>;
	/**
	 * How far each Layer's drawing moves down: the height of its top face. The alternatives of a
	 * parallel row share the row's. A hidden Layer sits at its parent's, so it opens out of it.
	 */
	slab: ReadonlyMap<string, number>;
	/**
	 * Each Layer's leader, as a path in its Slab's drawing, moved with the Slab: from the Slab's
	 * right corner across to its label. An alternative's turns in the gutter before the labels. A
	 * parallel Layer has none: its label heads its alternatives' labels.
	 */
	leader: ReadonlyMap<string, string>;
	/** The Layers drawn in this state. */
	shown: ReadonlySet<string>;
	/**
	 * For each open Layer, and each shown parallel Layer: from its label anchor down to the label
	 * anchor of the last Layer inside it.
	 */
	span: ReadonlyMap<string, number>;
	/** The drawing's height, in user units; its top is at 0. */
	height: number;
}

export interface LayersLayout {
	view: View;
	place(open: readonly string[]): Placement;
	/**
	 * The open branch, top first, after a reader picks `id`. A closed Layer that folds others opens,
	 * and every other branch closes; an open one closes; any other leaves the branch as it is. A
	 * parallel Layer is never on the branch: its alternatives open as if they were at its level.
	 */
	select(open: readonly string[], id: string): string[];
}

interface LayersDrawing {
	/**
	 * Every Layer in the order its label is listed, top first: each Layer before the Layers inside
	 * it, and a parallel Layer's alternatives straight after it, before any Layer inside them.
	 */
	order: readonly string[];
	/** Every Layer, bottom first: the order to paint Slabs in, so each covers the ones behind it. */
	paint: readonly string[];
	drawing(id: string): SlabDrawing;
}

/** What a Layer draws, before it is placed. */
interface Geometry {
	/** A parallel Layer has none. */
	slab?: Slab;
	/**
	 * Where its leader starts, on screen: just clear of its Slab's right corner, or, for an
	 * alternative with another to its right, on its back right edge.
	 */
	start?: Point;
}

/** A Layer as the layout holds it: its place in the tree and its drawing. */
interface Layer extends Geometry {
	id: string;
	parent: Layer | undefined;
	depth: number;
	parallel: boolean;
	kids: Layer[];
	/** Its leader; none for a parallel Layer. Set once the labels' column is known. */
	leader?: Leader;
}

/** Whether the Layers inside it show only while it is open. */
const folds = (layer: Layer) => layer.kids.length > 0 && !layer.parallel;

/** A square Slab at `depth`'s size, centred under the ground point (x, y), its top at height 0. */
function square(depth: number, x: number, y: number): Slab {
	const { size, thick } = levelAt(depth);
	const h = size / 2;
	return slabBetween([x - h, y - h, -thick], [x + h, y + h, 0]);
}

/** A Slab's drawing, its leader starting at `start`: by default, just clear of its right corner. */
const slabGeometry = (slab: Slab, start: Point = slab.leader): Geometry => ({ slab, start });

/**
 * Alternative `i` of a parallel row of `n` at `depth`. The row runs along the ground's x − y diagonal,
 * which is straight across the screen, mirrored about the axis.
 */
function alternativeGeometry(depth: number, n: number, i: number): Geometry {
	// A step of (size, −size) on the ground moves a Slab its own width across the screen and none
	// down it, so a step of (d, −d) leaves TIP_GAP between one's right corner and the next's left.
	const { width } = square(depth, 0, 0);
	const d = (levelAt(depth).size * (width + TIP_GAP)) / width;
	const offset = (i - (n - 1) / 2) * d;
	const slab = square(depth, offset, -offset);
	if (i === n - 1) return slabGeometry(slab);
	// Up the back right edge, from the right corner towards the back one. The leader starts on the
	// Slab, where the edge hides the gap.
	const { right, back } = slab.top;
	const rise = (RUN_STEP * (n - 1 - i)) / (right.y - back.y);
	return slabGeometry(slab, {
		x: round(right.x + (back.x - right.x) * rise),
		y: round(right.y + (back.y - right.y) * rise),
	});
}

/**
 * `layers` as a tree, each with its drawing, and the frame they and their labels sit in. stack.ts has
 * checked them, so nothing here does.
 */
function frame(layers: readonly LayerRef[]) {
	const kids = new Map<string, number>();
	for (const { parent } of layers) {
		if (parent !== undefined) kids.set(parent, (kids.get(parent) ?? 0) + 1);
	}
	// Parents first, so each Layer is drawn centred under its parent, on the axis.
	const byId = new Map<string, Layer>();
	for (const { id, parent: parentId, parallel } of layers) {
		const parent = parentId === undefined ? undefined : byId.get(parentId);
		const depth = parent ? parent.depth + 1 : 0;
		const geometry: Geometry = parent?.parallel
			? alternativeGeometry(parent.depth, kids.get(parent.id) ?? 0, parent.kids.length)
			: parallel
				? {}
				: slabGeometry(square(depth, 0, 0));
		const layer: Layer = {
			id,
			parent,
			depth,
			parallel: parallel === true,
			kids: [],
			...geometry,
		};
		parent?.kids.push(layer);
		byId.set(id, layer);
	}
	const all = [...byId.values()];

	// The labels start right of the widest row, and take LABELS of the COLUMN's pixels.
	const outlines = all.flatMap(({ slab }) => (slab ? [slab.outline] : []));
	const left = Math.floor(Math.min(...outlines.map(([l]) => l.x))) - AIR;
	const right = Math.ceil(Math.max(...outlines.map(([, , r]) => r.x)));
	const labelX = (depth: number) => right + GUTTER + LABEL_STEP * depth;
	const width = Math.round((labelX(0) - left) / (1 - LABELS / COLUMN));
	const view: View = { x: left, width, slabs: right + AIR - left };

	for (const layer of all) {
		const { start } = layer;
		if (start) layer.leader = { x1: start.x, y: start.y, x2: labelX(layer.depth) - 6 };
	}

	const tops = all.filter((layer) => !layer.parent);
	const listed = (layer: Layer): Layer[] =>
		layer.parallel
			? [layer, ...layer.kids, ...layer.kids.flatMap((kid) => listed(kid).slice(1))]
			: [layer, ...layer.kids.flatMap(listed)];
	const layerWith = (id: string) => {
		const layer = byId.get(id);
		if (!layer) throw new RangeError(`The Stack has no Layer "${id}".`);
		return layer;
	};
	return { tops, inOrder: tops.flatMap(listed), view, right, labelX, layerWith };
}

/** Lays out `layers`, listed in reading order: each Layer before the Layers inside it. */
export function layersLayout(layers: readonly LayerRef[]): LayersLayout {
	const { inOrder, view, right, labelX, layerWith } = frame(layers);
	/** From one label's anchor to the next one's, in user units. */
	const row = (ROW * view.width) / COLUMN;
	/** The gutter where leaders turn, between the widest row and the labels' brackets, clear of both. */
	const gutter = { start: right + AIR, end: labelX(0) - 20 };

	/** The Layer and the Layers it sits inside, top first, leaving out parallel ones. */
	const branch = (layer: Layer | undefined): string[] =>
		layer ? [...branch(layer.parent), ...(layer.parallel ? [] : [layer.id])] : [];

	/**
	 * The Layers shown with `open` open, in order: the top level, and the Layers inside a shown
	 * Layer that is open or parallel. Open means asked for, folding Layers inside it, and shown.
	 */
	const visible = (open: readonly string[]) => {
		const shown = new Set<Layer>();
		for (const layer of inOrder) {
			const { parent } = layer;
			const opens = !parent || parent.parallel || (folds(parent) && open.includes(parent.id));
			if (opens && (!parent || shown.has(parent))) shown.add(layer);
		}
		return shown;
	};

	/**
	 * How far below its own label a parallel row's Slabs stand. Its label comes a row above its first
	 * alternative's, and the Slabs stand where, on the whole, the leaders to those labels turn least.
	 */
	const drop = ({ kids }: Layer) =>
		kids.reduce((sum, { leader }, i) => sum + (i + 1) * row - (leader?.y ?? 0), 0) / kids.length;

	/**
	 * Each shown alternative's leader's turn in the gutter: in order down the row, those turning up
	 * from its start and those turning down from its end, LANE apart, so no two cross.
	 */
	const elbowsOf = ({ kids }: Layer, first: number, slab: number) => {
		const down = kids.map(({ leader }, i) => first + (i + 1) * row > slab + (leader?.y ?? 0));
		return kids.map((_, i) => {
			const before = down.slice(0, i).filter((way) => way === down[i]).length;
			return down[i] ? gutter.end - before * LANE : gutter.start + before * LANE;
		});
	};

	return {
		view,
		place(open) {
			const shown = visible(open);
			const y = new Map<string, number>();
			const slab = new Map<string, number>();
			const elbow = new Map<string, number>();
			const span = new Map<string, number>();
			let next = TOP;
			let bottom = 0;
			for (const layer of inOrder) {
				const { id, parent } = layer;
				if (!shown.has(layer)) {
					// At its parent's place, so it opens out of it. The top level always shows.
					y.set(id, y.get(parent?.id ?? '') ?? TOP);
					slab.set(id, slab.get(parent?.id ?? '') ?? TOP);
					continue;
				}
				const at = round(next);
				next += row;
				y.set(id, at);
				slab.set(id, parent?.parallel ? (slab.get(parent.id) ?? at) : at);
				if (layer.parallel) {
					const stands = round(at + drop(layer));
					slab.set(id, stands);
					for (const [i, x] of elbowsOf(layer, at, stands).entries()) {
						const kid = layer.kids[i];
						if (kid) elbow.set(kid.id, x);
					}
				}
				if (parent) span.set(parent.id, at - (y.get(parent.id) ?? at));
				const front = layer.slab?.outline[1].y ?? 0;
				bottom = Math.max(bottom, (slab.get(id) ?? at) + front, at + row / 2);
			}
			const leader = new Map<string, string>();
			for (const { id, leader: line } of inOrder) {
				if (!line) continue;
				const turn = elbow.get(id);
				// Across from the Slab to its elbow, up or down to its label's line, and across to it.
				const bend =
					turn === undefined ? '' : `H${turn}V${round((y.get(id) ?? 0) - (slab.get(id) ?? 0))}`;
				leader.set(id, `M${line.x1} ${line.y}${bend}H${line.x2}`);
			}
			return {
				y,
				slab,
				leader,
				shown: new Set([...shown].map(({ id }) => id)),
				span,
				height: Math.ceil(bottom + AIR),
			};
		},
		select(open, id) {
			const layer = layerWith(id);
			if (open.includes(id)) return branch(layer.parent);
			if (folds(layer)) return branch(layer);
			return [...open];
		},
	};
}

/** How to draw each of `layers`, and the orders to list and paint them in. Only the build calls it. */
export function layersDrawing(layers: readonly LayerRef[]): LayersDrawing {
	const { tops, inOrder, labelX, layerWith } = frame(layers);
	// The Layers inside a parallel row's alternatives hang below them; then come the alternatives,
	// back to front.
	const painted = (layer: Layer): Layer[] =>
		layer.parallel
			? [
					...[...layer.kids].reverse().flatMap((kid) => painted(kid).slice(0, -1)),
					layer,
					...layer.kids,
				]
			: [...[...layer.kids].reverse().flatMap(painted), layer];
	return {
		order: inOrder.map(({ id }) => id),
		paint: [...tops]
			.reverse()
			.flatMap(painted)
			.map(({ id }) => id),
		drawing(id) {
			const layer = layerWith(id);
			const at = labelX(layer.depth);
			return {
				...(layer.slab && { faces: layer.slab.faces }),
				labelX: at,
				bracketX: at - 6,
				folds: folds(layer),
			};
		},
	};
}
