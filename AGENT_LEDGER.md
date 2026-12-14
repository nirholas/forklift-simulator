# forklift-simulator — agent ledger
Last run: 2026-12-14 · Status: done for now (pending re-runs listed under Failed)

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
- Ledger, recon and audit: cc9349d
- A1 untrusted replay bounds (`validateRecord`: game/version, seed, endTick ≤ 3 h, ≤ 2M ordered inputs, 16 MB doc cap, prototype keys stripped), A2 drop attribution (only FL-1's own loads within 8 s), A5 MCP world cap (8) + `world_delete`, EPIPE-safe MCP exit, lint fixes: 6c32a5a
- A4 real 404 page, A6 CSP/HSTS/Permissions-Policy + asset cache rules, A7 `allowedOrigins` for the postMessage bridge (default '*' by design, documented): e3a0609
- A3 touch controls (virtual stick, look-drag, cab buttons, tappable prompts): af2c018
- ESLint + Prettier + .editorconfig, CI workflow (SHA-pinned actions, read-only token), Dependabot for actions, issue/PR templates, `scripts/serve-dist.mjs` (Pages-like headers + real 404s), npm scripts `check`/`lint`/`format`/`guides`/`serve:dist`: 908cbe1
- SECURITY.md, CONTRIBUTING.md, CHANGELOG.md: e951f86
- Six sourced SEO guides + Markdown mirrors, sitemap (8 URLs), llms-full.txt, explicit AI-crawler robots policy, /.well-known/security.txt, guide links on landing page and llms.txt: 4a2babd
- serve-dist path guard rejects sibling dirs (self-review): 99065d7
- Prettier pass over the codebase (no behaviour change): 0f758f3
- README (architecture diagram, guides, troubleshooting, community links), AGENTS.md refresh, launch kit + listings drafts: 8a66a9f

## Verified
- `npm ci`, `npm run build` (repeated after every batch; JSON-LD in dist/index.html parses).
- `npm test` before changes: 10/10 pass. `test/hardening.test.mjs`: 6/6 pass (validateRecord, bounded replay, replay match, three drop-attribution cases).
- `npm run lint` clean; `npm run format:check` clean; `node --check` on every reformatted file.
- MCP e2e with the official SDK: tools/list returns 18 tools incl. `world_delete`; world_create OK. A full run timed out at the SDK's default 60 s on `truck_start` while host load was ~40–66; the test now passes a 15 min per-call timeout (re-run pending, see Failed).
- `scripts/serve-dist.mjs`: `/` returns CSP + HSTS headers, unknown path returns 404, `/../package.json` returns 404.
- Static scan of the built bundles: the only CSP-sensitive constructs are `WebAssembly.instantiate(Streaming)` (Rapier, meshopt) covered by `'wasm-unsafe-eval'`; no eval/new Function; the one `new Worker` path is unused and blob workers are allowed.
- Live site: assets send `access-control-allow-origin: *` (README claim correct).

## Failed
- Browser checks (CSP boot, touch flow) could not complete: host load average 34–66 on 4 cores and the shared disk hit 100% (other sessions), so headless Chromium timed out or was killed. Scripts are ready in the scratch `pw/` (`csp-diag.mjs`, `browser-checks.mjs`); re-run them on an idle machine: `npm run build && npm run serve:dist` then the Playwright checks.
- Full MCP e2e not yet re-run to completion after the timeout fix (same load issue).

## Skipped
- Smart-contract checklist → no contracts.
- CLI checklist → only the MCP stdio bin; no human CLI.
- HTTP API / OpenAPI / x402 → there is no HTTP API; the MCP server is local stdio. A paid hosted MCP endpoint is possible later (owner decision).
- A2A agent card / did.json → the project exposes no network agent or identity.
- Rapier non-compat build (A11) → would break Node (MCP server, tests) without experimental WASM module flags; keep the compat build.
- Translated READMEs → maintenance cost too high this early; backlog.
- Telemetry/analytics → none added (owner decision, optional).
- Dark mode → the UI is already dark.

## Awaiting owner
- **Licence (blocking launch):** none exists. Recommendation: MIT for the code (matches three.js/noble; Rapier is Apache-2.0, compatible). Third-party assets keep their own licences (ASSETS.md). Add `LICENSE` and `"license": "MIT"` in package.json.
- **Deploy current main** (live site is behind: no guides, touch, CSP, 404): `npm ci && npm run build && npx wrangler pages deploy dist --project-name forklift-simulator --branch main` with CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID from `~/.config/forklift-simulator/cloudflare.env`. After deploy, check: `curl -sI https://forklift-simulator.pages.dev/ | grep -i content-security` and `curl -s -o /dev/null -w '%{http_code}' https://forklift-simulator.pages.dev/nope` → 404.
- **npm publish** `@nirholas/forklift-simulator` (needs npm login; `npm publish --access public --provenance` from CI is preferred). Unblocks `npx -y @nirholas/forklift-simulator` used by the plugin, Smithery and server.json.
- **MCP Registry / Smithery / Glama / PulseMCP / mcp.so / awesome lists:** exact steps and entry text in `docs/launch/listings.md`.
- **Launch posts:** drafts in `docs/launch/README.md`.
- **GitHub Actions:** CI is committed, but Actions are billing-locked on this account (per earlier notes), so it won't run until billing is fixed.
- **Sketchfab models:** needs a Sketchfab API token (`SKETCHFAB_API_TOKEN=... node scripts/sketchfab-pull.mjs --category forklift`). 1,228 redistributable models catalogued in `assets-catalog/sketchfab.json`.
- **Rotate the Cloudflare token** pasted in chat on 2026-12-13 once deploys move to CI.
- **Repo settings:** enable Discussions; add the social preview image (public/og.jpg) under Settings → General.

## Backlog (impact / effort)
1. Fleet robustness with 3+ trucks (high / medium): manoeuvre planning for right-angle stacking, deadlock detection, retry with alternate slots; add a 3-truck test with a throughput threshold.
2. three.ws 3D AI agents as warehouse people + an LLM supervisor (high / medium): the user asked for this; mount three.ws avatars through its SDK, the supervisor talks via the three.ws agents API.
3. Licensed Sketchfab forklift(s) with separated mast/forks/wheels and a truck picker (high / medium, needs token).
4. Seeded inspection defects and the tag-out flow (medium / small).
5. PWA offline cache for the game shell (medium / small).
6. HUD i18n + translated README (medium / medium).
7. Hosted remote MCP (Streamable HTTP) on Workers, optionally x402-priced (medium / medium, owner decision).
8. Per-axle trailer weight readout and load-pattern helper (low / small).

## Ideas for other repos
- `scripts/serve-dist.mjs`: test Cloudflare Pages `_headers` (CSP) and 404s locally in any static-site repo.
- `scripts/build-guides.mjs`: Markdown → SEO pages with JSON-LD, Markdown mirrors, sitemap and llms-full.txt.
- `validateRecord` pattern: validate and bound untrusted replay/signed documents before doing work.
- `scripts/sketchfab-catalog.mjs`: licence-filtered Sketchfab catalogue (CC0/BY/BY-SA, game rips blocked).
