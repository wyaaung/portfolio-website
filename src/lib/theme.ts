import { transformSync } from 'esbuild';
import { palette, type Scheme } from './palette.ts';

export type Theme = 'system' | Scheme;

const STORAGE_KEY = 'theme';
const ATTRIBUTE = 'theme';
/** Each keeps its own colour in data-paper, so System can restore it. */
const METAS = 'meta[data-paper]';
const REVEAL = 'theme-reveal';

/** System, then the scheme the system isn't showing, then the one it is. */
export const nextTheme = (theme: Theme, system: Scheme): Theme =>
	theme === system
		? 'system'
		: theme === 'system'
			? system === 'dark'
				? 'light'
				: 'dark'
			: system;

export const toggleName = (theme: Theme) =>
	`Theme: ${theme.charAt(0).toUpperCase()}${theme.slice(1)}`;

export const themeColorMetas = (['light', 'dark'] as const).map((scheme) => ({
	name: 'theme-color',
	media: `(prefers-color-scheme: ${scheme})`,
	content: palette.paper[scheme],
	'data-paper': palette.paper[scheme],
}));

const forTheme = (theme: Theme) =>
	theme === 'system' ? `:root:not([data-${ATTRIBUTE}])` : `:root[data-${ATTRIBUTE}=${theme}]`;

export const themeCss =
	`@media not print{${forTheme('light')}{color-scheme:light}${forTheme('dark')}{color-scheme:dark}}` +
	// Print is always light.
	'@media print{:root{color-scheme:light}}' +
	`:root.${REVEAL}::view-transition-old(root),:root.${REVEAL}::view-transition-new(root){animation:none;mix-blend-mode:normal}` +
	`:root.${REVEAL} .site-header{view-transition-name:none}` +
	'[data-theme-toggle] [data-icon]{display:none}' +
	(['system', 'light', 'dark'] as const)
		.map((theme) => `${forTheme(theme)} [data-theme-toggle] [data-icon=${theme}]`)
		.join(',') +
	'{display:block}';

/** Like `toggle`, inlined in the page as text: it can use only its parameters and browser globals. */
const prePaint = (key: string, attribute: string, metas: string) => {
	try {
		const theme = localStorage.getItem(key);
		if (theme === 'light' || theme === 'dark') {
			document.documentElement.dataset[attribute] = theme;
			const paper = (document.querySelector(`${metas}[media*="${theme}"]`) as HTMLMetaElement)
				.dataset.paper as string;
			for (const meta of document.querySelectorAll<HTMLMetaElement>(metas)) meta.content = paper;
		}
	} catch {}
};

const toggle = (
	next: typeof nextTheme,
	name: typeof toggleName,
	key: string,
	attribute: string,
	metas: string,
	reveal: string,
) => {
	const button = document.querySelector<HTMLElement>('[data-theme-toggle]');
	const label = button?.querySelector('[data-theme-label]');
	if (!button || !label) return;
	const root = document.documentElement;
	const prefersDark = matchMedia('(prefers-color-scheme: dark)');
	const current = () => (root.dataset[attribute] ?? 'system') as Theme;
	const system = (): Scheme => (prefersDark.matches ? 'dark' : 'light');
	const shown = (theme: Theme) => (theme === 'system' ? system() : theme);
	const show = (theme: Theme) => {
		if (theme === 'system') delete root.dataset[attribute];
		else root.dataset[attribute] = theme;
		const paper = document.querySelector<HTMLMetaElement>(`${metas}[media*="${theme}"]`)?.dataset
			.paper;
		for (const meta of document.querySelectorAll<HTMLMetaElement>(metas)) {
			meta.content = (paper ?? meta.dataset.paper) as string;
		}
		button.title = name(theme);
		label.textContent = button.title;
	};
	const apply = (theme: Theme) => {
		try {
			if (theme === 'system') localStorage.removeItem(key);
			else localStorage.setItem(key, theme);
		} catch {}
		show(theme);
	};
	const sync = () => {
		try {
			const stored = localStorage.getItem(key);
			show(stored === 'light' || stored === 'dark' ? stored : 'system');
		} catch {}
	};
	let latest: ViewTransition | undefined;
	button.addEventListener('click', () => {
		const from = current();
		const to = next(from, system());
		if (
			shown(to) === shown(from) ||
			!document.startViewTransition ||
			matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			apply(to);
			return;
		}
		const { left, top, width, height } = button.getBoundingClientRect();
		const x = left + width / 2;
		const y = top + height / 2;
		const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
		root.classList.add(reveal);
		const transition = document.startViewTransition(() => apply(to));
		latest = transition;
		transition.ready
			.then(() =>
				root.animate(
					{ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
					{ duration: 450, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
				),
			)
			.catch(() => {});
		// A click during a reveal ends this one while the next still runs.
		transition.finished.finally(() => {
			if (transition === latest) root.classList.remove(reveal);
		});
	});
	// The theme may have changed while this page was cached, prerendered or in another tab.
	addEventListener('pageshow', sync);
	addEventListener('storage', sync);
	document.addEventListener('prerenderingchange', sync);
	sync();
};

const call = (fn: (...args: never[]) => void, ...args: unknown[]) =>
	transformSync(
		`(${fn})(${args.map((arg) => (typeof arg === 'function' ? String(arg) : JSON.stringify(arg))).join(',')})`,
		{ minify: true },
	).code.trim();

export const prePaintScript = call(prePaint, STORAGE_KEY, ATTRIBUTE, METAS);

export const toggleScript = call(
	toggle,
	nextTheme,
	toggleName,
	STORAGE_KEY,
	ATTRIBUTE,
	METAS,
	REVEAL,
);
