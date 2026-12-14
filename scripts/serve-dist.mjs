// Serve dist/ the way Cloudflare Pages does: headers from public/_headers
// (CSP, HSTS, caching), real 404s from 404.html, no SPA fallback.
//   npm run build && node scripts/serve-dist.mjs [port]
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve('dist');
const port = Number(process.argv[2] || 4174);
const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript',
	'.css': 'text/css',
	'.json': 'application/json',
	'.svg': 'image/svg+xml',
	'.jpg': 'image/jpeg',
	'.png': 'image/png',
	'.webp': 'image/webp',
	'.glb': 'model/gltf-binary',
	'.hdr': 'application/octet-stream',
	'.txt': 'text/plain; charset=utf-8',
	'.xml': 'application/xml',
	'.md': 'text/markdown; charset=utf-8',
	'.webmanifest': 'application/manifest+json',
};

/** Parse a Cloudflare Pages _headers file into [{ pattern: RegExp, headers }]. */
export function parseHeaders(text) {
	const rules = [];
	let cur = null;
	for (const raw of text.split('\n')) {
		if (!raw.trim() || raw.trim().startsWith('#')) continue;
		if (!/^\s/.test(raw)) {
			const glob = raw.trim();
			const re = new RegExp(`^${glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
			cur = { pattern: re, headers: {} };
			rules.push(cur);
		} else if (cur) {
			const i = raw.indexOf(':');
			if (i > 0) cur.headers[raw.slice(0, i).trim()] = raw.slice(i + 1).trim();
		}
	}
	return rules;
}

const rules = existsSync(join(root, '_headers')) ? parseHeaders(readFileSync(join(root, '_headers'), 'utf8')) : [];

createServer((req, res) => {
	const url = new URL(req.url, 'http://x');
	const path = decodeURIComponent(url.pathname);
	// Path traversal guard: stay inside dist/.
	const safe = normalize(join(root, path));
	if (safe !== root && !safe.startsWith(root + sep)) {
		res.writeHead(400).end('bad path');
		return;
	}
	let file = safe;
	if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
	let status = 200;
	if (!existsSync(file)) {
		status = 404;
		file = join(root, '404.html');
	}
	const headers = { 'content-type': TYPES[extname(file)] || 'application/octet-stream' };
	for (const r of rules) if (r.pattern.test(url.pathname)) Object.assign(headers, r.headers);
	res.writeHead(status, headers);
	createReadStream(file).pipe(res);
}).listen(port, () => console.log(`dist/ with Pages headers on http://localhost:${port}`));
