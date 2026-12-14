// Regression tests for the 2026-12-14 audit (AGENT_LEDGER.md A1, A2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSim, run } from './helpers.mjs';
import { validateRecord, replay, REPLAY_LIMITS, record, outcome } from '../src/sim/replay.js';

const base = () => ({ v: 1, game: 'forklift-simulator', seed: 1, settings: { pedestrians: false }, setup: [], startTick: 0, endTick: 120, inputs: [] });

test('A1: validateRecord rejects oversized or malformed records', () => {
	assert.equal(validateRecord(base()), true);
	assert.throws(() => validateRecord({ ...base(), endTick: REPLAY_LIMITS.maxTicks + 1 }), /endTick/);
	assert.throws(() => validateRecord({ ...base(), endTick: 1.5 }), /endTick/);
	assert.throws(() => validateRecord({ ...base(), game: 'other' }), /forklift-simulator/);
	assert.throws(() => validateRecord({ ...base(), seed: 0 }), /seed/);
	assert.throws(() => validateRecord({ ...base(), inputs: 'x' }), /inputs/);
	assert.throws(
		() =>
			validateRecord({
				...base(),
				inputs: [
					[5, 'x', 'key', {}],
					[2, 'x', 'key', {}],
				],
			}),
		/order/,
	);
	assert.throws(() => validateRecord({ ...base(), inputs: [[1, 'zz']] }), /malformed/);
	assert.throws(() => validateRecord({ ...base(), settings: [] }), /settings/);
	assert.throws(() => validateRecord(null), /object/);
});

test('A1: replay refuses an unbounded record before doing any work', async () => {
	await assert.rejects(() => replay({ ...base(), endTick: 1e12 }), /endTick/);
});

test('A1: a small valid record replays to the same outcome', async () => {
	const sim = await newSim();
	const rec = record(sim);
	sim.command('mount');
	run(sim, 1);
	const want = outcome(sim);
	const { outcome: got } = await replay({ ...rec.toJSON(sim.tick) });
	assert.equal(got.score, want.score);
	assert.deepEqual(got.truck, want.truck);
});

test('A2: a pallet the player never handled can fall without costing the player points', async () => {
	const sim = await newSim();
	const p = sim.addPallet({ id: 'DROP-1', position: [0, 3.0, 22], yaw: 0, load: { type: 'blocks', massKg: 900, height: 0.6 } });
	run(sim, 2.5);
	assert.ok(p.body.translation().y < 0.2, 'pallet fell to the floor');
	assert.equal(sim.safety.violations.filter((v) => v.code === 'DROPPED_LOAD').length, 0);
});

test('A2: a pallet that just left the player truck forks and falls is the player’s drop', async () => {
	const sim = await newSim();
	const p = sim.addPallet({ id: 'DROP-2', position: [2, 3.0, 22], yaw: 0, load: { type: 'blocks', massKg: 900, height: 0.6 } });
	p.lastCarrier = sim.playerTruckId;
	p.lastCarriedAt = sim.time;
	run(sim, 2.5);
	assert.equal(sim.safety.violations.filter((v) => v.code === 'DROPPED_LOAD').length, 1);
});

test('A2: a drop by an autonomous truck is not charged to the player', async () => {
	const sim = await newSim();
	const p = sim.addPallet({ id: 'DROP-3', position: [4, 3.0, 22], yaw: 0, load: { type: 'blocks', massKg: 900, height: 0.6 } });
	p.lastCarrier = 'AGV-1';
	p.lastCarriedAt = sim.time;
	run(sim, 2.5);
	assert.equal(sim.safety.violations.filter((v) => v.code === 'DROPPED_LOAD').length, 0);
});
