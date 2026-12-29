/**
 * The layout of a stack Diagram, as a deep module: its Layers go in, and every Slab's path, point
 * and the viewBox come out. Its interface is the seam between layout and drawing: IsoStack.astro
 * draws `fullStack`. Sizes, margins and the gap rule stay in here. The Stack's exploding stack has its
 * own layout, layers-layout.ts.
 */
import type { Pattern, StackLayer } from './diagram.ts';
import { type Leader, polygon, type Slab, type SlabFaces, slabBetween } from './iso.ts';
import type { Point } from './point.ts';

/** What the layout reads from a Layer. The rest of it (label, sub) passes through untouched. */
type StackLayerInput = Pick<StackLayer, 'pattern' | 'accent'>;

/** A Layer's Slab in a stack Diagram: iso.ts's faces, with the marks of the Layer's pattern. */
interface DiagramSlab<L> {
	/** The Layer as given, for its words and accent. */
	layer: L;
	/** Place in the stack: 0 is the bottom Slab. */
	level: number;
	faces: SlabFaces;
	/** The paths of the Layer's pattern on the top face. */
	marks: string[];
}

interface LabelledSlab<L> extends DiagramSlab<L> {
	/** Centre of the top face: where the request crosses this Layer. */
	hop: Point;
	/** From the top face's right corner to the label. */
	leader: Leader;
	/** The room for the label and the sub under it, which wrap in it. */
	words: { x: number; y: number; width: number; height: number };
}

export interface FullStack<L> {
	viewBox: string;
	/** Bottom first, so upper Slabs paint over lower ones. */
	slabs: LabelledSlab<L>[];
	/** The request's dashed line, from the top of the viewBox down to the bottom Slab's hop. */
	requestPath: { x: number; y1: number; y2: number };
}

interface Sizes {
	/** Side of each square Slab. */
	size: number;
	thick: number;
	/** From one Slab's underside to the next one's. */
	gap: number;
}

/**
 * The full Diagram draws a hop at the centre of each top face. The hop sits size / 2 + thick above
 * the lowest point of its Slab's underside, and the Slab above reaches down to gap above that, so the hop stays visible
 * only while gap > size / 2 + thick. stack-layout.test.ts checks it.
 */
const FULL: Sizes = { size: 150, thick: 10, gap: 100 };
/** Where labels start, and the room left for them to the right. */
const LABEL_X = 172;
const LABEL_ROOM = 172;
/** How far a label's first line rises above its leader, so that its sub is just under it. */
const LABEL_RISE = 17;
/** Room around the Slabs. */
const FULL_MARGIN = 10;

/** Tiles on a Slab's top face, inset from its edges and apart by a gutter. */
function cells(size: number, z: number, cols: number, rows: number): string[] {
	const inset = size * 0.12;
	const gutter = size * 0.06;
	const span = size - inset * 2;
	const w = (span - gutter * (cols - 1)) / cols;
	const h = (span - gutter * (rows - 1)) / rows;
	const tiles: string[] = [];
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const x0 = inset + c * (w + gutter);
			const y0 = inset + r * (h + gutter);
			tiles.push(
				polygon([
					[x0, y0, z],
					[x0 + w, y0, z],
					[x0 + w, y0 + h, z],
					[x0, y0 + h, z],
				]),
			);
		}
	}
	return tiles;
}

/** Parallel lines across a Slab's top face, from one inset edge to the other; one line is centred. */
function lines(size: number, z: number, count: number): string[] {
	const inset = size * 0.16;
	const step = (size - inset * 2) / Math.max(1, count - 1);
	return Array.from({ length: count }, (_, i) => {
		const y = count === 1 ? size / 2 : inset + i * step;
		return polygon([
			[inset, y, z],
			[size - inset, y, z],
		]).replace(/Z$/, '');
	});
}

/** The marks a pattern draws on the top face of a Slab of side `size`, at height `z`. */
function patternMarks(pattern: Pattern | undefined, size: number, z: number): string[] {
	switch (pattern?.kind) {
		case 'cells':
			return cells(size, z, pattern.cols, pattern.rows);
		case 'lines':
			return lines(size, z, pattern.count);
		case undefined:
			return [];
	}
}

/**
 * Each Layer's Slab, bottom first, so upper Slabs paint over lower ones, with iso.ts's drawing of
 * it; and the drawings of the lowest Slab and the highest, which bound the stack.
 */
function slabs<L extends StackLayerInput>(layers: readonly L[], { size, thick, gap }: Sizes) {
	const stood = [...layers].reverse().map((layer, level) => {
		const z = level * gap;
		const drawn = slabBetween([0, 0, z], [size, size, z + thick]);
		const slab: DiagramSlab<L> = {
			layer,
			level,
			faces: drawn.faces,
			marks: patternMarks(layer.pattern, size, z + thick),
		};
		return { slab, drawn };
	});
	const lowest = stood[0]?.drawn;
	const highest = stood.at(-1)?.drawn;
	if (!lowest || !highest) throw new RangeError('A stack Diagram needs at least one Layer.');
	return { stood, lowest, highest };
}

/** Where a Slab's hop, leader and words go, from iso.ts's drawing of it. */
const labelled = <L>(slab: DiagramSlab<L>, drawn: Slab): LabelledSlab<L> => ({
	...slab,
	hop: drawn.centre,
	leader: { x1: drawn.leader.x, y: drawn.leader.y, x2: LABEL_X - 8 },
	words: {
		x: LABEL_X,
		y: drawn.top.right.y - LABEL_RISE,
		width: LABEL_ROOM,
		// To the next Layer's words, less some air.
		height: FULL.gap - 8,
	},
});

/** Lays out `layers`, listed top first. The viewBox holds every Slab, mark, hop, leader and room for words. */
export function fullStack<L extends StackLayerInput>(layers: readonly L[]): FullStack<L> {
	const { thick } = FULL;
	const { stood, lowest, highest } = slabs(layers, FULL);
	// Room for the top label. The highest Slab's back corner rises above its label's anchor, so it
	// bounds the viewBox too.
	const minY = Math.min(highest.leader.y - 30, highest.top.back.y - FULL_MARGIN);
	// Room below the lowest Slab's front corner.
	const maxY = lowest.bottom.front.y + thick + 12;
	const minX = lowest.bottom.left.x - FULL_MARGIN;
	const maxX = LABEL_X + LABEL_ROOM;
	return {
		viewBox: `${Math.floor(minX)} ${Math.floor(minY)} ${Math.ceil(maxX - minX)} ${Math.ceil(maxY - minY)}`,
		slabs: stood.map(({ slab, drawn }) => labelled(slab, drawn)),
		requestPath: { x: lowest.centre.x, y1: minY + 10, y2: lowest.centre.y },
	};
}
