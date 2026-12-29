/**
 * Markdown helpers for the Blog module and the glossary's test. No imports, so it runs anywhere.
 */

/**
 * A line that opens a fenced code block: three or more ` or ~. One in a list item is indented as far
 * as the item's text, and MDX lets any be, so its indent isn't counted. After ` no other ` may follow
 * on the line, or it is inline code.
 */
const FENCE = /^\s*(`{3,}(?!.*`)|~{3,})/;

/**
 * `markdown` with every line of its fenced code blocks, fences included, emptied, so the lines
 * after a block stay where they were. As in CommonMark, a block closes at a line holding only its
 * fence's character, at least as many times, and a block never closed runs to the end.
 */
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

/** A Blog's source without its code, comments, imports and link targets: near enough its words. */
export const prose = (source: string): string =>
	withoutCodeBlocks(source)
		.replace(/`[^`\n]*`/g, ' ')
		.replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, ' ')
		.replace(/^(?:import|export)\s.*$/gm, ' ')
		.replace(/\]\([^)\n]*\)|<https?:[^>\s]*>/g, ' ');
