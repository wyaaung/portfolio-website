/**
 * A point in a drawing, in its user units: x to the right, y down, as SVG has them. Every layout
 * and test names a point with this one type.
 */
export interface Point {
	x: number;
	y: number;
}
