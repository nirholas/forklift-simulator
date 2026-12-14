---
name: operate-forklift-simulator
description: Operate the Forklift Simulator MCP server - a deterministic Rapier physics warehouse with an LPG counterbalance forklift, docks, trailers, pallets and an autonomous fleet. Use when asked to drive or test a forklift, practise or evaluate OSHA forklift procedures (pre-shift inspection, LPG cylinder change, dock safety), move pallets, run or debug multi-agent warehouse fleets, or sign/verify a run with post-quantum ML-DSA-65.
---

# Operating Forklift Simulator

The `forklift-simulator` MCP server runs the same physics as the browser game, headless and
deterministic: a world only advances when a tool advances it, and the same seed plus the same
inputs always gives the same result.

## Coordinates and places (seed 1)

- Metres. +X is east, +Z is south, +Y up. Warehouse floor x -40..40, z -25..25.
- FL-1 (the LPG truck) parks at about (33.5, 19). Board from its **left** side step.
- PPE station (gloves, glasses): (39.5, 13.4). Propane cage, outside the east door: (42.4, 15.2).
- Dock doors D1-D4 on the north wall at x = -15, -5, 5, 15. Inbound trailer T-IN at D2,
  outbound T-OUT at D3. Dock control panels sit just right of each door.
- Rack rows run east-west between x -21.9 and 21.9; travel aisles are at both ends.

## Fast path

1. `world_create` (`freeMode: true, startFuel: 1` to skip paperwork) or just call any tool.
2. `truck_start` walks to FL-1, climbs on, belts up, starts the engine, releases the brake.
3. `truck_goto`, `truck_pick_pallet`, `truck_place_pallet` drive with the autopilot.
4. `shift_report` for the score; `run_sign` for an ML-DSA-65 signed record.

## Doing it by hand (what the evaluator watches)

- Seatbelt before travel. Neutral to crank (`truck_command key start`, ~1 s, then `key on`).
- Horn (`truck_controls horn: true`) before every intersection and doorway.
- Travel with forks 4-6 in (0.10-0.15 m) off the floor and tilted back; never travel or turn
  with the load raised; tilt forward only over the rack.
- Leaving the truck: forks flat on the floor, neutral, parking brake, key off.
- Docks: engage the trailer restraint, open the door, deploy the leveler before entering a
  trailer. Unrestrained trailers creep away from the dock each time you drive in.

## Defects and tag-out

With `world_create({ defects: true })` a seed may hide a defect on FL-1 (cut tire, cracked
fork heel, slack chains, hydraulic leak, leaking LPG coupler or dead horn). Inspection
points and the horn check reveal it in `world_state.defects.found`. Don't drive it: climb
down, key off, `operator_interact tagout:FL-1`, then inspect and use the spare FL-2.

## LPG cylinder change (interaction ids, in order)

`ppe:gloves`, `ppe:glasses` at the PPE station, then at the back of FL-1:
`lpg:close-valve` (let the engine run until it stalls), `lpg:disconnect`, `lpg:unlatch`,
`lpg:lift-off`; at the cage `cage:store-empty:N` then `cage:take-full:N`; back at the truck
`lpg:mount`, `lpg:align-pin`, `lpg:latch`, `lpg:connect`, `lpg:open-valve`, `lpg:leak-check`.
Use `operator_walk` to get in reach and `operator_interact` (no id) to list what is in reach.

## Fleet

`fleet_spawn` (demo on for an endless workload, off for your own jobs), `fleet_dispatch` to
post a pallet move, `world_advance` to let it run, `fleet_status` to see bids, phases and
completed jobs. Jobs are auctioned (contract-net) and routed with cooperative A* on the same
geometry the physics uses.

## Verifying a run

`run_verify` with `replay: true` checks every ML-DSA-65 signature, re-runs the recorded inputs
and countersigns if the outcome matches. A mismatch means the record was edited or produced
by a different sim version.
