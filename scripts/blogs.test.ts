import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readBlogsIn } from './blogs.mjs';

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), 'blogs-'));
});
afterEach(() => rmSync(dir, { recursive: true }));

const write = (name: string, dates = 'published: 2026-02-01') => {
	const file = join(dir, name);
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(
		file,
		`---\ntitle: One\ndescription: About one.\nsummary: One in short.\n${dates}\ntags: [java]\n---\n\nIts body.\n`,
	);
};

describe('readBlogsIn', () => {
	it('reads a Blog’s front matter and its body, and skips a hidden file', () => {
		write('one.mdx');
		write('.two.mdx');
		expect(readBlogsIn(dir).all).toMatchObject([
			{
				id: 'one',
				file: join(dir, 'one.mdx'),
				source: '\nIts body.\n',
				data: { title: 'One', published: new Date('2026-02-01'), tags: ['java'] },
			},
		]);
	});

	it.each(['published: 2026-02-31', 'published: 2026-02-01\nupdated: 2026-02-30'])(
		'refuses a day that does not exist: %j',
		(dates) => {
			write('one.mdx', dates);
			expect(() => readBlogsIn(dir)).toThrow(/one\.mdx is invalid:\n.*there is no 2026-02-3/);
		},
	);

	it('refuses front matter the schema refuses, naming the file and the field', () => {
		write('one.mdx', 'published: "2026-02-01"');
		expect(() => readBlogsIn(dir)).toThrow(/one\.mdx is invalid:[\s\S]*published/);
	});

	it('refuses a Blog in a subfolder', () => {
		write('series/one.mdx');
		expect(() => readBlogsIn(dir)).toThrow(/series\/one\.mdx: name a Blog/);
	});
});
