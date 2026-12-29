import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { palette, type Scheme } from './palette.ts';
import {
	nextTheme,
	prePaintScript,
	type Theme,
	themeColorMetas,
	themeCss,
	toggleName,
	toggleScript,
} from './theme.ts';

describe('nextTheme', () => {
	it.each<[Theme, Scheme, Theme]>([
		['system', 'light', 'dark'],
		['system', 'dark', 'light'],
		['dark', 'light', 'light'],
		['light', 'dark', 'dark'],
		['light', 'light', 'system'],
		['dark', 'dark', 'system'],
	])('goes from %s to %s on a %s system', (theme, system, next) => {
		expect(nextTheme(theme, system)).toBe(next);
	});
});

describe('themeColorMetas', () => {
	it('gives each scheme its paper', () => {
		expect(themeColorMetas.map(({ media, content }) => [media, content])).toEqual([
			['(prefers-color-scheme: light)', palette.paper.light],
			['(prefers-color-scheme: dark)', palette.paper.dark],
		]);
	});
});

/** Matches `meta[attr][attr*="value"]` against a meta's attributes: all the scripts ask of the DOM. */
const matches = (attributes: Record<string, string>, selector: string) => {
	const [tag, ...parts] = selector.split('[');
	return (
		tag === 'meta' &&
		parts.every((part) => {
			const [, name = '', value] = part.match(/^([\w-]+)(?:\*="(.*)")?\]$/) ?? [];
			return name in attributes && (value === undefined || attributes[name]?.includes(value));
		})
	);
};

type Listeners = Map<string, ((event: object) => void)[]>;
const listen = (listeners: Listeners) => (type: string, listener: (event: object) => void) => {
	listeners.set(type, [...(listeners.get(type) ?? []), listener]);
};
const fire = (listeners: Listeners, type: string, event: object = {}) => {
	for (const listener of listeners.get(type) ?? []) listener(event);
};

/** Just enough of a page, built from the module's own metas, to run the generated scripts in. */
function page({
	stored = null as string | null,
	system = 'light' as Scheme,
	reducedMotion = false,
	blocked = false,
}) {
	const storage = new Map(stored ? [['theme', stored]] : []);
	const storageOr = <T>(use: () => T) => {
		if (blocked) throw new Error('blocked');
		return use();
	};
	const metas = themeColorMetas.map((attributes) => ({
		attributes,
		content: attributes.content,
		dataset: { paper: attributes['data-paper'] },
	}));
	const classes = new Set<string>();
	const root = {
		dataset: {} as Record<string, string>,
		classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
		animate: () => {},
	};
	const label = { textContent: toggleName('system') };
	const buttonListeners: Listeners = new Map();
	const button = {
		title: toggleName('system'),
		querySelector: (s: string) => (s === '[data-theme-label]' ? label : null),
		addEventListener: listen(buttonListeners),
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 44, height: 44 }),
	};
	const reveals: string[][] = [];
	/** Settles each view transition's `finished`, in the order they started. */
	const finish: (() => void)[] = [];
	const documentListeners: Listeners = new Map();
	const windowListeners: Listeners = new Map();
	const document = {
		documentElement: root,
		addEventListener: listen(documentListeners),
		querySelector: (s: string) =>
			s === '[data-theme-toggle]' ? button : (metas.find((m) => matches(m.attributes, s)) ?? null),
		querySelectorAll: (s: string) => metas.filter((m) => matches(m.attributes, s)),
		startViewTransition: (update: () => void) => {
			reveals.push([...classes]);
			update();
			const finished = Promise.withResolvers<void>();
			finish.push(finished.resolve);
			return { ready: Promise.resolve(), finished: finished.promise };
		},
	};
	const globals = {
		document,
		addEventListener: listen(windowListeners),
		localStorage: {
			getItem: (k: string) => storageOr(() => storage.get(k) ?? null),
			setItem: (k: string, v: string) => storageOr(() => storage.set(k, v)),
			removeItem: (k: string) => storageOr(() => storage.delete(k)),
		},
		matchMedia: (query: string) => ({
			matches: query.includes('reduce') ? reducedMotion : query.includes(system),
		}),
		innerWidth: 1024,
		innerHeight: 768,
	};
	const run = (script: string) => runInNewContext(script, globals);
	return {
		run,
		storage,
		metas,
		root,
		label,
		button,
		classes,
		reveals,
		finish,
		click: () => fire(buttonListeners, 'click'),
		/** An event on window, as the browser fires it. */
		onWindow: (type: string, event?: object) => fire(windowListeners, type, event),
		/** An event on document, as the browser fires it. */
		onDocument: (type: string, event?: object) => fire(documentListeners, type, event),
		/** The theme the page shows: [<html> data-theme, the metas, the toggle's title and name]. */
		shows: () => [
			root.dataset.theme ?? 'system',
			metas.map((m) => m.content),
			`${button.title}|${label.textContent}`,
		],
	};
}

it('ships each script minified, on one line', () => {
	for (const script of [prePaintScript, toggleScript]) expect(script).not.toMatch(/\n|\t| {2}/);
});

describe('prePaintScript', () => {
	it('applies a stored theme to <html> and every theme-color meta', () => {
		const { run, root, metas } = page({ stored: 'dark' });
		run(prePaintScript);
		expect(root.dataset.theme).toBe('dark');
		expect(metas.map((m) => m.content)).toEqual([palette.paper.dark, palette.paper.dark]);
		expect(themeCss).toContain('[data-theme=dark]{color-scheme:dark}');
	});

	it.each([null, 'system', 'blue'])('leaves System alone when the stored value is %s', (stored) => {
		const { run, root, metas } = page({ stored });
		run(prePaintScript);
		expect(root.dataset).toEqual({});
		expect(metas.map((m) => m.content)).toEqual([palette.paper.light, palette.paper.dark]);
	});

	it('survives storage that throws', () => {
		const globals = Object.defineProperty({}, 'localStorage', {
			get: () => {
				throw new Error('blocked');
			},
		});
		expect(() => runInNewContext(prePaintScript, globals)).not.toThrow();
	});
});

describe('toggleScript', () => {
	/** Three clicks from System: [theme, stored, metas, name, reveals so far] after each. */
	const cycle = (options: Parameters<typeof page>[0]) => {
		const p = page(options);
		p.run(toggleScript);
		return Array.from({ length: 3 }, () => {
			p.click();
			return [
				p.root.dataset.theme ?? 'system',
				p.storage.get('theme') ?? null,
				p.metas.map((m) => m.content),
				`${p.button.title}|${p.label.textContent}`,
				p.reveals.length,
			];
		});
	};
	const { light, dark } = palette.paper;

	it('cycles System, the other scheme, the system scheme, System; reveals only colour changes', () => {
		expect(cycle({ system: 'light' })).toEqual([
			['dark', 'dark', [dark, dark], 'Theme: Dark|Theme: Dark', 1],
			['light', 'light', [light, light], 'Theme: Light|Theme: Light', 2],
			['system', null, [light, dark], 'Theme: System|Theme: System', 2],
		]);
		expect(cycle({ system: 'dark' })).toEqual([
			['light', 'light', [light, light], 'Theme: Light|Theme: Light', 1],
			['dark', 'dark', [dark, dark], 'Theme: Dark|Theme: Dark', 2],
			['system', null, [light, dark], 'Theme: System|Theme: System', 2],
		]);
	});

	it('never reveals under reduced motion', () => {
		expect(cycle({ system: 'light', reducedMotion: true }).map((step) => step[4])).toEqual([
			0, 0, 0,
		]);
	});

	it('marks <html> during the reveal with the class the CSS styles', () => {
		const p = page({});
		p.run(toggleScript);
		p.click();
		const [during] = p.reveals;
		expect(during).toHaveLength(1);
		expect(themeCss).toContain(`:root.${during?.[0]}::view-transition-new(root)`);
	});

	it('keeps that class until the last reveal ends, when a second click cuts the first short', async () => {
		const p = page({});
		p.run(toggleScript);
		p.click();
		const during = [...p.classes];
		p.click();
		// The browser skips the first transition as the second starts, which settles it.
		const [first, second] = p.finish;
		first?.();
		await setImmediate();
		expect([...p.classes]).toEqual(during);
		second?.();
		await setImmediate();
		expect([...p.classes]).toEqual([]);
	});

	it('names the stored theme as soon as it runs', () => {
		const p = page({ stored: 'dark' });
		p.run(prePaintScript);
		p.run(toggleScript);
		expect(p.shows()).toEqual(['dark', [dark, dark], 'Theme: Dark|Theme: Dark']);
	});

	/** Another page or tab changes the stored theme, then the browser fires the event. */
	it.each<[string, (p: ReturnType<typeof page>) => void]>([
		['restored from the back/forward cache', (p) => p.onWindow('pageshow', { persisted: true })],
		['a prerendered page is activated', (p) => p.onDocument('prerenderingchange')],
		['another tab changes the theme', (p) => p.onWindow('storage', { key: 'theme' })],
	])('shows the stored theme again when %s', (_, event) => {
		const p = page({ stored: 'dark' });
		p.run(prePaintScript);
		p.run(toggleScript);

		p.storage.set('theme', 'light');
		event(p);
		expect(p.shows()).toEqual(['light', [light, light], 'Theme: Light|Theme: Light']);

		p.storage.delete('theme');
		event(p);
		expect(p.shows()).toEqual(['system', [light, dark], 'Theme: System|Theme: System']);
	});

	it('keeps the theme chosen on the page when storage is blocked', () => {
		const p = page({ blocked: true });
		p.run(toggleScript);
		p.click();
		p.onWindow('pageshow', { persisted: true });
		expect(p.shows()).toEqual(['dark', [dark, dark], 'Theme: Dark|Theme: Dark']);
	});
});
