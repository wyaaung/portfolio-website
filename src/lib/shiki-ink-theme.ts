/** A two-tone code theme in the palette's CSS variables, so code blocks follow the light/dark tokens. */
export const inkTheme = {
	name: 'ink',
	type: 'light' as const,
	colors: {
		'editor.background': 'var(--paper-2)',
		'editor.foreground': 'var(--ink)',
	},
	settings: [
		{ settings: { foreground: 'var(--ink)', background: 'var(--paper-2)' } },
		{
			scope: ['comment', 'punctuation.definition.comment', 'string.comment'],
			settings: { foreground: 'var(--ink-3)', fontStyle: 'italic' },
		},
		{
			scope: [
				'keyword',
				'storage',
				'storage.type',
				'storage.modifier',
				'keyword.control',
				'keyword.operator.new',
				'entity.name.function',
				'support.function',
				'entity.name.tag',
				'support.type.property-name',
			],
			settings: { foreground: 'var(--accent)' },
		},
		{
			scope: ['string', 'constant.numeric', 'constant.language', 'constant.other'],
			settings: { foreground: 'var(--ink-2)' },
		},
	],
};
