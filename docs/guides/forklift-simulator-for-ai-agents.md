---
title: Forklift Simulator for AI agents - MCP server, fleet swarms and signed runs
description: Let Claude and other AI agents operate a physics forklift through the Model Context Protocol - 18 tools for driving, pallets, LPG, docks and an autonomous fleet - with ML-DSA-65 post-quantum signed, replayable runs.
slug: forklift-simulator-for-ai-agents
---

# Forklift Simulator for AI agents

Forklift Simulator's physics core has no rendering, so it runs in Node as well as in the
browser. An **MCP (Model Context Protocol) server** puts that core in front of AI agents.
Claude, or any MCP client, can walk the warehouse, start a truck, drive with real pedals
and levers, pick and place pallets, change the LPG cylinder, work the docks and run an
autonomous fleet, all in the same deterministic world as the game.

## Install

```sh
git clone https://github.com/nirholas/forklift-simulator.git
cd forklift-simulator && npm install
claude mcp add forklift-simulator -- node "$PWD/mcp/server.mjs"
```

## The 18 tools

| Group | Tools |
|---|---|
| World | `world_create`, `world_state`, `world_advance`, `world_delete` |
| Truck by hand | `truck_controls`, `truck_command` |
| Truck autopilot | `truck_start`, `truck_goto`, `truck_pick_pallet`, `truck_place_pallet` |
| On foot | `operator_walk`, `operator_interact` |
| Fleet | `fleet_spawn`, `fleet_dispatch`, `fleet_status` |
| Scoring and proof | `shift_report`, `run_sign`, `run_verify` |

Worlds are deterministic and advance only when a tool advances them. The same seed and the
same calls always give the same result.

## Try these prompts

- "Create a world and work the shift objectives like a certified forklift operator.
  Narrate every OSHA-relevant decision, and finish with `run_sign`."
- "Spawn three autonomous trucks, dispatch pallet moves, and report throughput and any
  stuck jobs."
- "Verify this signed run with replay and write a short operator evaluation."

## Autonomous fleet (swarm)

Fleet trucks get jobs through a **contract-net auction**: each idle truck bids its estimated
cost, and the lowest bid wins. Routes come from **cooperative A*** over a space-time
reservation table, on an occupancy grid built from the same geometry as the physics. Zone
locks let only one truck manoeuvre in a pick or drop zone at a time. The autopilot then
drives each truck through the physics, with pedals, steering and the fork levers. There's
no teleporting.

## Post-quantum signed runs

Every input is recorded by tick. `run_sign` signs the run record (seed, settings, inputs,
outcome) with **ML-DSA-65**, the NIST FIPS 204 post-quantum signature. `run_verify` checks
the signatures. With `replay: true` it re-runs the inputs headlessly, compares the outcome
and countersigns on a match. OSHA requires operator evaluations at least every three years
(1910.178(l)(4)(iii)), so evaluation records need signatures that stay sound for years.

## In the browser

The game also exposes WebMCP tools (`navigator.modelContext`, where the browser provides
it), a `window.forkliftSimulator` API, and a postMessage RPC for host pages. three.ws uses
the RPC to embed it.

Source: [github.com/nirholas/forklift-simulator](https://github.com/nirholas/forklift-simulator)
