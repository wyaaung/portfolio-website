import { z } from 'astro/zod';
import { describe, expect, it } from 'vitest';
import { grade } from '../lib/test-support.ts';
import { parseProfile, plainly, profile, profileFileSchema } from './profile.ts';

// The voice of its words is checked in lib/voice.test.ts, and on the built pages.
describe('profile.json', () => {
	it('keeps profile.schema.json in step with the schema (run `npm test -- -u` to update it)', async () => {
		const schema = z.toJSONSchema(profileFileSchema, { io: 'input' });
		await expect(`${JSON.stringify(schema, null, '\t')}\n`).toMatchFileSnapshot(
			'./profile.schema.json',
		);
	});

	// WCAG 3.1.5, as for the Blogs' summaries.
	it.each(Object.entries(plainly))('gives %s in at most nine years of school', (_, words) => {
		expect(grade(words)).toBeLessThanOrEqual(9);
	});

	it('rejects a field it does not know', () => {
		expect(() => parseProfile({ ...profile, hobby: 'chess' })).toThrow(/hobby/);
	});

	it('rejects a blank field, naming it', () => {
		expect(() => parseProfile({ ...profile, intro: [' '] })).toThrow(/intro/);
	});
});
