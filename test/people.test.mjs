// Warehouse workers (src/sim/people.js): determinism, replay compatibility,
// and the rules for driving around people.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newSim, run, seatAndStart, walkAndStart } from './helpers.mjs';
import { record, replay, outcome } from '../src/sim/replay.js';
import { peopleCount } from '../src/sim/people.js';

const drive = (sim, t, steer = 0) => {
	sim.command('parking-brake', { on: false });
	sim.command('direction', { direction: 'F' });
	sim.setControls(t.id, { accelerator: 0.6, steer });
};

/** Park a worker at a point (test only) so they stay put. */
function plant(sim, p, x, z) {
	Object.assign(p, { x, z, state: 'work', dwell: 1e9, path: [] });
}

/** A point `ahead` metres in front of the truck. */
function ahead(t, ahead) {
	const tip = t.forkTipWorld();
	const pos = t.body.translation();
	const len = Math.hypot(tip.x - pos.x, tip.z - pos.z);
	return [pos.x + ((tip.x - pos.x) / len) * ahead, pos.z + ((tip.z - pos.z) / len) * ahead];
}

test('people are off by default and clamped to 0..8', async () => {
	const sim = await newSim();
	assert.equal(sim.people.length, 0);
	assert.deepEqual(sim.snapshot({ pallets: false }).people, []);
	assert.equal(peopleCount(undefined), 0);
	assert.equal(peopleCount('3'), 3);
	assert.equal(peopleCount(1e9), 8);
	assert.equal(peopleCount(-2), 0);
	assert.equal(peopleCount('x'), 0);
});

test('workers walk seeded routes and the same seed gives the same walk', async () => {
	const a = await newSim({ seed: 5, settings: { pedestrians: false, people: 4 } });
	const b = await newSim({ seed: 5, settings: { pedestrians: false, people: 4 } });
	const c = await newSim({ seed: 6, settings: { pedestrians: false, people: 4 } });
	const start = a.snapshot({ pallets: false }).people;
	assert.notDeepEqual(c.snapshot({ pallets: false }).people, start);
	let walked = 0;
	run(a, 20, () => (walked += a.people.filter((p) => p.state === 'walk').length));
	run(b, 20);
	const sa = a.snapshot({ pallets: false }).people;
	assert.equal(sa.length, 4);
	assert.deepEqual(sa, b.snapshot({ pallets: false }).people);
	assert.ok(walked > 0);
	assert.notDeepEqual(
		sa.map((p) => p.position),
		start.map((p) => p.position),
	);
	const L = a.layout.building;
	for (const p of sa) assert.ok(p.position[0] > L.minX && p.position[0] < L.maxX && p.position[2] > L.minZ && p.position[2] < L.maxZ, JSON.stringify(p));
});

test('a recorded run with people replays to the same outcome and positions', async () => {
	const sim = await newSim({ seed: 2, settings: { pedestrians: false, people: 3 } });
	const rec = record(sim);
	const t = walkAndStart(sim);
	drive(sim, t, 0.2);
	run(sim, 6);
	sim.setControls(t.id, { accelerator: 0, brake: 1 });
	run(sim, 2);
	const want = outcome(sim);
	const json = JSON.parse(JSON.stringify(rec.toJSON(sim.tick)));
	assert.equal(json.settings.people, 3);
	const { sim: again, outcome: got } = await replay(json);
	assert.deepEqual(got, want);
	assert.deepEqual(again.snapshot({ pallets: false }).people, sim.snapshot({ pallets: false }).people);
});

test('a record without the people setting (made before workers existed) replays with none', async () => {
	const sim = await newSim({ seed: 3 });
	const rec = record(sim);
	const t = walkAndStart(sim);
	drive(sim, t);
	run(sim, 4);
	const want = outcome(sim);
	const json = JSON.parse(JSON.stringify(rec.toJSON(sim.tick)));
	delete json.settings.people;
	const { sim: again, outcome: got } = await replay(json);
	assert.equal(again.people.length, 0);
	assert.deepEqual(got, want);
});

test('driving at a worker is a violation, and the worker stops and watches the truck', async () => {
	const sim = await newSim({ settings: { pedestrians: false, people: 1 } });
	const t = seatAndStart(sim);
	const w = sim.people[0];
	const [x, z] = ahead(t, 9);
	plant(sim, w, x, z);
	drive(sim, t);
	const events = [];
	for (let i = 0; i < 12 * 120 && !sim.safety.violations.some((v) => v.code === 'PEDESTRIAN_PROXIMITY'); i++) {
		sim.step();
		events.push(...sim.drainEvents());
	}
	const v = sim.safety.violations.find((v) => v.code === 'PEDESTRIAN_PROXIMITY');
	assert.ok(v, JSON.stringify(sim.safety.violations));
	assert.equal(v.person, 'W-1');
	assert.equal(w.watching, t.id);
	assert.ok(events.some((e) => e.type === 'near-miss' && e.person === 'W-1' && e.truck === t.id));
});

test('a walking worker yields to a truck coming at them', async () => {
	const sim = await newSim({ settings: { pedestrians: false, people: 1 } });
	const t = seatAndStart(sim);
	const w = sim.people[0];
	const [x, z] = ahead(t, 8);
	const [fx, fz] = ahead(t, 30);
	Object.assign(w, { x, z, state: 'walk', path: [[fx, fz]] });
	drive(sim, t);
	let yielded = false;
	run(sim, 4, () => (yielded ||= w.state === 'yield'));
	assert.ok(yielded);
});

test('nobody under the raised forks: 1910.178(m)(2)', async () => {
	const sim = await newSim({ settings: { pedestrians: false, people: 1 } });
	const t = seatAndStart(sim);
	sim.setControls(t.id, { lift: 1 });
	for (let i = 0; i < 8 * 120 && t.forkHeight < 1; i++) sim.step();
	sim.setControls(t.id, { lift: 0 });
	assert.ok(t.forkHeight > 0.7, `fork height ${t.forkHeight}`);
	const [x, z] = ahead(t, Math.hypot(t.forkTipWorld().x - t.body.translation().x, t.forkTipWorld().z - t.body.translation().z) - 0.4);
	plant(sim, sim.people[0], x, z);
	run(sim, 0.5);
	const v = sim.safety.violations.find((v) => v.code === 'PERSON_UNDER_FORKS');
	assert.ok(v, JSON.stringify(sim.safety.violations));
	assert.equal(v.ref, '1910.178(m)(2)');
});
