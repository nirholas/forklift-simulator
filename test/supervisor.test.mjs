// Shift supervisor (src/ui/supervisor.js): rule lines, pacing, provider fallback,
// the embed-host postMessage protocol and the three.ws request shape. No DOM needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Supervisor, ruleLine, rulesProvider, hostProvider, threeWsProvider, SUPERVISOR_EVENTS } from '../src/ui/supervisor.js';
import { RULES } from '../src/sim/safety.js';

const ctx = { seed: 1, score: 90, playerTruck: 'FL-1', people: [{ id: 'W-1', name: 'Ana', task: 'pick R2-B07', state: 'work' }] };
const violation = (code, extra = {}) => ({ type: 'violation', code, label: RULES[code].label, points: RULES[code].points, ref: RULES[code].ref, ...extra });

test('rule lines: briefing, violations with their reference, near misses, quiet on noise', () => {
	assert.match(ruleLine({ type: 'shift-start' }, ctx), /Ana \(pick R2-B07\)/);
	assert.match(ruleLine(violation('PERSON_UNDER_FORKS', { person: 'W-1' }), ctx), /Ana.*1910\.178\(m\)\(2\)/);
	assert.match(ruleLine(violation('SPEEDING', { kmh: 11.2, limit: 8 }), ctx), /11\.2 km\/h in a 8 km\/h/);
	for (const code of Object.keys(RULES)) assert.ok(ruleLine(violation(code), ctx).includes(RULES[code].ref), code);
	assert.match(ruleLine({ type: 'near-miss', person: 'W-1', truck: 'FL-1', kmh: 7.2 }, ctx), /Near miss with Ana/);
	assert.equal(ruleLine({ type: 'near-miss', person: 'W-1', truck: 'AGV-1', kmh: 7.2 }, ctx), null);
	assert.equal(ruleLine({ type: 'message', message: 'x' }, ctx), null);
	assert.ok(SUPERVISOR_EVENTS.has('shift-complete'));
});

test('a failing or silent provider falls back to the rule line', async () => {
	const said = [];
	const broken = { id: 'x', say: async () => Promise.reject(new Error('down')) };
	const sup = new Supervisor({ provider: broken, onSay: (t, m) => said.push([t, m.source]), now: () => 100 });
	const line = await sup.observe({ type: 'objective', title: 'Pre-shift inspection' }, ctx);
	assert.equal(line, 'Good: Pre-shift inspection done.');
	assert.deepEqual(said, [[line, 'rules']]);
	assert.equal(await sup.observe({ type: 'engine-start' }, ctx), null);
});

test('remote calls are paced; rule lines still go out in between', async () => {
	let t = 0;
	let calls = 0;
	const remote = { id: 'host', say: async () => `remote ${++calls}` };
	const sup = new Supervisor({ provider: remote, minGap: 6, now: () => t });
	assert.equal(await sup.observe({ type: 'objective', title: 'A' }, ctx), 'remote 1');
	t = 2;
	assert.equal(await sup.observe({ type: 'objective', title: 'B' }, ctx), 'Good: B done.');
	t = 9;
	assert.equal(await sup.observe({ type: 'objective', title: 'C' }, ctx), 'remote 2');
	sup.setProvider(null);
	assert.equal(sup.provider, rulesProvider);
});

test('host provider: request/reply over postMessage, origin checked, timeout falls back', async () => {
	const listeners = new Set();
	const win = { addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
	const sent = [];
	const deliver = (data, origin) => {
		for (const f of listeners) f({ data, origin });
	};
	const target = {
		postMessage(msg, origin) {
			sent.push([msg, origin]);
			// A forged reply from another origin is ignored; the real one is used.
			setTimeout(() => deliver({ type: 'forklift:supervisor-reply', id: msg.id, text: 'forged' }, 'https://evil.example'), 1);
			setTimeout(() => deliver({ type: 'forklift:supervisor-reply', id: msg.id, text: 'Watch Ana in aisle two.' }, 'https://three.ws'), 5);
		},
	};
	const p = hostProvider({ win, target, origin: 'https://three.ws', timeoutMs: 1000 });
	const sup = new Supervisor({ provider: p, now: () => 0 });
	assert.equal(await sup.observe({ type: 'near-miss', person: 'W-1', truck: 'FL-1', kmh: 6 }, ctx), 'Watch Ana in aisle two.');
	assert.equal(sent[0][1], 'https://three.ws');
	assert.equal(sent[0][0].type, 'forklift:supervisor-request');
	assert.match(sent[0][0].prompt, /near-miss/);

	const mute = hostProvider({ win, target: { postMessage() {} }, origin: 'https://three.ws', timeoutMs: 20 });
	const sup2 = new Supervisor({ provider: mute, now: () => 0 });
	assert.equal(await sup2.observe({ type: 'objective', title: 'Park' }, ctx), 'Good: Park done.');
	p.dispose();
	mute.dispose();
	assert.equal(listeners.size, 0);
});

test('three.ws provider: keyless POST to the agent LLM proxy, Anthropic-shaped reply', async () => {
	assert.throws(() => threeWsProvider({}), /agentId/);
	assert.throws(() => threeWsProvider({ agentId: '../x' }), /agentId/);
	let req;
	const fetchImpl = async (url, init) => {
		req = { url, init, body: JSON.parse(init.body) };
		return { ok: true, json: async () => ({ content: [{ type: 'text', text: ' Slow down by the docks. ' }] }) };
	};
	const p = threeWsProvider({ agentId: 'abc-123', fetchImpl });
	assert.equal(await p.say({ type: 'objective', title: 'X' }, ctx), 'Slow down by the docks.');
	assert.equal(req.url, 'https://three.ws/api/llm/anthropic?agent=abc-123');
	assert.equal(req.init.credentials, 'omit');
	assert.equal(req.init.headers.authorization, undefined);
	assert.equal(req.body.messages[0].role, 'user');
	assert.ok(req.body.max_tokens <= 200);
	const denied = threeWsProvider({ agentId: 'abc', fetchImpl: async () => ({ ok: false, status: 403 }) });
	assert.equal(await denied.say({ type: 'objective', title: 'X' }, ctx), null);
});
