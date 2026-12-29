import { describe, expect, it } from 'vitest';
import {
	diagramId,
	type FlowEdge,
	type FlowNode,
	flowSchema,
	type MainDiagram,
	mainDiagramSchema,
	parseDiagram,
	stackSchema,
} from './diagram.ts';

const node = (id: string, col: number, row: number): FlowNode => ({ id, label: id, col, row });
const edge = (from: string, to: string): FlowEdge => ({ from, to });

/** The messages a schema gives for `data`; none when it parses. */
function problems(
	schema: { safeParse(data: unknown): { error?: { issues: { message: string }[] } } },
	data: unknown,
) {
	return schema.safeParse(data).error?.issues.map((issue) => issue.message) ?? [];
}

describe('flowSchema', () => {
	const nodes = [node('a', 0, 0), node('b', 1, 0)];

	it('accepts a flow whose edges join two of its nodes', () => {
		expect(problems(flowSchema, { nodes, edges: [edge('a', 'b')] })).toEqual([]);
	});

	it.each([
		['a node with no row', { nodes: [{ id: 'a', label: 'a', col: 0 }], edges: [] }],
		['no nodes', { nodes: [], edges: [] }],
		['a misspelt tone', { nodes: [{ ...node('a', 0, 0), tone: 'acent' }], edges: [] }],
		['a node with a blank label', { nodes: [{ ...node('a', 0, 0), label: ' ' }], edges: [] }],
		['a node with a blank sub', { nodes: [{ ...node('a', 0, 0), sub: '' }], edges: [] }],
		['an edge with a blank label', { nodes, edges: [{ ...edge('a', 'b'), label: '' }] }],
		['a field no node has', { nodes: [{ ...node('a', 0, 0), colour: 'red' }], edges: [] }],
	])('rejects %s', (_, flow) => {
		expect(problems(flowSchema, flow)).not.toEqual([]);
	});

	it.each([
		['two nodes with one id', [node('a', 0, 0), node('a', 1, 0)], [], /Two nodes have the id "a"/],
		[
			'two nodes in one cell',
			[node('a', 0, 0), node('b', 0, 0)],
			[],
			/Nodes "a" and "b" are both in column 0, row 0/,
		],
		['an edge from a node to itself', nodes, [edge('a', 'a')], /a → a joins a node to itself/],
		[
			'an edge to an unknown node',
			nodes,
			[edge('a', 'ghost')],
			/a → ghost names node "ghost", which isn't one of its nodes \(a, b\)/,
		],
	])('rejects %s, saying why', (_, nodes, edges, message) => {
		const found = problems(flowSchema, { nodes, edges });
		expect(found).toHaveLength(1);
		expect(found[0]).toMatch(message);
	});
});

describe('flowSchema, on arrows that would mislead', () => {
	const row = [node('a', 0, 0), node('b', 1, 0), node('c', 2, 0)];

	it.each([
		[
			'an arrow behind a box it does not join',
			row,
			[edge('a', 'c')],
			'Edge a → c runs behind node "b".',
		],
		[
			'a sloped arrow behind a box it does not join',
			[node('a', 0, 0), node('b', 1, 1), node('c', 2, 2)],
			[edge('c', 'a')],
			'Edge c → a runs behind node "b".',
		],
		[
			'two arrows there and back',
			row,
			[edge('a', 'b'), edge('b', 'a')],
			'Edges a → b and b → a draw one line.',
		],
		[
			'one arrow twice',
			row,
			[edge('a', 'b'), { ...edge('a', 'b'), label: 'again' }],
			'Edges a → b and a → b draw one line.',
		],
	])('rejects %s, in a Blog’s body and in its front matter', (_, nodes, edges, message) => {
		expect(problems(flowSchema, { nodes, edges })).toEqual([message]);
		expect(problems(mainDiagramSchema, { kind: 'flow', nodes, edges })).toEqual([message]);
	});

	it('accepts arrows that cross, and one that passes between two boxes', () => {
		const square = [node('a', 0, 0), node('b', 1, 0), node('c', 0, 1), node('d', 1, 1)];
		expect(
			problems(flowSchema, { nodes: square, edges: [edge('a', 'd'), edge('c', 'b')] }),
		).toEqual([]);
		const rows = [...row, node('d', 1, 1), node('e', 2, 1)];
		expect(problems(flowSchema, { nodes: rows, edges: [edge('a', 'e')] })).toEqual([]);
	});
});

describe('stackSchema', () => {
	it('accepts Layers with a pattern or none', () => {
		const layers = [
			{ label: 'Top', pattern: { kind: 'lines', count: 2 }, accent: true },
			{ label: 'Bottom' },
		];
		expect(problems(stackSchema, { layers })).toEqual([]);
	});

	it.each([
		['no layers', []],
		['a blank label', [{ label: '' }]],
		['a blank sub', [{ label: 'Top', sub: ' ' }]],
		['a pattern of kind none', [{ label: 'Top', pattern: { kind: 'none' } }]],
		['a pattern with no count', [{ label: 'Top', pattern: { kind: 'lines' } }]],
	])('rejects %s', (_, layers) => {
		expect(problems(stackSchema, { layers })).not.toEqual([]);
	});
});

describe('a main Diagram', () => {
	const flow: MainDiagram = {
		kind: 'flow',
		nodes: [node('a', 0, 0), node('b', 1, 0), node('c', 1, 1)],
		edges: [edge('a', 'b'), edge('b', 'c'), edge('c', 'a')],
	};

	it('keeps the flow rules', () => {
		const found = problems(mainDiagramSchema, { ...flow, edges: [edge('a', 'a')] });
		expect(found).toEqual(['Edge a → a joins a node to itself.']);
	});
});

describe('parseDiagram', () => {
	it('returns the data when it parses', () => {
		const layers = [{ label: 'Top' }];
		expect(parseDiagram(stackSchema, { layers }, 'A stack')).toEqual({ layers });
	});

	it("throws every problem, under the Diagram's title", () => {
		const data = { nodes: [node('a', 0, 0), node('a', 0, 0)], edges: [] };
		expect(() => parseDiagram(flowSchema, data, 'The request path')).toThrow(
			/The diagram "The request path" is invalid:[\s\S]*id "a"[\s\S]*column 0, row 0/,
		);
	});
});

describe('diagramId', () => {
	const titles = [
		'One outbound fetch, two walls',
		'The request path: Cloudflare Workers by default, the self-hosted runtime on failover',
		'Ab',
		'BC',
		'ab',
		'A b',
		'A-b',
		'A_b',
		'A  b',
		'A\u00a0b',
		'_1m_',
		'Café → edge',
		'',
	];
	/** Reads a title back from its id: only a spelling that never gives two titles one id allows it. */
	const titleOf = (id: string) =>
		id
			.replace(/^[a-z]+-/, '')
			.replace(/_([0-9a-z]+)_|-/g, (_, code?: string) =>
				code ? String.fromCodePoint(Number.parseInt(code, 36)) : ' ',
			);

	it('spells the title out, so it can be read back and no two titles share an id', () => {
		for (const title of titles) expect(titleOf(diagramId('flow', title)), title).toBe(title);
		// 'Ab' and 'BC' shared a hash when ids were hashed from titles.
		expect(diagramId('flow', 'Ab')).not.toBe(diagramId('flow', 'BC'));
	});

	it('uses only letters, digits, "-" and "_", which an id and url(#…) take as they are', () => {
		expect(diagramId('flow', 'One outbound fetch, two walls')).toBe(
			'flow-One-outbound-fetch_18_-two-walls',
		);
		for (const title of titles) expect(diagramId('iso', title)).toMatch(/^iso-[\w-]*$/);
	});
});
