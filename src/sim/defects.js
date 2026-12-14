// Seeded truck defects for the pre-shift inspection.
//
// OSHA 1910.178(q)(7) requires the daily examination; (p)(1) says a truck found
// unsafe is taken out of service. With defects enabled, a seed may give FL-1
// one defect that only a proper walk-around (or the operational checks) finds.
// Finding it lets the operator tag the truck out and take the spare.
import { mulberry32 } from './layout.js';

export const DEFECTS = Object.freeze({
	'tire-cut': { point: 'tires', label: 'Deep cut and chunking in the left drive tire' },
	'fork-crack': { point: 'forks', label: 'Crack at the heel of the right fork' },
	'chain-slack': { point: 'chains', label: 'Lift chains unevenly tensioned' },
	'hydraulic-leak': { point: 'hoses', label: 'Hydraulic fluid weeping from a lift hose' },
	'coupler-leak': { point: 'lpg', label: 'Hiss and frost at the LPG coupler' },
	'horn-dead': { point: null, check: 'horn', label: 'Horn does not sound' },
});

/** Deterministic: same seed, same defect (or none). */
export function seedDefect(seed, chance = 0.45) {
	const rand = mulberry32((seed * 7919 + 13) >>> 0);
	if (rand() >= chance) return null;
	const ids = Object.keys(DEFECTS);
	return ids[Math.floor(rand() * ids.length)];
}
