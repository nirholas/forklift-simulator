# Directory and registry listings (prepared; owner submits)

The npm package must be published first. Every MCP listing below installs it with
`npx -y @nirholas/forklift-simulator`.

| Where | What to submit | Status |
|---|---|---|
| Official MCP Registry | `server.json` at the repo root (`io.github.nirholas/forklift-simulator`). Run `mcp-publisher login github` then `mcp-publisher publish` | Ready. Needs npm publish + GitHub login |
| Smithery | `smithery.yaml` at the repo root; add the repo at smithery.ai/new | Ready |
| Glama | Add the repo at glama.ai/mcp/servers (it reads the README + package) | Ready |
| PulseMCP | Submit form at pulsemcp.com/submit with the one-liner below | Ready |
| mcp.so | Submit at mcp.so/submit | Ready |
| Claude Code plugin marketplace | `.claude-plugin/marketplace.json`: users run `/plugin marketplace add nirholas/forklift-simulator` | Works now from GitHub |
| Cursor / Codex | `.cursor-plugin/marketplace.json`, `.agents/plugins/marketplace.json` | Works now from GitHub |
| Gemini CLI | `gemini extensions install https://github.com/nirholas/forklift-simulator` | Works now from GitHub |

**MCP one-liner:** Operate a realistic physics forklift and warehouse: drive, lift, change
LPG cylinders, work docks, run an autonomous fleet, and sign or verify runs with ML-DSA-65.

## Awesome lists (open a PR only after the owner OKs it)

| List | Section | Entry |
|---|---|---|
| punkpeye/awesome-mcp-servers | 🎮 Gaming | `- [nirholas/forklift-simulator](https://github.com/nirholas/forklift-simulator) 📇 🏠 - Drive a physics forklift in a warehouse sim: pallets, LPG, docks, autonomous fleet, ML-DSA-65 signed replays.` |
| wong2/awesome-mcp-servers | Community Servers | `- **[Forklift Simulator](https://github.com/nirholas/forklift-simulator)** - Physics forklift and warehouse sim for agents: driving, pallets, fleet swarms, signed replays.` |
| A maintained three.js or WebGL showcase list (owner to pick one that is still active) | Games / Simulation | `- [Forklift Simulator](https://forklift-simulator.pages.dev) - Realistic forklift game on three.js + Rapier, OSHA-scored shifts.` |

## Good first issues to seed

1. Add an electric (Class I) counterbalance spec from a published spec sheet.
2. Randomly seeded inspection defects (flat tire, cracked fork heel, leaking coupler) and tag-out flow.
3. Wheel chocks as an alternative to the dock restraint.
4. Per-axle weight readout for the trailer (23 CFR 658.17 limits).
5. Translate the HUD strings (i18n extraction).
6. Pinwheel load-pattern helper for the outbound trailer.
7. Settings toggle for the seatbelt interlock option.
