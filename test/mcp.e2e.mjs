// End-to-end: drive the MCP server through the official SDK client over stdio.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const transport = new StdioClientTransport({ command: process.execPath, args: [server], env: { ...process.env, FORKLIFT_VERIFIER_SEED: '11'.repeat(32) }, stderr: 'inherit' });
const c = new Client({ name: 'forklift-e2e', version: '1' });
await c.connect(transport);
// Physics-heavy tools can take minutes on a loaded machine: no 60 s client timeout.
const callTool = c.callTool.bind(c);
c.callTool = (params) => callTool(params, undefined, { timeout: 900000 });
const json = (r) => JSON.parse(r.content[0].text);
const { tools } = await c.listTools();
console.log('tools', tools.length, tools.map((t) => t.name).join(','));
assert.ok(tools.length >= 18);
const w = json(await c.callTool({ name: 'world_create', arguments: { seed: 3, freeMode: true, startFuel: 1, pedestrians: false } }));
console.log('world', w.world, 'objectives', w.objectives.length);
const start = json(await c.callTool({ name: 'truck_start', arguments: { world: w.world } }));
console.log('start', start.ok, start.steps.join(' | '));
assert.equal(start.ok, true);
await c.callTool({ name: 'truck_controls', arguments: { world: w.world, accelerator: 0.4, seconds: 0 } });
await c.callTool({ name: 'truck_command', arguments: { world: w.world, name: 'direction', direction: 'F' } });
const moved = json(await c.callTool({ name: 'truck_controls', arguments: { world: w.world, accelerator: 0.4, seconds: 2 } }));
console.log('speed after 2 s', moved.truck.speedKmh, 'km/h');
assert.ok(moved.truck.speedKmh > 2);
await c.callTool({ name: 'truck_controls', arguments: { world: w.world, accelerator: 0, brake: 1, seconds: 2 } });
const goto = json(await c.callTool({ name: 'truck_goto', arguments: { world: w.world, x: 26, z: 16, maxSeconds: 90 } }));
console.log('goto', goto.ok, goto.seconds, 's', goto.truck.position);
const rep = json(await c.callTool({ name: 'shift_report', arguments: { world: w.world } }));
console.log('score', rep.score, rep.violations.map((v) => v.code).join(','));
const signed = await c.callTool({ name: 'run_sign', arguments: { world: w.world } });
const doc = JSON.parse(signed.content[0].text).document;
const ver = json(await c.callTool({ name: 'run_verify', arguments: { document: JSON.stringify(doc), replay: true } }));
console.log('verify', ver.signaturesValid, 'replay match', ver.replay.match, 'countersigned', !!ver.countersigned);
assert.equal(ver.signaturesValid, true);
assert.equal(ver.replay.match, true);
// Hardening (ledger A1/A5): oversized records are refused; worlds can be freed.
const bad = await c.callTool({ name: 'run_verify', arguments: { document: JSON.stringify({ ...doc, record: { ...doc.record, endTick: 1e12 } }), replay: true } });
assert.ok(bad.isError && /endTick/.test(bad.content[0].text), 'unbounded record refused');
const del = json(await c.callTool({ name: 'world_delete', arguments: { world: w.world } }));
assert.equal(del.deleted, true);
// Warehouse workers: off by default, on request they appear in world state.
const wp = json(await c.callTool({ name: 'world_create', arguments: { seed: 2, people: 3, pedestrians: false } }));
assert.equal(wp.people.length, 3);
assert.ok(wp.people.every((p) => /^W-\d$/.test(p.id) && p.task));
assert.equal(json(await c.callTool({ name: 'world_state', arguments: { world: wp.world } })).people.length, 3);
await c.callTool({ name: 'world_delete', arguments: { world: wp.world } });
const res = await c.listResources();
console.log('resources', res.resources.map((r) => r.uri).join(','));
const rules = await c.readResource({ uri: 'forklift://rules' });
assert.ok(JSON.parse(rules.contents[0].text).NO_SEATBELT_TRAVEL);
const pr = await c.getPrompt({ name: 'operator-shift', arguments: {} });
assert.ok(pr.messages[0].content.text.includes('LPG'));
await c.close();
console.log('MCP e2e OK');
