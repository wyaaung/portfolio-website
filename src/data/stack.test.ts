import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { readBlogsIn } from '../../scripts/blogs.mjs';
import { readingMinutes } from '../lib/blog.ts';
import { readingOrder } from '../lib/layer-tree.ts';
import { STACK_ID } from '../lib/paths.ts';
import { layerBlogs, layerById, parseStack, stack, stackFileSchema } from './stack.ts';

/** Each Blog's id: its file name, as the content loader gives it. */
const blogIds = new Set(readBlogsIn().all.map(({ id }) => id));

describe('the stack', () => {
	const entries = readingOrder(stack);

	it('names only Blogs that exist, by the id the Stack looks them up by', () => {
		for (const { layer } of entries) {
			if (layer.blog) expect(blogIds, `${layer.id} names ${layer.blog}`).toContain(layer.blog);
		}
	});

	it('reads each Layer after its parent and directly before the first Layer inside it', () => {
		const order = entries.map(({ layer }) => layer.id);
		for (const [i, { layer, ancestors }] of entries.entries()) {
			const first = layer.children?.[0];
			if (first) expect(order[i + 1]).toBe(first.id);
			const parent = ancestors.at(-1);
			if (parent) expect(order.indexOf(parent.id)).toBeLessThan(i);
		}
	});
});

describe('stack.json', () => {
	const leaf = { label: 'Leaf', sub: 'a layer' };

	it('keeps stack.schema.json in step with the schema (run `npm test -- -u` to update it)', async () => {
		const schema = z.toJSONSchema(stackFileSchema, { io: 'input' });
		await expect(`${JSON.stringify(schema, null, '\t')}\n`).toMatchFileSnapshot(
			'./stack.schema.json',
		);
	});

	it('derives an id from the label when there is none', () => {
		const [layer] = parseStack({ layers: [{ label: 'Edge functions runtime', sub: 'isolates' }] });
		expect(layer?.id).toBe('edge-functions-runtime');
	});

	it('rejects a field it does not know', () => {
		expect(() => parseStack({ layers: [{ ...leaf, colour: 'red' }] })).toThrow(/colour/);
	});

	it('rejects an empty label', () => {
		expect(() => parseStack({ layers: [{ label: ' ', sub: 'x' }] })).toThrow(/label/);
	});

	it('rejects Layers nested deeper than the Stack draws', () => {
		const deep = { ...leaf, children: [{ ...leaf, children: [{ ...leaf, children: [leaf] }] }] };
		expect(() => parseStack({ layers: [deep] })).toThrow(/levels deep/);
	});

	it('rejects two Layers with the same id', () => {
		expect(() => parseStack({ layers: [leaf, { ...leaf, sub: 'another' }] })).toThrow(/"leaf"/);
	});

	it('rejects a label that gives no id, naming the Layer', () => {
		expect(() => parseStack({ layers: [leaf, { label: '日本語', sub: 's' }] })).toThrow(
			/layers\[1\]\.label gives no id/,
		);
	});

	describe('a parallel Layer', () => {
		const alternatives = (n: number) =>
			Array.from({ length: n }, (_, i) => ({ label: `Alternative ${i + 1}`, sub: 'one of them' }));
		const row = (n: number) => ({
			layers: [{ ...leaf, parallel: true, children: alternatives(n) }],
		});

		it.each([2, 3])('accepts %i children', (n) => {
			const [layer] = parseStack(row(n));
			expect(layer?.parallel).toBe(true);
			expect(layer?.children).toHaveLength(n);
		});

		it.each([1, 4])('rejects %i children, naming the Layer', (n) => {
			expect(() => parseStack(row(n))).toThrow(
				new RegExp(`2 or 3 children side by side; this one has ${n}[^]*layers\\[0\\]\\.parallel`),
			);
		});

		it('rejects no children', () => {
			expect(() => parseStack({ layers: [{ ...leaf, parallel: true }] })).toThrow(/this one has 0/);
		});

		it('rejects a parallel child, naming it', () => {
			const [first, second] = alternatives(2);
			const nested = { ...first, parallel: true, children: alternatives(2) };
			expect(() =>
				parseStack({ layers: [{ ...leaf, parallel: true, children: [second, nested] }] }),
			).toThrow(/none can be parallel too[\s\S]*layers\[0\]\.children\[1\]\.parallel/);
		});
	});
});

describe('layerBlogs', () => {
	const layers = parseStack({
		layers: [
			{
				label: 'Edge',
				sub: 'a layer',
				blog: 'proxies',
				children: [{ label: 'Proxy', sub: 'x' }],
			},
			{ label: 'Runtime', sub: 'a layer', blog: 'internals' },
		],
	});
	const proxies = { id: 'proxies', title: 'A Blog on proxies' };
	const internals = { id: 'internals', title: 'A Blog on the runtime' };

	it('links each Layer that names a Blog to it', () => {
		const links = layerBlogs([internals, proxies], layers);
		expect([...links]).toEqual([
			['edge', proxies],
			['runtime', internals],
		]);
	});

	it('fails the build when a Layer names no Blog at all, naming the Layer', () => {
		expect(() => layerBlogs([proxies], layers)).toThrow(
			/Layer "runtime" names the Blog "internals"/,
		);
	});
});

describe('the Stack’s Blog', () => {
	const blog = readBlogsIn().all.find(({ id }) => id === STACK_ID);

	it('gives every top-level Layer a section of its own, under its name, in the stack’s order', () => {
		const sections = [...(blog?.body ?? '').matchAll(/^## (.+)\n\n<LayerText of="([^"]+)" \/>$/gm)];
		expect(sections.map(([, heading, id]) => [heading, id])).toEqual(
			stack.map(({ label, id }) => [label, id]),
		);
	});

	it('says how long its Layers take to read, as its body shows none of their words', () => {
		const words = readingOrder(stack).flatMap(({ layer }) => [
			layer.label,
			layer.sub,
			...(layer.details ?? []),
			...(layer.tech ?? []),
		]);
		expect(blog?.data.minutes).toBe(readingMinutes(words.join('\n')));
	});
});

describe('layerById', () => {
	it('finds a Layer at any depth, and throws for an id no Layer has', () => {
		expect(layerById('egress').label).toBe('Egress filter');
		expect(() => layerById('nowhere')).toThrow('stack.json has no Layer "nowhere"');
	});
});
