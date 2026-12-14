// The person: walks the warehouse on foot (Rapier kinematic character
// controller), climbs on and off trucks using three points of contact,
// carries LPG cylinders, wears PPE.

import { GROUP, groups } from './forklift.js';
import { clamp, dist2d, lerp, rotate } from './math.js';

const RADIUS = 0.26;
const HALF = 0.62; // capsule half-height (cylinder part)
const EYE = 1.68;
const WALK = 1.45;
const RUN = 3.4;
const MOUNT_TIME = 1.6;

export class Operator {
	constructor(sim, { position, yaw = 0 }) {
		const R = sim.R;
		this.sim = sim;
		this.state = 'foot'; // foot | mounting | seated | dismounting
		this.position = { x: position[0], y: position[1], z: position[2] }; // feet
		this.yaw = yaw; // view yaw: 0 looks along +X
		this.pitch = 0;
		this.vy = 0;
		this.truckId = null;
		this.carrying = null;
		this.ppe = { vest: true, hardHat: true, safetyShoes: true, gloves: false, glasses: false };
		this.input = { forward: 0, strafe: 0, run: false };
		this.transition = null;
		this.walkPhase = 0;
		this.speed = 0;

		this.body = sim.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(this.position.x, this.position.y + HALF + RADIUS, this.position.z));
		this.collider = sim.world.createCollider(R.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(groups(GROUP.PLAYER, GROUP.STATIC | GROUP.TRAILER)), this.body);
		sim.tagCollider(this.collider, 'player');
		this.cc = sim.world.createCharacterController(0.02);
		this.cc.enableAutostep(0.32, 0.2, false);
		this.cc.enableSnapToGround(0.35);
		this.cc.setMaxSlopeClimbAngle((40 * Math.PI) / 180);
		this.cc.setApplyImpulsesToDynamicBodies(false);
	}

	get truck() {
		return this.truckId ? this.sim.trucks.get(this.truckId) : null;
	}

	eye() {
		if (this.state === 'seated' && this.truck) return this.truck.seatWorld();
		if (this.transition) return this.transition.eye;
		return { x: this.position.x, y: this.position.y + EYE, z: this.position.z };
	}

	step(dt) {
		if (this.state === 'foot') this._walk(dt);
		else if (this.state === 'mounting' || this.state === 'dismounting') this._transition(dt);
		else if (this.state === 'seated') {
			const t = this.truck;
			const seat = t.toWorld({ x: -0.9, y: 1.12, z: 0 });
			this.position = { x: seat.x, y: seat.y, z: seat.z };
			this.body.setNextKinematicTranslation({ x: seat.x, y: seat.y + 3, z: seat.z });
		}
	}

	_walk(dt) {
		const sim = this.sim;
		const i = this.input;
		const len = Math.hypot(i.forward, i.strafe);
		const carryingSlow = this.carrying ? 0.7 : 1;
		const sp = (i.run && !this.carrying ? RUN : WALK) * carryingSlow;
		let mx = 0;
		let mz = 0;
		if (len > 0.01) {
			const f = i.forward / Math.max(1, len);
			const s = i.strafe / Math.max(1, len);
			// yaw 0 looks along +X; +Z is to the right.
			const cx = Math.cos(this.yaw);
			const sz = -Math.sin(this.yaw);
			mx = (cx * f - sz * s) * sp;
			mz = (sz * f + cx * s) * sp;
		}
		this.vy = Math.max(-20, this.vy - 9.81 * dt);
		const desired = { x: mx * dt, y: this.vy * dt, z: mz * dt };
		this.cc.computeColliderMovement(this.collider, desired, undefined, groups(GROUP.PLAYER, GROUP.STATIC | GROUP.TRAILER | GROUP.PALLET | GROUP.TRUCK));
		const mv = this.cc.computedMovement();
		if (this.cc.computedGrounded()) this.vy = 0;
		const p = this.body.translation();
		const np = { x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z };
		if (np.y < -30) {
			np.x = 36;
			np.y = 2;
			np.z = 13;
			this.vy = 0;
		}
		this.body.setNextKinematicTranslation(np);
		this.position = { x: np.x, y: np.y - HALF - RADIUS, z: np.z };
		this.speed = Math.hypot(mv.x, mv.z) / dt;
		this.walkPhase += this.speed * dt * 1.9;
		void sim;
	}

	_transition(dt) {
		const tr = this.transition;
		tr.t += dt;
		const k = clamp(tr.t / MOUNT_TIME, 0, 1);
		const e = k * k * (3 - 2 * k);
		const truck = this.sim.trucks.get(tr.truckId);
		const seat = truck.seatWorld();
		const entry = truck.entryPointWorld();
		const standEye = { x: entry.x, y: entry.y + EYE, z: entry.z };
		const [a, b] = this.state === 'mounting' ? [standEye, seat] : [seat, standEye];
		// Arc up over the step: grab handle, foot on step, swing in.
		const lift = Math.sin(e * Math.PI) * 0.35;
		tr.eye = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) + lift, z: lerp(a.z, b.z, e) };
		if (k >= 1) {
			if (this.state === 'mounting') {
				this.state = 'seated';
				truck.seated = true;
				this.yaw = truck.yaw;
				this.pitch = -0.08;
				this.sim.emit('seated', { truck: truck.id });
			} else {
				this.state = 'foot';
				this.truckId = null;
				this.position = { x: entry.x, y: entry.y, z: entry.z };
				this.body.setTranslation({ x: entry.x, y: entry.y + HALF + RADIUS + 0.02, z: entry.z }, true);
				this.sim.emit('dismounted', { truck: truck.id });
			}
			this.transition = null;
		}
	}

	canMount(truck) {
		if (this.state !== 'foot') return { ok: false, message: 'You are not on foot.' };
		if (this.carrying) return { ok: false, message: 'Put the cylinder down before climbing on.' };
		if (truck.tipped) return { ok: false, message: 'The truck is on its side.' };
		if (this.sim.taggedOut && this.sim.taggedOut.has(truck.id)) return { ok: false, message: `${truck.id} is tagged out of service.` };
		if (Math.abs(truck.speed) > 0.2) return { ok: false, message: 'Never board a moving truck.' };
		const e = truck.entryPointWorld();
		const d = dist2d(e.x, e.z, this.position.x, this.position.z);
		if (d > 1.5) return { ok: false, message: 'Walk to the step on the left side of the truck.' };
		return { ok: true };
	}

	mount(truck) {
		const c = this.canMount(truck);
		if (!c.ok) return c;
		this.state = 'mounting';
		this.truckId = truck.id;
		this.transition = { t: 0, truckId: truck.id, eye: this.eye() };
		this.sim.emit('mounting', { truck: truck.id });
		return { ok: true, message: 'Three points of contact: hand on the grab handle, foot on the step.' };
	}

	dismount() {
		const truck = this.truck;
		if (this.state !== 'seated' || !truck) return { ok: false, message: 'You are not seated on a truck.' };
		if (truck.seatbelt) return { ok: false, message: 'Unbuckle the seatbelt first (B).' };
		this.sim.safety.onDismount(truck);
		truck.seated = false;
		this.state = 'dismounting';
		this.transition = { t: 0, truckId: truck.id, eye: this.eye() };
		this.sim.emit('dismounting', { truck: truck.id });
		return { ok: true, message: 'Face the truck and climb down using the grab handle.' };
	}

	/** Look direction as a unit vector. */
	lookDir() {
		const cp = Math.cos(this.pitch);
		return { x: Math.cos(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.sin(this.yaw) * cp };
	}

	snapshot() {
		const eye = this.eye();
		return {
			state: this.state,
			position: [this.position.x, this.position.y, this.position.z],
			eye: [eye.x, eye.y, eye.z],
			yaw: this.yaw,
			pitch: this.pitch,
			truck: this.truckId,
			carrying: this.carrying,
			ppe: { ...this.ppe },
			speed: this.speed,
			walkPhase: this.walkPhase,
		};
	}
}

export { rotate };
