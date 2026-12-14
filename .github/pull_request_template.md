## What and why

## Checks
- [ ] `npm run lint` and `npm run format:check`
- [ ] `npm test` (and `npm run test:fleet` / `npm run test:e2e` if you touched the fleet or MCP server)
- [ ] `npm run build`
- [ ] The sim stays deterministic: no `Math.random`, no wall-clock time in `src/sim/`
- [ ] New third-party assets are CC0 / CC-BY / CC-BY-SA and listed in `ASSETS.md`
