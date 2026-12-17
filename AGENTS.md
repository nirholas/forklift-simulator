# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this is

Forklift Simulator: a realistic 3D forklift game for the browser (Three.js + Rapier physics)
with a headless simulation core that also powers an MCP server, an autonomous fleet ("swarm")
and post-quantum signed run records. Standalone at https://forklift-simulator.pages.dev/
and embedded on three.ws at /play/forklift.

## Layout

```
src/sim/          headless, deterministic simulation (no three.js, no DOM). Node and browser.
  specs.js        truck specs from published spec sheets; data-plate derate
  layout.js       the warehouse as data; static collision boxes
  world.js        Sim: Rapier world, docks, trailers, pallets, events, commands, interactions
  forklift.js     truck physics: ray-cast vehicle, rear steer, drivetrain, mast as colliders
  operator.js     person on foot (character controller), mount/dismount
  lpg.js          LPG cylinders, bracket, cage, cylinder-change procedure
  safety.js       OSHA 1910.178 style rules and scoring
  tasks.js        shift objectives, pre-shift inspection
  stability.js    stability triangle with dynamic CG projection
  autopilot.js    drives a truck with pedals/levers: pure pursuit, pick/place
  fleet.js        auction, cooperative A* with reservations, zone locks
  replay.js       input recorder and deterministic replay
src/pq/record.js  ML-DSA-65 signing and verification of run records
src/render/       three.js views built from the same layout (warehouse, forklift, props)
src/game.js       browser game loop, cameras, input, HUD, audio
src/agent/        WebMCP tools, window API, postMessage bridge for hosts (three.ws; allowedOrigins option)
src/ui/           HUD (hud.js) and touch controls (touch.js)
src/embed.js      mountForkliftSimulator(el, opts): the package entry
mcp/tools.mjs     the MCP tools, resources and prompts as a per-session factory (createForklift); no fs/env
mcp/server.mjs    MCP server (stdio) over the headless sim; mcp/protocol.mjs is a zero-dependency MCP core
worker/           remote MCP server (Streamable HTTP) on Cloudflare Workers; one Durable Object per session.
                  Own package (npm --prefix worker ci); build-rapier.mjs feeds Rapier its Wasm as a module
test/             node:test suites; mcp.e2e.mjs drives the server with the official SDK client
plugins/          agent plugin (Claude, Cursor, Codex) with the operate-forklift-simulator skill
docs/guides/      SEO guide sources (Markdown + front matter) -> public/guides/ via scripts/build-guides.mjs
docs/launch/      launch copy and directory listings (drafts; the owner posts and submits)
scripts/          serve-dist.mjs (dist/ with Pages headers), build-guides.mjs, polyhaven-pull.mjs,
                  sketchfab-catalog.mjs / sketchfab-pull.mjs (needs SKETCHFAB_API_TOKEN), credits.mjs
```

## Rules

- The sim must stay deterministic: no `Math.random`, no wall-clock time, iterate Maps in
  insertion order. Anything that changes state goes through `sim.command`, `sim.setControls`,
  `sim.setWalk` or `sim.setLook` so the recorder captures it (replays must match).
- Never import three.js or touch the DOM from `src/sim/`.
- Truck numbers come from published spec sheets (see `docs/research/operations.md`). Mark
  estimates as estimates.
- Run `npm run check` (lint, format check, build, sim tests) before pushing; add `npm run test:fleet`
  and `npm run test:e2e` when touching the fleet, autopilot or MCP server (plus `npm run test:worker`
  when touching mcp/tools.mjs, mcp/protocol.mjs or worker/).
- Untrusted run records go through `validateRecord` (src/sim/replay.js) before any replay.
- Guides: edit `docs/guides/*.md`, then `npm run guides` (regenerates public/guides, sitemap.xml,
  llms-full.txt). Every fact needs a source in docs/research/operations.md.
- Assets: only CC0 / CC-BY / MIT. Record every third-party asset and its licence in `ASSETS.md`.
  Strip manufacturer logos and trade dress.

## Commands

```
npm install
npm run dev        # game at http://localhost:5173
npm test           # sim tests
npm run test:e2e   # MCP server end to end
npm run test:worker # remote MCP Worker under wrangler dev, end to end (needs npm --prefix worker ci)
npm run mcp        # MCP server on stdio
npm run check      # lint + format check + build + sim tests
npm run serve:dist # dist/ with production headers (CSP) and real 404s
```
