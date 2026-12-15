// Forklift Simulator MCP tools, resources and prompts, independent of transport.
//
// mcp/server.mjs serves them over stdio; worker/ serves them over Streamable
// HTTP from a Cloudflare Durable Object. Each call to createForklift() is one
// isolated session: its own worlds, ids and limits. Nothing here touches the
// file system, the environment or process: the host passes in what it needs.
import { McpError, INVALID_PARAMS } from './protocol.mjs';
import { Sim } from '../src/sim/world.js';
import { Fleet } from '../src/sim/fleet.js';
import { Autopilot } from '../src/sim/autopilot.js';
import { record, replay, outcome, validateRecord, REPLAY_LIMITS } from '../src/sim/replay.js';
import { RULES } from '../src/sim/safety.js';
import { TRUCKS, deratedCapacityKg } from '../src/sim/specs.js';
import { sign, verify, hashRecord } from '../src/pq/record.js';

export const INSTRUCTIONS =
	'Headless, deterministic forklift and warehouse simulator. Start with world_create (or any tool: world w1 is created on demand). Low-level: truck_controls / truck_command / operator_walk / operator_interact. High-level: truck_start, truck_goto, truck_pick_pallet, truck_place_pallet. Fleet: fleet_spawn, fleet_dispatch, fleet_status. Scoring: shift_report. Proof: run_sign / run_verify (ML-DSA-65). Coordinates are metres; +X east, +Z south, warehouse floor x -40..40, z -25..25.';

/** Defaults match the stdio server; a hosted server passes tighter limits. */
export const DEFAULT_LIMITS = Object.freeze({
	maxAdvance: 600, // seconds of sim time a single call may request
	maxWorlds: 8, // each world holds a full Rapier simulation
	maxDocumentBytes: 16 * 1024 * 1024,
	maxStepsPerCall: Infinity, // physics steps (120 per sim second) one tool call may run
	maxReplayTicks: REPLAY_LIMITS.maxTicks,
});

const utf8Length = (s) => new TextEncoder().encode(s).length;

/**
 * Builds one MCP session's tools, resources and prompts.
 * @param {object} opts
 * @param {() => object} opts.verifier returns the ML-DSA-65 verifier keypair (may throw an McpError when signing is unavailable)
 * @param {Partial<typeof DEFAULT_LIMITS>} [opts.limits]
 */
export function createForklift({ verifier, limits: lim = {} } = {}) {
	const limits = { ...DEFAULT_LIMITS, ...lim };
	const MAX_ADVANCE = limits.maxAdvance;
	const MAX_WORLDS = limits.maxWorlds;
	const MAX_DOCUMENT_BYTES = limits.maxDocumentBytes;
	const worlds = new Map();
	let worldSeq = 0;
	// Step budget for the tool call in progress. Hosts that run calls
	// concurrently against one session must serialize them (the Worker does).
	let stepsLeft = Infinity;
	let budgetHit = false;
	const step = (sim) => {
		if (stepsLeft <= 0) {
			budgetHit = true;
			return false;
		}
		stepsLeft--;
		sim.step();
		return true;
	};

	// ---- worlds ------------------------------------------------------------------
	async function createWorld({ seed = 1, fleet = 0, startFuel, pedestrians = true, people = 0, freeMode = false, defects = false } = {}) {
		if (worlds.size >= MAX_WORLDS) throw new McpError(INVALID_PARAMS, `At most ${MAX_WORLDS} worlds at once: delete one with world_delete first.`);
		const settings = { pedestrians, defects };
		if (people) settings.people = people;
		if (startFuel !== undefined) settings.startFuel = startFuel;
		const sim = await Sim.create({ seed, settings });
		record(sim);
		if (freeMode) sim.applyFreeMode();
		const planner = fleet > 0 ? new Fleet(sim, { count: Math.min(6, fleet) }) : new Fleet(sim, { count: 0, demo: false });
		const id = `w${++worldSeq}`;
		const w = { id, sim, planner, pilots: new Map(), created: new Date().toISOString() };
		worlds.set(id, w);
		return w;
	}

	async function getWorld(id) {
		if (id) {
			const w = worlds.get(id);
			if (!w) throw new McpError(INVALID_PARAMS, `No world ${id}. Call world_create first or omit "world" for the default.`);
			return w;
		}
		return worlds.get('w1') || (await createWorld());
	}

	function advance(w, seconds) {
		const s = Math.max(0, Math.min(MAX_ADVANCE, seconds));
		const steps = Math.round(s * 120);
		for (let i = 0; i < steps && step(w.sim); i++);
		return s;
	}

	function pilotFor(w, truckId) {
		const t = w.sim.trucks.get(truckId);
		if (!t) throw new McpError(INVALID_PARAMS, `No truck ${truckId}`);
		let p = w.pilots.get(truckId);
		if (!p) {
			p = new Autopilot(w.sim, t);
			w.pilots.set(truckId, p);
			w.sim.pilots.push(p);
		}
		return p;
	}

	function runPilot(w, pilot, maxSeconds) {
		const steps = Math.round(Math.min(MAX_ADVANCE, maxSeconds) * 120);
		let n = 0;
		while (!pilot.idle && n < steps) {
			if (!step(w.sim)) break;
			n++;
			if (pilot.stuckTime > 15) break;
		}
		return { seconds: n / 120, finished: pilot.idle, stuck: pilot.stuckTime > 15, status: pilot.status };
	}

	function truckBrief(t, sim) {
		const s = t.snapshot();
		return {
			id: s.id,
			position: s.position.map((v) => Math.round(v * 100) / 100),
			yawDeg: Math.round((s.yaw * 180) / Math.PI),
			speedKmh: Math.round(s.speedKmh * 10) / 10,
			engine: s.engine,
			key: s.key,
			direction: s.direction,
			parkingBrake: s.parkingBrake,
			seatbelt: s.seatbelt,
			forkHeightM: Math.round(s.forkHeight * 1000) / 1000,
			tiltDeg: Math.round(s.tiltDeg * 10) / 10,
			loadKg: s.loadKg,
			capacityKg: s.capacityKg,
			carried: s.carried,
			stabilityIndex: Math.round(s.stability.index * 100) / 100,
			fuel: Math.round(sim.lpg.fuelFraction(t) * 1000) / 1000,
			tipped: s.tipped,
		};
	}

	function summary(w) {
		const sim = w.sim;
		const snap = sim.snapshot({ pallets: false });
		return {
			world: w.id,
			time: snap.time,
			tick: snap.tick,
			score: snap.safety.score,
			recentViolations: snap.safety.violations.slice(-8).map((v) => ({ t: v.t, code: v.code, label: v.label, points: v.points })),
			operator: {
				state: snap.operator.state,
				position: snap.operator.position.map((v) => Math.round(v * 100) / 100),
				truck: snap.operator.truck,
				carrying: snap.operator.carrying,
				ppe: snap.operator.ppe,
			},
			trucks: [...sim.trucks.values()].map((t) => truckBrief(t, sim)),
			objectives: snap.tasks.objectives.map((o) => ({ id: o.id, title: o.title, done: o.done, progress: o.progress })),
			docks: snap.docks,
			// Estimated kingpin / tandem loads per trailer and where the next pallet should go (src/sim/axles.js).
			trailers: snap.trailers.map((t) => ({ id: t.id, dock: t.dock, creep: t.creep, axles: t.axles })),
			...(snap.people.length ? { people: snap.people.map((p) => ({ id: p.id, role: p.role, position: p.position, state: p.state, task: p.task, watching: p.watching })) } : {}),
			interactables: snap.interactables,
			fleet: snap.fleet && snap.fleet.bots.length ? snap.fleet : null,
		};
	}

	function messagesSince(w) {
		return w.sim
			.drainEvents()
			.filter((e) => ['message', 'violation', 'objective', 'engine-start', 'engine-stop', 'tipover', 'fleet-job', 'pallet-drop', 'near-miss'].includes(e.type))
			.slice(-25)
			.map((e) => ({
				t: Math.round(e.t * 10) / 10,
				type: e.type,
				...(e.message ? { message: e.message } : {}),
				...(e.label ? { label: e.label } : {}),
				...(e.title ? { title: e.title } : {}),
				...(e.state ? { state: e.state, job: e.id } : {}),
				...(e.type === 'near-miss' ? { person: e.person, truck: e.truck, distance: e.distance, kmh: e.kmh } : {}),
			}));
	}

	const ok = (data, text) => ({ data, text }); // text defaults to pretty JSON of data (protocol.mjs)
	const worldArg = { type: 'string', description: 'World id from world_create. Omit for the default world (w1, created on first use).' };
	const truckArg = { type: 'string', description: 'Truck id, e.g. FL-1 (the operator truck) or AGV-1 (fleet). Default FL-1.' };

	// ---- tools -------------------------------------------------------------------
	const tools = [
		{
			name: 'world_create',
			title: 'Create a warehouse world',
			description:
				'Create a fresh deterministic warehouse simulation (racking, docks with trailers, LPG truck FL-1, operator on foot). Optionally spawn an autonomous fleet. Returns the world id and initial state.',
			inputSchema: {
				type: 'object',
				properties: {
					seed: { type: 'integer', minimum: 1, maximum: 1000000, default: 1, description: 'Layout/pallet seed. Same seed + same inputs = same result.' },
					fleet: { type: 'integer', minimum: 0, maximum: 6, default: 0, description: 'Autonomous trucks running the demo shuttle workload.' },
					startFuel: { type: 'number', minimum: 0, maximum: 1, description: 'LPG cylinder fill on FL-1 (default 0.035: needs changing).' },
					pedestrians: { type: 'boolean', default: true },
					people: {
						type: 'integer',
						minimum: 0,
						maximum: 8,
						default: 0,
						description: 'Warehouse workers on seeded routes (pick faces, docks, break room) who stop for trucks. Scored: PEDESTRIAN_PROXIMITY, PERSON_UNDER_FORKS (1910.178(m)(2)).',
					},
					freeMode: { type: 'boolean', default: false, description: 'Skip PPE and inspection objectives.' },
					defects: { type: 'boolean', default: false, description: 'Seed a hidden defect on FL-1 that the inspection must find (tag it out with operator_interact tagout:FL-1).' },
				},
				additionalProperties: false,
			},
			annotations: { title: 'Create world', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
			handler: async (a) => {
				const w = await createWorld(a);
				return ok(summary(w));
			},
		},
		{
			name: 'world_state',
			title: 'Read world state',
			description:
				'Current state: trucks (speed, fork height, tilt, load vs derated capacity, stability index, fuel), operator, docks, warehouse workers on foot (people), objectives, score, recent violations, interactions in reach, fleet.',
			inputSchema: {
				type: 'object',
				properties: { world: worldArg, pallets: { type: 'boolean', default: false, description: 'Include every pallet position (large).' } },
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			handler: async (a) => {
				const w = await getWorld(a.world);
				const s = summary(w);
				if (a.pallets) s.pallets = w.sim.snapshot().pallets.map((p) => ({ id: p.id, position: p.position.map((v) => Math.round(v * 100) / 100), load: p.load }));
				return ok(s);
			},
		},
		{
			name: 'world_advance',
			title: 'Advance time',
			description: 'Run the simulation forward with current controls held. Returns messages, violations and objectives that happened.',
			inputSchema: { type: 'object', required: ['seconds'], properties: { world: worldArg, seconds: { type: 'number', minimum: 0, maximum: MAX_ADVANCE } }, additionalProperties: false },
			handler: async (a) => {
				const w = await getWorld(a.world);
				advance(w, a.seconds);
				return ok({ ...summary(w), events: messagesSince(w) });
			},
		},
		{
			name: 'world_delete',
			title: 'Delete a world',
			description: `Free a world and its physics. The server keeps at most ${MAX_WORLDS} worlds at once.`,
			inputSchema: { type: 'object', required: ['world'], properties: { world: { type: 'string' } }, additionalProperties: false },
			annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
			handler: async (a) => {
				const w = worlds.get(a.world);
				if (!w) return ok({ deleted: false, reason: 'no such world' });
				worlds.delete(a.world);
				try {
					w.sim.world.free();
				} catch {
					/* already freed */
				}
				return ok({ deleted: true, remaining: [...worlds.keys()] });
			},
		},
		{
			name: 'truck_controls',
			title: 'Set truck controls',
			description:
				'Hold pedals and levers on a truck, then advance. accelerator/brake/inching 0..1; steer -1..1 (+ = left; steerMode absolute = wheel position, rate = turning the wheel); lift -1..1 (+ raises); tilt -1..1 (+ back); sideShift -1..1. Controls stay until changed. The operator must be seated with the engine running for travel and hydraulics.',
			inputSchema: {
				type: 'object',
				properties: {
					world: worldArg,
					truck: truckArg,
					accelerator: { type: 'number', minimum: 0, maximum: 1 },
					brake: { type: 'number', minimum: 0, maximum: 1 },
					inching: { type: 'number', minimum: 0, maximum: 1 },
					steer: { type: 'number', minimum: -1, maximum: 1 },
					steerMode: { type: 'string', enum: ['rate', 'absolute'] },
					lift: { type: 'number', minimum: -1, maximum: 1 },
					tilt: { type: 'number', minimum: -1, maximum: 1 },
					sideShift: { type: 'number', minimum: -1, maximum: 1 },
					horn: { type: 'boolean' },
					seconds: { type: 'number', minimum: 0, maximum: 60, default: 0.5, description: 'How long to advance after applying.' },
				},
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const { world, truck = 'FL-1', seconds = 0.5, ...ctl } = a;
				void world;
				if (!w.sim.trucks.has(truck)) throw new McpError(INVALID_PARAMS, `No truck ${truck}`);
				w.sim.setControls(truck, ctl);
				advance(w, seconds);
				return ok({ truck: truckBrief(w.sim.trucks.get(truck), w.sim), events: messagesSince(w) });
			},
		},
		{
			name: 'truck_command',
			title: 'Truck switch or operator action',
			description:
				'Discrete actions: key (position off|on|start; hold start ~1 s then on), direction (F|N|R; neutral to start), parking-brake (on), seatbelt (on), lights (on), mount (walk to the left-side step first), dismount. Advances 0.25 s.',
			inputSchema: {
				type: 'object',
				required: ['name'],
				properties: {
					world: worldArg,
					truck: truckArg,
					name: { type: 'string', enum: ['key', 'direction', 'parking-brake', 'seatbelt', 'lights', 'mount', 'dismount'] },
					position: { type: 'string', enum: ['off', 'on', 'start'] },
					direction: { type: 'string', enum: ['F', 'N', 'R'] },
					on: { type: 'boolean' },
				},
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const { world, name, ...args } = a;
				void world;
				const r = w.sim.command(name, args);
				advance(w, 0.25);
				return ok({ result: r, events: messagesSince(w) });
			},
		},
		{
			name: 'truck_start',
			title: 'Board and start a truck',
			description:
				'Convenience for the full start-up: walk to the step, climb on (three points of contact), fasten the seatbelt, neutral, key on, crank until it fires, release the parking brake. Fails honestly if the truck will not start (e.g. LPG valve closed or cylinder empty).',
			inputSchema: { type: 'object', properties: { world: worldArg, truck: truckArg }, additionalProperties: false },
			handler: async (a) => {
				const w = await getWorld(a.world);
				const sim = w.sim;
				const t = sim.trucks.get(a.truck || 'FL-1');
				if (!t) throw new McpError(INVALID_PARAMS, 'No such truck');
				const steps = [];
				if (sim.operator.state !== 'seated') {
					const walk = walkTo(w, t.entryPointWorld().x, t.entryPointWorld().z);
					steps.push(`walked ${walk.distance} m`);
					const m = sim.command('mount', { truck: t.id });
					steps.push(m.message || 'mount');
					if (!m.ok) return ok({ ok: false, steps, events: messagesSince(w) });
					advance(w, 1.8);
				}
				sim.command('seatbelt', { on: true });
				sim.command('direction', { direction: 'N' });
				sim.command('key', { position: 'on' });
				sim.command('key', { position: 'start' });
				let n = 0;
				while (t.engine !== 'running' && n++ < 120 * 4 && step(sim));
				sim.command('key', { position: 'on' });
				if (t.engine === 'running') sim.command('parking-brake', { on: false });
				advance(w, 0.25);
				steps.push(t.engine === 'running' ? 'engine running, parking brake released' : 'engine did not start');
				return ok({ ok: t.engine === 'running', steps, truck: truckBrief(t, sim), events: messagesSince(w) });
			},
		},
		{
			name: 'truck_goto',
			title: 'Drive a truck to a point',
			description:
				'Plan a collision-free route on the warehouse grid and drive there with the autopilot (real physics, pedals and steering, yields to pedestrians and trucks). For FL-1 the operator must be seated with the engine running.',
			inputSchema: {
				type: 'object',
				required: ['x', 'z'],
				properties: { world: worldArg, truck: truckArg, x: { type: 'number' }, z: { type: 'number' }, maxSeconds: { type: 'number', minimum: 1, maximum: MAX_ADVANCE, default: 180 } },
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const id = a.truck || 'FL-1';
				const pilot = pilotFor(w, id);
				const t = w.sim.trucks.get(id);
				const p = t.body.translation();
				const path = w.planner.plan([p.x, p.z], [a.x, a.z], id);
				if (!path) return ok({ ok: false, reason: 'no route found (target blocked or outside the building)' });
				const first = path[Math.min(3, path.length - 1)];
				if (t.forkHeight < 0.1) pilot.forks(0.13, { tilt: 2 }); // travel height: 4-6 in, tilted back
				pilot.turnTo(Math.atan2(-(first[1] - p.z), first[0] - p.x));
				pilot.follow(path);
				const r = runPilot(w, pilot, a.maxSeconds ?? 180);
				return ok({ ok: r.finished, ...r, truck: truckBrief(t, w.sim), events: messagesSince(w) });
			},
		},
		{
			name: 'truck_pick_pallet',
			title: 'Pick up a pallet',
			description:
				'Route to a floor-level pallet, square up on its entry axis, set the forks to entry height, drive in, lift, tilt back and reverse out: the real sequence, with physics. Use world_state(pallets) to find ids.',
			inputSchema: {
				type: 'object',
				required: ['pallet'],
				properties: { world: worldArg, truck: truckArg, pallet: { type: 'string' }, maxSeconds: { type: 'number', minimum: 1, maximum: MAX_ADVANCE, default: 240 } },
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const id = a.truck || 'FL-1';
				const pal = w.sim.pallets.get(a.pallet);
				if (!pal) throw new McpError(INVALID_PARAMS, `No pallet ${a.pallet}`);
				const pilot = pilotFor(w, id);
				const t = w.sim.trucks.get(id);
				const p = t.body.translation();
				const ap = Autopilot.approach(pal, p.x, p.z);
				const path = w.planner.plan([p.x, p.z], ap.far, id, { ignore: new Set([pal.id]) });
				if (!path) return ok({ ok: false, reason: 'no route to the pallet face' });
				const first = path[Math.min(3, path.length - 1)];
				pilot.turnTo(Math.atan2(-(first[1] - p.z), first[0] - p.x));
				pilot.pick(pal, { path });
				const r = runPilot(w, pilot, a.maxSeconds ?? 240);
				return ok({ ok: t.carried.has(pal.id), ...r, truck: truckBrief(t, w.sim), events: messagesSince(w) });
			},
		},
		{
			name: 'truck_place_pallet',
			title: 'Set down the carried pallet',
			description: 'Route to a floor point and set the carried load down with its entry axis facing yawDeg (0 = truck approaches heading +X/east), then back out and lower the forks.',
			inputSchema: {
				type: 'object',
				required: ['x', 'z'],
				properties: {
					world: worldArg,
					truck: truckArg,
					x: { type: 'number' },
					z: { type: 'number' },
					yawDeg: { type: 'number', default: 0 },
					maxSeconds: { type: 'number', minimum: 1, maximum: MAX_ADVANCE, default: 240 },
				},
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const id = a.truck || 'FL-1';
				const pilot = pilotFor(w, id);
				const t = w.sim.trucks.get(id);
				const carried = [...t.carried];
				if (!carried.length) return ok({ ok: false, reason: 'nothing on the forks' });
				const yaw = ((a.yawDeg ?? 0) * Math.PI) / 180;
				const e = { x: -Math.cos(yaw), z: Math.sin(yaw) };
				const pre = [a.x + e.x * 8.2, a.z + e.z * 8.2];
				const p = t.body.translation();
				const path = w.planner.plan([p.x, p.z], pre, id, { ignore: new Set(carried) });
				if (!path) return ok({ ok: false, reason: 'no route to the drop point' });
				const first = path[Math.min(3, path.length - 1)];
				pilot.turnTo(Math.atan2(-(first[1] - p.z), first[0] - p.x));
				pilot.placeAt(a.x, a.z, yaw, { path });
				const r = runPilot(w, pilot, a.maxSeconds ?? 240);
				const pal = w.sim.pallets.get(carried[0]).body.translation();
				return ok({ ok: !t.carried.size, ...r, pallet: { id: carried[0], position: [pal.x, pal.y, pal.z].map((v) => Math.round(v * 100) / 100) }, events: messagesSince(w) });
			},
		},
		{
			name: 'operator_walk',
			title: 'Walk the operator',
			description:
				'Walk on foot to a point (x, z) in metres. The warehouse floor spans x -40..40, z -25..25; the PPE station is near (39.5, 13.4), the propane cage outside at (42.4, 15.2), FL-1 parks near (33.5, 19).',
			inputSchema: {
				type: 'object',
				required: ['x', 'z'],
				properties: { world: worldArg, x: { type: 'number' }, z: { type: 'number' }, run: { type: 'boolean', default: false } },
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				const r = walkTo(w, a.x, a.z, a.run);
				return ok({ ...r, interactables: w.sim.interactables().map((i) => ({ id: i.id, label: i.label })), events: messagesSince(w) });
			},
		},
		{
			name: 'operator_interact',
			title: 'Use something in reach',
			description:
				'Perform an interaction in reach (ids from world_state.interactables): inspection points, LPG valve/coupler/strap/pin/leak check, propane cage, PPE, dock door/restraint/leveler, climbing on. Omit id to list what is in reach.',
			inputSchema: { type: 'object', properties: { world: worldArg, id: { type: 'string' } }, additionalProperties: false },
			annotations: { readOnlyHint: false },
			handler: async (a) => {
				const w = await getWorld(a.world);
				const list = w.sim.interactables();
				if (!a.id) return ok({ inReach: list.map((i) => ({ id: i.id, label: i.label, distance: Math.round(i.d * 100) / 100 })) });
				const r = w.sim.command('interact', { id: a.id });
				advance(w, 0.25);
				return ok({ result: r, inReach: w.sim.interactables().map((i) => ({ id: i.id, label: i.label })), events: messagesSince(w) });
			},
		},
		{
			name: 'fleet_spawn',
			title: 'Spawn autonomous trucks',
			description: 'Add autonomous electric trucks to a world. With demo=true they run an endless two-shuttle workload; otherwise they wait for fleet_dispatch jobs.',
			inputSchema: {
				type: 'object',
				properties: { world: worldArg, count: { type: 'integer', minimum: 1, maximum: 6, default: 3 }, demo: { type: 'boolean', default: false } },
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				if (w.sim.fleet && w.sim.fleet.bots.length) return ok({ ok: false, reason: 'this world already has a fleet' });
				const f = new Fleet(w.sim, { count: a.count ?? 3, demo: !!a.demo });
				w.planner = f;
				return ok({ ok: true, fleet: f.snapshot() });
			},
		},
		{
			name: 'fleet_dispatch',
			title: 'Dispatch a pallet move',
			description:
				'Post a job for the fleet: move pallet to (x, z) with entry facing yawDeg. Jobs are auctioned to the cheapest idle truck (contract-net) and routed with cooperative A*. Advance time (world_advance) to let them work.',
			inputSchema: {
				type: 'object',
				required: ['pallet', 'x', 'z'],
				properties: { world: worldArg, pallet: { type: 'string' }, x: { type: 'number' }, z: { type: 'number' }, yawDeg: { type: 'number', default: 0 } },
				additionalProperties: false,
			},
			handler: async (a) => {
				const w = await getWorld(a.world);
				if (!w.sim.fleet || !w.sim.fleet.bots.length) throw new McpError(INVALID_PARAMS, 'No fleet in this world: call fleet_spawn first.');
				if (!w.sim.pallets.has(a.pallet)) throw new McpError(INVALID_PARAMS, `No pallet ${a.pallet}`);
				const job = w.sim.fleet.addJob({ pallet: a.pallet, drop: [a.x, a.z], dropYaw: ((a.yawDeg ?? 0) * Math.PI) / 180 });
				return ok({ job: { id: job.id, state: job.state } });
			},
		},
		{
			name: 'fleet_status',
			title: 'Fleet status',
			description: 'Autonomous trucks (phase, job, position, completed jobs), the job board with winning bids, and the reservation table size.',
			inputSchema: { type: 'object', properties: { world: worldArg }, additionalProperties: false },
			annotations: { readOnlyHint: true },
			handler: async (a) => {
				const w = await getWorld(a.world);
				return ok(w.sim.fleet ? w.sim.fleet.snapshot() : { bots: [], jobs: [] });
			},
		},
		{
			name: 'shift_report',
			title: 'Safety evaluation report',
			description: 'Score and every observation, each tied to OSHA 29 CFR 1910.178 / ANSI B56.1, plus shift objectives and the LPG procedure log.',
			inputSchema: { type: 'object', properties: { world: worldArg }, additionalProperties: false },
			annotations: { readOnlyHint: true },
			handler: async (a) => {
				const w = await getWorld(a.world);
				const s = w.sim;
				return ok({ score: s.safety.score, violations: s.safety.violations, objectives: s.tasks.snapshot().objectives, lpgProcedure: s.lpg.procedure, outcome: outcome(s) });
			},
		},
		{
			name: 'run_sign',
			title: 'Sign the run (ML-DSA-65)',
			description:
				'Produce this world’s run record (seed, settings, every input by tick, outcome) signed by this server with ML-DSA-65, a NIST FIPS 204 post-quantum signature. Anyone can replay and verify it.',
			inputSchema: { type: 'object', properties: { world: worldArg }, additionalProperties: false },
			handler: async (a) => {
				const w = await getWorld(a.world);
				const rec = { ...w.sim.recorder.toJSON(w.sim.tick), outcome: outcome(w.sim), client: 'mcp' };
				const doc = sign(rec, verifier(), 'verifier');
				return ok(doc, JSON.stringify({ hash: doc.hash, alg: doc.alg, inputs: rec.inputs.length, outcome: rec.outcome, signer: `${verifier().publicKey.slice(0, 24)}…`, document: doc }));
			},
		},
		{
			name: 'run_verify',
			title: 'Verify a signed run',
			description:
				'Check every ML-DSA-65 signature on a run document. With replay=true, re-run its inputs in the headless sim, compare the outcome, and if it matches add this server’s verifier countersignature.',
			inputSchema: {
				type: 'object',
				required: ['document'],
				properties: { document: { type: 'string', description: 'The signed run document as JSON text.' }, replay: { type: 'boolean', default: false } },
				additionalProperties: false,
			},
			annotations: { readOnlyHint: false, openWorldHint: false },
			handler: async (a) => {
				if (utf8Length(a.document) > MAX_DOCUMENT_BYTES) throw new McpError(INVALID_PARAMS, `document larger than ${MAX_DOCUMENT_BYTES} bytes`);
				let doc;
				try {
					doc = JSON.parse(a.document);
				} catch {
					throw new McpError(INVALID_PARAMS, 'document is not valid JSON');
				}
				if (!doc || typeof doc !== 'object' || !doc.record || !Array.isArray(doc.signatures)) throw new McpError(INVALID_PARAMS, 'document must have a record and a signatures array');
				try {
					validateRecord(doc.record, { ...REPLAY_LIMITS, maxTicks: Math.min(REPLAY_LIMITS.maxTicks, limits.maxReplayTicks) });
				} catch (err) {
					throw new McpError(INVALID_PARAMS, `invalid record: ${err.message}`);
				}
				const sig = verify(doc);
				const res = { signaturesValid: sig.ok, signatures: sig.results, hash: hashRecord(doc.record) };
				if (a.replay) {
					const { sim, outcome: got } = await replay(doc.record);
					try {
						sim.world.free();
					} catch {
						/* already freed */
					}
					const want = doc.record.outcome;
					const match = !!want && want.score === got.score && JSON.stringify(want.objectives) === JSON.stringify(got.objectives);
					res.replay = { claimed: want, replayed: got, match };
					if (match && sig.ok) {
						try {
							res.countersigned = sign(doc.record, verifier(), 'verifier', doc);
						} catch (err) {
							res.countersigned = null;
							res.countersignError = err.message;
						}
					}
				}
				return ok(res);
			},
		},
	];

	function walkTo(w, x, z, run = false) {
		const sim = w.sim;
		const op = sim.operator;
		if (op.state === 'seated') sim.command('dismount');
		let n = 0;
		while (op.state !== 'foot' && n++ < 400 && step(sim));
		const start = { ...op.position };
		let last = { ...op.position };
		let still = 0;
		for (let i = 0; i < 120 * 120; i++) {
			const dx = x - op.position.x;
			const dz = z - op.position.z;
			const d = Math.hypot(dx, dz);
			if (d < 0.35) break;
			sim.setLook(Math.atan2(-dz, dx), 0);
			sim.setWalk({ forward: Math.min(1, d / 0.6), strafe: 0, run });
			if (!step(sim)) break;
			if (i % 60 === 0) {
				const moved = Math.hypot(op.position.x - last.x, op.position.z - last.z);
				still = moved < 0.05 ? still + 1 : 0;
				last = { ...op.position };
				if (still > 4) break;
			}
		}
		sim.setWalk({ forward: 0, strafe: 0, run: false });
		const end = op.position;
		return {
			arrived: Math.hypot(x - end.x, z - end.z) < 0.6,
			distance: Math.round(Math.hypot(end.x - start.x, end.z - start.z) * 10) / 10,
			position: [end.x, end.y, end.z].map((v) => Math.round(v * 100) / 100),
		};
	}

	// ---- resources and prompts ---------------------------------------------------
	const resources = [
		{
			uri: 'forklift://specs',
			name: 'truck-specs',
			title: 'Truck specifications and data plate',
			description: 'Every truck model with spec-sheet numbers and the capacity derate table.',
			mimeType: 'application/json',
			read: async () =>
				JSON.stringify(
					Object.values(TRUCKS).map((s) => ({
						...s,
						capacityAt: { '24in@0m': deratedCapacityKg(s, 0, s.loadCentre), '36in@0m': deratedCapacityKg(s, 0, 0.9144), '24in@max': deratedCapacityKg(s, s.maxForkHeight, s.loadCentre) },
					})),
					null,
					2,
				),
		},
		{
			uri: 'forklift://rules',
			name: 'safety-rules',
			title: 'Safety rules and point values',
			description: 'What the evaluator scores, with the OSHA/ANSI/NFPA reference for each rule.',
			mimeType: 'application/json',
			read: async () => JSON.stringify(RULES, null, 2),
		},
		{
			uri: 'forklift://layout',
			name: 'warehouse-layout',
			title: 'Warehouse layout',
			description: 'Building, docks, rack rows, aisles, staging lanes, propane cage, parking, horn and speed zones (seed 1).',
			mimeType: 'application/json',
			read: async () => {
				const w = await getWorld();
				const { slots, pallets, ...L } = w.sim.layout;
				return JSON.stringify({ ...L, slotCount: slots.length, palletCount: pallets.length }, null, 2);
			},
		},
	];

	const resourceTemplates = [
		{
			uriTemplate: 'forklift://world/{id}/state',
			name: 'world-state',
			title: 'World state',
			description: 'Live summary of a world by id.',
			mimeType: 'application/json',
			match: (uri) => {
				const m = /^forklift:\/\/world\/([^/]+)\/state$/.exec(uri);
				return m ? { id: m[1] } : null;
			},
			read: async ({ id }) => JSON.stringify(summary(await getWorld(id)), null, 2),
		},
	];

	const prompts = [
		{
			name: 'operator-shift',
			title: 'Work a full shift safely',
			description: 'Have the agent work the shift objectives as a careful certified operator would, narrating each OSHA-relevant decision.',
			arguments: [{ name: 'seed', description: 'World seed', required: false }],
			render: async ({ seed }) => [
				{
					role: 'user',
					content: {
						type: 'text',
						text: `Create a world${seed ? ` with seed ${seed}` : ''} and work the shift in world_state.objectives in order, like a certified forklift operator. Gear up at the PPE station, walk around FL-1 for the pre-shift inspection, change the near-empty LPG cylinder with the correct procedure (valve closed, run until it stalls, coupler, strap, swap at the cage, locating pin, connect hand-tight, open slowly, leak check), then secure the dock before entering any trailer. Sound the horn at intersections, keep forks low and tilted back when travelling, and park with forks down, neutral, brake on, key off. Check shift_report as you go and end with run_sign.`,
					},
				},
			],
		},
		{
			name: 'fleet-manager',
			title: 'Run the autonomous fleet',
			description: 'Spawn a fleet, dispatch pallet moves and monitor throughput and conflicts.',
			arguments: [{ name: 'trucks', description: 'How many autonomous trucks (1-6)', required: false }],
			render: async ({ trucks }) => [
				{
					role: 'user',
					content: {
						type: 'text',
						text: `Create a world, spawn ${trucks || 3} autonomous trucks with fleet_spawn (demo off), list pallets with world_state(pallets=true), and dispatch floor-level pallet moves to open floor in the south area with fleet_dispatch. Advance time in 30-60 s chunks, watch fleet_status (bids, phases, completed jobs), and report throughput and any stuck or failed jobs with your diagnosis.`,
					},
				},
			],
		},
		{
			name: 'evaluate-run',
			title: 'Evaluate a signed run',
			description: 'Verify a signed run record, replay it, and write an operator evaluation.',
			arguments: [{ name: 'document', description: 'Signed run JSON', required: true }],
			render: async ({ document }) => [
				{
					role: 'user',
					content: {
						type: 'text',
						text: `Verify this run with run_verify (replay=true). If it checks out, write a short OSHA 1910.178(l)(4) style evaluation: strengths, each observation with its reference, and whether retraining is warranted.\n\n${document}`,
					},
				},
			],
		},
	];

	// Every handler runs with a fresh step budget; if a call used it all, say so
	// in the result instead of silently stopping short.
	for (const tool of tools) {
		const run = tool.handler;
		tool.handler = async (args) => {
			stepsLeft = limits.maxStepsPerCall;
			budgetHit = false;
			const result = await run(args);
			if (budgetHit && result?.data && typeof result.data === 'object') {
				result.data.stepBudget = {
					reached: true,
					maxSimSecondsPerCall: Math.round((limits.maxStepsPerCall / 120) * 100) / 100,
					note: 'This server caps physics per call. Call again to continue (controls and autopilot routes persist).',
				};
			}
			return result;
		};
	}

	function dispose() {
		for (const w of worlds.values()) {
			try {
				w.sim.world.free();
			} catch {
				/* already freed */
			}
		}
		worlds.clear();
	}

	return { name: 'forklift-simulator', title: 'Forklift Simulator', instructions: INSTRUCTIONS, tools, resources, resourceTemplates, prompts, worlds, limits, dispose };
}
