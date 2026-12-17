# Forklift Simulator remote MCP server (Cloudflare Worker)

Serves the tools in `../mcp/tools.mjs` over MCP Streamable HTTP at `/mcp`. One Durable Object
(`McpSession`, SQLite-backed, so it runs on the Workers Free plan) per MCP session holds that
session's worlds in memory.

## Rapier on Workers

Workers refuse to compile WebAssembly from bytes at runtime, which is how
`@dimforge/rapier3d-compat` loads its inlined base64 Wasm. `build-rapier.mjs` (run by wrangler
before every build) writes `generated/rapier.mjs`, a copy of the package whose `init()` gets the
Wasm as an uploaded module (`import wasm from './rapier_wasm3d_bg.wasm'`), and
`generated/rapier_wasm3d_bg.wasm`, decoded from the same base64. `wrangler.jsonc` aliases
`@dimforge/rapier3d-compat` to the generated copy. The sim code is unchanged.

## Run locally

```sh
npm ci                     # repo root
npm --prefix worker ci
npm run worker:dev         # http://localhost:8787/mcp, no Cloudflare login needed
npm run test:worker        # starts wrangler dev and drives it with the MCP SDK client
```

For signing locally, put `FORKLIFT_VERIFIER_SEED=<64 hex chars>` in `worker/.dev.vars` (ignored by git).

## Deploy

```sh
npx --prefix worker wrangler login
openssl rand -hex 32 | npx --prefix worker wrangler secret put FORKLIFT_VERIFIER_SEED   # optional: enables run_sign
npm run worker:deploy
```

The first deploy creates the `McpSession` Durable Object class (migration `v1`) and the two
rate-limit namespaces. Then add the `workers.dev` URL to `../server.json` (a `remotes` entry of
type `streamable-http`) and to the README. Leave `remotes` out until the URL answers.

## Limits (`vars` in wrangler.jsonc)

| Var | Default | Meaning |
|---|---|---|
| `MAX_WORLDS` | 2 | worlds per session (every world is a full Rapier simulation in the object's memory) |
| `MAX_SIM_SECONDS_PER_CALL` | 30 | physics per tool call (x120 steps); keeps a call well inside the 30 s Durable Object CPU limit |
| `MAX_BODY_BYTES` | 1048576 | request body cap (also caps `run_verify` documents) |
| `SESSION_IDLE_MINUTES` | 15 | idle sessions are freed by an alarm |
| `ALLOWED_ORIGINS` | empty | comma-separated browser origins; empty allows any `https` origin and `http://localhost` |

Per-IP rate limits are the `RATE_LIMITER` (120 requests/min) and `SESSION_LIMITER` (10 new
sessions/min) bindings.
