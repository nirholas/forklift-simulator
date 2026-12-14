// Input recording and deterministic replay.
//
// A run is fully described by its seed, its settings and the inputs applied at
// each tick. Replaying those inputs in the headless sim reproduces the run, so
// a score can be checked by anyone (and countersigned by a verifier) instead
// of being trusted.
import { Sim } from './world.js';

export class Recorder {
	constructor(sim) {
		this.seed = sim.seed;
		this.settings = { ...sim.settings };
		this.startTick = sim.tick;
		this.inputs = [];
		this.setup = sim.setup ? [...sim.setup] : [];
		this._lastLook = null;
	}
	controls(tick, truck, partial) {
		this.inputs.push([tick, 'c', truck, { ...partial }]);
	}
	walk(tick, input) {
		this.inputs.push([tick, 'w', { ...input }]);
	}
	look(tick, yaw, pitch) {
		const y = Math.round(yaw * 1e4) / 1e4;
		const p = Math.round(pitch * 1e4) / 1e4;
		if (this._lastLook && this._lastLook[0] === y && this._lastLook[1] === p) return;
		this._lastLook = [y, p];
		this.inputs.push([tick, 'l', y, p]);
	}
	command(tick, name, args) {
		this.inputs.push([tick, 'x', name, { ...args }]);
	}
	toJSON(endTick) {
		return { v: 1, game: 'forklift-simulator', seed: this.seed, settings: this.settings, setup: this.setup, startTick: this.startTick, endTick, inputs: this.inputs };
	}
}

/** Attach a recorder to a sim. Looks are routed through it too. */
export function record(sim) {
	sim.recorder = new Recorder(sim);
	const setLook = sim.setLook.bind(sim);
	sim.setLook = (yaw, pitch) => {
		const y = Math.round(yaw * 1e4) / 1e4;
		const p = Math.round(pitch * 1e4) / 1e4;
		sim.recorder.look(sim.tick, y, p);
		setLook(y, p);
	};
	return sim.recorder;
}

/** Summary of a sim's outcome: what a verifier compares. */
export function outcome(sim) {
	const t = sim.playerTruck.body.translation();
	return {
		tick: sim.tick,
		score: sim.safety.score,
		violations: sim.safety.violations.map((v) => v.code),
		objectives: [...sim.tasks.done.keys()],
		truck: [round(t.x), round(t.y), round(t.z)],
	};
}
const round = (v) => Math.round(v * 100) / 100;

/** Limits for replaying records from untrusted sources (a verifier service). */
export const REPLAY_LIMITS = Object.freeze({
	maxTicks: 120 * 60 * 60 * 3, // three hours of simulated time
	maxInputs: 2_000_000,
	maxSeed: 1_000_000,
});

/** Throws a descriptive Error if a record is malformed or exceeds the limits. */
export function validateRecord(rec, limits = REPLAY_LIMITS) {
	if (!rec || typeof rec !== 'object') throw new Error('record must be an object');
	if (rec.game !== 'forklift-simulator' || rec.v !== 1) throw new Error('not a forklift-simulator v1 record');
	if (!Number.isInteger(rec.seed) || rec.seed < 1 || rec.seed > limits.maxSeed) throw new Error('seed out of range');
	if (!Number.isInteger(rec.endTick) || rec.endTick < 0 || rec.endTick > limits.maxTicks) throw new Error(`endTick must be an integer in 0..${limits.maxTicks}`);
	if (!Array.isArray(rec.inputs) || rec.inputs.length > limits.maxInputs) throw new Error(`inputs must be an array of at most ${limits.maxInputs}`);
	if (rec.settings !== undefined && (typeof rec.settings !== 'object' || rec.settings === null || Array.isArray(rec.settings))) throw new Error('settings must be an object');
	const kinds = new Set(['c', 'w', 'l', 'x']);
	let last = 0;
	for (const ev of rec.inputs) {
		if (!Array.isArray(ev) || !Number.isInteger(ev[0]) || !kinds.has(ev[1])) throw new Error('malformed input event');
		if (ev[0] < last) throw new Error('input events out of order');
		last = ev[0];
	}
	return true;
}

/** Re-run a recording headlessly and return its outcome. */
export async function replay(rec, { onProgress, limits = REPLAY_LIMITS } = {}) {
	validateRecord(rec, limits);
	const settings = { ...(rec.settings || {}) };
	for (const k of Object.keys(settings)) if (k === '__proto__' || k === 'constructor' || k === 'prototype') delete settings[k];
	const sim = await Sim.create({ seed: rec.seed, settings });
	if ((rec.setup || []).includes('free')) sim.applyFreeMode();
	let i = 0;
	const inputs = rec.inputs;
	while (sim.tick < rec.endTick) {
		while (i < inputs.length && inputs[i][0] <= sim.tick) {
			const ev = inputs[i++];
			if (ev[1] === 'c') sim.setControls(ev[2], ev[3]);
			else if (ev[1] === 'w') sim.setWalk(ev[2]);
			else if (ev[1] === 'l') sim.setLook(ev[2], ev[3]);
			else if (ev[1] === 'x') sim.command(ev[2], ev[3]);
		}
		sim.step();
		if (onProgress && sim.tick % 1200 === 0) onProgress(sim.tick / rec.endTick);
	}
	return { sim, outcome: outcome(sim) };
}
