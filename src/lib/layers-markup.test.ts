import { beforeEach, describe, expect, it } from 'vitest';
import { type Layer, stack } from '../data/stack.ts';
import { layersDrawing, layersLayout } from './layers-layout.ts';
import { layerOf, layerRefs, type StackLayer, stackMarkup } from './layers-markup.ts';
import { dataset, layer } from './test-support.ts';

// A test that checks nothing for some Layers is left out for them, not run empty.
beforeEach(() => {
	expect.hasAssertions();
});

/** A small tree: a Layer that folds two levels, a parallel row whose first alternative folds, and a leaf. */
const tree: Layer[] = [
	layer('a', { children: [layer('a1', { children: [layer('a1x')] }), layer('a2')] }),
	layer('p', {
		parallel: true,
		children: [layer('p1', { children: [layer('p1x')] }), layer('p2')],
	}),
	layer('b'),
];

const of = (layers: readonly StackLayer[]) => {
	const byId = new Map(layers.map((entry) => [entry.layer.id, entry]));
	return (id: string) => {
		const entry = byId.get(id);
		if (!entry) throw new Error(`No Layer "${id}" in the markup.`);
		return entry;
	};
};

/** The custom properties a `style` attribute sets, by name. */
const props = (style = '') =>
	new Map(
		[...style.matchAll(/(--[\w-]+): ([^;]+)/g)].map(([, name = '', value = '']) => [
			name,
			Number(value),
		]),
	);

describe('stackMarkup, a small tree', () => {
	const markup = stackMarkup(tree);
	const at = of(markup.layers);
	const ids = (layers: readonly StackLayer[]) => layers.map(({ layer }) => layer.id);

	it('lists every Layer before those inside it, and a parallel Layer’s alternatives straight after it', () => {
		expect(ids(markup.layers)).toEqual(['a', 'a1', 'a1x', 'a2', 'p', 'p1', 'p2', 'p1x', 'b']);
	});

	it('paints the Slabs bottom first, the parallel Layer drawing none of its own', () => {
		expect(markup.slabs.map(({ attributes }) => attributes['data-id'])).toEqual([
			'b',
			'p1x',
			'p1',
			'p2',
			'a2',
			'a1x',
			'a1',
			'a',
		]);
		expect(at('p').slab).toBeUndefined();
		// The same Slabs each Layer carries.
		for (const slab of markup.slabs) expect(at(slab.attributes['data-id']).slab).toBe(slab);
	});

	it('folds each Layer that holds others but a parallel one, and marks only those expandable', () => {
		const folding = markup.layers.filter(({ label }) => label['aria-expanded']);
		expect(ids(folding)).toEqual(['a', 'a1', 'p1']);
		for (const { label } of folding) expect(label['aria-expanded']).toBe('false');
		expect(at('p').label['aria-expanded']).toBeUndefined();
	});

	it('draws a bracket for every Layer that holds others, a parallel one included', () => {
		const brackets = markup.layers.flatMap(({ bracket }) => (bracket ? [bracket['data-for']] : []));
		expect(brackets).toEqual(['a', 'a1', 'p', 'p1']);
	});

	it('points each label at the buttons of the Layers it folds, then at the detail area', () => {
		expect(markup.detailArea).toEqual({ id: 'stack-detail' });
		const controls = Object.fromEntries(
			markup.layers.map(({ layer, label }) => [layer.id, label['aria-controls']]),
		);
		expect(controls).toEqual({
			a: 'stack-layer-a1 stack-layer-a2 stack-detail',
			a1: 'stack-layer-a1x stack-detail',
			a1x: 'stack-detail',
			a2: 'stack-detail',
			p: 'stack-detail',
			p1: 'stack-layer-p1x stack-detail',
			p2: 'stack-detail',
			p1x: 'stack-detail',
			b: 'stack-detail',
		});
		expect(at('a1').label.id).toBe('stack-layer-a1');
	});

	it('gives each Layer its depth', () => {
		const depths = markup.layers.map(({ label }) => label['data-depth']);
		expect(depths).toEqual(['0', '1', '2', '1', '0', '1', '1', '2', '0']);
	});

	it('carries each Layer as given, whose words its label and detail show, and gives it its detail', () => {
		expect(at('a2').layer).toBe(tree[0]?.children?.[1]);
		expect(at('a2').layer).toMatchObject({ label: 'Label a2', sub: 'What a2 does' });
		expect(at('a2').detail).toEqual({ 'data-detail': 'a2' });
	});
});

describe('stackMarkup, the stack', () => {
	const markup = stackMarkup(stack);
	const drawn = layersDrawing(layerRefs(stack));
	const { view, place } = layersLayout(layerRefs(stack));
	const closed = place([]);
	const shown = (id: string) => closed.shown.has(id);

	it('reads back every Layer from its button with layerOf, as the script does', () => {
		const refs = layerRefs(stack);
		expect(markup.layers.map(({ label }) => layerOf({ dataset: dataset(label) }))).toEqual(
			drawn.order.map((id) => {
				const ref = refs.find((each) => each.id === id);
				return { id, parent: ref?.parent, parallel: ref?.parallel === true };
			}),
		);
	});

	it('lists and paints the Layers in the drawing’s orders, as tall and wide as it', () => {
		expect(markup.layers.map(({ layer }) => layer.id)).toEqual(drawn.order);
		expect(markup.slabs.map(({ attributes }) => attributes['data-id'])).toEqual(
			drawn.paint.filter((id) => drawn.drawing(id).faces),
		);
		expect(markup.view).toEqual({ ...view, height: closed.height });
	});

	it('names only buttons and the detail area in aria-controls', () => {
		const targets = new Set([markup.detailArea.id, ...markup.layers.map(({ label }) => label.id)]);
		for (const { label } of markup.layers) {
			for (const id of label['aria-controls'].split(' ')) expect(targets).toContain(id);
		}
	});

	it('shows the closed stack as the layout places it, as the script does once a reader closes it', () => {
		for (const { layer, label, slab, bracket } of markup.layers) {
			const { id } = layer;
			expect(props(label.style), id).toEqual(
				new Map([
					['--x', drawn.drawing(id).labelX],
					['--y', closed.y.get(id)],
				]),
			);
			expect(label['data-shown'], id).toBe(shown(id) ? '' : undefined);
			if (slab) {
				expect(props(slab.attributes.style), id).toEqual(new Map([['--y', closed.slab.get(id)]]));
				expect(slab.attributes['data-shown'], id).toBe(shown(id) ? '' : undefined);
				expect(slab.leader, id).toBe(closed.leader.get(id));
			}
			if (bracket) {
				expect(props(bracket.style), id).toEqual(
					new Map([
						['--y', closed.y.get(id)],
						['--len', closed.span.get(id) ?? 0],
					]),
				);
				expect(bracket['data-shown'], id).toBe(closed.span.has(id) ? '' : undefined);
			}
		}
	});

	it('draws each Slab and bracket as the drawing says', () => {
		for (const { layer, slab, bracket } of markup.layers) {
			const { faces, bracketX } = drawn.drawing(layer.id);
			expect(slab?.faces, layer.id).toEqual(faces);
			expect(bracket?.d, layer.id).toBe(layer.children ? `M${bracketX} 0V1` : undefined);
		}
	});
});
