import { createHash } from 'node:crypto';

export const cspHash = (text: string): `sha256-${string}` =>
	`sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;

const CSP_META = /<meta http-equiv="content-security-policy" content="([^"]*)">/g;
const CHARSET = '<meta charset="utf-8">';
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
const HASH_SOURCE = /^'(sha\d+)-[^']*'$/;

/**
 * Moves the policy to the top of <head>, as it covers only what follows it, and drops the script
 * hashes the page doesn't use.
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
		[...rest.matchAll(INLINE_SCRIPT)].map(([, code = '']) => `'${cspHash(code)}'`),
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
