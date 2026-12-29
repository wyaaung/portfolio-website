declare namespace App {
	interface Locals {
		/** Headings of the MDX entry being rendered, for TableOfContentInline. */
		headings?: import('astro').MarkdownHeading[];
	}
}
