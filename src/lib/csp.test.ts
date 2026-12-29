import { describe, expect, it } from 'vitest';
import { finishCsp, scriptHash } from './csp.ts';

// The CSP spec's own example, and its hash as `openssl dgst -sha256 -binary | base64` writes it.
const SPEC_SCRIPT = "alert('Hello, world.');";
const SPEC_HASH = 'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng=';

const meta = (scriptSrc: string) =>
	`<meta http-equiv="content-security-policy" content="default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline' ;">`;

/** A page shaped as Astro builds one: the policy last in <head>. */
const page = ({ head = '', body = '', scriptSrc = "'self'" } = {}) =>
	`<!DOCTYPE html><html><head><meta charset="utf-8"><title>T</title>${head}${meta(scriptSrc)}</head><body>${body}</body></html>`;

const policyOf = (html: string) =>
	html.match(/<meta http-equiv="content-security-policy" content="([^"]*)">/)?.[1];

describe('scriptHash', () => {
	it('hashes a script as the CSP spec does', () => {
		expect(scriptHash(SPEC_SCRIPT)).toBe(SPEC_HASH);
	});

	it('hashes UTF-8, as the browser does: "·" is the bytes C2 B7, not Latin-1 B7', () => {
		expect(scriptHash('·')).toBe('sha256-oTfxehmgnL5RG6ZUkx7TD9nFIgUUDsCW+mGA8aBXdUY=');
	});
});

describe('finishCsp', () => {
	it('moves the policy to straight after <meta charset>, ahead of every script in <head>', () => {
		const html = finishCsp(page({ head: `<script>${SPEC_SCRIPT}</script>` }));
		expect(html).toMatch(/^<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv/);
		expect(html.match(/http-equiv/g)).toHaveLength(1);
		expect(html.indexOf('http-equiv')).toBeLessThan(html.indexOf('<script>'));
	});

	it("keeps the hashes of the page's inline scripts, wherever they are, and drops the rest", () => {
		const other = scriptHash('unused();');
		const spec = scriptHash(SPEC_SCRIPT);
		const rules = '{"prerender":[]}';
		const html = finishCsp(
			page({
				head: `<script type="speculationrules">${rules}</script>`,
				body: `<p>x</p><script>${SPEC_SCRIPT}</script>`,
				scriptSrc: `'self' '${other}' '${spec}' '${scriptHash(rules)}'`,
			}),
		);
		expect(policyOf(html)).toBe(
			`default-src 'self'; script-src 'self' '${spec}' '${scriptHash(rules)}'; style-src 'self' 'unsafe-inline' ;`,
		);
	});

	it('does not count a script with a src, or allow an inline script the policy did not', () => {
		const code = 'later();';
		const html = finishCsp(
			page({
				body: `<script type="module" src="/_astro/a.js">${code}</script><script>${SPEC_SCRIPT}</script>`,
				scriptSrc: `'self' '${scriptHash(code)}'`,
			}),
		);
		expect(policyOf(html)).toContain("script-src 'self';");
	});

	it('refuses a page without exactly one policy, or without <meta charset>', () => {
		expect(() => finishCsp('<head><meta charset="utf-8"></head>')).toThrow('found 0');
		expect(() => finishCsp(page({ head: meta("'self'") }))).toThrow('found 2');
		expect(() => finishCsp(page().replace('<meta charset="utf-8">', ''))).toThrow('charset');
	});

	it('refuses a hash it cannot check', () => {
		expect(() => finishCsp(page({ scriptSrc: "'self' 'sha384-abc'" }))).toThrow('sha384');
	});
});
