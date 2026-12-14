# Security policy

## Reporting a vulnerability

Please report security issues privately through
[GitHub security advisories](https://github.com/nirholas/forklift-simulator/security/advisories/new),
not public issues. Include what you found, how to reproduce it, and the impact you expect.
You should get a first response within a week.

## Scope

- **The website** (forklift-simulator.pages.dev): a static site with no accounts, cookies or
  server-side code. It sends a Content-Security-Policy and HSTS (`public/_headers`).
- **The MCP server** (`mcp/server.mjs`): runs locally over stdio. Untrusted run records are
  validated and bounded before replay (`validateRecord` in `src/sim/replay.js`); a server
  holds at most 8 worlds.
- **Signed run records** (`src/pq/record.js`): ML-DSA-65 (NIST FIPS 204) via
  `@noble/post-quantum`. The browser keeps its device signing seed in `localStorage`, so a
  device signature only says "this browser produced this record". A *verifier* signature
  means a server replayed the inputs and got the same outcome.
- **The postMessage bridge** (`src/agent/webmcp.js`): by default any page that embeds the
  game can drive it, because embedding is a feature and only game state is reachable. Hosts
  can restrict it with `allowedOrigins`.

## Known limitations

- Replays are bit-exact on V8 (Chrome, Edge, Node). Records made in Firefox or Safari may
  not verify, because JavaScript engines may differ in the last bit of `Math.sin` and similar.
