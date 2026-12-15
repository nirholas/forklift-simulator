import test from 'node:test';
import assert from 'node:assert/strict';
import { trailerAxleLoads, TRAILER_AXLES as C } from '../src/sim/axles.js';
import { TRAILER } from '../src/sim/layout.js';
import { newSim } from './helpers.mjs';

// A trailer on the z axis: nose at z = -16, doors at z = 0.
const T = { x: 0, frontZ: -TRAILER.innerLength, rearZ: 0, innerLength: TRAILER.innerLength, innerWidth: TRAILER.innerWidth };
const at = (d, side, massKg, id = `${d}${side}`) => ({ id, position: [side === 'left' ? -0.56 : 0.56, 0.035, T.frontZ + d], massKg });
const tareTandem = (C.tareKg * (T.innerLength / 2 - C.kingpinFromNose)) / C.kingpinToTandem;

test('empty trailer carries only its tare, split by lever arm', () => {
	const a = trailerAxleLoads(T, []);
	assert.equal(a.pallets, 0);
	assert.equal(a.cargoKg, 0);
	assert.equal(a.kingpinKg + a.tandemKg, C.tareKg);
	assert.equal(a.tandemKg, Math.round(tareTandem));
	assert.equal(a.status, 'empty');
	assert.deepEqual(a.next, { row: 1, side: 'left', position: [-0.56, 0, Math.round((T.frontZ + C.rowPitch / 2) * 100) / 100] });
});

test('a pallet over the kingpin loads the kingpin, one over the tandem loads the tandem', () => {
	const front = trailerAxleLoads(T, [at(C.kingpinFromNose, 'left', 1000)]);
	assert.equal(front.kingpinKg - (C.tareKg - Math.round(tareTandem)), 1000);
	assert.equal(front.cargoFrontPct, 100);
	const rear = trailerAxleLoads(T, [at(C.kingpinFromNose + C.kingpinToTandem, 'left', 1000)]);
	assert.equal(rear.tandemKg, Math.round(tareTandem + 1000));
	assert.equal(rear.cargoFrontPct, 0);
	// Midway: half each. Totals always balance (static equilibrium).
	const mid = trailerAxleLoads(T, [at(C.kingpinFromNose + C.kingpinToTandem / 2, 'right', 800)]);
	assert.equal(mid.cargoFrontPct, 50);
	assert.ok(Math.abs(mid.kingpinKg + mid.tandemKg - (C.tareKg + 800)) <= 1);
});

test('pallets outside the trailer box do not count', () => {
	const a = trailerAxleLoads(T, [
		{ id: 'dock', position: [0, 0, 2], massKg: 900 },
		{ id: 'beside', position: [3, 0, -5], massKg: 900 },
	]);
	assert.equal(a.pallets, 0);
});

test('hint: nose first, lighter side next, gaps and lateral imbalance flagged', () => {
	const r1 = C.rowPitch / 2;
	const one = trailerAxleLoads(T, [at(r1, 'left', 1200)]);
	assert.deepEqual([one.next.row, one.next.side], [1, 'right']);
	assert.ok(one.warnings.includes('left-heavy'));
	const row = trailerAxleLoads(T, [at(r1, 'left', 1200), at(r1, 'right', 900)]);
	// Row 1 full; the right side is lighter, so row 2 starts on the right.
	assert.deepEqual([row.next.row, row.next.side], [2, 'right']);
	assert.equal(row.leftKg, 1200);
	assert.equal(row.rightKg, 900);
	assert.ok(row.warnings.includes('left-heavy'));
	const even = trailerAxleLoads(T, [at(r1, 'left', 1000), at(r1, 'right', 1000)]);
	assert.equal(even.status, 'ok');
	const gap = trailerAxleLoads(T, [at(r1 + 2 * C.rowPitch, 'left', 500), at(r1 + 2 * C.rowPitch, 'right', 500)]);
	assert.equal(gap.status, 'gap');
	assert.deepEqual(gap.gaps[0], { row: 1, side: 'left' });
	assert.equal(gap.gaps.length, 4);
});

test('a full trailer has no next slot; overweight tandem is flagged', () => {
	const rows = Math.floor(T.innerLength / C.rowPitch);
	const full = [];
	for (let r = 0; r < rows; r++) for (const s of ['left', 'right']) full.push(at((r + 0.5) * C.rowPitch, s, 600));
	assert.equal(trailerAxleLoads(T, full).next, null);
	const heavy = [];
	for (let r = rows - 4; r < rows; r++) for (const s of ['left', 'right']) heavy.push(at((r + 0.5) * C.rowPitch, s, 2000));
	const a = trailerAxleLoads(T, heavy);
	assert.ok(a.tandemKg > C.tandemLimitKg);
	assert.ok(a.warnings.includes('tandem-over'));
});

test('world state exposes deterministic axle loads for every trailer', async () => {
	const s1 = (await newSim()).snapshot({ pallets: false });
	const s2 = (await newSim()).snapshot({ pallets: false });
	assert.deepEqual(
		s1.trailers.map((t) => t.axles),
		s2.trailers.map((t) => t.axles),
	);
	const tin = s1.trailers.find((t) => t.id === 'T-IN');
	const tout = s1.trailers.find((t) => t.id === 'T-OUT');
	assert.equal(tin.axles.pallets, 10);
	assert.ok(tin.axles.cargoKg > 0);
	assert.ok(Math.abs(tin.axles.kingpinKg + tin.axles.tandemKg - (tin.axles.cargoKg + C.tareKg)) <= 1);
	assert.equal(tout.axles.pallets, 0);
	assert.equal(tout.axles.next.row, 1);
	assert.equal(typeof tout.x, 'number');
});
