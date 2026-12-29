import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stack } from '../data/stack.ts';
import { MOVE_MS, startStack } from './layers-controller.ts';
import { layersLayout } from './layers-layout.ts';
import { layerRefs, stackMarkup } from './layers-markup.ts';
import { dataset } from './test-support.ts';

type Listener = (event: FakeEvent) => void;

interface FakeEvent {
	type: string;
	target: Fake;
	key?: string;
	relatedTarget?: Fake | null;
	defaultPrevented: boolean;
	preventDefault(): void;
}

const event = (type: string, target: Fake, init: Partial<FakeEvent> = {}): FakeEvent => ({
	type,
	target,
	defaultPrevented: false,
	preventDefault() {
		this.defaultPrevented = true;
	},
	...init,
});

/**
 * Whether `el` matches a selector list of compound selectors: a tag, classes and attributes, and
 * `:not()` of one of those.
 */
function matches(el: Fake, selectors: string): boolean {
	return selectors.split(',').some((selector) => {
		const nots = [...selector.matchAll(/:not\(([^)]*)\)/g)].map(([, inner = '']) => inner);
		if (nots.some((inner) => matches(el, inner))) return false;
		const one = selector.replace(/:not\([^)]*\)/g, '').trim();
		if (/\s/.test(one)) throw new Error(`The fake DOM matches no combinators: ${one}`);
		const tag = one.match(/^[a-z]+/)?.[0];
		if (tag && el.tagName !== tag) return false;
		const classes = el.attributes.get('class')?.split(' ') ?? [];
		for (const [, name = ''] of one.matchAll(/\.([\w-]+)/g)) {
			if (!classes.includes(name)) return false;
		}
		for (const [, name = '', value] of one.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
			const actual = el.attributes.get(name);
			if (actual === undefined || (value !== undefined && actual !== value)) return false;
		}
		return true;
	});
}

/** Just enough of an element for the controller: attributes, a tree, listeners, focus, a box. */
class Fake {
	readonly attributes = new Map<string, string>();
	readonly children: Fake[] = [];
	parentElement: Fake | null = null;
	readonly listeners = new Map<string, Listener[]>();
	readonly styles = new Map<string, string>();
	readonly style = { setProperty: (name: string, value: string) => this.styles.set(name, value) };
	textContent = '';
	/** Where it sits in the viewport. */
	rect = { top: 0, bottom: 20 };
	readonly scrolls: ScrollIntoViewOptions[] = [];
	/** An <svg>'s viewBox. */
	readonly viewBox = { baseVal: { height: 0 } };

	constructor(
		readonly tagName: string,
		attributes: Record<string, string | undefined> = {},
		children: Fake[] = [],
	) {
		for (const [name, value] of Object.entries(attributes)) {
			if (value !== undefined) this.attributes.set(name, value);
		}
		for (const child of children) this.append(child);
	}

	get id() {
		return this.attributes.get('id') ?? '';
	}
	get dataset(): Record<string, string> {
		return dataset(Object.fromEntries(this.attributes));
	}
	get hidden() {
		return this.attributes.has('hidden');
	}
	set hidden(on: boolean) {
		this.toggleAttribute('hidden', on);
	}
	getAttribute(name: string) {
		return this.attributes.get(name) ?? null;
	}
	setAttribute(name: string, value: string) {
		this.attributes.set(name, value);
	}
	removeAttribute(name: string) {
		this.attributes.delete(name);
	}
	hasAttribute(name: string) {
		return this.attributes.has(name);
	}
	toggleAttribute(name: string, force = !this.attributes.has(name)) {
		if (force) this.attributes.set(name, '');
		else this.attributes.delete(name);
		return force;
	}
	append(child: Fake) {
		const from = child.parentElement?.children;
		if (from) from.splice(from.indexOf(child), 1);
		child.parentElement = this;
		this.children.push(child);
	}
	contains(other: Fake | null) {
		for (let at = other; at; at = at.parentElement) if (at === this) return true;
		return false;
	}
	closest(selector: string) {
		for (let at: Fake | null = this; at; at = at.parentElement)
			if (matches(at, selector)) return at;
		return null;
	}
	querySelectorAll(selector: string): Fake[] {
		return this.children.flatMap((child) => [
			...(matches(child, selector) ? [child] : []),
			...child.querySelectorAll(selector),
		]);
	}
	querySelector(selector: string) {
		return this.querySelectorAll(selector)[0] ?? null;
	}
	addEventListener(type: string, listener: Listener) {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
	}
	/** Fires `event` here and on each ancestor in turn, as a bubbling event does. */
	dispatch(fired: FakeEvent) {
		for (let at: Fake | null = this; at; at = at.parentElement) {
			for (const listener of at.listeners.get(fired.type) ?? []) listener(fired);
		}
		return fired;
	}
	focus() {
		(globalThis.document as unknown as { activeElement: Fake }).activeElement = this;
	}
	getBoundingClientRect() {
		return this.rect;
	}
	scrollIntoView(options: ScrollIntoViewOptions) {
		this.scrolls.push(options);
	}
}

const el = (
	tag: string,
	attributes: Record<string, string | undefined> = {},
	children: Fake[] = [],
) => new Fake(tag, attributes, children);

/** The Stack as the build renders it, and the layout that places it. */
const markup = stackMarkup(stack);
const layout = layersLayout(layerRefs(stack));
const ids = markup.layers.map(({ layer }) => layer.id);

const INNER_HEIGHT = 844;

/**
 * The Stack as TheStack.astro renders it, in a page with a link outside it, and the browser around
 * it: reduced motion or not, timers, and the window's keydown listeners.
 */
function stackPage({ reducedMotion = false } = {}) {
	const buttons = new Map(
		markup.layers.map(({ layer, label }) => [
			layer.id,
			el('button', { type: 'button', class: 'layer', ...label }),
		]),
	);
	const slabs = new Map(
		markup.slabs.map(({ attributes, faces, leader }) => [
			attributes['data-id'],
			el('g', { class: 'slab', ...attributes }, [
				el('path', { class: 'face-left', d: faces.left }),
				el('path', { class: 'face-right', d: faces.right }),
				el('path', { class: 'face-top', d: faces.top }),
				...(leader ? [el('path', { class: 'leader', d: leader })] : []),
			]),
		]),
	);
	const brackets = new Map(
		markup.layers.flatMap(({ bracket }) =>
			bracket ? [[bracket['data-for'], el('path', { class: 'bracket', ...bracket })] as const] : [],
		),
	);
	const titles = new Map(
		markup.layers.map(({ layer }) => {
			const title = el('p', { class: 'title' });
			title.textContent = layer.label;
			return [layer.id, title];
		}),
	);
	const details = new Map(
		markup.layers.map(({ layer, detail }) => [
			layer.id,
			el('div', { ...detail, hidden: '' }, [
				el('div', { class: 'head' }, [titles.get(layer.id) ?? el('p')]),
			]),
		]),
	);
	const name = el('span', { class: 'visually-hidden', 'data-name': '' });
	const close = el('button', { class: 'close', 'data-close': '', hidden: '' }, [name]);
	const svg = el('svg', { class: 'drawing' }, [...brackets.values(), ...slabs.values()]);
	svg.viewBox.baseVal.height = markup.view.height;
	const labels = el('div', { class: 'labels' }, [...buttons.values()]);
	const detail = el('div', { class: 'detail', ...markup.detailArea }, [...details.values(), close]);
	const root = el('div', { class: 'the-stack', 'data-stack': '' }, [
		el('div', { class: 'visual' }, [el('div', { class: 'slabs' }, [svg]), labels]),
		detail,
	]);
	const elsewhere = el('a', { id: 'elsewhere' });
	const body = el('body', {}, [elsewhere, root]);

	const document = { body, activeElement: body as Fake | null };
	const windowListeners: Listener[] = [];
	vi.stubGlobal('document', document);
	vi.stubGlobal('innerHeight', INNER_HEIGHT);
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
	}));
	vi.stubGlobal('addEventListener', (type: string, listener: Listener) => {
		if (type === 'keydown') windowListeners.push(listener);
	});
	const button = (id: string) => buttons.get(id) ?? el('missing');

	return {
		root,
		svg,
		detail,
		close,
		elsewhere,
		document,
		button,
		slab: (id: string) => slabs.get(id) ?? el('missing'),
		bracket: (id: string) => brackets.get(id) ?? el('missing'),
		title: (id: string) => titles.get(id) ?? el('missing'),
		/** Runs the script as the page loads. */
		start() {
			startStack(root as unknown as HTMLElement);
		},
		/** A click on the Layer's button, which Chrome focuses. */
		pick(id: string) {
			button(id).focus();
			button(id).dispatch(event('click', button(id)));
		},
		/** A click on the Close button, which Chrome focuses. */
		clickClose() {
			close.focus();
			close.dispatch(event('click', close));
		},
		/** A key press where focus is, as the window hears it. */
		press(key: string, init: Partial<FakeEvent> = {}) {
			const target = document.activeElement ?? body;
			const pressed = target.dispatch(event('keydown', target, { key, ...init }));
			for (const listener of windowListeners) listener(pressed);
			return pressed;
		},
		/** What the reader sees and hears. */
		shows() {
			const shown = [...details].filter(([, d]) => !d.hidden).map(([id]) => id);
			return {
				open: [...buttons]
					.filter(([, b]) => b.getAttribute('aria-expanded') === 'true')
					.map(([id]) => id),
				current: [...buttons].filter(([, b]) => b.hasAttribute('aria-current')).map(([id]) => id),
				detail: shown,
				close: close.hidden ? null : `Close${name.textContent}`,
				focus: document.activeElement?.id || document.activeElement?.tagName,
			};
		},
	};
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('startStack', () => {
	it('starts with nothing open or picked, nothing moved, and no Close button', () => {
		const page = stackPage();
		page.start();
		expect(page.root.hasAttribute('data-ready')).toBe(true);
		for (const id of ids) expect(page.button(id).styles.size, id).toBe(0);
		expect(page.svg.viewBox.baseVal.height).toBe(markup.view.height);
		expect(page.shows()).toEqual({
			open: [],
			current: [],
			detail: [],
			close: null,
			focus: 'body',
		});
	});

	it('opens a Layer that holds others and shows it, with a Close button named after it', () => {
		const page = stackPage();
		page.start();
		page.pick('edge');
		expect(page.shows()).toEqual({
			open: ['edge'],
			current: ['edge'],
			detail: ['edge'],
			close: 'Close CDN and edge',
			focus: 'stack-layer-edge',
		});
		// One Close button, moved beside the shown Layer's title.
		expect(page.close.parentElement?.children).toContain(page.title('edge'));
	});

	it('shows what the layout places for the open branch', () => {
		const page = stackPage();
		page.start();
		page.pick('edge');
		const placed = layout.place(['edge']);
		for (const id of ids) {
			const button = page.button(id);
			expect(button.styles.get('--y'), id).toBe(String(placed.y.get(id)));
			expect(button.hasAttribute('data-shown'), id).toBe(placed.shown.has(id));
		}
		for (const { attributes } of markup.slabs) {
			const id = attributes['data-id'];
			const slab = page.slab(id);
			expect(slab.styles.get('--y'), id).toBe(String(placed.slab.get(id)));
			expect(slab.hasAttribute('data-shown'), id).toBe(placed.shown.has(id));
			expect(slab.hasAttribute('data-current'), id).toBe(id === 'edge');
			expect(slab.querySelector('.leader')?.getAttribute('d'), id).toBe(placed.leader.get(id));
		}
		expect(page.bracket('edge').hasAttribute('data-shown')).toBe(true);
		expect(page.bracket('edge').styles.get('--len')).toBe(String(placed.span.get('edge')));
		expect(page.svg.viewBox.baseVal.height).toBe(placed.height);
	});

	it('runs a bracket down every shown parallel row’s alternatives, wherever the row moves', () => {
		const page = stackPage();
		page.start();
		const rows = markup.layers.flatMap(({ layer }) => (layer.parallel ? [layer.id] : []));
		expect(rows.length).toBeGreaterThan(0);
		// Picking Layers that open the branch above the row.
		const open: string[] = [];
		for (const picked of ['edge', 'edge-proxy']) {
			page.pick(picked);
			open.push(picked);
			expect(page.shows().open).toEqual(open);
			const placed = layout.place(open);
			for (const row of rows) {
				const bracket = page.bracket(row);
				expect(bracket.hasAttribute('data-shown'), row).toBe(true);
				expect(bracket.styles.get('--y'), row).toBe(String(placed.y.get(row)));
				expect(bracket.styles.get('--len'), row).toBe(String(placed.span.get(row)));
			}
		}
	});

	it('picks a shown Layer from its Slab too, and ignores a hidden one', () => {
		const page = stackPage();
		page.start();
		const face = (id: string) => page.slab(id).querySelector('.face-top') ?? el('missing');
		face('fastly').dispatch(event('click', face('fastly')));
		expect(page.shows().current).toEqual([]);
		face('cloud').dispatch(event('click', face('cloud')));
		expect(page.shows()).toMatchObject({ open: ['cloud'], current: ['cloud'] });
	});

	describe('Close and Esc (#12)', () => {
		it('put a picked leaf down, leaving its branch open, and focus its button', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('fastly');
			expect(page.shows().close).toBe('Close Fastly CDN');
			page.clickClose();
			expect(page.shows()).toEqual({
				open: ['edge'],
				current: ['edge'],
				detail: ['edge'],
				close: 'Close CDN and edge',
				focus: 'stack-layer-fastly',
			});
		});

		it('put a picked parallel Layer down the same way', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('runtime');
			expect(page.press('Escape').defaultPrevented).toBe(true);
			expect(page.shows()).toEqual({
				open: ['edge'],
				current: ['edge'],
				detail: ['edge'],
				close: 'Close CDN and edge',
				focus: 'stack-layer-runtime',
			});
		});

		it('fold an open Layer, back to the Layer it is in, then to nothing', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('edge-proxy');
			page.clickClose();
			expect(page.shows()).toEqual({
				open: ['edge'],
				current: ['edge'],
				detail: ['edge'],
				close: 'Close CDN and edge',
				focus: 'stack-layer-edge-proxy',
			});
			page.clickClose();
			expect(page.shows()).toEqual({
				open: [],
				current: [],
				detail: [],
				close: null,
				focus: 'stack-layer-edge',
			});
		});

		it('close one step at a time with Esc, and leave the key alone once nothing is picked', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('edge-proxy');
			page.pick('tenant-routing');
			const steps = Array.from({ length: 4 }, () => {
				const { defaultPrevented } = page.press('Escape');
				const { open, detail, focus } = page.shows();
				return { defaultPrevented, open, detail, focus };
			});
			expect(steps).toEqual([
				{
					defaultPrevented: true,
					open: ['edge', 'edge-proxy'],
					detail: ['edge-proxy'],
					focus: 'stack-layer-tenant-routing',
				},
				{
					defaultPrevented: true,
					open: ['edge'],
					detail: ['edge'],
					focus: 'stack-layer-edge-proxy',
				},
				{ defaultPrevented: true, open: [], detail: [], focus: 'stack-layer-edge' },
				{ defaultPrevented: false, open: [], detail: [], focus: 'stack-layer-edge' },
			]);
		});

		it('put down a Layer picked again to fold it, which stays shown', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('edge');
			expect(page.shows()).toMatchObject({ open: [], current: ['edge'], detail: ['edge'] });
			page.press('Escape');
			expect(page.shows()).toMatchObject({ open: [], current: [], detail: [] });
		});
	});

	describe('Esc (#23)', () => {
		it('is left to the page while focus is outside the Stack', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.elsewhere.focus();
			expect(page.press('Escape').defaultPrevented).toBe(false);
			expect(page.shows()).toMatchObject({ open: ['edge'], focus: 'elsewhere' });
		});

		it('works with focus on nothing, as after a click on a Slab, and leaves focus there', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.document.activeElement = page.document.body;
			expect(page.press('Escape').defaultPrevented).toBe(true);
			expect(page.shows()).toMatchObject({ open: [], focus: 'body' });
			page.pick('edge');
			page.document.activeElement = null;
			expect(page.press('Escape').defaultPrevented).toBe(true);
		});

		it('leaves an Esc that another handler took', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.press('Escape', { defaultPrevented: true });
			expect(page.shows().open).toEqual(['edge']);
		});
	});

	describe('the detail area (#23)', () => {
		it('scrolls into view when the picked Layer’s title is out of view', () => {
			const page = stackPage();
			page.start();
			page.title('edge').rect = { top: 1077, bottom: 1110 };
			page.pick('edge');
			expect(page.detail.scrolls).toEqual([{ block: 'nearest', behavior: 'smooth' }]);
		});

		it('waits for the drawing to shrink when a Layer is folded, as that moves the page up', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			page.pick('edge');
			vi.advanceTimersByTime(MOVE_MS - 1);
			// In view until the drawing shrinks, and off the top of the screen after.
			page.title('edge').rect = { top: -58, bottom: -25 };
			expect(page.detail.scrolls).toEqual([]);
			vi.advanceTimersByTime(1);
			expect(page.detail.scrolls).toEqual([{ block: 'nearest', behavior: 'smooth' }]);
		});

		it('shows the top of a detail taller than the screen, where its title is', () => {
			const page = stackPage();
			page.start();
			page.title('edge').rect = { top: -34, bottom: 24 };
			page.detail.rect = { top: -40, bottom: INNER_HEIGHT + 1 };
			page.pick('edge');
			expect(page.detail.scrolls).toEqual([{ block: 'start', behavior: 'smooth' }]);
		});

		it('scrolls into view when its words run off the screen below a title in view', () => {
			const page = stackPage();
			page.start();
			page.title('edge').rect = { top: INNER_HEIGHT - 60, bottom: INNER_HEIGHT - 30 };
			page.detail.rect = { top: INNER_HEIGHT - 80, bottom: INNER_HEIGHT + 120 };
			page.pick('edge');
			expect(page.detail.scrolls).toEqual([{ block: 'nearest', behavior: 'smooth' }]);
		});

		it('stays put when it is taller than the screen and its title is in view', () => {
			const page = stackPage();
			page.start();
			page.title('edge').rect = { top: 100, bottom: 130 };
			page.detail.rect = { top: 80, bottom: INNER_HEIGHT + 81 };
			page.pick('edge');
			expect(page.detail.scrolls).toEqual([]);
		});

		it('jumps there under reduced motion', () => {
			const page = stackPage({ reducedMotion: true });
			page.start();
			page.title('edge').rect = { top: -200, bottom: -170 };
			page.pick('edge');
			expect(page.detail.scrolls).toEqual([{ block: 'nearest', behavior: 'instant' }]);
		});

		it('stays put when it is all in view, and on Close and Esc', () => {
			const page = stackPage();
			page.start();
			page.title('fastly').rect = { top: INNER_HEIGHT - 40, bottom: INNER_HEIGHT };
			page.pick('edge');
			page.pick('fastly');
			for (const id of ['edge', 'fastly']) page.title(id).rect = { top: 1077, bottom: 1110 };
			page.clickClose();
			page.press('Escape');
			expect(page.detail.scrolls).toEqual([]);
		});
	});

	describe('motion (#11, #30)', () => {
		it('gives the CSS the one duration it waits for', () => {
			const page = stackPage();
			page.start();
			expect(page.root.styles.get('--move-time')).toBe(`${MOVE_MS}ms`);
		});

		it('grows the drawing at once, and shrinks it once the Slabs have slid back, after MOVE_MS', () => {
			const page = stackPage();
			page.start();
			const closed = page.svg.viewBox.baseVal.height;
			page.pick('edge');
			const opened = page.svg.viewBox.baseVal.height;
			expect(opened).toBeGreaterThan(closed);
			page.press('Escape');
			vi.advanceTimersByTime(MOVE_MS - 1);
			expect(page.svg.viewBox.baseVal.height).toBe(opened);
			vi.advanceTimersByTime(1);
			expect(page.svg.viewBox.baseVal.height).toBe(closed);
		});

		it('keeps the drawing tall when a Layer opens again before the shrink', () => {
			const page = stackPage();
			page.start();
			page.pick('edge');
			const opened = page.svg.viewBox.baseVal.height;
			page.press('Escape');
			page.pick('edge');
			vi.advanceTimersByTime(MOVE_MS);
			expect(page.svg.viewBox.baseVal.height).toBe(opened);
		});

		it('shrinks the drawing at once under reduced motion', () => {
			const page = stackPage({ reducedMotion: true });
			page.start();
			page.pick('edge');
			page.press('Escape');
			expect(page.svg.viewBox.baseVal.height).toBe(layout.place([]).height);
		});
	});

	it('lights a Slab and its label together, under the pointer or with focus', () => {
		const page = stackPage();
		page.start();
		const visual = page.root.querySelector('.visual') ?? el('missing');
		const hot = () =>
			page.root.querySelectorAll('[data-hot]').map((lit) => `${lit.tagName} ${lit.dataset.id}`);
		const face = page.slab('cloud').querySelector('.face-top') ?? el('missing');
		face.dispatch(event('pointerover', face));
		expect(hot()).toEqual(['g cloud', 'button cloud']);
		visual.dispatch(event('pointerleave', visual));
		expect(hot()).toEqual([]);
		page.button('apis').dispatch(event('focusin', page.button('apis')));
		expect(hot()).toEqual(['g apis', 'button apis']);
		page
			.button('apis')
			.dispatch(event('focusout', page.button('apis'), { relatedTarget: page.elsewhere }));
		expect(hot()).toEqual([]);
	});
});
