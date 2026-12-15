#!/usr/bin/env node
// Forklift Simulator MCP server (stdio).
//
// Runs the same Rapier physics as the browser game, headless, and lets AI
// agents operate it: drive trucks with real pedals and levers, walk the
// operator, change LPG cylinders, work the docks, dispatch an autonomous
// fleet, and produce or verify post-quantum (ML-DSA-65) signed run records.
//
// Worlds are deterministic and only advance when a tool advances them, so an
// agent's session is reproducible from its tool calls.
//
// The tools themselves live in mcp/tools.mjs, shared with the hosted
// Streamable HTTP server in worker/.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createServer } from './protocol.mjs';
import { createForklift } from './tools.mjs';
import { keypair } from '../src/pq/record.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// ---- verifier key (server-side ML-DSA-65) ------------------------------------
function verifierKey() {
	if (process.env.FORKLIFT_VERIFIER_SEED) return keypair(process.env.FORKLIFT_VERIFIER_SEED);
	const dir = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'forklift-simulator');
	const file = join(dir, 'verifier.json');
	try {
		if (existsSync(file)) return keypair(JSON.parse(readFileSync(file, 'utf8')).seed);
		mkdirSync(dir, { recursive: true });
		const kp = keypair();
		writeFileSync(file, JSON.stringify({ seed: kp.seed, publicKey: kp.publicKey }), { mode: 0o600 });
		return kp;
	} catch {
		return keypair(); // read-only home: ephemeral key for this process
	}
}
let VERIFIER = null;
const verifier = () => (VERIFIER ||= verifierKey());

const { tools, resources, resourceTemplates, prompts, name, title, instructions } = createForklift({ verifier });

const server = createServer({ name, title, version: pkg.version, instructions, tools, resources, resourceTemplates, prompts });

// A client that disconnects mid-write closes our stdout: exit quietly instead of crashing.
process.stdout.on('error', (err) => {
	if (err && err.code === 'EPIPE') process.exit(0);
	throw err;
});
server.listen();
