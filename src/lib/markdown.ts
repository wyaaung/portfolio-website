/** Opens a fenced code block. Backticks closed on the same line are inline code. */
const FENCE = /^\s*(`{3,}(?!.*`)|~{3,})/;

/** Empties the lines of every fenced code block. */
export function withoutCodeBlocks(markdown: string): string {
	let fence: string | undefined;
	return markdown
		.split('\n')
		.map((line) => {
			if (fence === undefined) {
				fence = FENCE.exec(line)?.[1];
				return fence === undefined ? line : '';
			}
			const close = line.trim();
			if (close.length >= fence.length && close === fence[0]?.repeat(close.length)) {
				fence = undefined;
			}
			return '';
		})
		.join('\n');
}

/** Near enough the words of a Blog. */
export const prose = (source: string): string =>
	withoutCodeBlocks(source)
		.replace(/`[^`\n]*`/g, ' ')
		.replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, ' ')
		.replace(/^(?:import|export)\s.*$/gm, ' ')
		.replace(/\]\([^)\n]*\)|<https?:[^>\s]*>/g, ' ');
