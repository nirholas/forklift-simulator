// End-to-end: run the remote MCP Worker under `wrangler dev` (local workerd,
// no Cloudflare login) and drive it with the official SDK client over
// Streamable HTTP. Needs `npm --prefix worker ci` first.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../worker/', import.meta.url));
const bin = `${dir}node_modules/.bin/wrangler`;
if (!existsSync(bin)) {
	console.error('wrangler is not installed: run `npm --prefix worker ci` first');
	process.exit(1);
}
const port = await new Promise((resolve) => {
	const s = createServer().listen(0, '127.0.0.1', () => {
		const p = s.address().port;
		s.close(() => resolve(p));
	});
});
const SEED = '11'.repeat(32);
const child = spawn(bin, ['dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0', '--var', `FORKLIFT_VERIFIER_SEED:${SEED}`, '--show-interactive-dev-session=false'], {
	cwd: dir,
	env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1', NO_COLOR: '1' },
	stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
child.stdout.on('data', (d) => (log += d));
child.stderr.on('data', (d) => (log += d));
const stop = async () => {
	if (child.exitCode !== null) return;
	child.kill('SIGTERM');
	await Promise.race([new Promise((r) => child.once('exit', r)), new Promise((r) => setTimeout(r, 10000))]);
	if (child.exitCode === null) child.kill('SIGKILL');
};
process.on('exit', () => child.exitCode === null && child.kill('SIGKILL'));

const base = `http://127.0.0.1:${port}`;
try {
	// Wait for wrangler to bind (the first build bundles rapier's 3 MB Wasm).
	const deadline = Date.now() + 300000;
	for (;;) {
		if (child.exitCode !== null) throw new Error(`wrangler exited early:\n${log}`);
		try {
			if ((await fetch(`${base}/health`)).ok) break;
		} catch {}
		if (Date.now() > deadline) throw new Error(`wrangler dev did not start:\n${log}`);
		await new Promise((r) => setTimeout(r, 500));
	}
	console.log('wrangler dev up on', base);

	// Plain HTTP behaviour.
	assert.equal((await fetch(`${base}/mcp`)).status, 405, 'GET /mcp is 405');
	const evil = await fetch(`${base}/mcp`, {
		method: 'POST',
		headers: { Origin: 'http://evil.example', 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
		body: '{}',
	});
	assert.equal(evil.status, 403, 'foreign http Origin refused');
	const pre = await fetch(`${base}/mcp`, { method: 'OPTIONS', headers: { Origin: 'https://inspector.example', 'Access-Control-Request-Method': 'POST' } });
	assert.equal(pre.headers.get('access-control-allow-origin'), 'https://inspector.example', 'CORS preflight');
	assert.match(pre.headers.get('access-control-expose-headers'), /Mcp-Session-Id/);
	const big = await fetch(`${base}/mcp`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
		body: JSON.stringify({ pad: 'x'.repeat(1100000) }),
	});
	assert.equal(big.status, 413, 'oversized body refused');
	const noSession = await fetch(`${base}/mcp`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
	});
	assert.equal(noSession.status, 400, 'non-initialize request without a session is 400');
	const unknown = await fetch(`${base}/mcp`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Session-Id': crypto.randomUUID() },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
	});
	assert.equal(unknown.status, 404, 'unknown session is 404');
	const page = await fetch(`${base}/`, { headers: { 'Sec-GPC': '1' } });
	assert.match(await page.text(), /Opt-out preference signal honored/, 'landing page honors GPC');

	// The official SDK client over Streamable HTTP.
	const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`));
	const c = new Client({ name: 'forklift-worker-e2e', version: '1' });
	await c.connect(transport);
	assert.match(transport.sessionId, /^[0-9a-f-]{36}$/, 'Mcp-Session-Id assigned');
	console.log('session', transport.sessionId, 'protocol', transport.protocolVersion);
	const callTool = c.callTool.bind(c);
	c.callTool = (params) => callTool(params, undefined, { timeout: 900000 });
	const json = (r) => {
		assert.ok(!r.isError, r.content?.[0]?.text);
		return JSON.parse(r.content[0].text);
	};
	const { tools } = await c.listTools();
	console.log('tools', tools.length);
	assert.equal(tools.length, 18);
	const w = json(await c.callTool({ name: 'world_create', arguments: { seed: 3, freeMode: true, startFuel: 1, pedestrians: false } }));
	console.log('world', w.world);
	const start = json(await c.callTool({ name: 'truck_start', arguments: { world: w.world } }));
	console.log('start', start.ok, start.steps.join(' | '));
	assert.equal(start.ok, true);
	await c.callTool({ name: 'truck_command', arguments: { world: w.world, name: 'direction', direction: 'F' } });
	const moved = json(await c.callTool({ name: 'truck_controls', arguments: { world: w.world, accelerator: 0.4, seconds: 3 } }));
	console.log('speed after 3 s', moved.truck.speedKmh, 'km/h');
	assert.ok(moved.truck.speedKmh > 2);
	json(await c.callTool({ name: 'truck_controls', arguments: { world: w.world, accelerator: 0, brake: 1, seconds: 2 } }));
	const state = json(await c.callTool({ name: 'world_state', arguments: { world: w.world } }));
	const fl1 = state.trucks.find((t) => t.id === 'FL-1');
	console.log('state t', state.time, 'FL-1 at', fl1.position, 'engine', fl1.engine);
	assert.equal(fl1.engine, 'running');
	assert.ok(Math.hypot(fl1.position[0] - w.trucks[0].position[0], fl1.position[2] - w.trucks[0].position[2]) > 1, 'FL-1 moved');
	// The per-call step budget stops long requests early and says so.
	const long = json(await c.callTool({ name: 'world_advance', arguments: { world: w.world, seconds: 600 } }));
	assert.equal(long.stepBudget?.reached, true, 'step budget reported');
	console.log('600 s request stopped at', long.time, 's of sim time');
	const signed = json(await c.callTool({ name: 'run_sign', arguments: { world: w.world } }));
	assert.equal(signed.alg, 'ML-DSA-65');
	const del = json(await c.callTool({ name: 'world_delete', arguments: { world: w.world } }));
	assert.equal(del.deleted, true);
	// Second world limit: MAX_WORLDS (2) per session.
	json(await c.callTool({ name: 'world_create', arguments: { pedestrians: false } }));
	json(await c.callTool({ name: 'world_create', arguments: { pedestrians: false } }));
	const third = await c.callTool({ name: 'world_create', arguments: { pedestrians: false } });
	assert.ok(third.isError && /At most 2 worlds/.test(third.content[0].text), 'world cap per session');

	const sid = transport.sessionId;
	await transport.terminateSession();
	const after = await fetch(`${base}/mcp`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'Mcp-Session-Id': sid, 'MCP-Protocol-Version': '2025-11-25' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'ping' }),
	});
	assert.equal(after.status, 404, 'session gone after DELETE');
	await c.close();
	console.log('Worker MCP e2e OK');
} catch (err) {
	console.error(log.slice(-4000));
	throw err;
} finally {
	await stop();
}
