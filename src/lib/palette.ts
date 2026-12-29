export type Scheme = 'light' | 'dark';

export const palette = {
	paper: { light: '#f8f4ea', dark: '#171612' },
	'paper-2': { light: '#efe9da', dark: '#22201a' },
	ink: { light: '#17211c', dark: '#eee9df' },
	'ink-2': { light: '#3d463f', dark: '#d3ccbd' },
	'ink-3': { light: '#464c42', dark: '#c5beaf' },
	rule: { light: '#e2dac7', dark: '#302d25' },
	'rule-strong': { light: '#c9bfa7', dark: '#4a4538' },
	accent: { light: '#1f3f77', dark: '#a5c0ee' },
	'accent-soft': { light: '#e3e8f0', dark: '#1f2b42' },
} as const satisfies Record<string, Record<Scheme, `#${string}`>>;

export const paletteCss = `:root{color-scheme:light dark;${Object.entries(palette)
	.map(([token, { light, dark }]) => `--${token}:light-dark(${light},${dark})`)
	.join(';')}}`;
