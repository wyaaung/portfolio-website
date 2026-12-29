import { describe, expect, it } from 'vitest';
import { author } from '../data/author.ts';
import { credentials, pages, plainly, roles, toolbox } from '../data/profile.ts';
import { PAGES } from './page-meta.ts';
import { factBreaks, voiceBreaks } from './voice.ts';

describe('voiceBreaks', () => {
	it.each([
		['Non-blocking I/O on every isolate.'],
		['Each isolate gets one heap, i.e. one memory cap. I.e. one cap.'],
		['Traffic from the US and ME regions goes to the nearest cluster.'],
		['The buckets live in us-east1 and me-central1; the locale is en-us.'],
		['The gateway lets the pod drain before it stops.'],
		['The authors of RFC 7517 define the format; the author field holds a name.'],
		[`${author.name} is a software engineer at ${author.employer.name}, working on the platforms.`],
	])('passes %j', (text) => {
		expect(voiceBreaks(text)).toEqual([]);
	});

	it.each([
		['The gateway lets us drain cleanly.', ['us']],
		['That is ours to run.', ['ours']],
		['I’ve seen it, and we’re sure: I’m right.', ['I', 'we', 'I']],
		['I wrote it myself, so my team kept it to ourselves.', ['I', 'myself', 'my', 'ourselves']],
		['You should cap the heap. Your isolate is yours.', ['You', 'Your', 'yours']],
		["Let’s look at the drain. Let's go.", ['Let’s', "Let's"]],
		['The author built the edge proxy.', ['The author built']],
		[`${author.name} designed the token format.`, [`${author.name} designed`]],
		[
			`${author.alternateName} led the move; Aung wrote it.`,
			[`${author.alternateName} led`, 'Aung wrote'],
		],
		['The author has also rebuilt it.', ['The author has also rebuilt']],
		['The router was designed by the author.', ['designed by the author']],
		['Built by the author in 2024.', ['Built by the author']],
		['The proxy was co-designed by the author.', ['co-designed by the author']],
		[
			`${author.name}, with two others, built the proxy.`,
			[`${author.name}, with two others, built`],
		],
		['The author set up the cluster.', ['The author set up']],
	])('finds what breaks the voice in %j', (text, expected) => {
		expect(voiceBreaks(text)).toEqual(expected);
	});

	it('finds a claim broken across two lines', () => {
		expect(voiceBreaks('The author\nbuilt it.\nWe run it.')).toEqual(['The author built', 'We']);
	});
});

describe('factBreaks', () => {
	it('passes a plain fact', () => {
		expect(
			factBreaks('The hosting console, with a rule-capacity meter backed by a matching budget.'),
		).toEqual([]);
	});

	it('finds a claim made as help', () => {
		expect(factBreaks('An engineer who helps to build and run the systems.')).toEqual([
			'helps to build',
		]);
	});

	it('finds a claim verb with no subject, as a line of the CV has', () => {
		expect(factBreaks('Designed and built the site-configuration API.')).toEqual([
			'Designed',
			'built',
		]);
		expect(factBreaks('A purge we added across three services.')).toEqual(['we', 'added']);
		expect(factBreaks('Set up and co-led the on-call rota.')).toEqual(['Set up', 'co-led']);
	});
});

/**
 * scripts/check-voice.mjs reads every built page. What it can't see is checked here: the Cards'
 * words, which are drawn in an image, and the Author's record, whose facts take no claim verb.
 */
describe('the site’s text', () => {
	/** Each break in `texts` as "where: phrase". */
	const breaksIn = (texts: [where: string, text: string][], check = voiceBreaks) =>
		texts.flatMap(([where, text]) => check(text).map((phrase) => `${where}: ${phrase}`));

	it('each page’s Card, but the CV’s', () => {
		const texts = Object.entries(PAGES)
			.filter(([name]) => name !== 'cv')
			.map(([name, { card }]): [string, string] => [name, `${card.title}: ${card.byline}`]);
		expect(breaksIn(texts)).toEqual([]);
	});

	it('About and the CV in plain words', () => {
		expect(breaksIn(Object.entries(plainly), factBreaks)).toEqual([]);
	});

	it('About’s headings', () => {
		expect(breaksIn(Object.entries(pages.about.headings), factBreaks)).toEqual([]);
	});

	it('the record About carries is plain facts: roles, tools, education and certifications', () => {
		const { degree, school } = author.education;
		const texts: [string, string][] = [
			['education', `${degree}, ${school}`],
			...roles.map(({ area, summary }): [string, string] => [
				`role ${area}`,
				`${area}. ${summary}`,
			]),
			...toolbox.map(({ area, items }): [string, string] => [`toolbox ${area}`, items]),
			...credentials.flatMap(({ group, items }) =>
				[group, ...items].map((item): [string, string] => [`credentials ${group}`, item]),
			),
		];
		expect(breaksIn(texts, factBreaks)).toEqual([]);
	});
});
