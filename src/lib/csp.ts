/**
 * The Content-Security-Policy's build-time helpers. Astro writes the policy (`security.csp` in
 * astro.config.ts) into a <meta> element on every page and hashes the scripts it bundles or inlines
 * itself. A script written inline in a component is allowed only through `scriptHash`, which
 * InlineScript.astro applies to the exact text it renders, so an inline script added any other way
 * is refused by the browser and fails the browser pass in `npm run verify`.
 */
import { createHash } from 'node:crypto';

/** The CSP hash source of an inline script's text, as Astro's default algorithm writes it. */
export const scriptHash = (code: string): `sha256-${string}` =>
	`sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}`;

const CSP_META = /<meta http-equiv="content-security-policy" content="([^"]*)">/g;
const CHARSET = '<meta charset="utf-8">';
// The text of each <script> without a src: what the browser hashes. A script's text is raw, so
// what the file holds is what runs.
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const HASH_SOURCE = /^'(sha\d+)-[^']*'$/;

/**
 * A built page with its CSP <meta> finished, in two steps. Throws unless the page has exactly one
 * CSP <meta> and a <meta charset="utf-8">, or if script-src holds a hash other than SHA-256.
 * - It moves the <meta> from where Astro writes it, the end of <head>, to straight after
 *   <meta charset>. A policy in a <meta> applies only to what follows it, so at the end it would
 *   miss every script before it in <head>, the theme's pre-paint script among them.
 * - It cuts script-src to the hashes of inline scripts on this page. Astro allows on every page the
 *   scripts its islands and client directives would inline, whether the page has them or not: seven
 *   hashes, about 300 B gzipped, that nothing on this site runs.
 */
export function finishCsp(html: string): string {
	const metas = [...html.matchAll(CSP_META)];
	const [meta, policy = ''] = metas[0] ?? [];
	if (metas.length !== 1 || meta === undefined) {
		throw new Error(`expected one Content-Security-Policy <meta>, found ${metas.length}`);
	}
	const rest = html.replace(meta, '');
	if (!rest.includes(CHARSET)) throw new Error(`no ${CHARSET} to put the CSP <meta> after`);

	const onPage = new Set(
		[...rest.matchAll(INLINE_SCRIPT)].map(([, code = '']) => `'${scriptHash(code)}'`),
	);
	const cut = policy.replace(/script-src [^;]*/, (directive: string) =>
		directive
			.split(' ')
			.filter((source: string) => {
				const algorithm = source.match(HASH_SOURCE)?.[1];
				if (algorithm === undefined) return true;
				if (algorithm !== 'sha256') throw new Error(`script-src has a ${algorithm} hash`);
				return onPage.has(source);
			})
			.join(' '),
	);
	const finished = meta.replace(policy, () => cut);
	return rest.replace(CHARSET, () => `${CHARSET}${finished}`);
}
