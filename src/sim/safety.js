// Safety rules, scored the way an OSHA 29 CFR 1910.178(l) practical
// evaluation would note them. Each rule has a code, a plain-language label,
// a point deduction and the regulation or standard it comes from.

import { DEG, dist2d } from './math.js';
import { deratedCapacityKg } from './specs.js';

export const RULES = Object.freeze({
	DEFECTIVE_TRUCK_OPERATED: { label: 'Operated a truck with a known defect instead of tagging it out', points: 15, ref: '1910.178(p)(1)' },
	NO_INSPECTION: { label: 'Operated the truck before the pre-shift inspection', points: 10, ref: '1910.178(q)(7)' },
	NO_SEATBELT_TRAVEL: { label: 'Travelled without the seatbelt fastened', points: 10, ref: 'ANSI B56.1 / manufacturer manual' },
	SPEEDING: { label: 'Exceeded the posted speed limit', points: 5, ref: '1910.178(n)(8)' },
	NO_HORN: { label: 'Did not sound the horn at an intersection or doorway', points: 4, ref: '1910.178(n)(4)' },
	RAISED_LOAD_TRAVEL: { label: 'Travelled with the forks or load raised', points: 6, ref: '1910.178(n)(8), (o)(1)' },
	NOT_TILTED_BACK: { label: 'Travelled loaded without tilting the mast back', points: 3, ref: 'ANSI B56.1 5.3' },
	TURN_RAISED_LOAD: { label: 'Turned with a raised load', points: 8, ref: '1910.178(n)(15)' },
	TILT_FWD_RAISED: { label: 'Tilted forward with the load raised high', points: 8, ref: '1910.178(o)(5)' },
	OVERLOAD: { label: 'Lifted more than the derated capacity on the data plate', points: 15, ref: '1910.178(o)(2)' },
	DIRECTION_CHANGE_AT_SPEED: { label: 'Changed direction while moving', points: 4, ref: 'Manufacturer manual' },
	FORKS_DRAGGING: { label: 'Dragged the forks on the floor', points: 3, ref: 'Manufacturer manual' },
	COLLISION_RACK: { label: 'Struck the racking', points: 10, ref: '1910.176(b) / ANSI MH16.1' },
	COLLISION_WALL: { label: 'Struck the building, a door or a trailer', points: 8, ref: '1910.178(n)(6)' },
	COLLISION_TRUCK: { label: 'Collided with another truck', points: 10, ref: '1910.178(n)(1)' },
	PEDESTRIAN_PROXIMITY: { label: 'Drove too close to a pedestrian', points: 10, ref: '1910.178(m)(1)' },
	PERSON_UNDER_FORKS: { label: 'Let a person stand or pass under the raised forks or load', points: 15, ref: '1910.178(m)(2)' },
	DROPPED_LOAD: { label: 'Dropped or spilled a load', points: 12, ref: '1910.178(o)(1)' },
	TIPOVER: { label: 'Tipped the truck over', points: 60, ref: '1910.178(l)(3)(i)(K)' },
	TIPOVER_NO_BELT: { label: 'Tip-over without the seatbelt: likely fatal', points: 40, ref: 'NIOSH Alert 2001-109' },
	DISMOUNT_RUNNING: { label: 'Left the truck running and unattended', points: 8, ref: '1910.178(m)(5)(i)-(ii)' },
	DISMOUNT_FORKS_RAISED: { label: 'Left the truck with the forks raised', points: 6, ref: '1910.178(m)(5)(i)' },
	DISMOUNT_NO_BRAKE: { label: 'Left the truck without setting the parking brake', points: 6, ref: '1910.178(m)(5)(i)' },
	DISMOUNT_IN_GEAR: { label: 'Left the truck with the direction lever in gear', points: 5, ref: '1910.178(m)(5)(i)' },
	DISMOUNT_MOVING: { label: 'Got off a moving truck', points: 15, ref: 'Manufacturer manual' },
	TRAILER_NOT_RESTRAINED: { label: 'Entered a trailer that was not restrained or chocked', points: 12, ref: '1910.178(k)(1), (m)(7)' },
	LEVELER_NOT_DEPLOYED: { label: 'Crossed into a trailer without the dock leveler deployed', points: 8, ref: '1910.178(m)(7)' },
	TRAILER_DOOR_CLOSED_HIT: { label: 'Drove into a closed dock door', points: 8, ref: '1910.178(n)(6)' },
	PPE_GLOVES: { label: 'Handled an LPG cylinder or coupler without gloves', points: 4, ref: 'NFPA 58 / PERC' },
	PPE_EYES: { label: 'Changed an LPG cylinder without eye/face protection', points: 4, ref: 'NFPA 58 / PERC' },
	LPG_DISCONNECT_UNDER_PRESSURE: { label: 'Disconnected the fuel hose with the cylinder valve open', points: 10, ref: 'NFPA 58 11.13' },
	LPG_ENGINE_RUNNING: { label: 'Worked on the fuel connection with the engine running', points: 10, ref: '1910.178(f)(1)' },
	LPG_MOVED_VALVE_OPEN: { label: 'Moved a cylinder with its valve open', points: 6, ref: 'NFPA 58' },
	LPG_VALVE_OPEN_DISCONNECTED: { label: 'Opened the cylinder valve with no hose connected', points: 4, ref: 'NFPA 58' },
	LPG_PIN_NOT_ALIGNED: { label: 'Ran with the cylinder off its locating pin', points: 6, ref: 'NFPA 58 11.13.3' },
	LPG_STRAP_OPEN: { label: 'Drove with the cylinder strap unlatched', points: 8, ref: 'NFPA 58 11.13.3' },
	LPG_NO_LEAK_CHECK: { label: 'Started up without checking the connection for leaks', points: 3, ref: 'PERC' },
	LPG_STORED_VALVE_OPEN: { label: 'Stored a cylinder with the valve open', points: 4, ref: 'NFPA 58 8.3' },
	LPG_PARTIAL_IN_FULL: { label: 'Returned a partly used cylinder to the FULL rack', points: 2, ref: 'Site rule' },
	PASSENGER: { label: 'Carried a passenger', points: 15, ref: '1910.178(m)(3)' },
});

/** Is a person inside the footprint of the forks (mast face to fork tips, plus a margin)? */
function underForks(truck, pos, tip, p) {
	const fx = tip.x - pos.x;
	const fz = tip.z - pos.z;
	const len = Math.hypot(fx, fz) || 1;
	const ux = fx / len;
	const uz = fz / len;
	const rx = p.x - pos.x;
	const rz = p.z - pos.z;
	const along = rx * ux + rz * uz;
	const across = Math.abs(rx * uz - rz * ux);
	return along > len - truck.spec.forkLength - 0.2 && along < len + 0.4 && across < 0.75;
}

const COOLDOWN = 6; // seconds before the same rule can be flagged again

export class Safety {
	constructor(sim) {
		this.sim = sim;
		this.violations = [];
		this.lastFlag = new Map();
		this.lastHorn = -1e9;
		this.hornZoneState = new Map();
		this.inTrailer = new Map();
		this.inspectionNeeded = true;
	}

	flag(code, data = {}) {
		const rule = RULES[code];
		if (!rule) return;
		const now = this.sim.time;
		const last = this.lastFlag.get(code) ?? -1e9;
		if (now - last < COOLDOWN) return;
		this.lastFlag.set(code, now);
		const v = { code, label: rule.label, points: rule.points, ref: rule.ref, t: Math.round(now * 10) / 10, ...data };
		this.violations.push(v);
		this.sim.emit('violation', v);
	}

	get score() {
		const lost = this.violations.reduce((a, v) => a + v.points, 0);
		return Math.max(0, 100 - lost);
	}

	/** Continuous checks, once per step for the operator's truck. */
	check() {
		const sim = this.sim;
		const truck = sim.playerTruck;
		if (!truck) return;
		const speed = Math.abs(truck.speed);
		const moving = speed > 0.35;
		const pos = truck.body.translation();
		const L = sim.layout;

		if (truck.horn) this.lastHorn = sim.time;

		if (truck.seated && moving) {
			const d = sim.defect;
			if (d && d.found && d.truck === truck.id) this.flag('DEFECTIVE_TRUCK_OPERATED', { defect: d.id });
			if (!truck.seatbelt) this.flag('NO_SEATBELT_TRAVEL');
			if (this.inspectionNeeded && sim.tasks && !sim.tasks.inspectionDone() && truck.odometer > 3) {
				this.flag('NO_INSPECTION');
				this.inspectionNeeded = false;
			}
			// Posted limits.
			let limit = 12;
			for (const z of L.speedZones) {
				if (pos.x >= z.min[0] && pos.x <= z.max[0] && pos.z >= z.min[1] && pos.z <= z.max[1]) limit = Math.min(limit, z.limitKmh);
			}
			if (speed * 3.6 > limit + 1) this.flag('SPEEDING', { kmh: Math.round(speed * 36) / 10, limit });
			// Raised forks or load in travel (allow short positioning moves near racks).
			const loaded = truck.loadKg > 30;
			if (truck.forkHeight > 0.32 && speed > 0.7) this.flag('RAISED_LOAD_TRAVEL', { height: Math.round(truck.forkHeight * 100) / 100 });
			if (loaded && speed > 1.0 && truck.tilt < 1 * DEG) this.flag('NOT_TILTED_BACK');
			if (loaded && truck.forkHeight > 1.0 && Math.abs(truck.steerAngle) > 25 * DEG && speed > 0.5) this.flag('TURN_RAISED_LOAD');
			if (truck.forkHeight <= truck.minForkHeight + 0.005 && speed > 1.2) this.flag('FORKS_DRAGGING');
			const m = sim.lpg.mountOf(truck);
			if (m && m.cylinderId && !m.strap) this.flag('LPG_STRAP_OPEN');
		}
		if (truck.loadKg > 30 && truck.forkHeight > 1.5 && truck.tilt < -1 * DEG && truck.controls.tilt < 0 && !this._overRack(truck)) {
			this.flag('TILT_FWD_RAISED');
		}
		const cap = Math.round(deratedCapacityKg(truck.spec, truck.forkHeight, truck.loadCentre || truck.spec.loadCentre));
		if (truck.loadKg > cap * 1.05 && truck.forkHeight > truck.minForkHeight + 0.05) this.flag('OVERLOAD', { loadKg: Math.round(truck.loadKg), capacityKg: cap });

		// Horn at intersections: must have sounded within 4 s before entering a zone.
		for (const hz of L.hornZones) {
			const inside = dist2d(pos.x, pos.z, hz.center[0], hz.center[1]) < hz.radius;
			const was = this.hornZoneState.get(hz.id) || false;
			if (inside && !was && moving && truck.seated && sim.time - this.lastHorn > 4) this.flag('NO_HORN', { zone: hz.id });
			this.hornZoneState.set(hz.id, inside);
		}

		// Trailer entry checks, per trailer.
		for (const t of sim.trailers.values()) {
			const inside = pos.z < t.rearZ() + 0.4 && pos.z > t.frontZ() && Math.abs(pos.x - t.def.x) < 1.6;
			const was = this.inTrailer.get(t.def.id) || false;
			if (inside && !was) {
				const dock = sim.docks.get(t.def.dock);
				if (!dock.restraint) this.flag('TRAILER_NOT_RESTRAINED', { trailer: t.def.id });
				if (!dock.leveler) this.flag('LEVELER_NOT_DEPLOYED', { trailer: t.def.id });
				sim.onTrailerEntry(t, dock);
			}
			this.inTrailer.set(t.def.id, inside);
		}

		// Pedestrians.
		for (const ped of sim.pedestrians) {
			const d = dist2d(pos.x, pos.z, ped.x, ped.z);
			if (d < 1.6 && moving) this.flag('PEDESTRIAN_PROXIMITY', { distance: Math.round(d * 10) / 10 });
		}

		// Warehouse workers (people.js). The same proximity rule, plus nobody
		// may stand or pass under the elevated forks, loaded or empty.
		if (sim.people.length) {
			const raised = truck.forkHeight > truck.minForkHeight + 0.5;
			const tip = raised ? truck.forkTipWorld() : null;
			for (const p of sim.people) {
				const d = dist2d(pos.x, pos.z, p.x, p.z);
				if (d < 1.6 && moving) this.flag('PEDESTRIAN_PROXIMITY', { distance: Math.round(d * 10) / 10, person: p.id });
				if (raised && underForks(truck, pos, tip, p)) this.flag('PERSON_UNDER_FORKS', { person: p.id, height: Math.round(truck.forkHeight * 100) / 100 });
			}
		}

		// Running and unattended: operator is more than 25 ft away or out of the seat with the engine on.
		const op = sim.operator;
		if (op.state === 'foot' && truck.engine === 'running') {
			const d = dist2d(op.position.x, op.position.z, pos.x, pos.z);
			if (d > 7.6) this.flag('DISMOUNT_RUNNING', { distance: Math.round(d) });
		}
	}

	_overRack(truck) {
		const tip = truck.forkTipWorld();
		for (const r of this.sim.layout.rows) {
			if (tip.z > r.zMin - 0.2 && tip.z < r.zMax + 0.2 && tip.x > this.sim.layout.rackX0 && tip.x < this.sim.layout.rackX1) return true;
		}
		return false;
	}

	/** Called when the operator steps off a truck. */
	onDismount(truck) {
		if (Math.abs(truck.speed) > 0.3) this.flag('DISMOUNT_MOVING');
		if (truck.forkHeight > truck.minForkHeight + 0.08) this.flag('DISMOUNT_FORKS_RAISED');
		if (!truck.parkingBrake) this.flag('DISMOUNT_NO_BRAKE');
		if (truck.direction !== 'N') this.flag('DISMOUNT_IN_GEAR');
	}

	onEngineStart(truck) {
		const m = this.sim.lpg.mountOf(truck);
		if (!m) return;
		if (!m.pinAligned) this.flag('LPG_PIN_NOT_ALIGNED');
		if (!m.leakChecked) this.flag('LPG_NO_LEAK_CHECK');
	}

	onCollision(truck, otherTag, force) {
		if (!truck.seated && !truck.autonomous) return;
		if (truck.autonomous) return;
		if (otherTag.startsWith('rack')) this.flag('COLLISION_RACK', { force: Math.round(force) });
		else if (otherTag === 'door') this.flag('TRAILER_DOOR_CLOSED_HIT');
		else if (otherTag === 'wall' || otherTag === 'office' || otherTag.startsWith('trailer') || otherTag === 'cage') this.flag('COLLISION_WALL', { what: otherTag });
		else if (['counterweight', 'frame', 'guard', 'mast', 'carriage', 'backrest', 'fork'].includes(otherTag)) this.flag('COLLISION_TRUCK');
	}

	snapshot() {
		return { score: this.score, violations: this.violations.slice(-50), total: this.violations.length };
	}
}
