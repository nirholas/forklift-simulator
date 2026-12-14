// Autonomous fleet ("swarm"): several driverless trucks sharing the aisles.
//
//  - Task allocation: contract-net auction. Each open job is announced; idle
//    trucks bid their estimated cost (travel to the pallet + carry distance)
//    and the lowest bid wins. Jobs re-auction when a truck frees up or fails.
//  - Planning: A* on a 0.5 m occupancy grid built from the same static
//    geometry as the physics, inflated by the truck's half-width, with a
//    space-time reservation table so trucks plan around each other's routes
//    (prioritised cooperative A*).
//  - Execution: each truck's Autopilot drives the real physics with pedals and
//    levers, and yields to anything close ahead (trucks, pedestrians).
import { staticBoxes } from './layout.js';
import { LPG_PNEUMATIC_25, PALLET } from './specs.js';
import { Autopilot } from './autopilot.js';

const CELL = 0.5;
const INFLATE = 0.85;
const SPEED = 1.5; // planning speed m/s
const RES_WINDOW = 2.0; // seconds either side a reservation blocks

export const ELECTRIC_25 = Object.freeze({ ...LPG_PNEUMATIC_25, id: 'electric-agv-2500', name: 'Autonomous electric counterbalance 2.5 t', fuel: 'electric', seatbeltInterlock: false });

export class Fleet {
	constructor(sim, { count = 3, demo = true } = {}) {
		this.sim = sim;
		this.bots = [];
		this.jobs = [];
		this.jobSeq = 0;
		this.reservations = new Map(); // cell index -> [{ t0, t1, bot }]
		this.locks = new Map(); // zone -> bot id holding it (one truck manoeuvring per zone)
		this.claims = new Map(); // zone -> bot id that has been awarded work there
		this.log = [];
		this._buildGrid();
		const homes = [
			[0, 21],
			[3.5, 21],
			[7, 21],
			[10.5, 21],
			[-3.5, 21],
			[14, 21],
		];
		for (let i = 0; i < count; i++) {
			const [x, z] = homes[i % homes.length];
			const t = sim.addTruck({ id: `AGV-${i + 1}`, spec: ELECTRIC_25, position: [x, 0, z], yaw: Math.PI / 2, autonomous: true });
			const bot = { id: t.id, truck: t, pilot: new Autopilot(sim, t), job: null, home: [x, z], phase: 'idle', bids: 0, done: 0 };
			this.bots.push(bot);
		}
		sim.fleet = this;
		if (demo) this._seedDemo();
	}

	// ---- grid ---------------------------------------------------------------

	_buildGrid() {
		const b = this.sim.layout.building;
		this.x0 = b.minX;
		this.z0 = b.minZ;
		this.nx = Math.ceil((b.maxX - b.minX) / CELL);
		this.nz = Math.ceil((b.maxZ - b.minZ) / CELL);
		this.blocked = new Uint8Array(this.nx * this.nz);
		for (const box of staticBoxes(this.sim.layout)) {
			if (['floor', 'court', 'apron', 'dockface', 'bumper'].includes(box.tag)) continue;
			if (box.center[1] - box.half[1] > 2.6) continue; // headers above doors
			this._markBox(box.center[0], box.center[2], box.half[0] + INFLATE, box.half[2] + INFLATE, 1);
		}
		// Keep a margin off the walls.
		for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) if (i < 2 || j < 2 || i >= this.nx - 2 || j >= this.nz - 2) this.blocked[j * this.nx + i] = 1;
	}

	_markBox(cx, cz, hx, hz, v, arr = this.blocked) {
		const i0 = Math.max(0, Math.floor((cx - hx - this.x0) / CELL));
		const i1 = Math.min(this.nx - 1, Math.floor((cx + hx - this.x0) / CELL));
		const j0 = Math.max(0, Math.floor((cz - hz - this.z0) / CELL));
		const j1 = Math.min(this.nz - 1, Math.floor((cz + hz - this.z0) / CELL));
		for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) arr[j * this.nx + i] = v;
	}

	cellOf(x, z) {
		return [Math.floor((x - this.x0) / CELL), Math.floor((z - this.z0) / CELL)];
	}
	centre(i, j) {
		return [this.x0 + (i + 0.5) * CELL, this.z0 + (j + 0.5) * CELL];
	}

	/** Occupancy including floor pallets (except ones we are allowed to touch). */
	_occupancy(ignore = new Set()) {
		const occ = this.blocked.slice();
		for (const p of this.sim.pallets.values()) {
			if (ignore.has(p.id)) continue;
			const t = p.body.translation();
			if (t.y > 0.5 || t.z < this.z0 || t.z > this.z0 + this.nz * CELL) continue;
			this._markBox(t.x, t.z, 0.6 + INFLATE * 0.7, 0.6 + INFLATE * 0.7, 1, occ);
		}
		return occ;
	}

	/** Prioritised cooperative A* from (x,z) to (x,z). Returns waypoints or null. */
	plan(from, to, botId, { ignore = new Set(), startT = this.sim.time } = {}) {
		const occ = this._occupancy(ignore);
		const [si, sj] = this.cellOf(from[0], from[1]);
		const [gi, gj] = this.cellOf(to[0], to[1]);
		const nx = this.nx;
		const idx = (i, j) => j * nx + i;
		const free = (i, j) => i >= 0 && j >= 0 && i < nx && j < this.nz && !occ[idx(i, j)];
		// Start/goal may sit inside inflated space (next to a pallet): clear a small disc.
		for (const [ci, cj] of [
			[si, sj],
			[gi, gj],
		]) {
			for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (ci + di >= 0 && cj + dj >= 0 && ci + di < nx && cj + dj < this.nz) occ[idx(ci + di, cj + dj)] = 0;
		}
		const g = new Float32Array(nx * this.nz).fill(Infinity);
		const came = new Int32Array(nx * this.nz).fill(-1);
		const open = new MinHeap();
		const h = (i, j) => Math.hypot(i - gi, j - gj);
		g[idx(si, sj)] = 0;
		open.push(h(si, sj), idx(si, sj));
		const N8 = [
			[1, 0, 1],
			[-1, 0, 1],
			[0, 1, 1],
			[0, -1, 1],
			[1, 1, Math.SQRT2],
			[1, -1, Math.SQRT2],
			[-1, 1, Math.SQRT2],
			[-1, -1, Math.SQRT2],
		];
		let found = false;
		let expansions = 0;
		while (open.size && expansions++ < 60000) {
			const cur = open.pop();
			const ci = cur % nx;
			const cj = (cur / nx) | 0;
			if (ci === gi && cj === gj) {
				found = true;
				break;
			}
			const gc = g[cur];
			for (const [di, dj, c] of N8) {
				const ni = ci + di;
				const nj = cj + dj;
				if (!free(ni, nj)) continue;
				if (di && dj && (!free(ci + di, cj) || !free(ci, cj + dj))) continue;
				const n = idx(ni, nj);
				const tArrive = startT + ((gc + c) * CELL) / SPEED;
				const penalty = this._reservedBy(n, tArrive, botId) ? 30 : 0;
				const ng = gc + c + penalty;
				if (ng < g[n]) {
					g[n] = ng;
					came[n] = cur;
					open.push(ng + h(ni, nj), n);
				}
			}
		}
		if (!found) return null;
		const cells = [];
		for (let c = idx(gi, gj); c !== -1; c = came[c]) cells.push(c);
		cells.reverse();
		const pts = this._smooth(
			cells.map((c) => this.centre(c % nx, (c / nx) | 0)),
			occ,
		);
		pts[0] = [from[0], from[1]];
		pts[pts.length - 1] = [to[0], to[1]];
		this._reserve(cells, botId, startT);
		return pts;
	}

	_smooth(pts, occ) {
		if (pts.length < 3) return pts;
		const out = [pts[0]];
		let k = 0;
		while (k < pts.length - 1) {
			let far = k + 1;
			for (let m = pts.length - 1; m > k + 1; m--) {
				if (this._lineFree(pts[k], pts[m], occ)) {
					far = m;
					break;
				}
			}
			out.push(pts[far]);
			k = far;
		}
		// Densify so pure pursuit has points to chase.
		const dense = [out[0]];
		for (let i = 1; i < out.length; i++) {
			const a = out[i - 1];
			const b = out[i];
			const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.0));
			for (let s = 1; s <= n; s++) dense.push([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]);
		}
		return dense;
	}

	_lineFree(a, b, occ) {
		const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5));
		for (let s = 0; s <= steps; s++) {
			const x = a[0] + ((b[0] - a[0]) * s) / steps;
			const z = a[1] + ((b[1] - a[1]) * s) / steps;
			const [i, j] = this.cellOf(x, z);
			if (i < 0 || j < 0 || i >= this.nx || j >= this.nz || occ[j * this.nx + i]) return false;
		}
		return true;
	}

	_reserve(cells, botId, startT) {
		this.release(botId);
		cells.forEach((c, k) => {
			const t = startT + (k * CELL) / SPEED;
			const list = this.reservations.get(c) || [];
			list.push({ t0: t - RES_WINDOW, t1: t + RES_WINDOW, bot: botId });
			this.reservations.set(c, list);
		});
	}

	_reservedBy(cell, t, botId) {
		const list = this.reservations.get(cell);
		if (!list) return false;
		return list.some((r) => r.bot !== botId && t >= r.t0 && t <= r.t1);
	}

	_releaseLocks(botId) {
		for (const [z, b] of this.locks) if (b === botId) this.locks.delete(z);
		for (const [z, b] of this.claims) if (b === botId) this.claims.delete(z);
	}

	release(botId) {
		for (const [c, list] of this.reservations) {
			const keep = list.filter((r) => r.bot !== botId);
			if (keep.length) this.reservations.set(c, keep);
			else this.reservations.delete(c);
		}
	}

	waitingFor(id) {
		const p = this.pilotOf(id);
		return p ? p.blockedBy : null;
	}

	lockFor(zone, botId) {
		return {
			acquire: () => {
				const holder = this.locks.get(zone);
				if (!holder || holder === botId) {
					this.locks.set(zone, botId);
					return true;
				}
				return false;
			},
			release: () => {
				if (this.locks.get(zone) === botId) this.locks.delete(zone);
			},
		};
	}

	pilotOf(id) {
		const b = this.bots.find((x) => x.id === id);
		return b ? b.pilot : null;
	}

	// ---- jobs and auction ---------------------------------------------------

	addJob(job) {
		const j = { id: `JOB-${++this.jobSeq}`, state: 'open', attempts: 0, ...job };
		this.jobs.push(j);
		this.sim.emit('fleet-job', { id: j.id, pallet: j.pallet, state: 'open' });
		return j;
	}

	_auction() {
		const open = this.jobs.filter((j) => j.state === 'open');
		if (!open.length) return;
		const idle = this.bots.filter((b) => !b.job && b.pilot.idle);
		for (const job of open) {
			const pal = this.sim.pallets.get(job.pallet);
			if (!pal) {
				job.state = 'cancelled';
				continue;
			}
			const pp = pal.body.translation();
			const zf = job.from || `pallet:${job.pallet}`;
			const zt = job.to || `drop:${job.id}`;
			if (this.claims.has(zf) || this.claims.has(zt)) continue; // zone busy: job waits its turn
			let best = null;
			for (const bot of idle) {
				if (bot.job) continue;
				const bp = bot.truck.body.translation();
				const bid = Math.hypot(bp.x - pp.x, bp.z - pp.z) + Math.hypot(pp.x - job.drop[0], pp.z - job.drop[1]) + bot.done * 0.5;
				bot.bids++;
				if (!best || bid < best.bid) best = { bot, bid };
			}
			if (best) {
				this._assign(best.bot, job, best.bid);
				idle.splice(idle.indexOf(best.bot), 1);
			}
		}
	}

	_assign(bot, job, bid) {
		const sim = this.sim;
		const pal = sim.pallets.get(job.pallet);
		const tp = bot.truck.body.translation();
		const a = Autopilot.approach(pal, tp.x, tp.z);
		const ignore = new Set([job.pallet]);
		const toPick = this.plan([tp.x, tp.z], a.far, bot.id, { ignore });
		if (!toPick) {
			job.attempts++;
			if (job.attempts > 3) job.state = 'failed';
			return;
		}
		job.state = 'assigned';
		job.bot = bot.id;
		const zf = job.from || `pallet:${job.pallet}`;
		const zt = job.to || `drop:${job.id}`;
		this.claims.set(zf, bot.id);
		this.claims.set(zt, bot.id);
		job.bid = Math.round(bid * 10) / 10;
		bot.job = job;
		bot.phase = 'to-pick';
		bot.pilot.status = 'busy';
		const first = toPick[Math.min(3, toPick.length - 1)];
		bot.pilot.turnTo(Math.atan2(-(first[1] - tp.z), first[0] - tp.x));
		bot.pilot.pick(pal, { path: toPick, lock: this.lockFor(zf, bot.id) });
		bot.pilot.call(() => {
			if (this.claims.get(zf) === bot.id) this.claims.delete(zf);
		});
		bot.pilot.call(() => {
			if (!bot.truck.carried.has(job.pallet)) {
				bot.phase = 'failed-pick';
				return;
			}
			bot.phase = 'to-drop';
			const p = bot.truck.body.translation();
			const e = { x: -Math.cos(job.dropYaw), z: Math.sin(job.dropYaw) };
			const pre = [job.drop[0] + e.x * (PALLET.length / 2 + 0.47 + 1.6 + 5.5), job.drop[1] + e.z * (PALLET.length / 2 + 0.47 + 1.6 + 5.5)];
			const path = this.plan([p.x, p.z], pre, bot.id, { ignore: new Set([job.pallet]) }) || [[p.x, p.z], pre];
			bot.pilot.turnTo(Math.atan2(-(path[Math.min(3, path.length - 1)][1] - p.z), path[Math.min(3, path.length - 1)][0] - p.x));
			bot.pilot.placeAt(job.drop[0], job.drop[1], job.dropYaw, { path, lock: this.lockFor(job.to || `drop:${job.id}`, bot.id) });
			bot.pilot.call(() => {
				bot.phase = 'done';
			});
		});
		sim.emit('fleet-job', { id: job.id, pallet: job.pallet, state: 'assigned', bot: bot.id, bid: job.bid });
	}

	preStep(dt) {
		for (const bot of this.bots) bot.pilot.preStep(dt);
	}

	postStep() {
		const sim = this.sim;
		if (sim.tick % 30 === 0) this._auction();
		for (const bot of this.bots) {
			// Watchdog: an idle bot whose recovery moves are blocked gives them up.
			if (!bot.job && !bot.pilot.idle) {
				bot.recoverTime = (bot.recoverTime || 0) + 1 / 120;
				if (bot.recoverTime > 15) {
					bot.pilot.clear();
					bot.recoverTime = 0;
				}
			} else bot.recoverTime = 0;
		}
		for (const bot of this.bots) {
			const job = bot.job;
			if (!job) continue;
			if (bot.phase === 'done' && bot.pilot.idle) {
				job.state = 'done';
				this._releaseLocks(bot.id);
				bot.done++;
				bot.job = null;
				bot.phase = 'idle';
				this.release(bot.id);
				sim.emit('fleet-job', { id: job.id, pallet: job.pallet, state: 'done', bot: bot.id });
				if (this.onJobDone) this.onJobDone(job);
			} else if (bot.phase === 'failed-pick' || bot.pilot.stuckTime > 12) {
				bot.pilot.clear();
				bot.pilot.stuckTime = 0;
				this._releaseLocks(bot.id);
				job.state = 'open';
				job.attempts++;
				if (job.attempts > 3) {
					job.state = 'failed';
					if (this.onJobFailed) this.onJobFailed(job);
				}
				bot.job = null;
				bot.phase = 'idle';
				this.release(bot.id);
				// Set any load down where we are, then back off so the next attempt starts clean.
				bot.pilot.forks(0.1, { tilt: 0 });
				const here = bot.truck.body.translation();
				const back = bot.truck.toWorld({ x: -2.5, y: 0, z: 0 });
				bot.pilot.follow(
					[
						[here.x, here.z],
						[back.x, back.z],
					],
					{ reverse: true, speed: 0.5 },
				);
				bot.pilot.forks(0.12, { tilt: 2 });
				sim.emit('fleet-job', { id: job.id, pallet: job.pallet, state: job.state, bot: bot.id });
			}
		}
	}

	// ---- demo workload -------------------------------------------------------

	/**
	 * Endless demo work: two independent shuttles so trucks run in parallel.
	 *   west: zone A (staging row) <-> zone D (west wall floor storage)
	 *   east: zone C (staging row) <-> zone B (east wall floor storage)
	 * Every zone has a straight run-in from a travel aisle.
	 */
	_seedDemo() {
		const sim = this.sim;
		const row = (n, f) => Array.from({ length: n }, (_, k) => f(k));
		this.zones = {
			A: row(5, (k) => [-34 + k * 2.0, -19.5, Math.PI / 2]),
			C: row(5, (k) => [24 + k * 2.0, -19.5, Math.PI / 2]),
			B: row(5, (k) => [37.4, -6 + k * 2.0, 0]),
			D: row(5, (k) => [-37.4, -6 + k * 2.0, Math.PI]),
		};
		const pair = { A: 'D', D: 'A', C: 'B', B: 'C' };
		this.demoPallets = new Map(); // pallet -> current zone
		let n = 0;
		for (const zone of ['A', 'C']) {
			for (const [x, z, yaw] of this.zones[zone].slice(0, 3)) {
				const id = `FLT-${String(++n).padStart(2, '0')}`;
				sim.addPallet({ id, position: [x, 0, z], yaw, load: { type: n % 3 === 0 ? 'drums' : 'cartons', massKg: 300 + n * 45, height: n % 3 === 0 ? 0.9 : 1.0 } });
				this.demoPallets.set(id, zone);
			}
		}
		const nextJob = () => {
			for (const [id, zone] of this.demoPallets) {
				if (this.jobs.some((j) => j.pallet === id && (j.state === 'open' || j.state === 'assigned'))) continue;
				const target = pair[zone];
				const slot = this._freeSlot(this.zones[target]);
				if (!slot) continue;
				this.addJob({ pallet: id, drop: [slot[0], slot[1]], dropYaw: slot[2], from: zone, to: target });
			}
		};
		this.onJobDone = (job) => {
			this.demoPallets.set(job.pallet, job.to);
			nextJob();
		};
		this.onJobFailed = () => nextJob();
		nextJob();
	}

	_freeSlot(slots) {
		const reserved = new Set(this.jobs.filter((j) => j.state === 'open' || j.state === 'assigned').map((j) => `${j.drop[0]},${j.drop[1]}`));
		for (const s of slots) {
			if (reserved.has(`${s[0]},${s[1]}`)) continue;
			let taken = false;
			for (const p of this.sim.pallets.values()) {
				const t = p.body.translation();
				if (Math.hypot(t.x - s[0], t.z - s[1]) < 0.9 && t.y < 0.5) taken = true;
			}
			if (!taken) return s;
		}
		return null;
	}

	snapshot() {
		return {
			bots: this.bots.map((b) => {
				const p = b.truck.body.translation();
				return { id: b.id, phase: b.phase, job: b.job ? b.job.id : null, position: [p.x, p.z], speed: b.truck.speed, carrying: [...b.truck.carried], completed: b.done };
			}),
			jobs: this.jobs.slice(-30).map((j) => ({ id: j.id, pallet: j.pallet, state: j.state, bot: j.bot || null, bid: j.bid ?? null, to: j.to })),
			reservations: this.reservations.size,
		};
	}
}

class MinHeap {
	constructor() {
		this.k = [];
		this.v = [];
	}
	get size() {
		return this.k.length;
	}
	push(key, val) {
		const k = this.k;
		const v = this.v;
		k.push(key);
		v.push(val);
		let i = k.length - 1;
		while (i > 0) {
			const p = (i - 1) >> 1;
			if (k[p] <= k[i]) break;
			[k[p], k[i]] = [k[i], k[p]];
			[v[p], v[i]] = [v[i], v[p]];
			i = p;
		}
	}
	pop() {
		const k = this.k;
		const v = this.v;
		const top = v[0];
		const lk = k.pop();
		const lv = v.pop();
		if (k.length) {
			k[0] = lk;
			v[0] = lv;
			let i = 0;
			for (;;) {
				const l = 2 * i + 1;
				const r = l + 1;
				let m = i;
				if (l < k.length && k[l] < k[m]) m = l;
				if (r < k.length && k[r] < k[m]) m = r;
				if (m === i) break;
				[k[m], k[i]] = [k[i], k[m]];
				[v[m], v[i]] = [v[i], v[m]];
				i = m;
			}
		}
		return top;
	}
}
