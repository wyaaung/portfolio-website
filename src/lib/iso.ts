/**
 * Isometric projection and the Slab it draws, in the build and, through layers-layout.ts, in the
 * Stack's script in the browser, so it imports no Node or DOM API, and nothing from the content
 * schema. Axes: x to the lower right, y to the lower left, z up. Only this module projects them
 * onto the screen: a layout reads a Slab's corners by name, and projects points of its own only to
 * mark a face. The layouts still place Slabs in the drawing's space, so they know the axes too:
 * stack-layout.ts stacks Slabs up z, and layers-layout.ts centres a Slab under a point of the ground
 * and stands a parallel row's alternatives along the ground's x − y diagonal, which runs straight
 * across the screen.
 */
import type { Point } from './point.ts';

const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);

export type Vec3 = readonly [x: number, y: number, z: number];

const project = ([x, y, z]: Vec3): Point => ({ x: (x - y) * COS, y: (x + y) * SIN - z });

/** To two decimal places: enough for a drawing, and short in the markup. */
export const round = (n: number) => Math.round(n * 100) / 100;

/** A closed path through points on screen. */
const path = (points: readonly Point[]): string =>
	`M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}Z`;

/** A closed path through points in the drawing's space, such as a mark on a Slab's top face. */
export const polygon = (points: readonly Vec3[]): string => path(points.map(project));

export interface SlabFaces {
	top: string;
	left: string;
	right: string;
}

/** A Slab's four corners at its top or at its bottom, on screen, each named for where it sits. */
interface Corners {
	/** The highest. */
	back: Point;
	right: Point;
	/** The lowest. */
	front: Point;
	left: Point;
}

/** A ground-aligned Slab, as it shows on screen. */
export interface Slab {
	/** The three faces that show: its top, and its sides either side of its front corner. */
	faces: SlabFaces;
	top: Corners;
	bottom: Corners;
	/** The bottom of its outline: its bottom's left, front and right corners. */
	outline: readonly [left: Point, front: Point, right: Point];
	/** The centre of its top face. */
	centre: Point;
	/** From its left corner across to its right: 2 · size · cos 30° for a square Slab. */
	width: number;
	/** Where its leader starts: LEADER_GAP right of its top face's right corner, rounded. */
	leader: Point;
}

/**
 * A leader: a line from a Slab at (x1, y) across to its label at x2. The Stack's may turn on
 * the way, to reach a label that sits off level.
 */
export interface Leader {
	x1: number;
	y: number;
	x2: number;
}

/** How far right of a Slab's right corner its leader starts, so the line never touches the Slab. */
const LEADER_GAP = 4;

/**
 * The Slab between two of its corners: the one where x, y and z are least, at the back and
 * underneath, and the opposite one.
 */
export function slabBetween([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3): Slab {
	const cornersAt = (z: number): Corners => ({
		back: project([x0, y0, z]),
		right: project([x1, y0, z]),
		front: project([x1, y1, z]),
		left: project([x0, y1, z]),
	});
	const top = cornersAt(z1);
	const bottom = cornersAt(z0);
	return {
		faces: {
			top: path([top.back, top.right, top.front, top.left]),
			left: path([top.left, top.front, bottom.front, bottom.left]),
			right: path([top.right, top.front, bottom.front, bottom.right]),
		},
		top,
		bottom,
		outline: [bottom.left, bottom.front, bottom.right],
		centre: project([(x0 + x1) / 2, (y0 + y1) / 2, z1]),
		width: (x1 - x0 + (y1 - y0)) * COS,
		leader: { x: round(top.right.x + LEADER_GAP), y: round(top.right.y) },
	};
}
