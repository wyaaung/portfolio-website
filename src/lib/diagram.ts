/**
 * The shapes the Diagrams draw, defined once as zod schemas, with the rules a flow keeps beyond its
 * fields' types. Flow.astro and IsoStack.astro parse their props with them, and the content schema
 * parses each Blog's main Diagram, so a mistake in a Blog fails the build with a message. The
 * layout modules take the types inferred from them.
 */
import { z } from 'astro/zod';
import { clashes } from './flow-layout.ts';
import { text } from './text.ts';

const count = z.number().int().positive();
const gridIndex = z.number().int().min(0);

/** What a stack Diagram's Layer shows on its Slab's top face. A Layer without one shows nothing. */
const patternSchema = z.discriminatedUnion('kind', [
	z.strictObject({ kind: z.literal('cells'), cols: count, rows: count }),
	z.strictObject({ kind: z.literal('lines'), count }),
]);
export type Pattern = z.infer<typeof patternSchema>;

/** One Layer of a stack Diagram, drawn as a Slab with its label and sub beside it. */
const stackLayerSchema = z.strictObject({
	label: text,
	sub: text.optional(),
	pattern: patternSchema.optional(),
	accent: z.boolean().optional(),
});
export type StackLayer = z.infer<typeof stackLayerSchema>;

/** A box in a flow, placed on a grid by column and row. */
const flowNodeSchema = z.strictObject({
	id: z.string(),
	label: text,
	sub: text.optional(),
	col: gridIndex,
	row: gridIndex,
	/** removed: dashed and muted. external: a system someone else runs. */
	tone: z.enum(['accent', 'external', 'removed']).optional(),
});
export type FlowNode = z.infer<typeof flowNodeSchema>;

/** An arrow in a flow, from one node to another by id. */
const flowEdgeSchema = z.strictObject({
	from: z.string(),
	to: z.string(),
	label: text.optional(),
	tone: z.enum(['accent', 'dashed']).optional(),
});
export type FlowEdge = z.infer<typeof flowEdgeSchema>;

const stackShape = { layers: z.array(stackLayerSchema).min(1) };
const flowShape = { nodes: z.array(flowNodeSchema).min(1), edges: z.array(flowEdgeSchema) };

type FlowShape = { nodes: readonly FlowNode[]; edges: readonly FlowEdge[] };

/**
 * What the types can't say about a flow: each id names one node, each cell holds one node, and each
 * edge joins two different nodes of the flow. The layout counts on all three. A flow that keeps them
 * is laid out, to refuse one whose arrows would mislead.
 */
function flowProblems({ nodes, edges }: FlowShape): string[] {
	const problems: string[] = [];
	const ids = new Set<string>();
	const cells = new Map<string, string>();
	for (const { id, col, row } of nodes) {
		if (ids.has(id)) problems.push(`Two nodes have the id "${id}".`);
		ids.add(id);
		const other = cells.get(`${col} ${row}`);
		if (other !== undefined) {
			problems.push(`Nodes "${other}" and "${id}" are both in column ${col}, row ${row}.`);
		}
		cells.set(`${col} ${row}`, id);
	}
	for (const { from, to } of edges) {
		for (const end of new Set([from, to])) {
			if (!ids.has(end)) {
				problems.push(
					`Edge ${from} → ${to} names node "${end}", which isn't one of its nodes (${[...ids].join(', ')}).`,
				);
			}
		}
		if (from === to) problems.push(`Edge ${from} → ${to} joins a node to itself.`);
	}
	return problems.length > 0 ? problems : clashes({ nodes, edges });
}

const refineWith =
	<T>(problemsOf: (value: T) => string[]) =>
	(value: T, ctx: z.RefinementCtx) => {
		for (const message of problemsOf(value)) ctx.addIssue({ code: 'custom', message });
	};

/** A Flow's data: boxes on a grid, joined by arrows. */
export const flowSchema = z.strictObject(flowShape).superRefine(refineWith(flowProblems));

/** An IsoStack's data: its Layers, top first. */
export const stackSchema = z.strictObject(stackShape);

/** A Blog's main Diagram, in its front matter. The body draws it from `frontmatter.diagram`. */
export const mainDiagramSchema = z.discriminatedUnion('kind', [
	z.strictObject({ kind: z.literal('stack'), ...stackShape }),
	z
		.strictObject({
			kind: z.literal('flow'),
			...flowShape,
		})
		.superRefine(refineWith(flowProblems)),
]);

export type MainDiagram = z.infer<typeof mainDiagramSchema>;

/** Parses a Diagram's data with `schema`, or throws with every problem and the Diagram's title. */
export function parseDiagram<T>(schema: z.ZodType<T>, data: unknown, title: string): T {
	const result = schema.safeParse(data);
	if (!result.success) {
		throw new Error(`The diagram "${title}" is invalid:\n${z.prettifyError(result.error)}`);
	}
	return result.data;
}

/**
 * An id prefix for a Diagram's internal references, spelt out from its title so that two different
 * titles never share one: letters and digits stay, a space becomes "-", and any other character
 * becomes its code point in base 36 between two "_". Two Diagrams with one title on a page share
 * ids; the link check in `npm run verify` fails a page that repeats an id.
 */
export function diagramId(prefix: string, title: string): string {
	const spelt = [...title].map((c) =>
		/[A-Za-z0-9]/.test(c) ? c : c === ' ' ? '-' : `_${c.codePointAt(0)?.toString(36)}_`,
	);
	return `${prefix}-${spelt.join('')}`;
}
