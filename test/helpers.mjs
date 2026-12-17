import { Sim } from '../src/sim/index.js';

export async function newSim(opts = {}) {
	return Sim.create({ seed: 1, settings: { pedestrians: false, ...(opts.settings || {}) }, ...opts });
}
export function run(sim, seconds, each) {
	for (let i = 0; i < Math.round(seconds * 120); i++) {
		if (each) each();
		sim.step();
	}
}
/** Put the operator at a world point (on foot). */
export function walkTo(sim, x, z) {
	sim.operator.body.setTranslation({ x, y: 1, z }, true);
	run(sim, 0.3);
}
export function seatAndStart(sim) {
	const e = sim.playerTruck.entryPointWorld();
	walkTo(sim, e.x, e.z);
	return mountAndStart(sim);
}
/**
 * Like seatAndStart, but the operator really walks to the truck. walkTo moves
 * the body directly, which a recording cannot contain, so a run that will be
 * replayed has to get there through recorded inputs.
 */
export function walkAndStart(sim) {
	const e = sim.playerTruck.entryPointWorld();
	const away = () => Math.hypot(e.x - sim.operator.position.x, e.z - sim.operator.position.z);
	for (let i = 0; i < 30 * 120 && away() > 0.3; i++) {
		const p = sim.operator.position;
		sim.setLook(Math.atan2(-(e.z - p.z), e.x - p.x), 0);
		if (i === 0) sim.setWalk({ forward: 1, strafe: 0, run: false });
		sim.step();
	}
	sim.setWalk({ forward: 0, strafe: 0, run: false });
	if (away() > 0.3) throw new Error(`did not reach the truck: ${away().toFixed(2)} m away`);
	return mountAndStart(sim);
}
function mountAndStart(sim) {
	const t = sim.playerTruck;
	const r = sim.command('mount');
	if (!r.ok) throw new Error(r.message);
	run(sim, 2);
	sim.command('seatbelt', { on: true });
	sim.command('key', { position: 'start' });
	run(sim, 1.2);
	sim.command('key', { position: 'on' });
	return t;
}
