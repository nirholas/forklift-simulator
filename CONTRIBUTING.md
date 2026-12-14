# Contributing

Thanks for helping make the most realistic forklift simulator on the web.

## Five-minute setup

```sh
git clone https://github.com/nirholas/forklift-simulator.git
cd forklift-simulator
npm ci
npm run dev        # http://localhost:5173
npm run check      # lint, format check, build, sim tests
```

Node 20 or newer. The fleet tests (`npm run test:fleet`) and the MCP end-to-end test
(`npm run test:e2e`) run real physics for minutes. Run them when you touch `src/sim/fleet.js`,
`src/sim/autopilot.js` or `mcp/`.

## Ground rules

- **The simulation must stay deterministic.** No `Math.random`, `Date.now()` or
  `performance.now()` in `src/sim/`. Every state change goes through `sim.command`,
  `sim.setControls`, `sim.setWalk` or `sim.setLook`, so the recorder captures it and replays
  match. The test `same seed, same inputs: identical result` guards this.
- **`src/sim/` never imports three.js or touches the DOM.** It runs in Node too.
- **Realism needs a source.** Truck numbers, procedures and safety rules cite a spec sheet,
  an operator manual or an OSHA/ANSI clause (see `docs/research/operations.md`). Mark
  estimates as estimates.
- **Assets must be redistributable**: CC0, CC-BY or CC-BY-SA only. Run
  `node scripts/credits.mjs` to update `ASSETS.md`, and remove manufacturer logos.
- **Every bug fix gets a regression test.**

## Layout

See [AGENTS.md](AGENTS.md) for the module map. Changes to MCP tools need an update to the
tool table in the README and to `plugins/forklift-simulator/skills/operate-forklift-simulator/SKILL.md`.

## Commit style

Small commits with a clear subject (`fix:`, `feat:`, `docs:`, `test:`, `chore:`). Keep
`npm run check` green.
