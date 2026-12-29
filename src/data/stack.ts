/**
 * The e-commerce stack the Stack draws, read from stack.json: edit that file to add, change or
 * remove Layers. It describes the architecture, not the Author's part in it. Public Names only (ADR
 * 0001). A mistake in the file fails the build with the path to the bad entry. This module owns the
 * rules for the file; lib/layers-layout.ts relies on them and does not check them again, and
 * lib/layers-markup.ts turns the Layers into the Stack's markup.
 */
import { z } from 'astro/zod';
import { readingOrder } from '../lib/layer-tree.ts';
import { ALTERNATIVES, DEPTHS } from '../lib/layers-layout.ts';
import { text } from '../lib/text.ts';
import file from './stack.json';

const layerSchema = z
	.object({
		id: z
			.string()
			.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lower-case words joined by hyphens.')
			.optional()
			.describe('Unique across the stack. Leave it out to derive one from the label.'),
		label: text.describe('The Layer’s name, shown beside its Slab.'),
		sub: text.describe('One line: what the Layer does.'),
		details: z
			.array(text)
			.min(1)
			.optional()
			.describe('How the Layer works: architecture facts, in the third person.'),
		tech: z.array(text).min(1).optional().describe('Public vendor and open-source names only.'),
		blog: text
			.optional()
			.describe(
				'File name, without extension, of a Blog in src/content/blogs/ that tells the story.',
			),
		parallel: z
			.literal(true)
			.optional()
			.describe(
				'Draw the children side by side in this Layer’s place, as alternatives, instead of folding them inside it.',
			),
		get children() {
			return z
				.array(layerSchema)
				.min(1)
				.optional()
				.describe('The Layers inside this one, top first.');
		},
	})
	.strict()
	.check((ctx) => {
		const { parallel, children = [] } = ctx.value;
		if (!parallel) return;
		const { min, max } = ALTERNATIVES;
		if (children.length < min || children.length > max) {
			ctx.issues.push({
				code: 'custom',
				input: ctx.value,
				path: ['parallel'],
				message: `A parallel Layer draws ${min} or ${max} children side by side; this one has ${children.length}.`,
			});
		}
		for (const [i, child] of children.entries()) {
			if (!child.parallel) continue;
			ctx.issues.push({
				code: 'custom',
				input: child,
				path: ['children', i, 'parallel'],
				message:
					'A parallel Layer’s children stand side by side in its place, so none can be parallel too.',
			});
		}
	});

/** The shape of stack.json; stack.schema.json is generated from it for editors. */
export const stackFileSchema = z
	.object({
		$schema: z.string().optional(),
		layers: z.array(layerSchema).min(1),
	})
	.strict();

type LayerInput = z.infer<typeof layerSchema>;

export interface Layer extends Omit<LayerInput, 'id' | 'children'> {
	id: string;
	children?: readonly Layer[];
}

const slug = (label: string) =>
	label
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

function withIds(layers: readonly LayerInput[], depth: number, at: string): Layer[] {
	if (depth >= DEPTHS) {
		throw new Error(
			`stack.json: ${at} is nested ${depth + 1} levels deep; the Stack draws ${DEPTHS}.`,
		);
	}
	return layers.map(({ id, children, ...rest }, i) => {
		const path = `${at}[${i}]`;
		const own = id ?? slug(rest.label);
		if (!own) {
			throw new Error(`stack.json: ${path}.label gives no id; give the Layer an explicit id.`);
		}
		return {
			...rest,
			id: own,
			...(children && { children: withIds(children, depth + 1, `${path}.children`) }),
		};
	});
}

/** Validates stack.json's contents and gives every Layer an id. */
export function parseStack(input: unknown): readonly Layer[] {
	const result = stackFileSchema.safeParse(input);
	if (!result.success) throw new Error(`stack.json is invalid:\n${z.prettifyError(result.error)}`);
	const layers = withIds(result.data.layers, 0, 'layers');
	const seen = new Set<string>();
	for (const { layer } of readingOrder(layers)) {
		if (seen.has(layer.id)) {
			throw new Error(`stack.json: two Layers have the id "${layer.id}". Give one an explicit id.`);
		}
		seen.add(layer.id);
	}
	return layers;
}

/** Each Layer's Blog, by the Layer's id. A `blog` that is none of `blogs` fails the build. */
export function layerBlogs<B extends { id: string }>(
	blogs: readonly B[],
	layers: readonly Layer[] = stack,
): Map<string, B> {
	const byId = new Map(blogs.map((blog) => [blog.id, blog]));
	const links = new Map<string, B>();
	for (const { layer } of readingOrder(layers)) {
		if (layer.blog === undefined) continue;
		const blog = byId.get(layer.blog);
		if (!blog) {
			throw new Error(
				`stack.json: Layer "${layer.id}" names the Blog "${layer.blog}", and src/content/blogs/ has no Blog of that file name.`,
			);
		}
		links.set(layer.id, blog);
	}
	return links;
}

export const stack: readonly Layer[] = parseStack(file);

/** The Layer of `stack` with the id `id`. Throws where there is none, so a Blog can't name one. */
export function layerById(id: string): Layer {
	const entry = readingOrder(stack).find(({ layer }) => layer.id === id);
	if (!entry) throw new Error(`stack.json has no Layer "${id}".`);
	return entry.layer;
}
