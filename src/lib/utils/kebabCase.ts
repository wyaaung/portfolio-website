const kebabCase = (input: string) =>
	input
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, '')
		.replace(/\s+/g, '-');

export default kebabCase;
