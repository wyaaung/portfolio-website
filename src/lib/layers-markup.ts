/**
 * The Stack's markup: for every Layer, the attributes TheStack.astro spreads on its label button,
 * Slab, bracket and detail. It owns the closed stack's places for the first paint, and the ids that
 * join a label to the Layers it folds and to the detail area. Where things go is layers-layout.ts's.
 *
 * The browser takes only `layerOf` from here, so this imports only types from data/stack.ts, whose
 * checks stay out of the script.
 */
import type { Layer } from '../data/stack.ts';
import type { SlabFaces } from './iso.ts';
import { readingOrder, type StackEntry } from './layer-tree.ts';
import { type LayerRef, layersDrawing, layersLayout } from './layers-layout.ts';

/** A boolean attribute: present and empty, or left out. */
type Flag = '' | undefined;
const flag = (on: unknown): Flag => (on ? '' : undefined);

/** The detail area's id, which every label's `aria-controls` names. */
const DETAIL = 'stack-detail';
/** A Layer's button id has a prefix of its own, so no Layer's id can clash with another element's. */
const buttonId = (id: string) => `stack-layer-${id}`;

/** A Layer's place in the tree, as attributes on its button, for `layerOf` to read back. */
const layerAttributes = ({ id, parent, parallel }: LayerRef) => ({
	'data-id': id,
	'data-parent': parent,
	'data-parallel': flag(parallel),
});

/** The Layer a button stands for, from the attributes `layerAttributes` wrote. */
export const layerOf = ({ dataset }: Pick<HTMLElement, 'dataset'>): LayerRef => ({
	id: dataset.id ?? '',
	parent: dataset.parent,
	parallel: dataset.parallel !== undefined,
});

/** A Layer's label: a button that holds its name and picks it. */
export type Label = ReturnType<typeof layerAttributes> & {
	id: string;
	'data-depth': string;
	'data-shown': Flag;
	/** Only on a Layer that folds. */
	'aria-expanded': 'false' | undefined;
	/** The buttons of the Layers it folds, if any, then the detail area. */
	'aria-controls': string;
	style: string;
};

/** The markup of a Layer's Slab, as the build draws it for the first paint. */
interface SlabMarkup {
	attributes: { 'data-id': string; 'data-shown': Flag; style: string };
	faces: SlabFaces;
	/** Its leader's path. */
	leader: string | undefined;
}

/** A Layer as the Stack renders it. */
export interface StackLayer {
	/** The Layer, whose words its label and its detail show. */
	layer: Layer;
	label: Label;
	/** None for a parallel Layer, whose alternatives stand in its place. */
	slab: SlabMarkup | undefined;
	/** The line beside the labels of the Layers it holds; none where it holds none. */
	bracket: { 'data-for': string; 'data-shown': Flag; d: string; style: string } | undefined;
	/** Its detail, in the detail area. */
	detail: { 'data-detail': string };
}

interface StackMarkup {
	/** The drawing's left edge, width, how much of it the Slabs take, and its first-paint height. */
	view: { x: number; width: number; slabs: number; height: number };
	/**
	 * Every Layer, in the order its label is listed, top first: each before the Layers inside it,
	 * and a parallel Layer's alternatives straight after it, before any Layer inside them.
	 */
	layers: readonly StackLayer[];
	/** Every Slab, bottom first, so each paints over the ones below it. */
	slabs: readonly SlabMarkup[];
	/** The detail area's attributes. */
	detailArea: { id: string };
}

/** Every Layer of `stack` in reading order, as the layout reads it. */
export const layerRefs = (stack: readonly Layer[]): LayerRef[] =>
	readingOrder(stack).map(({ layer, ancestors }) => ({
		id: layer.id,
		parent: ancestors.at(-1)?.id,
		parallel: layer.parallel,
	}));

/** The Stack for the Layers of `stack`, as stack.ts parses them, ready to map to markup. */
export function stackMarkup(stack: readonly Layer[]): StackMarkup {
	const refs = layerRefs(stack);
	const { view, place } = layersLayout(refs);
	const drawn = layersDrawing(refs);
	const closed = place([]);
	const at = (map: ReadonlyMap<string, number>, id: string) => map.get(id) ?? 0;

	const render = ({ layer, ancestors }: StackEntry): StackLayer => {
		const { id } = layer;
		const { faces, labelX, bracketX, folds } = drawn.drawing(id);
		const folded = folds ? (layer.children ?? []) : [];
		const shown = flag(closed.shown.has(id));
		const y = at(closed.y, id);
		return {
			layer,
			label: {
				id: buttonId(id),
				...layerAttributes({ id, parent: ancestors.at(-1)?.id, parallel: layer.parallel }),
				'data-depth': String(ancestors.length),
				'data-shown': shown,
				'aria-expanded': folds ? 'false' : undefined,
				'aria-controls': [...folded.map((child) => buttonId(child.id)), DETAIL].join(' '),
				style: `--x: ${labelX}; --y: ${y}`,
			},
			slab: faces && {
				attributes: { 'data-id': id, 'data-shown': shown, style: `--y: ${at(closed.slab, id)}` },
				faces,
				leader: closed.leader.get(id),
			},
			bracket: layer.children && {
				'data-for': id,
				'data-shown': flag(closed.span.has(id)),
				d: `M${bracketX} 0V1`,
				style: `--y: ${y}; --len: ${at(closed.span, id)}`,
			},
			detail: { 'data-detail': id },
		};
	};
	const rendered = new Map(readingOrder(stack).map((entry) => [entry.layer.id, render(entry)]));
	/** The rendered Layers in `ids`' order. */
	const inOrder = (ids: readonly string[]) => ids.flatMap((id) => rendered.get(id) ?? []);

	return {
		view: { ...view, height: closed.height },
		layers: inOrder(drawn.order),
		slabs: inOrder(drawn.paint).flatMap(({ slab }) => slab ?? []),
		detailArea: { id: DETAIL },
	};
}
