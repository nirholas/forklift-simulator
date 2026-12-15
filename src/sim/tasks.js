// A shift, broken into the jobs a real LPG truck operator does, in order.
// Each objective is checked against live sim state; nothing is scripted.

import { PALLET } from './specs.js';

// Walk-around points, in truck-local coordinates (see specs.js for the frame).
export const INSPECTION_POINTS = Object.freeze([
	{ id: 'tires', label: 'Tires and wheels: cuts, chunking, lug nuts', at: { x: 0.0, y: 0.3, z: -0.72 } },
	{ id: 'forks', label: 'Forks: cracks at the heel, bent tips, locking pins', at: { x: 1.0, y: 0.2, z: 0.0 } },
	{ id: 'chains', label: 'Lift chains, mast channels and rollers', at: { x: 0.55, y: 1.5, z: 0.0 } },
	{ id: 'hoses', label: 'Hydraulic hoses and cylinders: leaks, chafing', at: { x: 0.3, y: 0.9, z: 0.45 } },
	{ id: 'guard', label: 'Overhead guard and load backrest', at: { x: -0.5, y: 2.1, z: 0.55 } },
	{ id: 'plate', label: 'Data plate legible and matches the attachments', at: { x: -0.2, y: 1.2, z: -0.55 } },
	{ id: 'fluids', label: 'Engine oil, coolant and hydraulic fluid levels', at: { x: -1.1, y: 1.0, z: 0.55 } },
	{ id: 'lpg', label: 'LPG cylinder, bracket, hose and relief valve', at: { x: -1.5, y: 1.4, z: 0.6 } },
]);
export const OPERATIONAL_CHECKS = Object.freeze([
	{ id: 'horn', label: 'Horn' },
	{ id: 'lights', label: 'Lights and strobe' },
	{ id: 'service-brake', label: 'Service brake' },
	{ id: 'parking-brake', label: 'Parking brake holds' },
	{ id: 'steering', label: 'Steering lock to lock' },
	{ id: 'hydraulics', label: 'Lift, lower and tilt' },
]);

export class Tasks {
	constructor(sim) {
		this.sim = sim;
		this.inspected = new Set();
		this.operational = new Set();
		this.done = new Map(); // objective id -> time completed
		this.objectives = buildShift(sim);
	}

	inspectionDone() {
		return this.inspected.size >= INSPECTION_POINTS.length && this.operational.size >= OPERATIONAL_CHECKS.length;
	}

	markInspected(id) {
		if (this.inspected.has(id)) return false;
		this.inspected.add(id);
		this.sim.emit('inspected', { id });
		return true;
	}

	resetInspection() {
		this.inspected.clear();
		this.operational.clear();
		this._steerSides = null;
		this._lifted = false;
		this.done.delete('inspect');
	}

	addTagOutObjective() {
		if (this.objectives.some((o) => o.id === 'tagout')) return;
		const d = this.sim.defect;
		const i = this.objectives.findIndex((o) => o.id === 'inspect');
		this.objectives.splice(i + 1, 0, {
			id: 'tagout',
			title: `Tag out ${d.truck}`,
			vars: { truck: d.truck, defect: d.label },
			detail: `${d.label}. Don't operate it: climb down, key off, then tag it out at the step and take the spare truck.`,
			check: (s) => s.taggedOut.has(d.truck),
		});
	}

	check(dt) {
		void dt;
		const sim = this.sim;
		const t = sim.playerTruck;
		if (t && t.seated) {
			const c = t.controls;
			if (t.horn) this.operational.add('horn');
			const d = sim.defect;
			if (d && d.check === 'horn' && d.truck === t.id && t.controls.horn && !d.found) sim.discoverDefect();
			if (t.lights) this.operational.add('lights');
			if (c.brake > 0.6 && Math.abs(t.speed) > 0.3) this.operational.add('service-brake');
			if (t.parkingBrake && t.engine === 'running' && t.direction !== 'N' && c.accelerator > 0.3) this.operational.add('parking-brake');
			if (Math.abs(t.steerAngle) > t.spec.maxSteerAngle * 0.9) (this._steerSides ||= new Set()).add(Math.sign(t.steerAngle));
			if (this._steerSides && this._steerSides.size === 2) this.operational.add('steering');
			if (t.forkHeight > 0.5) this._lifted = true;
			if (this._lifted && Math.abs(t.tilt) > 0.05) this.operational.add('hydraulics');
		}
		for (const o of this.objectives) {
			if (this.done.has(o.id)) continue;
			if (o.check(sim)) {
				this.done.set(o.id, sim.time);
				sim.emit('objective', { id: o.id, title: o.title });
			}
		}
	}

	snapshot() {
		return {
			objectives: this.objectives.map((o) => ({
				id: o.id,
				title: o.title,
				detail: o.detail,
				// Ids filled into translated titles/details by the UI (src/i18n).
				...(o.vars ? { vars: o.vars } : {}),
				done: this.done.has(o.id),
				progress: o.progress ? o.progress(this.sim) : null,
			})),
			inspected: [...this.inspected],
			operational: [...this.operational],
			inspectionPoints: INSPECTION_POINTS.map((p) => ({ id: p.id, label: p.label, done: this.inspected.has(p.id) })),
			operationalChecks: OPERATIONAL_CHECKS.map((p) => ({ id: p.id, label: p.label, done: this.operational.has(p.id) })),
		};
	}
}

function palletsInBox(sim, minX, maxX, minZ, maxZ, minY = -1, maxY = 5) {
	const out = [];
	for (const p of sim.pallets.values()) {
		const t = p.body.translation();
		if (t.x >= minX && t.x <= maxX && t.z >= minZ && t.z <= maxZ && t.y >= minY && t.y <= maxY) out.push(p);
	}
	return out;
}

function settled(p) {
	const v = p.body.linvel();
	return Math.hypot(v.x, v.y, v.z) < 0.05 && !isCarried(p);
}
function isCarried(p) {
	for (const t of p.sim.trucks.values()) if (t.carried.has(p.id)) return true;
	return false;
}

function buildShift(sim) {
	const L = sim.layout;
	const tout = L.trailers.find((t) => t.id === 'T-OUT');
	const tin = L.trailers.find((t) => t.id === 'T-IN');
	const inLanes = L.lanes.filter((l) => l.dock === tin.dock);
	const half = 1.35;
	const inTrailer = (t) => (s) => palletsInBox(s, t.x - half, t.x + half, s.trailers.get(t.id).frontZ(), s.trailers.get(t.id).rearZ(), -0.5, 1).filter(settled);
	const trailerInitialIds = new Set(sim.layout.pallets.filter((p) => p.where.startsWith('T-IN')).map((p) => p.id));
	const emptySlotsIds = new Set(L.slots.filter((s) => s.bay <= 2 && s.level > 0).map((s) => s.id));
	void emptySlotsIds;

	return [
		{
			id: 'ppe',
			title: 'Gear up',
			detail: 'Hi-vis vest, hard hat and safety shoes are on. Grab gloves and safety glasses at the PPE station by the east door.',
			check: (s) => s.operator.ppe.gloves && s.operator.ppe.glasses,
		},
		{
			id: 'inspect',
			title: 'Pre-shift inspection',
			detail: 'Walk around truck FL-1 and check every point, then do the operational checks from the seat (horn, lights, brakes, steering, hydraulics).',
			check: (s) => s.tasks.inspectionDone(),
			progress: (s) => `${s.tasks.inspected.size + s.tasks.operational.size}/14`,
		},
		{
			id: 'lpg',
			title: 'Change the LPG cylinder',
			detail: 'The fuel gauge is near empty. Close the valve, run the engine until it stalls, swap the cylinder at the cage, seat the locating pin, connect, open, leak-check.',
			check: (s) => {
				const t = s.playerTruck;
				return s.lpg.fuelFraction(t) > 0.9 && s.lpg.supplyFor(t).ok && t.engine === 'running';
			},
		},
		{
			id: 'dock-prep',
			title: `Secure the inbound trailer at ${tin.dock}`,
			vars: { dock: tin.dock },
			detail: 'At the dock control panel: engage the trailer restraint (light goes green), open the door, deploy the leveler lip.',
			check: (s) => {
				const d = s.docks.get(tin.dock);
				return d.restraint && d.doorOpen && d.leveler;
			},
		},
		{
			id: 'unload',
			title: 'Unload the inbound trailer',
			vars: { dock: tin.dock, trailer: tin.id },
			detail: `Move all 10 pallets from ${tin.id} to the ${tin.dock} staging lanes.`,
			check: (s) => {
				let n = 0;
				for (const lane of inLanes) n += palletsInBox(s, lane.x - 0.9, lane.x + 0.9, lane.zMin - 1, lane.zMax + 1, -0.1, 0.4).filter((p) => trailerInitialIds.has(p.id) && settled(p)).length;
				return n >= 10;
			},
			progress: (s) => {
				let n = 0;
				for (const lane of inLanes) n += palletsInBox(s, lane.x - 0.9, lane.x + 0.9, lane.zMin - 1, lane.zMax + 1, -0.1, 0.4).filter((p) => trailerInitialIds.has(p.id)).length;
				return `${n}/10`;
			},
		},
		{
			id: 'putaway',
			title: 'Put away 4 pallets',
			detail: 'Store inbound pallets in the empty rack bays 1–2 (any row). Use level 1 or 2 beams.',
			check: (s) => countPutaway(s, trailerInitialIds) >= 4,
			progress: (s) => `${countPutaway(s, trailerInitialIds)}/4`,
		},
		{
			id: 'load',
			title: 'Load the outbound trailer',
			vars: { dock: tout.dock, trailer: tout.id },
			detail: `Secure ${tout.dock}, then load all 6 staged pallets into ${tout.id}, nose first.`,
			check: (s) => inTrailer(tout)(s).length >= 6,
			progress: (s) => `${inTrailer(tout)(s).length}/6`,
		},
		{
			id: 'park',
			title: 'Park and shut down',
			detail: 'Park in a marked bay. Forks flat on the floor, neutral, parking brake on, key off, then step off.',
			check: (s) => {
				const t = s.playerTruck;
				const p = t.body.translation();
				const inBay = L.parking.some((b) => Math.hypot(p.x - b.position[0], p.z - b.position[2]) < 1.8);
				// Only counts once the shift's work is done and the truck has actually worked.
				const others = s.tasks.objectives.filter((o) => o.id !== 'park');
				if (t.odometer < 30 || !others.every((o) => s.tasks.done.has(o.id))) return false;
				return inBay && t.forkHeight < t.minForkHeight + 0.03 && t.direction === 'N' && t.parkingBrake && t.key === 'off' && s.operator.state === 'foot';
			},
		},
	];
}

function countPutaway(sim, ids) {
	let n = 0;
	const L = sim.layout;
	for (const p of sim.pallets.values()) {
		if (!ids.has(p.id) || !settled(p)) continue;
		const t = p.body.translation();
		if (t.y < 1.5) continue;
		if (t.x < L.rackX0 || t.x > L.rackX0 + 2 * 2.7432 + 0.05) continue;
		if (L.rows.some((r) => t.z > r.zMin - 0.2 && t.z < r.zMax + 0.2)) n++;
	}
	return n;
}

export { PALLET };
