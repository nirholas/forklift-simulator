// Estimated trailer axle loads and a load-pattern helper.
//
// Pure and deterministic: plain numbers in, plain numbers out (no Rapier, no DOM).
// The trailer is treated as a rigid beam on two supports: the kingpin (on the
// tractor's fifth wheel, or the landing gear while it sits at the dock) and the
// centre of the rear tandem. Each pallet's weight is split between them by
// lever arm. Geometry and tare are ESTIMATES for a typical 53 ft dry van; see
// docs/research/operations.md ("Trailer axle loads").
import { PALLET } from './specs.js';

const LB = 0.45359237;

export const TRAILER_AXLES = Object.freeze({
	kingpinFromNose: 0.91, // estimate: 36 in kingpin setback, measured from the nose
	kingpinToTandem: 12.5, // estimate: ~41 ft kingpin to rear-axle centre (common slider setting)
	tareKg: 6800, // estimate: ~15,000 lb empty 53 ft dry van, centroid at mid-length
	tandemLimitKg: Math.round(34000 * LB), // 23 CFR 658.17: 34,000 lb on a tandem axle group
	kingpinLimitKg: Math.round(34000 * LB), // kingpin load lands on the tractor's drive tandem (same limit)
	rowPitch: PALLET.length + 0.08, // pallets loaded 2 wide, 48 in along the trailer
	sideOffset: 0.56, // pallet centre from the trailer centreline
	lateralTolerance: 0.1, // more than 10 % of the cargo on one side is flagged
});

const round = (v, d = 0) => {
	const k = 10 ** d;
	return Math.round(v * k) / k;
};

/**
 * @param {{ x: number, frontZ: number, rearZ: number, innerLength: number, innerWidth: number }} trailer
 *   Trailer geometry in world metres; the nose is at frontZ (< rearZ).
 * @param {Array<{ id: string, position: number[], massKg: number }>} pallets
 *   Candidate pallets (any; only those inside the trailer box count).
 */
export function trailerAxleLoads(trailer, pallets, C = TRAILER_AXLES) {
	const half = trailer.innerWidth / 2;
	const inside = pallets.filter((p) => {
		const [x, y, z] = p.position;
		return Math.abs(x - trailer.x) <= half && z >= trailer.frontZ && z <= trailer.rearZ && y > -0.5 && y < 3.5;
	});
	const dK = C.kingpinFromNose;
	const span = C.kingpinToTandem;
	let cargoKg = 0;
	let moment = 0; // kg * m about the nose
	let leftKg = 0;
	let rightKg = 0;
	let tandemCargo = 0;
	for (const p of inside) {
		const m = p.massKg;
		const d = p.position[2] - trailer.frontZ; // distance from the nose
		cargoKg += m;
		moment += m * d;
		tandemCargo += (m * (d - dK)) / span;
		// Facing the nose from the doors, left is -x.
		if (p.position[0] < trailer.x) leftKg += m;
		else rightKg += m;
	}
	const kingpinCargo = cargoKg - tandemCargo;
	const tareTandem = (C.tareKg * (trailer.innerLength / 2 - dK)) / span;
	const kingpinKg = kingpinCargo + (C.tareKg - tareTandem);
	const tandemKg = tandemCargo + tareTandem;

	// Slots: 2 across, rows from the nose. Load nose first, no gaps, keep sides even.
	const rows = Math.floor(trailer.innerLength / C.rowPitch);
	const rowOf = (z) => Math.min(rows - 1, Math.max(0, Math.floor((z - trailer.frontZ) / C.rowPitch)));
	const used = new Set(inside.map((p) => `${rowOf(p.position[2])}:${p.position[0] < trailer.x ? 'left' : 'right'}`));
	let next = null;
	for (let r = 0; r < rows && !next; r++) {
		const free = ['left', 'right'].filter((s) => !used.has(`${r}:${s}`));
		if (!free.length) continue;
		const side = free.length === 2 ? (leftKg <= rightKg ? 'left' : 'right') : free[0];
		next = {
			row: r + 1,
			side,
			position: [round(trailer.x + (side === 'left' ? -C.sideOffset : C.sideOffset), 2), 0, round(trailer.frontZ + (r + 0.5) * C.rowPitch, 2)],
		};
	}
	let lastRow = -1;
	for (const p of inside) lastRow = Math.max(lastRow, rowOf(p.position[2]));
	const gaps = [];
	for (let r = 0; r < lastRow; r++) for (const s of ['left', 'right']) if (!used.has(`${r}:${s}`)) gaps.push({ row: r + 1, side: s });

	const lateral = cargoKg > 0 ? (rightKg - leftKg) / cargoKg : 0;
	const warnings = [];
	if (tandemKg > C.tandemLimitKg) warnings.push('tandem-over');
	if (kingpinKg > C.kingpinLimitKg) warnings.push('kingpin-over');
	if (lateral > C.lateralTolerance) warnings.push('right-heavy');
	if (lateral < -C.lateralTolerance) warnings.push('left-heavy');
	if (gaps.length) warnings.push('gap');

	return {
		estimate: true,
		pallets: inside.length,
		cargoKg: round(cargoKg),
		cargoCgFromNoseM: cargoKg > 0 ? round(moment / cargoKg, 2) : null,
		kingpinKg: round(kingpinKg),
		tandemKg: round(tandemKg),
		cargoFrontPct: cargoKg > 0 ? round((kingpinCargo / cargoKg) * 100) : 0,
		leftKg: round(leftKg),
		rightKg: round(rightKg),
		limitsKg: { kingpin: C.kingpinLimitKg, tandem: C.tandemLimitKg },
		status: warnings.length ? warnings[0] : inside.length ? 'ok' : 'empty',
		warnings,
		gaps,
		next,
	};
}
