// Expose the running game to browser agents.
//  - WebMCP (navigator.modelContext), where the browser or an extension provides it
//  - window.forkliftSimulator for scripts and devtools
//  - postMessage RPC so an embedding host (three.ws) can drive and observe it
import { makeTools } from './tools.js';
import { hostProvider } from '../ui/supervisor.js';

/**
 * @param {object} game
 * @param {{ allowedOrigins?: string[] | '*' }} [opts] Origins allowed to drive the game over
 *   postMessage and to receive its events. Default '*': any page that embeds the game may
 *   control it. Only game state is reachable (no keys, no storage), so open embedding is the
 *   default; pass a list to lock it down.
 */
export function exposeAgentApi(game, opts = {}) {
	const allowed = opts.allowedOrigins ?? '*';
	const originOk = (o) => allowed === '*' || (Array.isArray(allowed) && (allowed.includes(o) || (o === location.origin && allowed.includes('self'))));
	let parentOrigin = '*';
	if (allowed !== '*') {
		try {
			parentOrigin = document.referrer ? new URL(document.referrer).origin : null;
		} catch {
			parentOrigin = null;
		}
		if (parentOrigin && !originOk(parentOrigin)) parentOrigin = null;
	}
	const tools = makeTools(() => game.sim);
	const mc = typeof navigator !== 'undefined' ? navigator.modelContext : null;
	if (mc) {
		try {
			if (typeof mc.registerTool === 'function') for (const t of tools) mc.registerTool(t);
			else if (typeof mc.provideContext === 'function') mc.provideContext({ tools });
		} catch (err) {
			console.warn('WebMCP registration failed', err);
		}
	}
	const api = {
		version: 1,
		tools: tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
		call: async (name, args = {}) => {
			const t = tools.find((x) => x.name === name);
			if (!t) throw new Error(`unknown tool ${name}`);
			return t.execute(args);
		},
		state: () => game.state,
		on: (fn) => game.on(fn),
	};
	globalThis.forkliftSimulator = api;

	// postMessage bridge: { type: 'forklift:call', id, name, args } -> { type: 'forklift:result', id, result | error }
	addEventListener('message', async (ev) => {
		const m = ev.data;
		if (!m || typeof m !== 'object') return;
		// The host offers to voice the shift supervisor with its own LLM (see src/ui/supervisor.js).
		if (m.type === 'forklift:supervisor' && originOk(ev.origin) && ev.source && ev.origin !== 'null' && typeof game.setSupervisorProvider === 'function') {
			game.setSupervisorProvider(m.enable === false ? null : hostProvider({ target: ev.source, origin: ev.origin }));
			return;
		}
		if (m.type !== 'forklift:call') return;
		if (!originOk(ev.origin)) return;
		const reply = (body) => ev.source && ev.source.postMessage({ type: 'forklift:result', id: m.id, ...body }, ev.origin === 'null' ? '*' : ev.origin);
		try {
			reply({ result: await api.call(m.name, m.args) });
		} catch (err) {
			reply({ error: String(err.message || err) });
		}
	});
	if (parent !== globalThis && parentOrigin) {
		game.on((e) => {
			if (['objective', 'violation', 'shift-complete', 'run', 'tipover', 'near-miss', 'supervisor'].includes(e.type))
				parent.postMessage({ type: 'forklift:event', event: { ...e, cert: undefined } }, parentOrigin);
		});
		parent.postMessage({ type: 'forklift:ready', tools: api.tools }, parentOrigin);
	}
	return api;
}
