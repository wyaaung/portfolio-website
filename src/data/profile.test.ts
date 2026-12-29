import { describe, expect, it } from 'vitest';
import { parseProfile } from '../lib/profile-schema.ts';
import { grade } from '../lib/test-support.ts';
import { plainly, profile } from './profile.ts';

// The voice of its words is checked in lib/voice.test.ts, and on the built pages.
describe('the Author’s record', () => {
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
