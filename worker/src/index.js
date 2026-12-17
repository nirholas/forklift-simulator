// Forklift Simulator as a hosted remote MCP server (Streamable HTTP).
//
// One Cloudflare Worker serves /mcp. Each MCP session (Mcp-Session-Id) is a
// Durable Object that holds that session's Rapier worlds in memory and runs
// the same tools as the stdio server (mcp/tools.mjs), one call at a time.
// Responses are plain JSON (no SSE stream): every tool returns one result.
//
//   POST   /mcp  JSON-RPC request(s); initialize creates the session
//   DELETE /mcp  ends the session and frees its worlds
//   GET    /mcp  405 (this server never pushes server-initiated messages)
import { DurableObject } from 'cloudflare:workers';
import { createServer, SUPPORTED_VERSIONS } from '../../mcp/protocol.mjs';
import { createForklift } from '../../mcp/tools.mjs';
import { keypair } from '../../src/pq/record.js';
import pkg from '../../package.json';

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const STEPS_PER_SECOND = 120;
const HEARTBEAT_MS = 45_000; // alarms keep a session's object (and its worlds) in memory

const num = (v, d) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

/** Limits, overridable with [vars] in wrangler.jsonc. */
export function limitsFrom(env = {}) {
	return {
		maxWorlds: num(env.MAX_WORLDS, 2),
		maxSimSecondsPerCall: num(env.MAX_SIM_SECONDS_PER_CALL, 30),
		maxBodyBytes: num(env.MAX_BODY_BYTES, 1024 * 1024),
		idleMs: num(env.SESSION_IDLE_MINUTES, 15) * 60_000,
	};
}

// ---- HTTP helpers -------------------------------------------------------------
const rpcError = (status, code, message, headers = {}) =>
	new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code, message } }), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

/** Origin validation (MCP Streamable HTTP, security warning on DNS rebinding). */
export function originAllowed(origin, allowList) {
	if (!origin) return true; // non-browser clients send no Origin
	const list = (allowList || '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	if (list.length) return list.includes('*') || list.includes(origin);
	let u;
	try {
		u = new URL(origin);
	} catch {
		return false; // includes the opaque "null" origin
	}
	if (u.protocol === 'https:') return true;
	return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
}

function corsHeaders(origin) {
	if (!origin) return {};
	return {
		'Access-Control-Allow-Origin': origin,
		'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
		'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID',
		'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
		'Access-Control-Max-Age': '86400',
		Vary: 'Origin',
	};
}

function withHeaders(res, extra) {
	const out = new Response(res.body, res);
	for (const [k, v] of Object.entries(extra)) out.headers.set(k, v);
	return out;
}

/** Reads at most max bytes of the body; null if it is larger. */
async function readCapped(req, max) {
	const declared = Number(req.headers.get('content-length'));
	if (Number.isFinite(declared) && declared > max) return null;
	if (!req.body) return '';
	const reader = req.body.getReader();
	const chunks = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const buf = new Uint8Array(size);
	let o = 0;
	for (const c of chunks) {
		buf.set(c, o);
		o += c.byteLength;
	}
	return new TextDecoder().decode(buf);
}

// ---- the Worker ---------------------------------------------------------------
export default {
	async fetch(req, env) {
		const url = new URL(req.url);
		if (url.pathname === '/mcp' || url.pathname === '/mcp/') return mcp(req, env);
		if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
		if (url.pathname === '/') return landing(req, url);
		if (url.pathname === '/.well-known/gpc.json') return Response.json({ gpc: true, lastUpdate: '2026-12-15' }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
		if (url.pathname === '/health') return Response.json({ ok: true, name: 'forklift-simulator', version: pkg.version });
		return new Response('Not Found', { status: 404 });
	},
};

async function mcp(req, env) {
	const origin = req.headers.get('Origin');
	if (!originAllowed(origin, env.ALLOWED_ORIGINS)) return rpcError(403, -32600, 'Forbidden: Origin not allowed');
	const cors = corsHeaders(origin);
	if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
	const ip = req.headers.get('CF-Connecting-IP') || 'local';
	if (env.RATE_LIMITER) {
		const { success } = await env.RATE_LIMITER.limit({ key: ip });
		if (!success) return rpcError(429, -32000, 'Too many requests: slow down and retry in a minute', { ...cors, 'Retry-After': '60' });
	}
	if (req.method === 'GET') return rpcError(405, -32000, 'Method Not Allowed: this server does not open an SSE stream; POST JSON-RPC to /mcp', { ...cors, Allow: 'POST, DELETE, OPTIONS' });
	if (req.method !== 'POST' && req.method !== 'DELETE') return rpcError(405, -32000, 'Method Not Allowed', { ...cors, Allow: 'POST, DELETE, OPTIONS' });

	const version = req.headers.get('MCP-Protocol-Version');
	if (version && !SUPPORTED_VERSIONS.includes(version)) return rpcError(400, -32600, `Bad Request: unsupported MCP-Protocol-Version ${version}; supported: ${SUPPORTED_VERSIONS.join(', ')}`, cors);

	let sessionId = req.headers.get('Mcp-Session-Id');
	if (sessionId !== null && !SESSION_ID.test(sessionId)) return rpcError(404, -32001, 'Session not found', cors);

	if (req.method === 'DELETE') {
		if (!sessionId) return rpcError(400, -32600, 'Bad Request: Mcp-Session-Id header required', cors);
		const r = await stub(env, sessionId).end();
		return withHeaders(r.ok ? new Response(null, { status: 204 }) : rpcError(404, -32001, 'Session not found'), cors);
	}

	const accept = req.headers.get('Accept') || '*/*';
	if (!/application\/json|\*\/\*|application\/\*/.test(accept)) return rpcError(406, -32600, 'Not Acceptable: this server answers with application/json', cors);
	if (!/^application\/json\b/i.test(req.headers.get('Content-Type') || '')) return rpcError(415, -32600, 'Unsupported Media Type: send application/json', cors);
	const limits = limitsFrom(env);
	const body = await readCapped(req, limits.maxBodyBytes);
	if (body === null) return rpcError(413, -32600, `Payload Too Large: at most ${limits.maxBodyBytes} bytes per request`, cors);

	let isNew = false;
	if (!sessionId) {
		if (env.SESSION_LIMITER) {
			const { success } = await env.SESSION_LIMITER.limit({ key: ip });
			if (!success) return rpcError(429, -32000, 'Too many new sessions from this address: reuse your Mcp-Session-Id or retry in a minute', { ...cors, 'Retry-After': '60' });
		}
		sessionId = crypto.randomUUID();
		isNew = true;
	}
	const r = await stub(env, sessionId).post({ body, isNew, sessionId });
	const headers = { 'Cache-Control': 'no-store', ...cors };
	if (r.body !== null) headers['Content-Type'] = 'application/json';
	if (r.sessionId) headers['Mcp-Session-Id'] = r.sessionId;
	return new Response(r.body, { status: r.status, headers });
}

const stub = (env, sessionId) => env.MCP_SESSION.get(env.MCP_SESSION.idFromName(sessionId));

// ---- one MCP session ----------------------------------------------------------
const keys = new Map();
function verifierFor(env) {
	return () => {
		const seed = env.FORKLIFT_VERIFIER_SEED;
		if (!seed || !/^[0-9a-fA-F]{64}$/.test(seed)) {
			const e = new Error(
				'Signing is not available on this server: its operator has not set the FORKLIFT_VERIFIER_SEED secret (64 hex characters). run_verify without replay still checks signatures; the stdio server (npx @nirholas/forklift-simulator) signs locally.',
			);
			e.expose = true;
			throw e;
		}
		if (!keys.has(seed)) keys.set(seed, keypair(seed.toLowerCase()));
		return keys.get(seed);
	};
}

const reply = (status, payload, sessionId) => ({ status, body: payload === null ? null : JSON.stringify(payload), sessionId });
const errorPayload = (code, message) => ({ jsonrpc: '2.0', id: null, error: { code, message } });

export class McpSession extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.limits = limitsFrom(env);
		this.session = null; // { server, forklift, lastSeen }; lost if the object is evicted
		this.queue = Promise.resolve();
		console.log('DBG construct', Date.now());
	}

	/** One POST to /mcp. Calls in a session run strictly one after another. */
	post({ body, isNew, sessionId }) {
		const run = this.queue.then(() => this.#post(body, isNew, sessionId));
		this.queue = run.catch(() => {});
		return run;
	}

	async #post(body, isNew, sessionId) {
		let msg;
		try {
			msg = JSON.parse(body);
		} catch {
			return reply(400, errorPayload(-32700, 'Parse error'));
		}
		const isInit = (m) => m && typeof m === 'object' && m.method === 'initialize';
		if (isNew) {
			if (!isInit(msg) || !('id' in msg)) return reply(400, errorPayload(-32600, 'Bad Request: no Mcp-Session-Id; start a session with an initialize request'));
			const forklift = createForklift({
				verifier: verifierFor(this.env),
				limits: {
					maxWorlds: this.limits.maxWorlds,
					maxStepsPerCall: Math.round(this.limits.maxSimSecondsPerCall * STEPS_PER_SECOND),
					maxReplayTicks: Math.round(this.limits.maxSimSecondsPerCall * STEPS_PER_SECOND),
					maxDocumentBytes: this.limits.maxBodyBytes,
				},
			});
			const server = createServer({
				...forklift,
				name: forklift.name,
				title: forklift.title,
				version: pkg.version,
				instructions: `${forklift.instructions} Hosted session limits: at most ${this.limits.maxWorlds} worlds, about ${this.limits.maxSimSecondsPerCall} s of simulated time per call (longer requests stop early with stepBudget.reached; call again), idle sessions end after ${this.limits.idleMs / 60_000} min.`,
			});
			const res = await server.handle(msg);
			this.session = { server, forklift, lastSeen: Date.now() };
			await this.ctx.storage.setAlarm(Date.now() + HEARTBEAT_MS);
			return reply(200, res, sessionId);
		}
		console.log('DBG post', Date.now(), !!this.session, body.slice(0, 80));
		if (!this.session) return reply(404, errorPayload(-32001, 'Session not found or expired: initialize a new session'));
		if ((Array.isArray(msg) ? msg : [msg]).some(isInit)) return reply(400, errorPayload(-32600, 'Bad Request: session already initialized'));
		this.session.lastSeen = Date.now();
		let res;
		try {
			if (Array.isArray(msg)) {
				// JSON-RPC batch (2025-03-26 clients): one at a time, each with its own step budget.
				res = [];
				for (const m of msg) {
					const r = await this.session.server.handle(m);
					if (r) res.push(r);
				}
			} else res = await this.session.server.handle(msg);
		} finally {
			if (this.session) this.session.lastSeen = Date.now();
		}
		if (res === null || (Array.isArray(res) && !res.length)) return reply(202, null);
		return reply(200, res);
	}

	/** DELETE /mcp: end the session. */
	async end() {
		if (!this.session) return { ok: false };
		await this.queue;
		this.#dispose();
		return { ok: true };
	}

	async alarm() {
		console.log('DBG alarm', Date.now(), !!this.session, this.session && Date.now() - this.session.lastSeen);
		if (this.session && Date.now() - this.session.lastSeen < this.limits.idleMs) {
			await this.ctx.storage.setAlarm(Date.now() + HEARTBEAT_MS);
			return;
		}
		this.#dispose();
	}

	#dispose() {
		console.log('DBG dispose', new Error().stack);
		if (this.session) this.session.forklift.dispose();
		this.session = null;
		this.ctx.waitUntil(this.ctx.storage.deleteAll());
	}
}

// ---- landing page (no scripts, no third parties) -------------------------------
function landing(req, url) {
	const gpc = req.headers.get('Sec-GPC') === '1';
	const endpoint = `${url.origin}/mcp`;
	const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Forklift Simulator MCP server</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:3rem auto;padding:0 1rem;color:#1d1d1d}code,pre{background:#f2f2f2;border-radius:4px;padding:.1rem .3rem}pre{padding:.8rem;overflow:auto}</style>
</head><body>
<h1>Forklift Simulator MCP server</h1>
<p>Remote <a href="https://modelcontextprotocol.io/">Model Context Protocol</a> server (Streamable HTTP) for <a href="https://forklift-simulator.pages.dev/">Forklift Simulator</a>: a headless, deterministic forklift and warehouse physics sim with 18 tools for AI agents.</p>
<p>Endpoint:</p><pre>${endpoint}</pre>
<p>Claude Code: <code>claude mcp add --transport http forklift ${endpoint}</code></p>
<p>Source and the stdio package: <a href="https://github.com/nirholas/forklift-simulator">github.com/nirholas/forklift-simulator</a></p>
<h2>Privacy</h2>
<p>This server sets no cookies and loads no analytics, advertising or tracking scripts. Session data (your simulated worlds) lives in memory only and is deleted when the session ends or sits idle. We treat a Global Privacy Control (GPC) opt-out preference signal as a request to opt out of the sale or sharing of personal information.</p>
${gpc ? '<p><strong>Opt-out preference signal honored</strong></p>\n' : ''}</body></html>`;
	return new Response(req.method === 'HEAD' ? null : html, {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
			'Referrer-Policy': 'no-referrer',
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'no-store',
			Vary: 'Sec-GPC',
		},
	});
}
