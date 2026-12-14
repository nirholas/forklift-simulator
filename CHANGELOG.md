# Changelog

All notable changes to this project. Format: [Keep a Changelog](https://keepachangelog.com/);
versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-14

First npm release (`@nirholas/forklift-simulator`). Live site redeployed the same day. MIT licence.

### Added
- Headless deterministic Rapier simulation of a 5,000 lb LPG counterbalance forklift:
  warehouse, docks and trailers, LPG cylinder procedure, OSHA 1910.178-style scoring and
  shift objectives.
- Browser game with seven cameras, HUD, synthesised audio, keyboard, mouse and gamepad.
- Realistic graphics pass: Poly Haven scans, HDRI lighting, real props, post-processing.
- MCP server (stdio), autonomous fleet (auction plus cooperative A*), ML-DSA-65
  signed and replayable run records.
- Agent plugin for Claude Code, Cursor, Codex and Gemini; MCP Registry `server.json`;
  Smithery config; llms.txt; SEO landing page.
- Seeded truck defects for the pre-shift inspection (shift mode; MCP `world_create({ defects: true })`) with a tag-out flow, a spare truck, and a `DEFECTIVE_TRUCK_OPERATED` rule (1910.178(p)(1)).
- Six sourced forklift guides with Markdown mirrors, `llms-full.txt`, explicit AI-crawler robots policy, `/.well-known/security.txt`.
- Touch controls for phones and tablets: a virtual stick, look-drag and cab buttons. Prompt
  rows can be tapped.
- `world_delete` MCP tool (18 tools in total).
- `allowedOrigins` option for the postMessage bridge.
- Real 404 page, Content-Security-Policy and HSTS headers.
- ESLint, Prettier, `.editorconfig`, a CI workflow with pinned actions, issue and PR
  templates, SECURITY.md, CONTRIBUTING.md.

### Fixed
- Untrusted run records are validated and bounded before replay: game and version, seed
  range, at most 3 h of sim time, at most 2M inputs, 16 MB documents.
- Loads dropped by autonomous trucks no longer count against the player.
- The MCP server exits cleanly when its client disconnects (no EPIPE crash).

[Unreleased]: https://github.com/nirholas/forklift-simulator/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/nirholas/forklift-simulator/releases/tag/v0.1.0
