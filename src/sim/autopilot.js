// Autopilot: drives a physics truck through the same controls a person uses.
// No teleporting: it follows paths with pure pursuit adapted to rear-wheel
// steering, regulates speed with pedals, and picks/places pallets with the
// real mast. Used by fleet bots, by MCP high-level tools and by tests.

import { PALLET } from './specs.js';
import { clamp, wrapAngle } from './math.js';

const CRUISE = 1.7; // m/s, ~6 km/h: under the 8 km/h building limit
const SLOW = 0.45;

export class Autopilot {
	constructor(sim, truck) {
		this.sim = sim;
		this.truck = truck;
		this.queue = []; // steps: { kind, ... }
		this.step = null;
		this.status = 'idle';
		this.log = [];
		this.stuckTime = 0;
	}

	get idle() {
		return !this.step && this.queue.length === 0;
	}

	clear() {
		this.queue = [];
		this.step = null;
		this._ctl({ accelerator: 0, brake: 1, lift: 0, tilt: 0, sideShift: 0 });
	}

	_ctl(c) {
		this.sim.setControls(this.truck.id, c);
	}

	// ---- plans --------------------------------------------------------------

	/** Drive along waypoints [[x,z],...] (forward unless reverse). */
	follow(points, { reverse = false, speed = CRUISE, stopAtEnd = true } = {}) {
		this.queue.push({ kind: 'path', points, reverse, speed, i: 0, stopAtEnd });
	}

	forks(height, { tilt = null } = {}) {
		this.queue.push({ kind: 'forks', height, tilt });
	}

	/** Hold position until fn() returns true (e.g. a zone lock is granted). */
	gate(fn, label = 'gate') {
		this.queue.push({ kind: 'gate', fn, label });
	}

	/** Pivot on the spot (rear steer at full lock, creeping) to face a heading. */
	turnTo(yaw) {
		this.queue.push({ kind: 'turn', yaw });
	}

	/** Face along the first leg of a path before following it. */
	followAligned(points, opts) {
		if (points.length >= 2) {
			const p = this.truck.body.translation();
			const k = points.findIndex((q) => Math.hypot(q[0] - p.x, q[1] - p.z) > 1.5);
			const q = points[k < 0 ? points.length - 1 : k];
			this.turnTo(Math.atan2(-(q[1] - p.z), q[0] - p.x));
		}
		this.follow(points, opts);
	}

	wait(seconds) {
		this.queue.push({ kind: 'wait', t: seconds });
	}

	call(fn) {
		this.queue.push({ kind: 'call', fn });
	}

	/** Approach geometry for a pallet: where to stand to slide the forks in. */
	static approach(pallet, fromX, fromZ, standoff = 1.6) {
		const q = pallet.body.rotation();
		const c = pallet.body.translation();
		// Pallet entry axis = its local X. Pick the end nearer the truck.
		const ex = 1 - 2 * (q.y * q.y + q.z * q.z);
		const ez = 2 * (q.x * q.z - q.w * q.y);
		let e = { x: ex, z: ez };
		if ((fromX - c.x) * e.x + (fromZ - c.z) * e.z < 0) e = { x: -e.x, z: -e.z };
		const faceDist = PALLET.length / 2;
		const truckToFace = 0.47; // front axle to fork face
		const stand = faceDist + truckToFace + standoff;
		const yaw = Math.atan2(e.z, -e.x); // truck forward = -e
		return {
			stand: [c.x + e.x * stand, c.z + e.z * stand],
			pre: [c.x + e.x * (stand + 3.0), c.z + e.z * (stand + 3.0)],
			far: [c.x + e.x * (stand + 5.5), c.z + e.z * (stand + 5.5)],
			insert: [c.x + e.x * (faceDist + truckToFace + 0.02), c.z + e.z * (faceDist + truckToFace + 0.02)],
			yaw,
			e,
			centre: [c.x, c.z],
			baseY: c.y,
		};
	}

	/** Queue a full pick: forks down to entry height, straight in, lift, tilt back, back out. */
	pick(pallet, { path = null, lock = null } = {}) {
		const p = this.truck.body.translation();
		const a = Autopilot.approach(pallet, p.x, p.z);
		// Fork tops at ~85 mm: blades clear the bottom deck boards (16 mm) and pass
		// under the top deck (128 mm) of a GMA stringer pallet.
		const entry = a.baseY + 0.085;
		// One continuous path: route, then a straight run-in along the entry axis,
		// so the truck curves into line while moving instead of pivoting at a point.
		if (lock) {
			this.follow([...(path || [[p.x, p.z]]), a.far], { speed: CRUISE });
			this.gate(lock.acquire, 'zone');
			this.follow(densify([a.far, a.pre, a.stand]), { speed: SLOW * 2 });
		} else this.follow([...(path || [[p.x, p.z]]), ...densify([a.far, a.pre, a.stand])], { speed: CRUISE });
		this.forks(Math.max(this.truck.minForkHeight, entry), { tilt: 0 });
		this.follow([a.stand, a.insert], { speed: SLOW, approachInsert: true });
		this.forks(a.baseY + 0.2, { tilt: 3 });
		this.call(() => {
			if (!this.truck.carried.has(pallet.id)) this.status = `pick-missed:${pallet.id}`;
		});
		this.follow(densify([a.insert, a.stand, a.pre]), { reverse: true, speed: SLOW * 2 });
		this.forks(a.baseY + 0.15 > 0.3 ? a.baseY + 0.15 : 0.15, { tilt: 3 });
		if (lock) this.call(lock.release);
	}

	/** Queue a place at floor point (x,z) with pallet entry facing direction yaw. */
	placeAt(x, z, yaw, { y = 0, path = null, lock = null } = {}) {
		// Stand off along the entry axis, facing the drop point.
		const e = { x: -Math.cos(yaw), z: Math.sin(yaw) }; // from drop point back toward the truck
		const stand = PALLET.length / 2 + 0.47 + 1.6;
		const at = (d) => [x + e.x * d, z + e.z * d];
		const here = this.truck.body.translation();
		if (lock) {
			this.follow([...(path || [[here.x, here.z]]), at(stand + 5.5)], { speed: CRUISE });
			this.gate(lock.acquire, 'zone');
			this.follow(densify([at(stand + 5.5), at(stand + 3), at(stand)]), { speed: SLOW * 2 });
		} else this.follow([...(path || [[here.x, here.z]]), ...densify([at(stand + 5.5), at(stand + 3), at(stand)])], { speed: CRUISE });
		this.forks(y + 0.2, { tilt: 3 });
		this.follow([at(stand), at(PALLET.length / 2 + 0.47 + 0.02)], { speed: SLOW });
		this.forks(y + 0.2, { tilt: 0 });
		this.forks(Math.max(this.truck.minForkHeight, y + 0.04), { tilt: 0 });
		this.follow(densify([at(PALLET.length / 2 + 0.47), at(stand), at(stand + 3)]), { reverse: true, speed: SLOW * 2 });
		this.forks(0.12, { tilt: 2 });
		if (lock) this.call(lock.release);
	}

	// ---- execution ----------------------------------------------------------

	preStep(dt) {
		const t = this.truck;
		if (!this.step) {
			this.step = this.queue.shift() || null;
			if (!this.step) {
				this._ctl({ accelerator: 0, brake: 0.6, lift: 0, tilt: 0, steer: 0, steerMode: 'absolute' });
				return;
			}
		}
		const s = this.step;
		if (s.kind === 'wait') {
			this._ctl({ accelerator: 0, brake: 1 });
			s.t -= dt;
			if (s.t <= 0) this.step = null;
		} else if (s.kind === 'gate') {
			this._ctl({ accelerator: 0, brake: 1 });
			if (s.fn()) this.step = null;
		} else if (s.kind === 'call') {
			s.fn();
			this.step = null;
		} else if (s.kind === 'forks') {
			this._ctl({ accelerator: 0.55, brake: 1, inching: 1 });
			const dh = s.height - t.forkHeight;
			const lift = Math.abs(dh) < 0.01 ? 0 : clamp(dh * 6, -1, 1);
			let tilt = 0;
			if (s.tilt !== null) {
				const dTilt = (s.tilt * Math.PI) / 180 - t.tilt;
				tilt = Math.abs(dTilt) < 0.004 ? 0 : clamp(dTilt * 20, -1, 1);
			}
			this._ctl({ lift, tilt });
			s.elapsed = (s.elapsed || 0) + dt;
			if ((lift === 0 && tilt === 0) || s.elapsed > 12 || (t.reliefActive && s.elapsed > 1)) {
				this._ctl({ lift: 0, tilt: 0, inching: 0, accelerator: 0 });
				this.step = null;
			}
		} else if (s.kind === 'path') {
			this._drivePath(s, dt);
		} else if (s.kind === 'turn') {
			const err = wrapAngle(s.yaw - t.yaw);
			s.elapsed = (s.elapsed || 0) + dt;
			if (Math.abs(err) < 0.12 || s.elapsed > 25) {
				this._ctl({ accelerator: 0, brake: 1, steer: 0, steerMode: 'absolute' });
				if (Math.abs(t.speed) < 0.05) this.step = null;
				return;
			}
			if (t.direction !== 'F') {
				if (Math.abs(t.speed) > 0.1) return this._ctl({ accelerator: 0, brake: 1 });
				this.sim.command('direction', { truck: t.id, direction: 'F' });
			}
			const want = Math.sign(err);
			const atLock = Math.abs(t.steerAngle) > t.spec.maxSteerAngle * 0.9 && Math.sign(t.steerAngle) === want;
			this._ctl({ steer: want, steerMode: 'absolute', accelerator: atLock && !this._blocked(1) ? 0.5 : 0, brake: atLock ? 0 : 1, inching: 0.3 });
		}
	}

	_drivePath(s, dt) {
		const t = this.truck;
		const pos = t.body.translation();
		const yaw = t.yaw;
		const dir = s.reverse ? -1 : 1;
		if (t.direction !== (s.reverse ? 'R' : 'F')) {
			if (Math.abs(t.speed) > 0.15) {
				this._ctl({ accelerator: 0, brake: 1 });
				return;
			}
			this.sim.command('direction', { truck: t.id, direction: s.reverse ? 'R' : 'F' });
		}
		const pts = s.points;
		// Project onto the path (monotonic segment index), then look ahead along it.
		const proj = project(pts, s.i, pos);
		s.i = proj.seg;
		const distEnd = proj.remaining;
		if (distEnd < (s.stopAtEnd ? 0.08 : 0.6) || (s.stopAtEnd && proj.seg === pts.length - 2 && proj.t >= 1 && passed(pts, pos, dir, yaw))) {
			if (s.stopAtEnd) this._ctl({ accelerator: 0, brake: 1, steer: 0, steerMode: 'absolute' });
			if (!s.stopAtEnd || Math.abs(t.speed) < 0.05) this.step = null;
			return;
		}
		const Ld = clamp(Math.abs(t.speed) * 1.0 + 0.8, 0.8, 2.6);
		const target = along(pts, proj.seg, proj.t, Ld);
		const dx = target[0] - pos.x;
		const dz = target[1] - pos.z;
		// Body frame: forward f = (cos yaw, -sin yaw); left = (-sin yaw... ) => left = (-f.z, f.x) rotated: left = (sin yaw?, ...)
		const fx = Math.cos(yaw);
		const fz = -Math.sin(yaw);
		const xLocal = dx * fx + dz * fz; // forward
		const yLeft = dx * fz - dz * fx; // left of the truck (Z is right)
		const d2 = Math.max(0.25, xLocal * xLocal + yLeft * yLeft);
		const kappa = (2 * yLeft) / d2;
		const L = t.spec.wheelbase;
		// Reversing a rear-steer truck is like driving a front-steer car forwards
		// (steered axle leading), and works out to the same law: d = atan(L * kappa).
		const steer = Math.atan(L * kappa) / t.spec.maxSteerAngle;
		this._ctl({ steer: clamp(steer, -1, 1), steerMode: 'absolute' });
		// Speed: slow for tight turns and at the end of the path.
		const turnSlow = 1 - 0.65 * Math.min(1, Math.abs(steer));
		const endSlow = s.stopAtEnd ? clamp(distEnd / 2.5, 0.12, 1) : 1;
		let vTarget = s.speed * Math.min(turnSlow, endSlow);
		// Give way: another truck close ahead in our direction of travel.
		if (this._blocked(dir)) vTarget = 0;
		const v = Math.abs(t.speed);
		const err = vTarget - v;
		if (vTarget === 0 || err < -0.25) this._ctl({ accelerator: 0, brake: clamp(-err * 0.8 + (vTarget === 0 ? 0.6 : 0), 0, 1), inching: 0 });
		else this._ctl({ accelerator: clamp(0.15 + err * 0.6, 0, 0.8), brake: 0, inching: v > vTarget ? 0.5 : 0 });
		// Stuck detection.
		const spin = Math.abs(t.body.angvel().y);
		if (v < 0.03 && spin < 0.04 && vTarget > 0.1) this.stuckTime += dt;
		else this.stuckTime = 0;
	}

	_blocked(dir) {
		const t = this.truck;
		const p = t.body.translation();
		const yaw = t.yaw;
		const fx = Math.cos(yaw) * dir;
		const fz = -Math.sin(yaw) * dir;
		this.blockedBy = null;
		for (const o of this.sim.trucks.values()) {
			if (o === t) continue;
			const q = o.body.translation();
			const dx = q.x - p.x;
			const dz = q.z - p.z;
			const ahead = dx * fx + dz * fz;
			const side = Math.abs(dx * fz - dz * fx);
			if (ahead > 0 && ahead < 3.8 && side < 1.5) {
				// Mutual standoff between two bots: the lower id has right of way.
				const other = this.sim.fleet && this.sim.fleet.pilotOf(o.id);
				if (other && other.blockedBy === t.id && t.id < o.id) continue;
				this.blockedBy = o.id;
				return true;
			}
		}
		for (const list of [this.sim.pedestrians, this.sim.people]) {
			for (const ped of list) {
				const dx = ped.x - p.x;
				const dz = ped.z - p.z;
				const ahead = dx * fx + dz * fz;
				if (ahead > 0 && ahead < 4 && Math.abs(dx * fz - dz * fx) < 1.5) {
					this.blockedBy = ped.id;
					return true;
				}
			}
		}
		return false;
	}
}

function densify(pts, step = 0.7) {
	const out = [pts[0]];
	for (let i = 1; i < pts.length; i++) {
		const a = pts[i - 1];
		const b = pts[i];
		const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
		for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
	}
	return out;
}

function project(pts, from, pos) {
	// Closest point on segments [from, from+6], returns segment, param and distance left.
	let best = { seg: from, t: 0, d: Infinity };
	const lastSeg = Math.max(0, pts.length - 2);
	for (let k = from; k <= Math.min(lastSeg, from + 6); k++) {
		const a = pts[k];
		const b = pts[k + 1] || pts[k];
		const ex = b[0] - a[0];
		const ez = b[1] - a[1];
		const l2 = ex * ex + ez * ez || 1e-9;
		const t = clamp(((pos.x - a[0]) * ex + (pos.z - a[1]) * ez) / l2, 0, 1);
		const d = Math.hypot(a[0] + ex * t - pos.x, a[1] + ez * t - pos.z);
		if (d < best.d - 1e-6 || (k > best.seg && d < best.d + 0.3)) best = { seg: k, t, d };
	}
	const a = pts[best.seg];
	const b = pts[best.seg + 1] || a;
	let rem = Math.hypot(b[0] - a[0], b[1] - a[1]) * (1 - best.t);
	for (let k = best.seg + 1; k < pts.length - 1; k++) rem += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
	// Distance to the actual end point, so short final approaches are measured from the truck.
	const end = pts[pts.length - 1];
	if (best.seg === lastSeg) rem = Math.hypot(end[0] - pos.x, end[1] - pos.z) * (best.t >= 1 ? 1 : 1);
	return { ...best, remaining: rem };
}

function along(pts, seg, t, dist) {
	let a = pts[seg];
	let b = pts[seg + 1] || a;
	let x = a[0] + (b[0] - a[0]) * t;
	let z = a[1] + (b[1] - a[1]) * t;
	let left = dist;
	for (let k = seg; k < pts.length - 1; k++) {
		a = k === seg ? [x, z] : pts[k];
		b = pts[k + 1];
		const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
		if (l >= left) return [a[0] + ((b[0] - a[0]) * left) / l, a[1] + ((b[1] - a[1]) * left) / l];
		left -= l;
	}
	// Past the end: extend along the last segment so the truck lines up.
	const p = pts[pts.length - 1];
	const q = pts[pts.length - 2] || p;
	const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
	return [p[0] + ((p[0] - q[0]) * left) / l, p[1] + ((p[1] - q[1]) * left) / l];
}

function passed(pts, pos, dir, yaw) {
	// True once the last waypoint is behind us along the direction of travel.
	const last = pts[pts.length - 1];
	const fx = Math.cos(yaw) * dir;
	const fz = -Math.sin(yaw) * dir;
	return (last[0] - pos.x) * fx + (last[1] - pos.z) * fz < 0;
}

export { wrapAngle };
