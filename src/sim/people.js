// Warehouse workers on foot: pickers, dock checkers, people on their break.
//
// Each worker walks seeded trips along the painted walkway and the cross
// aisles (pick faces in the rack aisles, the dock staging lanes, the break
// room in the office), stops to work for a while and walks on. They watch the
// trucks: a worker who sees a truck closing on them, or hears its horn,
// stops and faces it until it has passed. Workers have no colliders, so they
// never change the physics; the safety rules (safety.js) score how the
// operator drives around them.
//
// Deterministic: a mulberry32 stream per worker seeded from the world seed,
// fixed-step motion, no wall clock. Off unless `settings.people` > 0, so run
// records made before workers existed replay exactly as they did.

import { mulberry32 } from './layout.js';
import { dist2d } from './math.js';

export const MAX_PEOPLE = 8;

const NAMES = ['Ana', 'Ben', 'Chioma', 'Dev', 'Elena', 'Femi', 'Grace', 'Hiro'];
const ROLES = ['picker', 'dock', 'picker', 'dock', 'picker', 'picker', 'dock', 'picker'];
// Trip mix per role: [pick, dock, break].
const MIX = { picker: [0.7, 0.2, 0.1], dock: [0.25, 0.6, 0.15] };
const DWELL = { pick: [6, 14], dock: [8, 16], break: [20, 40] };

const WATCH_RADIUS = 7; // metres: a moving truck this close is watched
const HORN_RADIUS = 14; // a horn is heard and answered this far away
const CLEAR_HOLD = 0.8; // seconds clear before walking on
const NEAR_MISS_SPEED = 1.4; // m/s closing speed that makes a stop a near miss
const NEAR_MISS_RANGE = 4;
const NEAR_MISS_COOLDOWN = 5;

/** Clamp an untrusted settings value to a worker count. */
export function peopleCount(v) {
	const n = Math.floor(Number(v) || 0);
	return Math.max(0, Math.min(MAX_PEOPLE, n));
}

/** The walking network: walkway, cross aisles, dock aisle, break room. */
export function walkGraph(L) {
	const WX = L.office.maxX + 1.5; // centre of the green walkway
	const EX = L.rackX1 + 2.5; // east cross aisle
	const DZ = -13.2; // walkway along the dock staging lanes
	const nodes = new Map();
	const edges = new Map();
	const node = (id, x, z) => {
		nodes.set(id, [x, z]);
		edges.set(id, []);
	};
	const link = (a, b) => {
		const w = dist2d(nodes.get(a)[0], nodes.get(a)[1], nodes.get(b)[0], nodes.get(b)[1]);
		edges.get(a).push([b, w]);
		edges.get(b).push([a, w]);
	};
	node('WD', WX, DZ);
	node('ED', EX, DZ);
	const west = ['WD'];
	const east = ['ED'];
	L.aisles.forEach((a, i) => {
		const zc = (a.zMin + a.zMax) / 2;
		node(`WA${i + 1}`, WX, zc);
		node(`EA${i + 1}`, EX, zc);
		west.push(`WA${i + 1}`);
		east.push(`EA${i + 1}`);
	});
	node('WT', WX, L.office.doorZ);
	west.push('WT');
	for (let i = 1; i < west.length; i++) link(west[i - 1], west[i]);
	for (let i = 1; i < east.length; i++) link(east[i - 1], east[i]);
	let prev = 'WD';
	for (const d of L.docks) {
		node(d.id, d.x + 3.2, DZ);
		link(prev, d.id);
		prev = d.id;
	}
	link(prev, 'ED');
	return { nodes, edges, WX, EX, DZ };
}

/** Dijkstra over the small walk graph; ties resolve in insertion order. */
function route(G, from, to) {
	const dist = new Map([[from, 0]]);
	const prev = new Map();
	const open = new Set([from]);
	while (open.size) {
		let cur = null;
		for (const n of open) if (cur === null || dist.get(n) < dist.get(cur)) cur = n;
		open.delete(cur);
		if (cur === to) break;
		for (const [nb, w] of G.edges.get(cur)) {
			const d = dist.get(cur) + w;
			if (d < (dist.get(nb) ?? Infinity)) {
				dist.set(nb, d);
				prev.set(nb, cur);
				open.add(nb);
			}
		}
	}
	const out = [to];
	while (out[0] !== from) out.unshift(prev.get(out[0]));
	return out.map((id) => G.nodes.get(id));
}

/** A destination: the graph node it hangs off and the last few steps in. */
function pickTask(L, G, rand, kind) {
	if (kind === 'pick') {
		const ai = Math.floor(rand() * L.aisles.length);
		const a = L.aisles[ai];
		const zc = (a.zMin + a.zMax) / 2;
		const bay = 2 + Math.floor(rand() * (L.bays - 4));
		const x = L.rackX0 + (bay + 0.5) * ((L.rackX1 - L.rackX0) / L.bays);
		const upper = rand() < 0.5; // which rack face of the aisle
		const z = upper ? a.zMax - 0.55 : a.zMin + 0.55;
		const row = L.rows.find((r) => (upper ? Math.abs(r.zMin - a.zMax) < 0.01 : Math.abs(r.zMax - a.zMin) < 0.01));
		const westSide = x - L.rackX0 < L.rackX1 - x;
		return {
			kind,
			label: `pick ${row ? row.id : a.id}-B${String(bay + 1).padStart(2, '0')}`,
			anchor: `${westSide ? 'W' : 'E'}A${ai + 1}`,
			approach: [
				[x, zc],
				[x, z],
			],
			faceYaw: upper ? -Math.PI / 2 : Math.PI / 2,
		};
	}
	if (kind === 'dock') {
		const d = L.docks[Math.floor(rand() * L.docks.length)];
		return { kind, label: `check loads at ${d.id}`, anchor: d.id, approach: [[d.x + 3.2, -16.5]], faceYaw: Math.PI / 2 };
	}
	const o = L.office;
	return {
		kind: 'break',
		label: 'break room',
		anchor: 'WT',
		approach: [
			[o.maxX + 0.4, o.doorZ],
			[o.maxX - 2, o.doorZ],
		],
		faceYaw: Math.PI,
	};
}

export function makePeople(L, seed, count) {
	const G = walkGraph(L);
	const out = [];
	for (let i = 0; i < count; i++) {
		const rand = mulberry32((seed * 7919 + (i + 1) * 104729) >>> 0);
		const role = ROLES[i % ROLES.length];
		const task = pickTask(L, G, rand, role === 'dock' ? 'dock' : 'pick');
		const [x, z] = task.approach[task.approach.length - 1];
		out.push({
			id: `W-${i + 1}`,
			name: NAMES[i % NAMES.length],
			role,
			rand,
			speed: 1.15 + rand() * 0.3,
			x,
			z,
			yaw: task.faceYaw,
			state: 'work', // walk | work | break | yield
			task,
			path: [],
			dwell: 1 + rand() * 5, // staggered start
			watching: null, // truck id the worker is watching
			clearFor: 0,
			nearMiss: new Map(),
			G,
		});
	}
	return out;
}

function nextTrip(L, p) {
	const r = p.rand();
	const mix = MIX[p.role];
	const kind = r < mix[0] ? 'pick' : r < mix[0] + mix[1] ? 'dock' : 'break';
	const task = pickTask(L, p.G, p.rand, kind);
	const back = [...p.task.approach].reverse().slice(1);
	const via = route(p.G, p.task.anchor, task.anchor);
	p.path = [...back, ...via, ...task.approach];
	p.task = task;
	p.state = 'walk';
}

/** What a worker makes of the trucks around them this step. */
function assess(sim, p) {
	let threat = null;
	for (const t of sim.trucks.values()) {
		const pos = t.body.translation();
		const d = dist2d(pos.x, pos.z, p.x, p.z);
		const v = t.body.linvel();
		const speed = Math.hypot(v.x, v.z);
		if (t.horn && d < HORN_RADIUS) {
			threat = threat || { truck: t, d, closing: 0, horn: true };
			continue;
		}
		if (d > WATCH_RADIUS || speed < 0.3) continue;
		const rx = p.x - pos.x;
		const rz = p.z - pos.z;
		const closing = (v.x * rx + v.z * rz) / Math.max(d, 1e-6);
		// Closest point of approach if neither changes course.
		const tc = (rx * v.x + rz * v.z) / (speed * speed);
		const miss = Math.hypot(rx - v.x * tc, rz - v.z * tc);
		const onCourse = closing > 0.2 && tc < 4 && miss < 2.2;
		if (onCourse || d < 2.5) {
			if (!threat || threat.horn || d < threat.d) threat = { truck: t, d, closing, horn: false };
		}
	}
	return threat;
}

export function stepPeople(sim, dt) {
	for (const p of sim.people) {
		const threat = assess(sim, p);
		if (threat) {
			const pos = threat.truck.body.translation();
			p.yaw = Math.atan2(-(pos.z - p.z), pos.x - p.x);
			p.watching = threat.truck.id;
			p.clearFor = 0;
			if (p.state === 'walk') p.state = 'yield';
			if (threat.closing > NEAR_MISS_SPEED && threat.d < NEAR_MISS_RANGE) {
				const last = p.nearMiss.get(threat.truck.id) ?? -1e9;
				if (sim.time - last > NEAR_MISS_COOLDOWN) {
					p.nearMiss.set(threat.truck.id, sim.time);
					sim.emit('near-miss', { person: p.id, name: p.name, truck: threat.truck.id, distance: Math.round(threat.d * 10) / 10, kmh: Math.round(threat.closing * 36) / 10 });
				}
			}
			continue;
		}
		if (p.watching) {
			p.clearFor += dt;
			if (p.clearFor < CLEAR_HOLD) continue;
			p.watching = null;
			if (p.state === 'yield') p.state = 'walk';
		}
		if (p.state === 'work' || p.state === 'break') {
			p.dwell -= dt;
			if (p.dwell <= 0) nextTrip(sim.layout, p);
			continue;
		}
		// Walking: head for the next waypoint.
		let step = p.speed * dt;
		while (step > 0 && p.path.length) {
			const [tx, tz] = p.path[0];
			const d = dist2d(tx, tz, p.x, p.z);
			if (d <= step) {
				p.x = tx;
				p.z = tz;
				p.path.shift();
				step -= d;
				continue;
			}
			p.x += ((tx - p.x) / d) * step;
			p.z += ((tz - p.z) / d) * step;
			p.yaw = Math.atan2(-(tz - p.z), tx - p.x);
			step = 0;
		}
		if (!p.path.length) {
			const [lo, hi] = DWELL[p.task.kind];
			p.dwell = lo + p.rand() * (hi - lo);
			p.state = p.task.kind === 'break' ? 'break' : 'work';
			p.yaw = p.task.faceYaw;
			sim.emit('person-arrived', { person: p.id, name: p.name, task: p.task.label });
		}
	}
}

export function peopleSnapshot(people) {
	const r = (v) => Math.round(v * 100) / 100;
	return people.map((p) => ({
		id: p.id,
		name: p.name,
		role: p.role,
		position: [r(p.x), 0, r(p.z)],
		yaw: r(p.yaw),
		state: p.state,
		task: p.task.label,
		walking: p.state === 'walk',
		watching: p.watching,
	}));
}
