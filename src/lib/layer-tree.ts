/**
 * The Stack's Layers as a tree, walked in reading order. data/stack.ts walks it to check the ids and
 * find each Layer's Blog, and lib/layers-markup.ts to render it. It imports only types, so
 * layers-markup.ts, which the Stack's script loads, takes nothing of stack.json or its checks from
 * here.
 */
import type { Layer } from '../data/stack.ts';

/** A Layer with its place in the stack. */
export interface StackEntry {
	layer: Layer;
	/** The Layers it sits inside, outermost first. */
	ancestors: readonly Layer[];
}

const walk = (layers: readonly Layer[], ancestors: readonly Layer[]): StackEntry[] =>
	layers.flatMap((layer) => [
		{ layer, ancestors },
		...walk(layer.children ?? [], [...ancestors, layer]),
	]);

/**
 * Every Layer of `layers` and the Layers inside them, in reading order: each one directly before
 * those inside it.
 */
export const readingOrder = (layers: readonly Layer[]): StackEntry[] => walk(layers, []);
