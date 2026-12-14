# forklift-simulator — agent ledger
Last run: 2026-12-14 · Status: in progress

## Project
Forklift Simulator is a browser game (Vite 8, Three.js 0.187, @dimforge/rapier3d-compat 0.21), plain ES modules, Node ≥ 20. `src/sim/` is a headless, deterministic Rapier simulation: an LPG counterbalance truck, warehouse, docks, LPG cylinder procedure and OSHA-style scoring. It powers the game (`src/game.js`), an MCP stdio server (`mcp/server.mjs`, 17 tools), an autonomous fleet (`src/sim/fleet.js`) and ML-DSA-65 signed, replayable run records (`src/pq/record.js`, `src/sim/replay.js`). Hosted on Cloudflare Pages at https://forklift-simulator.pages.dev.
Build: `npm ci && npm run build`. Tests: `npm test` (sim), `npm run test:fleet`, `npm run test:e2e` (MCP via the official SDK). Run: `npm run dev`; MCP: `npm run mcp`.
Type: app (game + static site) and library (embed + headless sim) with an MCP server. No contracts, no CLI apart from the MCP bin, no HTTP API.

## Recon (2026-12-14)
- Fresh clone at 77300c7. Working tree clean; no previous ledger.
- `npm ci` OK. `npm run build` OK. `npm audit` reports 0 vulnerabilities (a glob override is already in place).
- `npm test`: 10/10 pass. It took 10.6 min because the host was at load ~40 on 4 cores; it is ~30 s on an idle machine.
- Live site: pages.dev serves assets with `access-control-allow-origin: *` (the README claim holds). Unknown paths return 200 with index.html (soft 404).

## Audit findings (severity · effort)
| # | Sev | Where | Finding |
|---|---|---|---|
| A1 | medium | mcp/server.mjs `run_verify` | Replays an untrusted record with no bound on `endTick`, input count or document size: CPU/memory DoS for whoever runs the server. |
| A2 | medium | src/sim/world.js `_updatePallets` | `DROPPED_LOAD` is charged to the player for any pallet that falls or tips, including ones an autonomous truck dropped. |
| A3 | medium | README.md "Touch controls work on phones and tablets" | False: `Input.touch` exists but no UI ever sets it, so mobile users can't drive. |
| A4 | medium | public/ (no 404.html) | Every unknown URL returns 200 + the game page (soft 404s for search engines; `models/forklifts/index.json` probe got HTML). |
| A5 | low | mcp/server.mjs `createWorld` | Unbounded world creation (each holds a Rapier world): memory exhaustion; no way to free a world. |
| A6 | low | public/_headers | No Content-Security-Policy, HSTS or frame policy. |
| A7 | low | src/agent/webmcp.js | The postMessage RPC accepts calls from any origin and posts events to `*`. Only game state is exposed and embedding is a feature, so: document it and add an `allowedOrigins` option. |
| A8 | low | src/sim/replay.js | Determinism across JS engines: V8 (Chrome, Node) replays match; Firefox/Safari `Math.sin`/`atan2` may differ in the last ulp, so verifying their records can fail. Document it. |
| A9 | low | repo | No LICENSE, CONTRIBUTING, SECURITY.md, CHANGELOG, CI workflow, lint/format config, .editorconfig, issue templates. |
| A10 | low | src/sim/fleet.js | With 3+ trucks some jobs fail and get re-auctioned (known; see Backlog). |
| A11 | info | dist | Rapier compat bundle is 4.3 MB (1.67 MB gzip; base64 WASM). The non-compat build would be smaller, but it needs a WASM bundler plugin. |

## Done

## Verified

## Failed

## Skipped

## Awaiting owner

## Backlog

## Ideas for other repos
