export default {
	'*.{js,mjs,jsx,ts,tsx,json,astro}': (filenames) => [
		`npx @biomejs/biome check --write --no-errors-on-unmatched ${filenames.map((filename) => `"${filename}"`).join(' ')}`,
	],
};
