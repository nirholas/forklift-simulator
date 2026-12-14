// A counterbalance forklift as one rigid body.
//
// The mast, carriage and forks are colliders attached to the chassis body and
// re-posed every step from (lift height, tilt, side shift). The load on the
// forks therefore presses on the same body that the wheels hold up, so a heavy
// load carried high and far out really moves the centre of gravity and the
// truck really can tip, without any scripted tip-over.
//
// Driving uses Rapier's ray-cast vehicle (a port of Bullet's), with front
// drive wheels and a rear steer axle, the way forklifts are built.

import { deratedCapacityKg } from './specs.js';
import { stability } from './stability.js';
import { add, approach, clamp, DEG, lerp, quatFromAxisAngle, quatFromYaw, quatMul, rotate, v3, yawOf } from './math.js';

export const GROUP = Object.freeze({ STATIC: 0x1, TRAILER: 0x2, PALLET: 0x4, TRUCK: 0x8, PLAYER: 0x10 });
export const groups = (member, filter) => ((member & 0xffff) << 16) | (filter & 0xffff);

const MAST_PIVOT = { x: 0, y: 0.3 }; // x is filled from the spec
const SUSP_REST = 0.08;
const SUSP_TRAVEL = 0.035;

export function defaultControls() {
	return {
		accelerator: 0, // 0..1
		brake: 0, // service brake pedal 0..1
		inching: 0, // inching pedal 0..1
		steer: 0, // -1..1 (target wheel position when steerMode = 'absolute', rate otherwise)
		steerMode: 'rate',
		lift: 0, // -1..1 (lever: + raises)
		tilt: 0, // -1..1 (+ tilts back)
		sideShift: 0, // -1..1 (+ to operator's right)
		horn: false,
	};
}

export class Forklift {
	constructor(sim, spec, { id, position, yaw = 0, autonomous = false }) {
		const R = sim.R;
		this.sim = sim;
		this.spec = spec;
		this.id = id;
		this.autonomous = autonomous;
		this.controls = defaultControls();

		// Discrete state that a real truck has knobs and switches for.
		this.key = 'off'; // off | on | start
		this.engine = 'off'; // off | cranking | running
		this.engineRunTime = 0;
		this.crankTime = 0;
		this.rpm = 0;
		this.direction = 'N'; // F | N | R
		this.parkingBrake = true;
		this.seatbelt = false;
		this.seated = false; // operator presence switch
		this.lights = false;
		this.hourMeter = 1288.4 + (sim.layout.seed % 97);
		this.lineFuel = spec.lineDrainSeconds; // seconds of fuel left in the line
		this.sputter = 0;

		// Mast state.
		this.minForkHeight = spec.forkThickness + 0.006;
		this.forkHeight = this.minForkHeight;
		this.tilt = 0; // radians, + is back
		this.sideShift = 0;
		this.steerAngle = 0; // centreline angle of the rear axle, radians
		this.reliefActive = false; // hydraulic relief valve blowing off (end of stroke / blocked)
		this.hydraulicFlow = 0; // 0..1 for audio
		this.prevVel = v3();
		this.accel = v3();
		this.speed = 0;
		this.odometer = 0;
		this.carried = new Set(); // pallet ids touching the forks from above
		this.loadKg = 0;
		this.tipped = false;

		const rot = quatFromYaw(yaw);
		const desc = R.RigidBodyDesc.dynamic()
			.setTranslation(position[0], position[1] + 0.02, position[2])
			.setRotation(rot)
			.setLinearDamping(0.05)
			.setAngularDamping(0.4)
			.setCanSleep(false)
			.setCcdEnabled(true);
		this.body = sim.world.createRigidBody(desc);
		this.body.userData = { kind: 'truck', id };

		this._buildColliders();
		this._buildVehicle();
	}

	// ---- construction -------------------------------------------------------

	_buildColliders() {
		const { R, world } = this.sim;
		const s = this.spec;
		const truckGroups = groups(GROUP.TRUCK, GROUP.STATIC | GROUP.TRAILER | GROUP.PALLET | GROUP.TRUCK);
		const mk = (hx, hy, hz, x, y, z, mass, tag, friction = 0.5) => {
			const d = R.ColliderDesc.cuboid(hx, hy, hz)
				.setTranslation(x, y, z)
				.setMass(mass)
				.setFriction(friction)
				.setCollisionGroups(truckGroups)
				.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
				.setContactForceEventThreshold(9000);
			const c = world.createCollider(d, this.body);
			this.sim.tagCollider(c, tag, { truck: this.id });
			return c;
		};
		const forkFaceX = s.mastToFrontAxle + 0.12;
		const rearX = forkFaceX - s.lengthToForkFace;
		this.rearX = rearX;
		const halfW = s.overallWidth / 2;
		const m = s.masses;

		// Counterweight: low and at the very back.
		const cwLen = 0.6;
		mk(cwLen / 2, 0.45, halfW, rearX + cwLen / 2 + 0.04, 0.6, 0, m.counterweight, 'counterweight');
		// Frame, engine bay and operator compartment floor.
		const frLen = -0.05 - (rearX + cwLen);
		mk(frLen / 2, 0.36, halfW - 0.02, rearX + cwLen + frLen / 2, 0.5, 0, m.frame + m.engine, 'frame');
		// Overhead guard: four legs and a canopy. Light but solid for collisions.
		const gH = s.overheadGuardHeight;
		for (const gx of [-0.08, rearX + 0.62]) {
			for (const gz of [-halfW + 0.06, halfW - 0.06]) mk(0.03, (gH - 0.9) / 2, 0.03, gx, 0.9 + (gH - 0.9) / 2, gz, 8, 'guard');
		}
		mk((0.08 - rearX - 0.55) / 2, 0.02, halfW - 0.03, (0.0 + rearX + 0.55) / 2, gH - 0.02, 0, 20, 'guard');

		// Mast parts are re-posed every step; start them at rest.
		MAST_PIVOT.x = s.mastToFrontAxle;
		this.mast = {};
		const H = s.loweredMastHeight;
		this.mastOuterH = H;
		this.mast.outerL = mk(0.06, H / 2, 0.05, 0, 0, 0, m.mastAndCarriage * 0.22, 'mast');
		this.mast.outerR = mk(0.06, H / 2, 0.05, 0, 0, 0, m.mastAndCarriage * 0.22, 'mast');
		this.mast.innerL = mk(0.05, H / 2, 0.04, 0, 0, 0, m.mastAndCarriage * 0.12, 'mast');
		this.mast.innerR = mk(0.05, H / 2, 0.04, 0, 0, 0, m.mastAndCarriage * 0.12, 'mast');
		this.mast.carriage = mk(0.03, 0.21, s.carriageWidth / 2, 0, 0, 0, m.mastAndCarriage * 0.14, 'carriage');
		this.mast.backrest = mk(0.015, 0.6, s.carriageWidth / 2, 0, 0, 0, 10, 'backrest');
		this.mast.forkL = mk(s.forkLength / 2, s.forkThickness / 2, s.forkWidth / 2, 0, 0, 0, 45, 'fork', 0.55);
		this.mast.forkR = mk(s.forkLength / 2, s.forkThickness / 2, s.forkWidth / 2, 0, 0, 0, 45, 'fork', 0.55);
		this.forkColliders = [this.mast.forkL, this.mast.forkR];
		this.ownColliderHandles = new Set();
		for (let i = 0; i < this.body.numColliders(); i++) this.ownColliderHandles.add(this.body.collider(i).handle);
		this._applyMastPose(this._mastPoses(this.forkHeight, this.tilt, this.sideShift));
	}

	_buildVehicle() {
		const s = this.spec;
		const v = this.sim.world.createVehicleController(this.body);
		this.vehicle = v;
		const down = { x: 0, y: -1, z: 0 };
		const axle = { x: 0, y: 0, z: 1 }; // Rapier's wheel forward comes out as +X with this axle
		const wheels = [
			// 0,1 front drive (left, right); 2,3 rear steer (left, right)
			{ x: 0, z: -s.frontTread / 2, r: s.driveTireRadius },
			{ x: 0, z: s.frontTread / 2, r: s.driveTireRadius },
			{ x: -s.wheelbase, z: -s.rearTread / 2, r: s.steerTireRadius },
			{ x: -s.wheelbase, z: s.rearTread / 2, r: s.steerTireRadius },
		];
		this.wheelDefs = wheels;
		wheels.forEach((w, i) => {
			v.addWheel({ x: w.x, y: w.r + SUSP_REST - 0.01, z: w.z }, down, axle, SUSP_REST, w.r);
			v.setWheelSuspensionStiffness(i, 260);
			v.setWheelSuspensionCompression(i, 14);
			v.setWheelSuspensionRelaxation(i, 17);
			v.setWheelMaxSuspensionTravel(i, SUSP_TRAVEL);
			v.setWheelMaxSuspensionForce(i, 1.5e5);
			v.setWheelFrictionSlip(i, 1.15);
			v.setWheelSideFrictionStiffness(i, 1.0);
		});
	}

	// ---- mast kinematics ----------------------------------------------------

	/** Local poses (truck frame) of every mast collider for a given mast state. */
	_mastPoses(h, tilt, side) {
		const s = this.spec;
		const q = quatFromAxisAngle(0, 0, 1, tilt);
		const P = { x: MAST_PIVOT.x, y: MAST_PIVOT.y, z: 0 };
		const H = this.mastOuterH;
		const ext = Math.max(0, h - s.freeLift);
		const y0 = -0.25; // mast foot relative to the pivot
		const fy = h - P.y; // fork top relative to the pivot
		const place = (x, y, z) => add(P, rotate(q, { x, y, z }));
		const spread = s.forkSpread / 2 - s.forkWidth / 2;
		return {
			q,
			outerL: place(-0.04, y0 + H / 2, -0.36),
			outerR: place(-0.04, y0 + H / 2, 0.36),
			innerL: place(0.0, y0 + H / 2 + ext, -0.3),
			innerR: place(0.0, y0 + H / 2 + ext, 0.3),
			carriage: place(0.06, fy + 0.17, side),
			backrest: place(0.08, fy + 0.38 + 0.6, side),
			forkL: place(0.12 + s.forkLength / 2, fy - s.forkThickness / 2, side - spread),
			forkR: place(0.12 + s.forkLength / 2, fy - s.forkThickness / 2, side + spread),
			mastTop: y0 + H + ext,
		};
	}

	_applyMastPose(p) {
		for (const k of ['outerL', 'outerR', 'innerL', 'innerR', 'carriage', 'backrest', 'forkL', 'forkR']) {
			this.mast[k].setTranslationWrtParent(p[k]);
			this.mast[k].setRotationWrtParent(p.q);
		}
		this.mastPose = p;
	}

	/** Would the mast parts at pose p overlap any static/trailer collider? */
	_mastBlocked(p) {
		const { R, world } = this.sim;
		const bodyPos = this.body.translation();
		const bodyRot = this.body.rotation();
		const worldQ = quatMul(bodyRot, p.q);
		const filter = groups(GROUP.TRUCK, GROUP.STATIC | GROUP.TRAILER);
		const shrink = 0.006;
		let hit = null;
		for (const k of ['innerL', 'innerR', 'carriage', 'backrest', 'forkL', 'forkR']) {
			const c = this.mast[k];
			const he = c.halfExtents();
			const shape = new R.Cuboid(Math.max(0.001, he.x - shrink), Math.max(0.001, he.y - shrink), Math.max(0.001, he.z - shrink));
			const pos = add(bodyPos, rotate(bodyRot, p[k]));
			world.intersectionsWithShape(
				pos,
				worldQ,
				shape,
				(other) => {
					hit = other;
					return false;
				},
				undefined,
				filter,
				undefined,
				this.body,
			);
			if (hit) return { part: k, collider: hit };
		}
		// Carried loads must clear rack beams and trailer roofs too.
		for (const pid of this.carried) {
			const pal = this.sim.pallets.get(pid);
			if (!pal) continue;
			const delta = sub3(rotate(bodyRot, p.forkL), rotate(bodyRot, this.mastPose.forkL));
			const pp = pal.body.translation();
			const pr = pal.body.rotation();
			const shape = new R.Cuboid(pal.half.x - 0.02, pal.half.y - 0.01, pal.half.z - 0.02);
			const c = { x: pp.x + delta.x, y: pp.y + delta.y + pal.half.y, z: pp.z + delta.z };
			world.intersectionsWithShape(
				c,
				pr,
				shape,
				(other) => {
					hit = other;
					return false;
				},
				undefined,
				groups(GROUP.PALLET, GROUP.STATIC | GROUP.TRAILER),
				undefined,
				pal.body,
			);
			if (hit) return { part: 'load', collider: hit };
		}
		return null;
	}

	// ---- per-step update ----------------------------------------------------

	/** Called by the sim before world.step. */
	preStep(dt) {
		const s = this.spec;
		const c = this.controls;
		const sim = this.sim;
		const fuel = sim.lpg.supplyFor(this);

		// Keep the line-drain model honest: the engine keeps running on what is in
		// the hose for a few seconds after the cylinder valve shuts.
		if (fuel.ok) this.lineFuel = Math.min(s.lineDrainSeconds, this.lineFuel + dt * 3);
		else if (this.engine === 'running') this.lineFuel -= dt;

		// Key and engine state machine.
		if (this.key === 'start' && this.engine !== 'running') {
			if (this.direction !== 'N') {
				// Neutral start switch: starter will not engage in gear.
				if (this.engine !== 'off') this.engine = 'off';
				sim.emitOnce(this, 'neutral-start-block', 'Starter locked out: put the direction lever in neutral.');
			} else {
				this.engine = 'cranking';
				this.crankTime += dt;
				const canFire = (fuel.ok || this.lineFuel > 0.5) && this.crankTime > 0.7;
				if (canFire) {
					this.engine = 'running';
					this.engineRunTime = 0;
					this.crankTime = 0;
					sim.emit('engine-start', { truck: this.id });
					if (this.id === sim.playerTruckId) sim.safety.onEngineStart(this);
				} else if (this.crankTime > 6) {
					this.crankTime = 0;
					sim.emitOnce(this, 'no-start', 'Engine cranks but will not start. Check the LPG cylinder valve and hose.');
				}
			}
		} else if (this.engine === 'cranking') {
			this.engine = 'off';
			this.crankTime = 0;
		}
		if (this.key === 'off' && this.engine === 'running') this._stall('key-off');
		if (this.engine === 'running' && this.lineFuel <= 0) this._stall('fuel');

		// Engine speed.
		const running = this.engine === 'running';
		if (running) {
			this.engineRunTime += dt;
			let target = s.idleRpm + (s.maxRpm - s.idleRpm) * clamp(c.accelerator, 0, 1);
			if (!fuel.pinAligned && fuel.ok) {
				// Cylinder not on its locating pin: the pickup tube draws vapour badly.
				this.sputter = 0.5 + 0.5 * Math.sin(sim.time * 13.7) * Math.sin(sim.time * 5.3);
				target *= 0.55 + 0.45 * this.sputter;
			} else this.sputter = 0;
			this.rpm = approach(this.rpm, target, dt * 2600);
			const load = (this.rpm - s.idleRpm) / (s.maxRpm - s.idleRpm);
			sim.lpg.burn(this, (lerp(s.fuelBurnKgPerHourIdle, s.fuelBurnKgPerHourFull, clamp(load, 0, 1)) * dt) / 3600);
			this.hourMeter += dt / 3600;
		} else if (this.engine === 'cranking') {
			this.rpm = approach(this.rpm, 220, dt * 1200);
		} else {
			this.rpm = approach(this.rpm, 0, dt * 1500);
		}

		const present = this.seated || this.autonomous;
		const pump = running ? clamp(this.rpm / 2300, 0.32, 1) : 0;

		// Steering: hydrostatic, rate-limited, very heavy with the engine off.
		const steerRate = (running ? 1.6 : 0.15) * s.maxSteerAngle; // rad/s at the road wheels
		if (c.steerMode === 'absolute') {
			this.steerAngle = approach(this.steerAngle, clamp(c.steer, -1, 1) * s.maxSteerAngle, steerRate * dt);
		} else if (Math.abs(c.steer) > 0.01) {
			this.steerAngle = clamp(this.steerAngle + c.steer * steerRate * dt, -s.maxSteerAngle, s.maxSteerAngle);
		} else if (sim.settings.steerAutoCenter && !this.autonomous) {
			this.steerAngle = approach(this.steerAngle, 0, steerRate * 0.6 * dt);
		}
		this._applySteering();

		// Hydraulics.
		this._updateLoad();
		const loaded = this.loadKg > 30;
		const cap = deratedCapacityKg(s, this.forkHeight, this.loadCentre || s.loadCentre);
		const overloaded = this.loadKg > cap * 1.15;
		let h = this.forkHeight;
		let tilt = this.tilt;
		let side = this.sideShift;
		const hydOk = present && (this.key === 'on' || running);
		this.reliefActive = false;
		let flow = 0;
		if (hydOk) {
			if (c.lift > 0.02 && running) {
				if (overloaded) this.reliefActive = true;
				else {
					const v = (loaded ? s.liftSpeedLoaded : s.liftSpeedUnloaded) * c.lift * pump;
					h += v * dt;
					flow = Math.max(flow, c.lift * pump);
				}
			} else if (c.lift < -0.02) {
				// Lowering is gravity through the valve: works at idle, faster loaded.
				const v = (loaded ? s.lowerSpeedLoaded : s.lowerSpeedUnloaded) * -c.lift;
				h -= v * dt;
			}
			if (Math.abs(c.tilt) > 0.02 && running) {
				tilt += c.tilt * s.tiltSpeedDegPerS * DEG * pump * dt;
				flow = Math.max(flow, Math.abs(c.tilt) * pump);
			}
			if (Math.abs(c.sideShift) > 0.02 && running) {
				side += c.sideShift * s.sideShiftSpeed * pump * dt;
				flow = Math.max(flow, Math.abs(c.sideShift) * pump);
			}
		}
		const hClamped = clamp(h, this.minForkHeight, s.maxForkHeight);
		const tClamped = clamp(tilt, -s.tiltForwardDeg * DEG, s.tiltBackDeg * DEG);
		const sClamped = clamp(side, -s.sideShift, s.sideShift);
		if (flow > 0 && (hClamped !== h || tClamped !== tilt || sClamped !== side)) this.reliefActive = true; // end of stroke
		h = hClamped;
		tilt = tClamped;
		side = sClamped;
		if (h !== this.forkHeight || tilt !== this.tilt || side !== this.sideShift) {
			const pose = this._mastPoses(h, tilt, side);
			const blocked = this._mastBlocked(pose);
			if (blocked) {
				this.reliefActive = this.reliefActive || flow > 0;
				this.blockedBy = blocked;
			} else {
				const oldPose = this.mastPose;
				this.forkHeight = h;
				this.tilt = tilt;
				this.sideShift = side;
				this._applyMastPose(pose);
				this._carryWithMast(oldPose, pose);
				this.blockedBy = null;
			}
		}
		this.hydraulicFlow = flow;

		// Drivetrain.
		const lin = this.body.linvel();
		const fdir = rotate(this.body.rotation(), { x: 1, y: 0, z: 0 });
		const fwd = lin.x * fdir.x + lin.y * fdir.y + lin.z * fdir.z;
		this.speed = fwd;
		const vmax = lerp(s.maxSpeedUnloaded, s.maxSpeedLoaded, clamp(this.loadKg / s.capacityKg, 0, 1)) * (sim.settings.speedLimiter ?? 1);
		const inchDeclutch = clamp(c.inching / 0.7, 0, 1);
		const inchBrake = clamp((c.inching - 0.7) / 0.3, 0, 1);
		let drive = 0;
		const beltOk = !s.seatbeltInterlock || this.seatbelt || this.autonomous;
		const canDrive = running && present && !this.parkingBrake && this.direction !== 'N' && beltOk && !this.tipped;
		if (canDrive) {
			const dir = this.direction === 'F' ? 1 : -1;
			const vDir = fwd * dir;
			const torque = clamp((this.rpm - s.idleRpm * 0.9) / (s.maxRpm - s.idleRpm), 0, 1);
			const creep = 0.05;
			const ratio = clamp(vDir / vmax, -1, 1.5);
			const converter = vDir < 0 ? 1 : Math.max(0, 1 - ratio * ratio);
			drive = dir * s.maxTractiveForce * Math.max(creep, torque) * converter * (1 - inchDeclutch);
			if (vDir > vmax * 1.02) drive = -dir * s.maxTractiveForce * 0.2; // governor
		} else if (running && present && this.parkingBrake && this.direction !== 'N' && c.accelerator > 0.2) {
			sim.emitOnce(this, 'park-brake-alarm', 'Parking brake is on.');
		}
		const brakeFrac = Math.max(clamp(c.brake, 0, 1), inchBrake);
		// Rapier ignores a wheel's brake while it has engine force, and the brakes
		// overpower converter creep on a real truck anyway.
		if (brakeFrac > 0.04 || this.parkingBrake) drive = 0;
		this.driveForce = drive;
		const mg = this.body.mass() * 9.81;
		// Rolling resistance, plus converter drag when coasting off-throttle above
		// creep speed (Rapier applies the brake value even alongside engine force).
		const coasting = running && this.direction !== 'N' && c.accelerator < 0.05 && Math.abs(fwd) > 0.8;
		const rolling = 0.012 * mg + (coasting ? 0.05 * mg : 0);
		let brakeForce = brakeFrac * s.serviceBrakeForce + rolling;
		if (this.parkingBrake || this.tipped) brakeForce = Math.max(brakeForce, s.serviceBrakeForce * 1.2);
		const brakeImpulsePerWheel = (brakeForce * dt) / 2;
		const v = this.vehicle;
		for (const i of [0, 1]) {
			v.setWheelEngineForce(i, drive / 2);
			v.setWheelBrake(i, brakeImpulsePerWheel);
		}
		for (const i of [2, 3]) {
			v.setWheelEngineForce(i, 0);
			v.setWheelBrake(i, (rolling * 0.3 * dt) / 2);
		}
		v.updateVehicle(dt, undefined, groups(GROUP.TRUCK, GROUP.STATIC | GROUP.TRAILER));

		const hornDead = sim.defect && sim.defect.id === 'horn-dead' && sim.defect.truck === this.id;
		this.horn = !!c.horn && this.key !== 'off' && !hornDead;
		this.backupAlarm = s.backupAlarm && running && this.direction === 'R';
	}

	postStep(dt) {
		const lv = this.body.linvel();
		this.accel = { x: (lv.x - this.prevVel.x) / dt, y: (lv.y - this.prevVel.y) / dt, z: (lv.z - this.prevVel.z) / dt };
		this.prevVel = { x: lv.x, y: lv.y, z: lv.z };
		this.odometer += Math.hypot(lv.x, lv.z) * dt;
		const up = rotate(this.body.rotation(), { x: 0, y: 1, z: 0 });
		if (!this.tipped && up.y < Math.cos(32 * DEG)) {
			this.tipped = true;
			this.sim.emit('tipover', { truck: this.id, seatbelt: this.seatbelt });
		}
	}

	_stall(reason) {
		this.engine = 'off';
		this.sim.emit('engine-stop', { truck: this.id, reason });
	}

	_applySteering() {
		// Rear-steer Ackermann: the turning centre lies on the front axle line.
		const s = this.spec;
		const d = this.steerAngle;
		const L = s.wheelbase;
		const t = s.rearTread;
		let left = d;
		let right = d;
		if (Math.abs(d) > 1e-3) {
			// Turning centre on the front axle line, R0 from the centreline. At full
			// lock it falls between the front wheels, so the inner wheel passes 90°.
			const R0 = L / Math.tan(Math.abs(d));
			const inner = Math.atan2(L, R0 - t / 2);
			const outer = Math.atan2(L, R0 + t / 2);
			// d > 0 steers the truck to the left (counter-clockwise from above).
			if (d > 0) {
				left = inner;
				right = outer;
			} else {
				left = -outer;
				right = -inner;
			}
		}
		// Rear wheels point opposite to the turn direction.
		this.vehicle.setWheelSteering(2, -left);
		this.vehicle.setWheelSteering(3, -right);
		this.wheelSteer = [0, 0, -left, -right];
	}

	/** Find pallets resting on the forks and the load's centre distance from the fork face. */
	_updateLoad() {
		const sim = this.sim;
		const carried = new Set();
		let mass = 0;
		let lcSum = 0;
		const forkFace = this.toWorld({ x: MAST_PIVOT.x + 0.12, y: 0, z: 0 });
		for (const pal of sim.pallets.values()) {
			const p = pal.body.translation();
			const dx = p.x - forkFace.x;
			const dz = p.z - forkFace.z;
			if (dx * dx + dz * dz > 9) continue;
			let touching = false;
			for (const fc of this.forkColliders) {
				sim.world.contactPair(fc, pal.collider, (manifold) => {
					if (manifold.numContacts() > 0) touching = true;
				});
				if (touching) break;
			}
			if (touching) {
				carried.add(pal.id);
				pal.lastCarrier = this.id;
				pal.lastCarriedAt = sim.time;
				mass += pal.massKg;
				// Load centre as the data plate means it: along the forks, from the
				// fork face to the load's centre of gravity.
				const lc = this._alongForks(p);
				lcSum += pal.massKg * Math.max(0, lc);
			}
		}
		this.carried = carried;
		this.loadKg = mass;
		this.loadCentre = mass > 0 ? lcSum / mass : 0;
	}

	/** Distance along the forks from the fork face to world point p (pallet origin). */
	_alongForks(p) {
		const bq = this.body.rotation();
		const Q = quatMul(bq, this.mastPose.q);
		const face = this.toWorld(add(this.mastPose.forkL, rotate(this.mastPose.q, { x: -this.spec.forkLength / 2, y: 0, z: 0 })));
		const fwd = rotate(Q, { x: 1, y: 0, z: 0 });
		return (p.x - face.x) * fwd.x + (p.y - face.y) * fwd.y + (p.z - face.z) * fwd.z;
	}

	_carryWithMast(oldPose, newPose) {
		// Teleported colliders have no surface velocity, so friction cannot drag a
		// load along when the mast moves. Move what rests on the forks by the same
		// rigid transform as the forks. Truck motion is still real physics.
		if (this.carried.size === 0) return;
		const bp = this.body.translation();
		const bq = this.body.rotation();
		const Pold = add(bp, rotate(bq, oldPose.forkL));
		const Pnew = add(bp, rotate(bq, newPose.forkL));
		const Qold = quatMul(bq, oldPose.q);
		const Qnew = quatMul(bq, newPose.q);
		const dQ = quatMul(Qnew, { x: -Qold.x, y: -Qold.y, z: -Qold.z, w: Qold.w });
		for (const pid of this.carried) {
			const pal = this.sim.pallets.get(pid);
			if (!pal) continue;
			const p = pal.body.translation();
			const rel = rotate(dQ, { x: p.x - Pold.x, y: p.y - Pold.y, z: p.z - Pold.z });
			pal.body.setTranslation(add(Pnew, rel), true);
			pal.body.setRotation(normQ(quatMul(dQ, pal.body.rotation())), true);
		}
	}

	// ---- commands (discrete switches) --------------------------------------

	setKey(pos) {
		if (!['off', 'on', 'start'].includes(pos)) return;
		this.key = pos;
		this.sim.emit('key', { truck: this.id, pos });
	}
	setDirection(d) {
		if (!['F', 'N', 'R'].includes(d) || d === this.direction) return;
		const moving = Math.abs(this.speed);
		if (d !== 'N' && this.direction !== 'N' && moving > 1.2) this.sim.safety.flag('DIRECTION_CHANGE_AT_SPEED', { truck: this.id });
		this.direction = d;
		this.sim.emit('direction', { truck: this.id, d });
	}
	toggleParkingBrake(on = !this.parkingBrake) {
		this.parkingBrake = on;
		this.sim.emit('parking-brake', { truck: this.id, on });
	}
	toggleSeatbelt(on = !this.seatbelt) {
		if (!this.seated && !this.autonomous) return;
		this.seatbelt = on;
		this.sim.emit('seatbelt', { truck: this.id, on });
	}
	toggleLights(on = !this.lights) {
		this.lights = on;
		this.sim.emit('lights', { truck: this.id, on });
	}

	// ---- queries ------------------------------------------------------------

	/** Truck-local point to world. */
	toWorld(p) {
		return add(this.body.translation(), rotate(this.body.rotation(), p));
	}

	get yaw() {
		return yawOf(this.body.rotation());
	}

	/** Fork tip centre in world space (useful for autopilot and MCP). */
	forkTipWorld() {
		const p = this.mastPose;
		const tipL = add(p.forkL, rotate(p.q, { x: this.spec.forkLength / 2, y: 0, z: 0 }));
		const tipR = add(p.forkR, rotate(p.q, { x: this.spec.forkLength / 2, y: 0, z: 0 }));
		return this.toWorld({ x: (tipL.x + tipR.x) / 2, y: (tipL.y + tipR.y) / 2, z: (tipL.z + tipR.z) / 2 });
	}

	seatWorld() {
		return this.toWorld({ x: -0.86, y: this.spec.eyeHeightSeated, z: 0 });
	}

	entryPointWorld() {
		return this.toWorld({ x: -0.45, y: 0, z: -(this.spec.overallWidth / 2 + 0.45) });
	}

	lpgMountWorld() {
		return this.toWorld({ x: this.rearX + 0.32, y: 1.42, z: 0 });
	}

	wheelStates() {
		const v = this.vehicle;
		return this.wheelDefs.map((w, i) => ({
			x: w.x,
			z: w.z,
			r: w.r,
			steer: this.wheelSteer ? this.wheelSteer[i] : 0,
			rotation: v.wheelRotation(i) ?? 0,
			suspension: v.wheelSuspensionLength(i) ?? SUSP_REST,
			connY: w.r + SUSP_REST - 0.01,
			contact: v.wheelIsInContact(i),
		}));
	}

	snapshot() {
		const t = this.body.translation();
		const q = this.body.rotation();
		const s = this.spec;
		return {
			id: this.id,
			model: s.id,
			autonomous: this.autonomous,
			position: [t.x, t.y, t.z],
			rotation: [q.x, q.y, q.z, q.w],
			yaw: this.yaw,
			speed: this.speed,
			speedKmh: this.speed * 3.6,
			key: this.key,
			engine: this.engine,
			rpm: Math.round(this.rpm),
			direction: this.direction,
			parkingBrake: this.parkingBrake,
			seatbelt: this.seatbelt,
			seated: this.seated,
			lights: this.lights,
			horn: this.horn,
			backupAlarm: this.backupAlarm,
			hourMeter: this.hourMeter,
			forkHeight: this.forkHeight,
			tiltDeg: this.tilt / DEG,
			sideShift: this.sideShift,
			mastExtension: Math.max(0, this.forkHeight - s.freeLift),
			steerDeg: this.steerAngle / DEG,
			loadKg: Math.round(this.loadKg),
			loadCentre: this.loadCentre,
			capacityKg: Math.round(deratedCapacityKg(s, this.forkHeight, this.loadCentre || s.loadCentre)),
			carried: [...this.carried],
			relief: this.reliefActive,
			hydraulicFlow: this.hydraulicFlow,
			sputter: this.sputter,
			tipped: this.tipped,
			stability: stability(this),
			wheels: this.wheelStates(),
			mast: {
				q: this.mastPose.q,
				pivot: [MAST_PIVOT.x, MAST_PIVOT.y],
				extension: Math.max(0, this.forkHeight - s.freeLift),
			},
			controls: { ...this.controls },
		};
	}
}

function normQ(q) {
	const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
	return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}
function sub3(a, b) {
	return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
