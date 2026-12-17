<p align="center">
  <a href="https://forklift-simulator.pages.dev/"><img src="docs/media/banner.svg" alt="Forklift Simulator: a realistic 3D forklift game on real physics, playable by humans and drivable by AI agents" width="100%"></a>
</p>

<p align="center">
  <a href="https://forklift-simulator.pages.dev/"><b>Play in your browser</b></a> ·
  <a href="#ai-agents-mcp-server">MCP server</a> ·
  <a href="#embed-it">Embed it</a> ·
  <a href="AGENTS.md">AGENTS.md</a> ·
  <a href="llms.txt">llms.txt</a>
</p>

<p align="center">Languages: <b>English</b> · <a href="README.es.md">Español</a></p>

Forklift Simulator is a free 3D forklift game that runs in the browser. You clock in on foot, put on your PPE, walk around the truck for the pre-shift inspection, climb on, buckle up, start the LPG engine and work a shift: unload an inbound semi trailer, put pallets away in the racking and load the outbound trailer. A safety evaluator scores the whole shift against OSHA 29 CFR 1910.178.

The physics core has no rendering, so it also runs in Node. That core powers an MCP server, which lets Claude and other AI agents drive the same trucks, run an autonomous fleet and sign their runs with a post-quantum signature.

<p align="center">
  <img src="docs/media/overhead.jpg" alt="Overhead view of the operator next to forklift FL-1 in its parking bay, with the shift objectives panel on the left" width="100%">
</p>

## What's in it

**A real truck, by the numbers.** The truck is a 5,000 lb (2.5 t) LPG pneumatic counterbalance forklift, built from published spec-sheet values for a Toyota 8FGU25-class truck. It has a 65 in wheelbase, rear-wheel steering with tail swing, torque-converter creep, an inching pedal, a triplex mast with free lift, 6° forward tilt, side shift, an 11 mph top speed and a data plate whose capacity derates with lift height and load centre. Every number and its source is in [docs/research/operations.md](docs/research/operations.md).

**Physics, not animation.** The truck runs on [Rapier](https://rapier.rs/). The forks, mast and carriage are part of its rigid body, so a heavy load carried high moves the centre of gravity. If you brake hard with the load raised or turn sharply when empty, the stability triangle warns you, and the truck can tip over.

**The whole job.** You do every task on foot or from the seat:

- the pre-shift inspection (14 points, visual and operational)
- a complete propane cylinder change at the cage
- dock work: doors, trailer restraints, dock levelers
- picking pallets, stacking racks and working inside 53 ft trailers, with estimated kingpin and tandem axle loads and a hint for where the next pallet goes
- parking and shutdown

**OSHA-style scoring.** The evaluator watches for these violations, each tied to a clause of 29 CFR 1910.178 or ANSI B56.1:

- no seatbelt, or no horn at intersections
- travelling with a raised load, or speeding
- overloads
- leaving the truck running unattended
- entering a trailer that isn't restrained

**People on the floor.** In a shift, warehouse workers walk seeded routes between pick faces, the dock staging lanes and the break room. They stop and watch any truck coming at them, and they look up when they hear a horn. Driving too close to someone, or letting anyone stand under raised forks (1910.178(m)(2)), costs points, and a near miss is reported. The workers are three.ws 3D avatars when those can be loaded, and simple hi-vis figures otherwise.

**A shift supervisor on the radio.** The supervisor briefs you at the start of the shift and reacts to violations, near misses and finished jobs. By default the lines come from fixed rules, with no network and no keys. A host page can voice the supervisor with its own LLM instead (see [Embed it](#embed-it)). The supervisor only talks: it never changes the run.

**Seven cameras.** Cab, chase, fork camera and orbit from the seat. First person, third person and overhead on foot. Press <kbd>C</kbd> to cycle through them.

<table>
  <tr>
    <td width="50%"><img src="docs/media/cab.jpg" alt="View from the forklift cab down a warehouse aisle lined with pallet racking, with an autonomous truck working in the distance"></td>
    <td width="50%"><img src="docs/media/menu.jpg" alt="Start menu with Start shift and Free drive buttons, over the shift checklist"></td>
  </tr>
  <tr>
    <td align="center"><sub>Cab view, with an autonomous truck down the aisle</sub></td>
    <td align="center"><sub>Start menu: a full shift, or free drive</sub></td>
  </tr>
</table>

It's a practice and awareness tool, not certified operator training. OSHA requires formal instruction, practical training and an evaluation on the actual truck.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Accelerator / brake | <kbd>W</kbd> / <kbd>S</kbd> | RT / LT |
| Steer (rear wheels) | <kbd>A</kbd> <kbd>D</kbd> | Left stick |
| Inching pedal | <kbd>Q</kbd> | LB |
| Direction lever F / N / R | <kbd>F</kbd> <kbd>N</kbd> <kbd>R</kbd> | D-pad |
| Lift / lower | <kbd>I</kbd> / <kbd>K</kbd> | Right stick up/down |
| Tilt back / forward | <kbd>J</kbd> / <kbd>L</kbd> | Right stick left/right |
| Side shift | <kbd>U</kbd> / <kbd>O</kbd> | D-pad left/right |
| Key (hold to start) | <kbd>T</kbd> | Start |
| Seatbelt / parking brake / horn | <kbd>B</kbd> / <kbd>P</kbd> / <kbd>H</kbd> | Y / B / X |
| Climb on / off, use | <kbd>E</kbd> | A |
| Camera | <kbd>C</kbd> | Back |
| Objectives / help / pause | <kbd>Tab</kbd> / <kbd>F1</kbd> / <kbd>Esc</kbd> | |

Touch controls work on phones and tablets: a virtual stick drives or walks, drag to look, and the on-screen buttons match the keys above.

### URL parameters

| Parameter | Effect |
|---|---|
| `?mode=shift` or `?mode=free` | Skip the menu and start a shift or free drive |
| `?quality=low\|medium\|high` | Rendering quality (shadows, ambient occlusion, pixel ratio) |
| `?fleet=3` | Add autonomous electric trucks that work alongside you |
| `?seed=7` | World seed |
| `?embed` | Hide the page content below the game, for iframes |
| `?lang=es` | HUD language: `en`, `es`, `pt-BR`, `fr`, `de`, `zh-CN`. Without it the game uses the language picked in the menu, then the browser language |
| `?people=0..8` | Warehouse workers in a shift (default 4) |
| `?avatars=off` | Draw the workers procedurally instead of fetching three.ws avatars |

## Run it locally

You need Node 20 or newer.

```sh
git clone https://github.com/nirholas/forklift-simulator.git
cd forklift-simulator
npm install
npm run dev          # game at http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/` |
| `npm test` | Simulation tests (physics, start-up interlocks, derate, LPG procedure) |
| `npm run test:fleet` | Autonomous fleet tests |
| `npm run test:e2e` | Starts the MCP server and drives it with the official MCP SDK client |
| `npm run mcp` | MCP server on stdio |
| `npm run test:worker` | Runs the remote MCP Worker under `wrangler dev` and drives it over Streamable HTTP (needs `npm --prefix worker ci`) |

## AI agents (MCP server)

`mcp/server.mjs` runs the same simulation headless over stdio. It is deterministic: a world only advances when a tool advances it, and the same seed with the same inputs always gives the same result. Each tool call returns the state an agent needs to decide its next step.

After cloning and running `npm install`, add it to Claude Code:

```sh
claude mcp add forklift-simulator -- node /absolute/path/to/forklift-simulator/mcp/server.mjs
```

Or add it to any MCP client config:

```json
{
  "mcpServers": {
    "forklift-simulator": {
      "command": "node",
      "args": ["/absolute/path/to/forklift-simulator/mcp/server.mjs"]
    }
  }
}
```

**18 tools**

| Group | Tools |
|---|---|
| World | `world_create`, `world_state`, `world_advance`, `world_delete` |
| Truck, by hand | `truck_controls` (pedals, steering, levers), `truck_command` (key, direction, seatbelt, parking brake, lights, mount) |
| Truck, autopilot | `truck_start`, `truck_goto`, `truck_pick_pallet`, `truck_place_pallet` |
| On foot | `operator_walk`, `operator_interact` (inspection points, LPG valve and coupler, PPE, dock controls) |
| Fleet | `fleet_spawn`, `fleet_dispatch`, `fleet_status` |
| Scoring and records | `shift_report`, `run_sign`, `run_verify` |

The server also exposes four resources (`forklift://specs`, `forklift://rules`, `forklift://layout` and `forklift://world/{id}/state`) and three prompts (`operator-shift`, `fleet-manager` and `evaluate-run`).

The [operate-forklift-simulator skill](plugins/forklift-simulator/skills/operate-forklift-simulator/SKILL.md) gives an agent the coordinates, the fast path and the procedures the evaluator checks. It ships as a plugin for Claude Code (`.claude-plugin/marketplace.json`) and as a Gemini CLI extension (`gemini-extension.json`).

### Remote MCP (Streamable HTTP)

`worker/` serves the same 18 tools, resources and prompts as a hosted MCP server on Cloudflare Workers, so an agent can connect by URL with nothing installed. The endpoint is `/mcp` (MCP Streamable HTTP, JSON responses).

There is no public hosted server yet. Deploy your own (see [worker/README.md](worker/README.md)), then connect with the URL Wrangler prints:

```sh
claude mcp add --transport http forklift-simulator https://<your-worker-host>/mcp
```

Each MCP session (`Mcp-Session-Id`) gets its own Durable Object that keeps that session's worlds in memory and runs its calls one at a time. `DELETE /mcp` ends the session; idle sessions end after 15 minutes. Hosted limits, set in `worker/wrangler.jsonc`:

| Limit | Default |
|---|---|
| Worlds per session | 2 |
| Simulated time per call | about 30 s (3,600 physics steps); longer requests stop early with `stepBudget.reached` in the result, so call again |
| Request body | 1 MiB |
| Requests per IP | 120 per minute, and 10 new sessions per minute |

`run_sign` and the countersignature in `run_verify` need the server's ML-DSA-65 key, set as the `FORKLIFT_VERIFIER_SEED` secret. Without it they fail with a clear message, and `run_verify` still checks signatures. Browser clients are allowed from any `https` origin and from `http://localhost` (`ALLOWED_ORIGINS` narrows this). The server sets no cookies and loads no trackers, and its landing page honours Global Privacy Control.

Run it locally with `npm --prefix worker ci && npm run worker:dev`; deploy with `npm run worker:deploy` (see [worker/README.md](worker/README.md)).

### In the browser

The running game exposes the same kind of tools through WebMCP (`navigator.modelContext`), where the browser provides it. It also exposes them on `window.forkliftSimulator`, and through `postMessage` for pages that host it in an iframe:

```js
await forkliftSimulator.call('forklift_command', { name: 'mount' });
await forkliftSimulator.call('forklift_controls', { accelerator: 0.4, steer: -0.2 });
const state = await forkliftSimulator.call('forklift_state');
```

## Autonomous fleet

The fleet trucks are autonomous electric counterbalance trucks that share the aisles with you. Jobs are auctioned to the cheapest idle truck (contract net). Routes are planned with cooperative A* over a space-time reservation table, and zone locks let only one truck manoeuvre in a zone at a time. The autopilot then drives each truck through the real physics, using pedals, steering and the fork levers, not by moving it directly. Try it with `?fleet=3` in the browser, or with `fleet_spawn` and `fleet_dispatch` over MCP.

## Signed, replayable runs

Every input is recorded by tick. `run_sign` produces a run record (seed, settings, inputs and outcome) signed with ML-DSA-65, the NIST FIPS 204 post-quantum signature. `run_verify` checks every signature. With `replay: true` it also re-runs the inputs in the headless sim, compares the outcome, and countersigns the score if it matches.

## Embed it

`src/embed.js` mounts the full game into any element. Install it from npm:

```sh
npm install @nirholas/forklift-simulator
```

```js
import { mountForkliftSimulator, HOSTED_ASSETS } from '@nirholas/forklift-simulator';

const game = await mountForkliftSimulator(document.getElementById('app'), {
  seed: 7,
  quality: 'medium',        // 'low' | 'medium' | 'high'
  fleet: 2,                 // autonomous trucks, 0-6
  lang: 'es',               // HUD language (default: saved choice, then the browser's)
  assetBase: HOSTED_ASSETS, // load textures, HDRI and models from the hosted copy
  people: 4,                // warehouse workers in a shift, 0-8
  avatars: true,            // false: procedural workers, no requests to three.ws
  supervisor: 'rules',      // 'rules' | false | { provider: 'three.ws', agentId }
});
game.newRun('free');        // or 'shift'
```

**Workers and supervisor.** The workers' avatars and animation clips are fetched from `https://three.ws`, which is the only third-party host in the CSP (`connect-src`). Nothing is fetched with `quality: 'low'`, with `avatars: false`, offline, or when the browser sends a Global Privacy Control signal. To voice the supervisor with your own LLM, post `{ type: 'forklift:supervisor', enable: true }` to the game's frame. The game then sends `{ type: 'forklift:supervisor-request', id, event, context, prompt, system }` for each event worth a remark. Answer within 8 s with `{ type: 'forklift:supervisor-reply', id, text }`, or the rule line is used. Supervisor lines also reach the host as `forklift:event` messages with `type: 'supervisor'`. A three.ws agent can be the supervisor through `https://three.ws/api/llm/anthropic?agent=<id>`. That needs no key, but the agent's owner must add the game's origin to the agent's embed policy.

The scanned textures, HDRI and props live in `public/`. Serve that folder yourself and pass its URL as `assetBase`, or use `HOSTED_ASSETS` to load them from forklift-simulator.pages.dev. If an asset fails to load, the game uses its procedural version instead.

The headless simulation works on its own, in Node or the browser, without three.js:

```js
import { Sim, Fleet } from '@nirholas/forklift-simulator/sim';

const sim = await Sim.create({ seed: 1 });
const fleet = new Fleet(sim, { count: 2 });       // autonomous trucks with a demo workload
for (let i = 0; i < 30 * 120; i++) sim.step();    // 30 simulated seconds at 120 Hz
for (const bot of fleet.snapshot().bots) console.log(bot.id, bot.phase, bot.position);
```

## How it fits together

```mermaid
flowchart LR
  subgraph Core["src/sim (headless, deterministic, Rapier)"]
    Sim[Sim world] --> Truck[Forklift physics]
    Sim --> Ops[Operator, LPG, docks]
    Sim --> Safety[OSHA scoring]
    Fleet[Fleet: auction + cooperative A*] --> Sim
    Rec[Recorder / replay] --> Sim
  end
  Game["Browser game (three.js, HUD, audio, touch)"] --> Sim
  MCP["MCP server (stdio or Streamable HTTP, 18 tools)"] --> Sim
  Web["WebMCP / window API / postMessage"] --> Game
  Rec --> PQ["ML-DSA-65 signed run records"]
  MCP --> PQ
```

## Forklift guides

Sourced how-to pages, generated from `docs/guides/` by `npm run guides`:
[driving and controls](https://forklift-simulator.pages.dev/guides/how-to-drive-a-forklift/) ·
[pre-shift inspection](https://forklift-simulator.pages.dev/guides/forklift-pre-shift-inspection-checklist/) ·
[propane tank change](https://forklift-simulator.pages.dev/guides/how-to-change-a-forklift-propane-tank/) ·
[stability triangle](https://forklift-simulator.pages.dev/guides/forklift-stability-triangle/) ·
[trailer loading](https://forklift-simulator.pages.dev/guides/loading-a-trailer-with-a-forklift/) ·
[for AI agents](https://forklift-simulator.pages.dev/guides/forklift-simulator-for-ai-agents/).

## Troubleshooting

| Problem | Fix |
|---|---|
| Black screen or "Could not start WebGL" | Enable hardware acceleration in your browser settings, or try `?quality=low`. |
| Low frame rate | `?quality=low` turns off shadows and post-processing; `medium` drops ambient occlusion. |
| The truck won't start | Sit down first, put the direction lever in **N**, hold <kbd>T</kbd>. If it cranks but won't fire, the LPG cylinder valve is closed or the cylinder is empty. |
| The truck won't move | Release the parking brake (<kbd>P</kbd>) and pick a direction (<kbd>F</kbd>/<kbd>R</kbd>). |
| The forks won't lift | The engine must be running (the pump is engine-driven). A whine with no movement means the relief valve: you hit something or you're overloaded. |
| A signed run fails `run_verify` | Records from Firefox or Safari may not replay bit-exactly on V8; see [SECURITY.md](SECURITY.md). |
| MCP calls time out | Physics-heavy tools (`truck_goto`, `truck_pick_pallet`) can take minutes on a slow machine; raise your client's request timeout. |

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for a five-minute setup and the ground rules (the sim
stays deterministic, realism needs a source). Report vulnerabilities privately; see
[SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Project layout

```
src/sim/          headless, deterministic simulation (Rapier, no three.js, no DOM)
src/render/       three.js views built from the same layout data
src/game.js       browser game loop, cameras, input, HUD, audio
src/agent/        WebMCP tools, window API, postMessage bridge
src/pq/           ML-DSA-65 run records
mcp/              MCP server over the headless sim (stdio); tools.mjs holds the tools
worker/           the same tools as a remote MCP server (Cloudflare Worker + Durable Objects)
plugins/          agent plugin and skill
docs/research/    sourced truck specs and operating procedures
```

[AGENTS.md](AGENTS.md) has the full layout and the rules for changing the code. The main one is that the sim must stay deterministic.

## Credits and licence

Built with [three.js](https://threejs.org/), [Rapier](https://rapier.rs/), [@noble/post-quantum](https://github.com/paulmillr/noble-post-quantum) and [Vite](https://vite.dev/). The props, textures and HDRI are CC0 assets from [Poly Haven](https://polyhaven.com/); [ASSETS.md](ASSETS.md) credits each one. The forklift model, the procedural textures and all the audio are original to this project.

The code is [MIT](LICENSE). Third-party assets keep their own licences, listed in [ASSETS.md](ASSETS.md).
