// The simulation: one Rapier world holding the building, docks, trailers,
// pallets, trucks and the operator. Runs at a fixed 120 Hz step, identically
// in the browser and in Node, so the MCP server, the replay verifier and the
// game all share one source of truth.

import { loadRapier } from './rapier.js';
import { buildLayout, DOCK_HEIGHT, LOAD_TYPES, staticBoxes, TRAILER, trailerBoxes } from './layout.js';
import { trailerAxleLoads } from './axles.js';
import { LPG_PNEUMATIC_25, PALLET } from './specs.js';
import { Forklift, GROUP, groups } from './forklift.js';
import { Operator } from './operator.js';
import { LpgSystem } from './lpg.js';
import { Safety } from './safety.js';
import { INSPECTION_POINTS, Tasks } from './tasks.js';
import { DEFECTS, seedDefect } from './defects.js';
import { makePeople, peopleCount, peopleSnapshot, stepPeople } from './people.js';
import { dist2d, quatFromYaw, rotate } from './math.js';

export const DT = 1 / 120;
const DROP_BLAME_SECONDS = 8;

const DEFAULT_SETTINGS = Object.freeze({
	steerAutoCenter: true,
	speedLimiter: 1,
	fuelBurnScale: 1,
	startFuel: 0.035,
	pedestrians: true,
	people: 0, // warehouse workers on seeded routes (people.js), 0..8; 0 keeps old records exact
	defects: false, // seed a hidden defect on FL-1 for the inspection to find
	forceDefect: null, // a DEFECTS id, for tests and scenarios
});

export class Sim {
	static async create(opts = {}) {
		const R = await loadRapier();
		return new Sim(R, opts);
	}

	constructor(R, { seed = 1, settings = {}, truckSpec = LPG_PNEUMATIC_25 } = {}) {
		this.R = R;
		this.seed = seed;
		this.settings = { ...DEFAULT_SETTINGS, ...settings };
		this.world = new R.World({ x: 0, y: -9.81, z: 0 });
		this.world.timestep = DT;
		this.world.integrationParameters.numSolverIterations = 8;
		this.eventQueue = new R.EventQueue(true);
		this.tick = 0;
		this.time = 0;
		this.events = [];
		this.messageCooldown = new Map();
		this.colliderTags = new Map();
		this.layout = buildLayout({ seed });

		this._buildStatic();
		this._buildDocks();
		this._buildTrailers();
		this._buildPallets();

		this.trucks = new Map();
		this.lpg = new LpgSystem(this);
		this.safety = new Safety(this);
		const p1 = this.layout.parking[0];
		const truck = this.addTruck({ id: 'FL-1', spec: truckSpec, position: p1.position, yaw: p1.yaw });
		this.playerTruckId = truck.id;
		this.lpg.mountInitial(truck, this.settings.startFuel);
		this.lpg.stockCage(3, 2);

		this.operator = new Operator(this, { position: [37.2, 0, 14.2], yaw: Math.PI * 0.85 });
		this.tasks = new Tasks(this);
		this.taggedOut = new Set();
		this.defect = null;
		const defectId = this.settings.forceDefect || (this.settings.defects ? seedDefect(seed) : null);
		if (defectId && DEFECTS[defectId]) this.defect = { id: defectId, ...DEFECTS[defectId], truck: truck.id, found: false };
		this.pedestrians = this.settings.pedestrians ? makePedestrians(this.layout) : [];
		this.people = makePeople(this.layout, seed, peopleCount(this.settings.people));
		this.fleet = null;
		this.pilots = []; // extra autopilots (MCP high-level tools, scripts)
		this.recorder = null;
		this.world.step(this.eventQueue); // settle contact graph
	}

	// ---- construction -------------------------------------------------------

	tagCollider(collider, tag, extra = {}) {
		this.colliderTags.set(collider.handle, { tag, ...extra });
	}
	tagOf(handle) {
		return this.colliderTags.get(handle) || { tag: 'unknown' };
	}

	_buildStatic() {
		const R = this.R;
		const body = this.world.createRigidBody(R.RigidBodyDesc.fixed());
		this.staticBody = body;
		for (const b of staticBoxes(this.layout)) {
			const d = R.ColliderDesc.cuboid(...b.half)
				.setTranslation(...b.center)
				.setFriction(b.tag === 'floor' || b.tag === 'apron' || b.tag === 'court' ? 0.9 : 0.5)
				.setCollisionGroups(groups(GROUP.STATIC, 0xffff));
			const c = this.world.createCollider(d, body);
			this.tagCollider(c, b.tag);
		}
	}

	_buildDocks() {
		const R = this.R;
		this.docks = new Map();
		const L = this.layout;
		for (const d of L.docks) {
			const door = this.world.createCollider(
				R.ColliderDesc.cuboid(d.doorWidth / 2, d.doorHeight / 2, 0.04)
					.setTranslation(d.x, d.doorHeight / 2, L.building.minZ - 0.15)
					.setCollisionGroups(groups(GROUP.STATIC, 0xffff)),
				this.staticBody,
			);
			this.tagCollider(door, 'door', { dock: d.id });
			const hasTrailer = L.trailers.some((t) => t.dock === d.id);
			this.docks.set(d.id, {
				id: d.id,
				def: d,
				doorOpen: false,
				doorTravel: 0, // 0 closed .. 1 open, animated
				restraint: false,
				leveler: false,
				hasTrailer,
				doorCollider: door,
				levelerCollider: null,
			});
		}
	}

	_buildTrailers() {
		const R = this.R;
		this.trailers = new Map();
		for (const def of this.layout.trailers) {
			const body = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0, 0));
			for (const b of trailerBoxes(def)) {
				const c = this.world.createCollider(
					R.ColliderDesc.cuboid(...b.half)
						.setTranslation(...b.center)
						.setFriction(b.tag === 'trailer-floor' ? 0.85 : 0.4)
						.setCollisionGroups(groups(GROUP.TRAILER, 0xffff)),
					body,
				);
				this.tagCollider(c, b.tag, { trailer: def.id });
			}
			const t = {
				def,
				body,
				creep: 0, // metres the trailer has crept away from the dock
				rearZ() {
					return def.rearZ - this.creep;
				},
				frontZ() {
					return def.frontZ - this.creep;
				},
			};
			this.trailers.set(def.id, t);
		}
	}

	_buildPallets() {
		this.pallets = new Map();
		for (const p of this.layout.pallets) this.addPallet(p);
	}

	addPallet({ id, position, yaw = 0, load }) {
		const R = this.R;
		const P = PALLET;
		const body = this.world.createRigidBody(
			R.RigidBodyDesc.dynamic()
				.setTranslation(position[0], position[1] + 0.002, position[2])
				.setRotation(quatFromYaw(yaw))
				.setLinearDamping(0.05)
				.setAngularDamping(0.2)
				.setCanSleep(true),
		);
		const g = groups(GROUP.PALLET, GROUP.STATIC | GROUP.TRAILER | GROUP.PALLET | GROUP.TRUCK);
		const mk = (hx, hy, hz, x, y, z, mass, friction = 0.55) =>
			this.world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setMass(mass).setFriction(friction).setCollisionGroups(g), body);
		const deck = P.deckThickness;
		const stringerH = P.height - 2 * deck;
		const top = mk(P.length / 2, deck / 2, P.width / 2, 0, P.height - deck / 2, 0, P.massKg * 0.45);
		for (const z of [-P.width / 2 + P.stringerWidth / 2, 0, P.width / 2 - P.stringerWidth / 2]) {
			mk(P.length / 2, stringerH / 2, P.stringerWidth / 2, 0, deck + stringerH / 2, z, P.massKg * 0.12);
		}
		// Bottom deck boards run across the stringers at the ends and middle.
		for (const x of [-P.length / 2 + 0.06, 0, P.length / 2 - 0.06]) mk(0.05, deck / 2, P.width / 2, x, deck / 2, 0, P.massKg * 0.06);
		const loadH = load && load.massKg > 0 ? load.height : 0;
		if (loadH > 0) mk(P.length * 0.48, loadH / 2, P.width * 0.48, 0, P.height + loadH / 2, 0, load.massKg, 0.6);
		this.tagCollider(top, 'pallet', { pallet: id });
		const pal = {
			id,
			sim: this,
			body,
			collider: top,
			load: load || { type: 'empty', massKg: 0, height: 0 },
			massKg: P.massKg + (load ? load.massKg : 0),
			half: { x: P.length / 2, y: (P.height + loadH) / 2, z: P.width / 2 },
			falling: false,
			dropped: false,
		};
		body.userData = { kind: 'pallet', id };
		this.pallets.set(id, pal);
		return pal;
	}

	addTruck({ id, spec = LPG_PNEUMATIC_25, position, yaw = 0, autonomous = false }) {
		const t = new Forklift(this, spec, { id, position, yaw, autonomous });
		this.trucks.set(id, t);
		if (autonomous) {
			if (spec.fuel === 'lpg' && this.lpg && !this.lpg.mountOf(t)) this.lpg.mountInitial(t, 1);
			t.key = 'on';
			t.engine = 'running';
			t.rpm = spec.idleRpm;
			t.parkingBrake = false;
		}
		return t;
	}

	/**
	 * Free-drive setup: PPE on, inspection and paperwork skipped. Recorded, so
	 * replays reproduce it.
	 */
	applyFreeMode() {
		Object.assign(this.operator.ppe, { gloves: true, glasses: true });
		for (const id of ['ppe', 'inspect']) this.tasks.done.set(id, 0);
		this.safety.inspectionNeeded = false;
		this.setup = [...(this.setup || []), 'free'];
		if (this.recorder) this.recorder.setup = this.setup;
	}

	discoverDefect() {
		if (!this.defect || this.defect.found) return;
		this.defect.found = true;
		this.emit('defect-found', { truck: this.defect.truck, label: this.defect.label });
		this.tasks.addTagOutObjective();
	}

	/** Take a truck out of service; the operator switches to the spare in bay P2. */
	tagOut(truckId) {
		const t = this.trucks.get(truckId);
		if (!t) return { ok: false, message: 'No such truck.' };
		if (this.operator.truck === t) return { ok: false, message: 'Climb down first.' };
		if (t.engine === 'running') return { ok: false, message: 'Shut the engine off before tagging the truck out.' };
		this.taggedOut.add(truckId);
		let spare = this.trucks.get('FL-2');
		if (!spare) {
			const p2 = this.layout.parking[1];
			spare = this.addTruck({ id: 'FL-2', spec: t.spec, position: p2.position, yaw: p2.yaw });
			this.lpg.mountInitial(spare, 1);
		}
		if (this.playerTruckId === truckId) {
			this.playerTruckId = spare.id;
			this.tasks.resetInspection();
			this.safety.inspectionNeeded = true;
		}
		this.emit('tagged-out', { truck: truckId, spare: spare.id });
		return { ok: true, message: `${truckId} tagged out and reported. The spare, ${spare.id}, is in bay P2: inspect it before use.` };
	}

	get playerTruck() {
		return this.trucks.get(this.playerTruckId);
	}

	// ---- events -------------------------------------------------------------

	emit(type, data = {}) {
		this.events.push({ type, t: this.time, ...data });
		if (this.events.length > 500) this.events.splice(0, this.events.length - 500);
	}
	emitOnce(owner, key, message, cooldown = 5) {
		const k = `${owner.id || 'sim'}:${key}`;
		const last = this.messageCooldown.get(k) ?? -1e9;
		if (this.time - last < cooldown) return;
		this.messageCooldown.set(k, this.time);
		this.emit('message', { key, message });
	}
	drainEvents() {
		const e = this.events;
		this.events = [];
		return e;
	}

	// ---- input --------------------------------------------------------------

	/** Continuous controls for a truck (partial update). */
	setControls(truckId, partial) {
		const t = this.trucks.get(truckId || this.playerTruckId);
		if (!t) return;
		Object.assign(t.controls, partial);
		if (this.recorder) this.recorder.controls(this.tick, t.id, partial);
	}

	setWalk(input) {
		Object.assign(this.operator.input, input);
		if (this.recorder) this.recorder.walk(this.tick, input);
	}

	setLook(yaw, pitch) {
		this.operator.yaw = yaw;
		this.operator.pitch = pitch;
	}

	/**
	 * Discrete commands. Every UI key, MCP tool and replay goes through here.
	 * Returns { ok, message }.
	 */
	command(name, args = {}) {
		if (this.recorder) this.recorder.command(this.tick, name, args);
		const op = this.operator;
		const truck = args.truck ? this.trucks.get(args.truck) : op.truck || this.playerTruck;
		const res = (ok, message) => {
			if (message) this.emit('message', { key: name, message, ok });
			return { ok, message };
		};
		switch (name) {
			case 'key': {
				if (!truck) return res(false, 'No truck.');
				if (op.truck !== truck && !truck.autonomous) return res(false, 'Sit in the truck to use the key.');
				truck.setKey(args.position);
				return res(true);
			}
			case 'direction':
				if (!truck || (!truck.seated && !truck.autonomous)) return res(false, 'Sit in the truck first.');
				truck.setDirection(args.direction);
				return res(true);
			case 'parking-brake':
				if (!truck || (!truck.seated && !truck.autonomous)) return res(false, 'Sit in the truck first.');
				truck.toggleParkingBrake(args.on);
				return res(true);
			case 'seatbelt':
				if (!truck || !truck.seated) return res(false, 'Sit in the truck first.');
				truck.toggleSeatbelt(args.on);
				return res(true);
			case 'lights':
				if (!truck) return res(false, 'No truck.');
				truck.toggleLights(args.on);
				return res(true);
			case 'mount': {
				const t = this.trucks.get(args.truck || this.playerTruckId);
				const r = op.mount(t);
				return res(r.ok, r.message);
			}
			case 'dismount': {
				const r = op.dismount();
				return res(r.ok, r.message);
			}
			case 'interact': {
				const list = this.interactables();
				const it = list.find((i) => i.id === args.id) || (args.id ? null : list[0]);
				if (!it) return res(false, args.id ? `Not in reach: ${args.id}` : 'Nothing to interact with here.');
				const r = it.run();
				return res(r.ok, r.message);
			}
			default:
				return res(false, `Unknown command: ${name}`);
		}
	}

	// ---- interactions -------------------------------------------------------

	/** Everything the operator can reach right now, nearest first. */
	interactables() {
		const op = this.operator;
		const out = [];
		if (op.state !== 'foot') return out;
		const P = op.position;
		const near = (x, z, r) => dist2d(x, z, P.x, P.z) <= r;
		const add = (id, label, at, run, group) => out.push({ id, label, at, run, group, d: dist2d(at.x, at.z, P.x, P.z) });

		for (const t of this.trucks.values()) {
			if (t.autonomous) continue;
			const e = t.entryPointWorld();
			if (near(e.x, e.z, 1.5) && !this.taggedOut.has(t.id)) add(`mount:${t.id}`, `Climb onto ${t.id}`, e, () => op.mount(t), 'truck');
			if (near(e.x, e.z, 1.8) && this.defect && this.defect.found && this.defect.truck === t.id && !this.taggedOut.has(t.id)) {
				add(`tagout:${t.id}`, `Tag ${t.id} out of service and report the defect`, e, () => this.tagOut(t.id), 'truck');
			}
			if (t.id === this.playerTruckId) {
				const inspecting = !this.tasks.done.has('inspect');
				for (const ip of inspecting ? INSPECTION_POINTS : []) {
					const w = t.toWorld(ip.at);
					if (near(w.x, w.z, 1.25) && !this.tasks.inspected.has(ip.id)) {
						add(
							`inspect:${ip.id}`,
							`Inspect: ${ip.label}`,
							w,
							() => {
								this.tasks.markInspected(ip.id);
								const d = this.defect;
								if (d && d.truck === t.id && d.point === ip.id) {
									this.discoverDefect();
									return { ok: true, message: `DEFECT: ${d.label}. Do not operate this truck: tag it out of service (1910.178(p)(1)).` };
								}
								return { ok: true, message: `Checked: ${ip.label}. OK.` };
							},
							'inspect',
						);
					}
				}
			}
			// LPG cylinder on the back of the truck.
			if (t.spec.fuel === 'lpg') {
				const w = t.lpgMountWorld();
				if (near(w.x, w.z, 1.6)) {
					const m = this.lpg.mountOf(t) || {};
					const c = this.lpg.cylinderOn(t);
					const L = this.lpg;
					if (c) {
						if (c.valveOpen) add('lpg:close-valve', 'Close cylinder valve (clockwise)', w, () => L.closeValve(t), 'lpg');
						else add('lpg:open-valve', 'Open cylinder valve slowly', w, () => L.openValve(t), 'lpg');
						if (m.coupler) add('lpg:disconnect', 'Disconnect fuel hose coupler', w, () => L.disconnectCoupler(t), 'lpg');
						else add('lpg:connect', 'Connect fuel hose coupler (hand-tight)', w, () => L.connectCoupler(t), 'lpg');
						if (!m.pinAligned) add('lpg:align-pin', 'Rotate cylinder onto the locating pin', w, () => L.alignPin(t), 'lpg');
						if (m.strap) add('lpg:unlatch', 'Release bracket strap', w, () => L.unlatchStrap(t), 'lpg');
						else add('lpg:latch', 'Latch bracket strap', w, () => L.latchStrap(t), 'lpg');
						if (!m.coupler && !m.strap) add('lpg:lift-off', 'Lift cylinder off the bracket', w, () => L.liftOff(t), 'lpg');
						if (m.coupler && c.valveOpen && !m.leakChecked) add('lpg:leak-check', 'Leak check the connection', w, () => L.leakCheck(t), 'lpg');
					} else if (op.carrying && op.carrying.kind === 'cylinder') {
						add('lpg:mount', 'Set cylinder on the bracket', w, () => L.mount(t), 'lpg');
					}
				}
			}
		}

		const cage = this.layout.propaneCage;
		if (near(cage.x, cage.z - 0.9, 2.0)) {
			const L = this.lpg;
			const at = { x: cage.x, y: 1, z: cage.z };
			if (op.carrying && op.carrying.kind === 'cylinder') {
				const e = L.cage.empty.indexOf(null);
				if (e >= 0) add(`cage:store-empty:${e}`, 'Store cylinder in the EMPTY rack', at, () => L.putInCage('empty', e), 'cage');
				const f = L.cage.full.indexOf(null);
				if (f >= 0) add(`cage:store-full:${f}`, 'Store cylinder in the FULL rack', at, () => L.putInCage('full', f), 'cage');
			} else {
				const f = L.cage.full.findIndex((x) => x);
				if (f >= 0) add(`cage:take-full:${f}`, 'Take a FULL cylinder', at, () => L.takeFromCage('full', f), 'cage');
				const e = L.cage.empty.findIndex((x) => x);
				if (e >= 0) add(`cage:take-empty:${e}`, 'Take an EMPTY cylinder', at, () => L.takeFromCage('empty', e), 'cage');
			}
		}

		const ppe = this.layout.ppeStation.position;
		if (near(ppe[0], ppe[2], 1.6)) {
			const at = { x: ppe[0], y: ppe[1], z: ppe[2] };
			if (!op.ppe.gloves) add('ppe:gloves', 'Put on gloves', at, () => this._ppe('gloves', 'Gloves on. Propane is −44 °F as a liquid: it burns skin.'), 'ppe');
			if (!op.ppe.glasses) add('ppe:glasses', 'Put on safety glasses / face shield', at, () => this._ppe('glasses', 'Eye protection on.'), 'ppe');
		}

		for (const dock of this.docks.values()) {
			const at = this.dockPanelWorld(dock);
			if (!near(at.x, at.z, 1.5)) continue;
			const id = dock.id;
			add(`dock:${id}:door`, dock.doorOpen ? `Close dock door ${id}` : `Open dock door ${id}`, at, () => this.dockAction(id, 'door'), 'dock');
			if (dock.hasTrailer) {
				add(`dock:${id}:restraint`, dock.restraint ? `Release trailer restraint ${id}` : `Engage trailer restraint ${id}`, at, () => this.dockAction(id, 'restraint'), 'dock');
				add(`dock:${id}:leveler`, dock.leveler ? `Stow dock leveler ${id}` : `Deploy dock leveler ${id}`, at, () => this.dockAction(id, 'leveler'), 'dock');
			}
		}

		out.sort((a, b) => a.d - b.d);
		return out;
	}

	_ppe(item, message) {
		this.operator.ppe[item] = true;
		this.emit('ppe', { item });
		return { ok: true, message };
	}

	/**
	 * Estimated kingpin / tandem loads and the next-pallet hint for a trailer
	 * (src/sim/axles.js). Pallets still on a truck's forks do not count.
	 */
	trailerAxles(id) {
		const t = this.trailers.get(id);
		if (!t) return null;
		const carried = new Set();
		for (const truck of this.trucks.values()) for (const pid of truck.carried) carried.add(pid);
		const pallets = [];
		for (const p of this.pallets.values()) {
			if (carried.has(p.id)) continue;
			const pos = p.body.translation();
			pallets.push({ id: p.id, position: [pos.x, pos.y, pos.z], massKg: p.massKg });
		}
		return trailerAxleLoads({ x: t.def.x, frontZ: t.frontZ(), rearZ: t.rearZ(), innerLength: TRAILER.innerLength, innerWidth: TRAILER.innerWidth }, pallets);
	}

	dockPanelWorld(dock) {
		return { x: dock.def.x + dock.def.doorWidth / 2 + 0.7, y: 1.35, z: this.layout.building.minZ + 0.35 };
	}

	dockAction(id, what) {
		const d = this.docks.get(id);
		if (!d) return { ok: false, message: 'No such dock.' };
		const trailer = [...this.trailers.values()].find((t) => t.def.dock === id);
		if (what === 'door') {
			if (d.doorOpen && d.leveler) return { ok: false, message: 'Stow the leveler before closing the door.' };
			d.doorOpen = !d.doorOpen;
			this.emit('dock-door', { dock: id, open: d.doorOpen });
			return { ok: true, message: d.doorOpen ? `Door ${id} rolling up.` : `Door ${id} closing.` };
		}
		if (what === 'restraint') {
			if (!trailer) return { ok: false, message: 'No trailer at this door.' };
			d.restraint = !d.restraint;
			this.emit('dock-restraint', { dock: id, on: d.restraint });
			return { ok: true, message: d.restraint ? 'Restraint hook engaged on the rear impact guard. Lights: inside green, outside red.' : 'Restraint released. Lights: inside red, outside green.' };
		}
		if (what === 'leveler') {
			if (!trailer) return { ok: false, message: 'No trailer at this door.' };
			if (!d.leveler && !d.doorOpen) return { ok: false, message: 'Open the door first.' };
			if (!d.leveler) {
				const gap = TRAILER.bumperGap + trailer.creep;
				if (gap > d.def.lipLength - 0.08) return { ok: false, message: 'The trailer has crept too far from the dock: the lip cannot reach.' };
				this._setLeveler(d, trailer, true);
				return { ok: true, message: 'Leveler raised, lip extended and lowered onto the trailer bed.' };
			}
			for (const t of this.trucks.values()) {
				const p = t.body.translation();
				if (Math.abs(p.x - d.def.x) < 1.5 && p.z < this.layout.building.minZ + 3 && p.z > trailer.rearZ() - 1) return { ok: false, message: 'Clear the leveler before stowing it.' };
			}
			this._setLeveler(d, trailer, false);
			return { ok: true, message: 'Leveler stowed.' };
		}
		return { ok: false, message: 'Unknown dock action.' };
	}

	_setLeveler(d, trailer, on) {
		const R = this.R;
		if (d.levelerCollider) {
			this.world.removeCollider(d.levelerCollider, false);
			d.levelerCollider = null;
		}
		d.leveler = on;
		if (on) {
			const z0 = this.layout.building.minZ + 0.3;
			const z1 = trailer.rearZ() - (d.def.lipLength - TRAILER.bumperGap - trailer.creep);
			const c = this.world.createCollider(
				R.ColliderDesc.cuboid(d.def.levelerWidth / 2, 0.03, (z0 - z1) / 2)
					.setTranslation(d.def.x, TRAILER.floorTop - 0.03 + 0.004, (z0 + z1) / 2)
					.setFriction(0.9)
					.setCollisionGroups(groups(GROUP.STATIC, 0xffff)),
				this.staticBody,
			);
			this.tagCollider(c, 'leveler', { dock: d.id });
			d.levelerCollider = c;
		}
		this.emit('dock-leveler', { dock: d.id, on });
	}

	onTrailerEntry(trailer, dock) {
		// Trailer creep: every entry and exit shoves an unrestrained trailer away
		// from the dock. Enough of it and the lip drops and a wheel goes in the gap.
		if (dock.restraint) return;
		trailer.creep += 0.05;
		trailer.body.setNextKinematicTranslation({ x: 0, y: 0, z: -trailer.creep });
		this.emit('trailer-creep', { trailer: trailer.def.id, creep: trailer.creep });
		if (dock.leveler && TRAILER.bumperGap + trailer.creep > dock.def.lipLength - 0.05) {
			this._setLeveler(dock, trailer, false);
			this.emit('message', { key: 'lip-drop', message: `DANGER: trailer ${trailer.def.id} crept away and the leveler lip dropped.` });
		}
	}

	// ---- stepping -----------------------------------------------------------

	step() {
		const dt = DT;
		if (this.fleet) this.fleet.preStep(dt);
		for (const p of this.pilots) p.preStep(dt);
		for (const t of this.trucks.values()) t.preStep(dt);
		this.operator.step(dt);
		this._updateDoors(dt);
		this.world.step(this.eventQueue);
		this.tick++;
		this.time += dt;
		for (const t of this.trucks.values()) t.postStep(dt);
		this._drainPhysicsEvents();
		this._updatePallets();
		this._updatePedestrians(dt);
		if (this.people.length) stepPeople(this, dt);
		this.safety.check(dt);
		this.tasks.check(dt);
		if (this.fleet) this.fleet.postStep(dt);
	}

	/** Advance by wall-clock seconds using fixed steps. Returns steps taken. */
	advance(seconds, maxSteps = 12) {
		this._acc = (this._acc || 0) + seconds;
		let n = 0;
		while (this._acc >= DT && n < maxSteps) {
			this.step();
			this._acc -= DT;
			n++;
		}
		if (n === maxSteps) this._acc = 0;
		return n;
	}

	_updateDoors(dt) {
		for (const d of this.docks.values()) {
			const target = d.doorOpen ? 1 : 0;
			const before = d.doorTravel;
			d.doorTravel += Math.sign(target - d.doorTravel) * Math.min(Math.abs(target - d.doorTravel), dt / 4.5);
			const blocking = d.doorTravel < 0.85;
			if (before !== d.doorTravel || d.doorCollider.isEnabled() !== blocking) d.doorCollider.setEnabled(blocking);
		}
	}

	_drainPhysicsEvents() {
		this.eventQueue.drainContactForceEvents((ev) => {
			const a = this.tagOf(ev.collider1());
			const b = this.tagOf(ev.collider2());
			const force = ev.totalForceMagnitude();
			for (const [mine, other] of [
				[a, b],
				[b, a],
			]) {
				if (!mine.truck) continue;
				const truck = this.trucks.get(mine.truck);
				if (!truck || other.tag === 'floor' || other.tag === 'pallet' || other.tag.startsWith('trailer-floor') || other.tag === 'leveler' || other.tag === 'apron') continue;
				if (other.truck === mine.truck) continue;
				if (truck.id === this.playerTruckId) {
					this.safety.onCollision(truck, other.tag, force);
					this.emit('impact', { truck: truck.id, with: other.tag, force });
				}
			}
		});
		this.eventQueue.drainCollisionEvents(() => {});
	}

	_updatePallets() {
		for (const p of this.pallets.values()) {
			if (p.body.isSleeping()) continue;
			const v = p.body.linvel();
			const up = rotate(p.body.rotation(), { x: 0, y: 1, z: 0 });
			if (v.y < -2.2) p.falling = true;
			if ((p.falling && Math.abs(v.y) < 0.3) || (up.y < 0.6 && !p.dropped)) {
				if (!p.dropped || p.falling) {
					// Only the operator's own handling counts against their score: the
					// load must have been on FL-1's forks within the last few seconds.
					if (p.lastCarrier === this.playerTruckId && this.time - (p.lastCarriedAt ?? -1e9) < DROP_BLAME_SECONDS) {
						this.safety.flag('DROPPED_LOAD', { pallet: p.id });
					}
					this.emit('pallet-drop', { pallet: p.id, by: p.lastCarrier || null });
				}
				p.falling = false;
				if (up.y < 0.6) p.dropped = true;
			}
		}
	}

	_updatePedestrians(dt) {
		for (const ped of this.pedestrians) {
			const a = ped.path[ped.leg];
			const b = ped.path[(ped.leg + 1) % ped.path.length];
			const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
			// Pedestrians stop when a truck is close in front of them.
			let blocked = false;
			for (const t of this.trucks.values()) {
				const p = t.body.translation();
				if (dist2d(p.x, p.z, ped.x, ped.z) < 3 && Math.abs(t.speed) > 0.3) blocked = true;
			}
			if (!blocked) ped.s += (ped.speed * dt) / len;
			if (ped.s >= 1) {
				ped.s = 0;
				ped.leg = (ped.leg + 1) % ped.path.length;
			}
			const a2 = ped.path[ped.leg];
			const b2 = ped.path[(ped.leg + 1) % ped.path.length];
			ped.x = a2[0] + (b2[0] - a2[0]) * ped.s;
			ped.z = a2[1] + (b2[1] - a2[1]) * ped.s;
			ped.yaw = Math.atan2(-(b2[1] - a2[1]), b2[0] - a2[0]);
			ped.walking = !blocked;
		}
	}

	// ---- output -------------------------------------------------------------

	snapshot({ pallets = true } = {}) {
		const op = this.operator;
		return {
			tick: this.tick,
			time: Math.round(this.time * 1000) / 1000,
			seed: this.seed,
			trucks: [...this.trucks.values()].map((t) => ({ ...t.snapshot(), fuel: Math.round(this.lpg.fuelFraction(t) * 1000) / 1000 })),
			operator: op.snapshot(),
			pallets: pallets
				? [...this.pallets.values()].map((p) => {
						const t = p.body.translation();
						const q = p.body.rotation();
						return { id: p.id, position: [t.x, t.y, t.z], rotation: [q.x, q.y, q.z, q.w], load: p.load, massKg: p.massKg, sleeping: p.body.isSleeping() };
					})
				: undefined,
			docks: [...this.docks.values()].map((d) => ({
				id: d.id,
				doorOpen: d.doorOpen,
				doorTravel: d.doorTravel,
				restraint: d.restraint,
				leveler: d.leveler,
				hasTrailer: d.hasTrailer,
				lights: { inside: d.restraint ? 'green' : 'red', outside: d.restraint ? 'red' : 'green' },
			})),
			trailers: [...this.trailers.values()].map((t) => ({ id: t.def.id, dock: t.def.dock, x: t.def.x, creep: t.creep, rearZ: t.rearZ(), frontZ: t.frontZ(), axles: this.trailerAxles(t.def.id) })),
			lpg: this.lpg.snapshot(),
			safety: this.safety.snapshot(),
			tasks: this.tasks.snapshot(),
			pedestrians: this.pedestrians.map((p) => ({ id: p.id, position: [p.x, 0, p.z], yaw: p.yaw, walking: p.walking })),
			people: peopleSnapshot(this.people),
			interactables: this.interactables().map((i) => ({ id: i.id, label: i.label, group: i.group, distance: Math.round(i.d * 100) / 100 })),
			fleet: this.fleet ? this.fleet.snapshot() : null,
			// Only what the operator knows: an undiscovered defect stays hidden.
			defects: { found: this.defect && this.defect.found ? { truck: this.defect.truck, label: this.defect.label } : null, taggedOut: [...this.taggedOut] },
		};
	}
}

function makePedestrians(L) {
	const office = L.office;
	return [
		{
			id: 'PED-1',
			speed: 1.2,
			path: [
				[office.maxX + 1.5, office.doorZ],
				[office.maxX + 1.5, -12.5],
				[-6, -12.5],
				[office.maxX + 1.5, -12.5],
			],
		},
		{
			id: 'PED-2',
			speed: 1.0,
			path: [
				[24, 13.6],
				[24, -11.5],
				[30, -11.5],
				[30, 13.6],
			],
		},
	].map((p) => ({ ...p, leg: 0, s: 0, x: p.path[0][0], z: p.path[0][1], yaw: 0, walking: true }));
}

export { DOCK_HEIGHT, LOAD_TYPES };
