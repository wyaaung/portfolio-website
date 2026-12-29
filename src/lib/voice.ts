/**
 * The voice module: the one check of ADR 0005's rule that the site's text describes how systems
 * work, in the third person, with no contribution claims. voiceBreaks finds what breaks the rule in
 * any text it covers: scripts/check-voice.mjs runs it over the built pages. factBreaks is stricter,
 * for the parts of the Author's record that About carries as plain facts (roles, education,
 * certifications), which take no verb such as "built". What the Author did in
 * each role, which About lists under it, is the personal record: it does take one, and factBreaks
 * never reads it. No `astro:*` import, so it runs in plain Node.
 */
import { author } from '../data/author.ts';

/** Lower case, or capitalised as at the start of a sentence; never in capitals, so "US" passes. */
const anyCase = (word: string) =>
	`[${word.charAt(0)}${word.charAt(0).toUpperCase()}]${word.slice(1)}`;

const literally = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** First and second person. "I" is only ever a capital, so "i.e." passes. */
const PERSONAL = [
	'I',
	...'me my mine myself we us our ours ourselves you your yours yourself yourselves'
		.split(' ')
		.map(anyCase),
	"[Ll]et[’']s",
].join('|');

/**
 * A pronoun as a word of its own: not part of a compound, a path or an abbreviation, such as
 * "I/O", "us-east1", "en-us" or "I.e.". A contraction ("I’m", "we're") still counts.
 */
const PERSON = new RegExp(`(?<![\\w/.-])(?:${PERSONAL})(?![\\w/-]|\\.\\w)`, 'g');

/**
 * The verbs of a contribution claim, in the forms one takes: "built", "builds", "has built". A
 * verb of two words is written with a hyphen here: "set-up" stands for "set up".
 */
const CLAIM_VERBS = (
	'added architected authored built builds contributed created creates delivered designed ' +
	'designs developed develops drove driven engineered established founded hardened implemented ' +
	'introduced invented launched led leads maintained maintains made migrated modernised ' +
	'modernized owned owns pioneered rebuilt redesigned refactored rewrote rewritten set-up sets-up ' +
	'shipped ships spearheaded stood-up wrote writes written'
).split(' ');

/** A claim verb as text writes it: "co-" in front is the same claim ("co-designed"). */
const verbs = (spell: (word: string) => string) =>
	`(?:[Cc]o-?)?(?:${CLAIM_VERBS.map((verb) => spell(verb).replace('-', '\\s+')).join('|')})`;
const VERB = verbs((verb) => verb);

/** The Author's names, in full and in part: "Wai Yan Aung", "Wai Yan", "Aung". */
const NAMES = [author.name, author.alternateName].flatMap((name) => {
	const space = name.lastIndexOf(' ');
	return space < 0 ? [name] : [name, name.slice(0, space), name.slice(space + 1)];
});

/**
 * Who a third-person claim names: the Author, by name or as "the author", which is how the site's
 * text refers to the Author. A Blog about some other author calls them something else ("the
 * page's editor").
 */
const SUBJECT = `(?:${[...new Set(NAMES)].map(literally).join('|')}|[Tt]h(?:e|is) [Aa]uthor)`;

/**
 * What may stand between the subject and its verb: an aside between commas ("Wai Yan Aung, with
 * two others, built"), then words such as "the author also built" or "has built".
 */
const BETWEEN =
	'(?:,[^,.;:!?\\n]{1,40},)?(?:,?\\s+(?:\\w+ly|also|then|first|later|once|alone|has|had|have)){0,3}';

/**
 * "Wai Yan Aung designed", "the author has built", and the passive "built by the author", which may
 * open a sentence: "Built by the author in 2024."
 */
const CLAIM = new RegExp(
	`(?<!\\w)${SUBJECT}${BETWEEN},?\\s+${VERB}(?!\\w)|(?<!\\w)${verbs(anyCase)}\\s+by\\s+${SUBJECT}(?!\\w)`,
	'g',
);

/** Any claim verb, with or without a subject: "Built …" heads a point of a role. */
const ANY_CLAIM_VERB = new RegExp(`(?<!\\w)${verbs(anyCase)}(?!\\w)`, 'g');

/** A claim made as help, whatever the verb: "helps to build", "helped run". */
const HELP = /(?<!\w)[Hh]elp(?:s|ed)\s+(?:to\s+)?\w+/g;

function find(text: string, patterns: readonly RegExp[]): string[] {
	return patterns
		.flatMap((pattern) => [...text.matchAll(pattern)])
		.sort((a, b) => a.index - b.index)
		.map(([phrase]) => phrase.replace(/\s+/g, ' '));
}

/**
 * What in `text` breaks the site's voice: first or second person ("we", "you", "Let’s"), or a claim
 * that the Author made something ("The author built", "designed by Wai Yan Aung").
 */
export function voiceBreaks(text: string): string[] {
	return find(text, [PERSON, CLAIM]);
}

/**
 * What in `text` breaks the voice of a fact from the Author's record on About, such as
 * a role's summary: anything voiceBreaks finds, and any verb that claims the work, even with no
 * subject.
 */
export function factBreaks(text: string): string[] {
	// Every claim CLAIM finds has a claim verb, so this finds it too.
	return find(text, [PERSON, ANY_CLAIM_VERB, HELP]);
}
