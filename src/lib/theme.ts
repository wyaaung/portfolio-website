/**
 * The reader's colour theme: System follows prefers-color-scheme; Light and Dark override it on
 * screen. Print is always light. Every rule the theme depends on is here: the storage key, the
 * data-theme attribute, the theme-color metas, the reveal and the cycle. Base.astro renders
 * `themeColorMetas`, `themeCss` and `prePaintScript`, and ThemeToggle.astro `toggleName` and
 * `toggleScript`, on markup with data-theme-toggle, data-theme-label and data-icon.
 *
 * Both scripts stay inline: the pre-paint one must run before first paint, and neither should cost
 * a request. Their text is the functions below, by Function.prototype.toString, minified at build
 * time, so those functions may use only their parameters and browser globals.
 */
import { transformSync } from 'esbuild';
import { palette, type Scheme } from './palette.ts';

export type Theme = 'system' | Scheme;

/** localStorage key. No stored value means System. */
const STORAGE_KEY = 'theme';
/** <html data-theme="light|dark">, read by CSS; absent means System. */
const ATTRIBUTE = 'theme';
/** The theme-color metas. Each keeps its own colour in data-paper, so System can restore it. */
const METAS = 'meta[data-paper]';
/** On <html> while the toggle's circular reveal runs. */
const REVEAL = 'theme-reveal';

/**
 * The cycle rule: System, then the scheme the system isn't showing (so the first click always
 * changes the colours), then the one it is showing, then System again.
 */
export const nextTheme = (theme: Theme, system: Scheme): Theme =>
	theme === system
		? 'system'
		: theme === 'system'
			? system === 'dark'
				? 'light'
				: 'dark'
			: system;

/** The toggle's accessible name and title for a theme, such as "Theme: System". */
export const toggleName = (theme: Theme) =>
	`Theme: ${theme.charAt(0).toUpperCase()}${theme.slice(1)}`;

/** One per scheme, so without JavaScript the browser's chrome follows the system scheme. */
export const themeColorMetas = (['light', 'dark'] as const).map((scheme) => ({
	name: 'theme-color',
	media: `(prefers-color-scheme: ${scheme})`,
	content: palette.paper[scheme],
	'data-paper': palette.paper[scheme],
}));

const forTheme = (theme: Theme) =>
	theme === 'system' ? `:root:not([data-${ATTRIBUTE}])` : `:root[data-${ATTRIBUTE}=${theme}]`;

/** The CSS that depends on the theme, inlined in every page's head beside the palette's. */
export const themeCss =
	// On screen, a chosen theme pins color-scheme, which picks a side of every light-dark() colour.
	`@media not print{${forTheme('light')}{color-scheme:light}${forTheme('dark')}{color-scheme:dark}}` +
	// Print is light whatever the theme: the paper is white, and Dark would print pale ink on it.
	'@media print{:root{color-scheme:light}}' +
	// The circular reveal replaces the cross-fade; the header joins the page rather than fade alone.
	`:root.${REVEAL}::view-transition-old(root),:root.${REVEAL}::view-transition-new(root){animation:none;mix-blend-mode:normal}` +
	`:root.${REVEAL} .site-header{view-transition-name:none}` +
	// The toggle shows the current theme's icon, already right at first paint.
	'[data-theme-toggle] [data-icon]{display:none}' +
	(['system', 'light', 'dark'] as const)
		.map((theme) => `${forTheme(theme)} [data-theme-toggle] [data-icon=${theme}]`)
		.join(',') +
	'{display:block}';

/** Applies a stored Light or Dark before first paint; System needs nothing. */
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

/**
 * Cycles the theme on each click and keeps the toggle's name, the storage and the metas in step.
 * The circular reveal runs only when the visible colours change, and never under reduced motion.
 *
 * The page shows the stored theme again whenever it may have missed a change: when it is restored
 * from the back/forward cache (pageshow), when a prerendered page is activated
 * (prerenderingchange) and when another tab changes the storage (storage).
 */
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
	// Unreadable storage leaves the page as it is, with any theme chosen on it.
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
		// A click during a reveal skips it, which settles it here while the next one still runs.
		transition.finished.finally(() => {
			if (transition === latest) root.classList.remove(reveal);
		});
	});
	addEventListener('pageshow', sync);
	addEventListener('storage', sync);
	document.addEventListener('prerenderingchange', sync);
	sync();
};

/** `(fn)(arg, …)`, with the arguments written as JavaScript literals, minified. */
const call = (fn: (...args: never[]) => void, ...args: unknown[]) =>
	transformSync(
		`(${fn})(${args.map((arg) => (typeof arg === 'function' ? String(arg) : JSON.stringify(arg))).join(',')})`,
		{ minify: true },
	).code.trim();

/** For the head, before any content: a chosen theme never flashes the system one. */
export const prePaintScript = call(prePaint, STORAGE_KEY, ATTRIBUTE, METAS);

/** For straight after the toggle's button. */
export const toggleScript = call(
	toggle,
	nextTheme,
	toggleName,
	STORAGE_KEY,
	ATTRIBUTE,
	METAS,
	REVEAL,
);
