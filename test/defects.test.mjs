// Seeded defects and the tag-out flow (OSHA 1910.178(q)(7), (p)(1)).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSim, run, walkTo } from './helpers.mjs';
import { seedDefect, DEFECTS } from '../src/sim/defects.js';
import { INSPECTION_POINTS } from '../src/sim/tasks.js';

test('seedDefect is deterministic and only returns known defects', () => {
	const seen = new Set();
	for (let s = 1; s <= 200; s++) {
		const a = seedDefect(s);
		assert.equal(a, seedDefect(s));
		if (a) {
			assert.ok(DEFECTS[a]);
			seen.add(a);
		}
	}
	assert.ok(seen.size >= 4, 'defects vary across seeds');
});

test('defects are off unless enabled, and stay hidden until found', async () => {
	const off = await newSim();
	assert.equal(off.defect, null);
	const sim = await newSim({ settings: { forceDefect: 'fork-crack' } });
	assert.equal(sim.snapshot({ pallets: false }).defects.found, null, 'not revealed before inspection');
});

test('inspecting the defective point finds it; tag-out swaps to the spare truck', async () => {
	const sim = await newSim({ settings: { forceDefect: 'fork-crack' } });
	const t = sim.playerTruck;
	const forks = t.toWorld(INSPECTION_POINTS.find((p) => p.id === 'forks').at);
	walkTo(sim, forks.x + 0.6, forks.z);
	const r = sim.command('interact', { id: 'inspect:forks' });
	assert.ok(r.ok && /DEFECT/.test(r.message), r.message);
	assert.equal(sim.snapshot({ pallets: false }).defects.found.truck, 'FL-1');
	assert.ok(sim.tasks.objectives.some((o) => o.id === 'tagout'));
	const e = t.entryPointWorld();
	walkTo(sim, e.x, e.z);
	assert.ok(sim.interactables().some((i) => i.id === 'tagout:FL-1'));
	const tag = sim.command('interact', { id: 'tagout:FL-1' });
	assert.ok(tag.ok, tag.message);
	assert.equal(sim.playerTruckId, 'FL-2');
	assert.ok(sim.trucks.get('FL-2'));
	assert.equal(sim.operator.canMount(t).ok, false, 'tagged-out truck cannot be boarded');
	run(sim, 0.2);
	assert.ok(sim.tasks.done.has('tagout'));
	assert.equal(sim.tasks.done.has('inspect'), false, 'the spare needs its own inspection');
});

test('a dead horn is found by the operational check and never sounds', async () => {
	const sim = await newSim({ settings: { forceDefect: 'horn-dead' } });
	const t = sim.playerTruck;
	const e = t.entryPointWorld();
	walkTo(sim, e.x, e.z);
	sim.command('mount');
	run(sim, 2);
	sim.command('key', { position: 'on' });
	sim.setControls(null, { horn: true });
	run(sim, 0.2);
	assert.equal(t.horn, false);
	assert.ok(sim.defect.found);
	assert.equal(sim.tasks.operational.has('horn'), false);
});

test('driving a truck with a known defect is flagged under 1910.178(p)(1)', async () => {
	const sim = await newSim({ settings: { forceDefect: 'chain-slack' } });
	sim.discoverDefect();
	const t = sim.playerTruck;
	t.seated = true;
	sim.operator.state = 'seated';
	sim.operator.truckId = t.id;
	t.body.setLinvel({ x: -1.5, y: 0, z: 0 }, true);
	t.speed = -1.5;
	sim.safety.check();
	assert.ok(sim.safety.violations.some((v) => v.code === 'DEFECTIVE_TRUCK_OPERATED'));
});
