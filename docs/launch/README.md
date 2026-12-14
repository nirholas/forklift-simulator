# Launch kit

Drafts for the owner to post. Nothing here has been posted or submitted. Every claim matches
the code as of 2026-12-14. Don't add numbers you can't point to.

## Copy blocks

**One-liner:** A realistic 3D forklift simulator in your browser: real physics, OSHA-scored
shifts, and an MCP server so AI agents can drive it too.

**Short (≈200 chars):** Free browser forklift sim on Rapier physics. Inspect the truck,
change the propane tank, stack racks, load trailers, scored against OSHA 1910.178. Open
source, with an MCP server for AI agents.

**Long:** Forklift Simulator is a free, open-source 3D forklift game that runs in any WebGL
browser. You clock in on foot, gear up, do the pre-shift inspection, change the LPG
cylinder, then unload a semi trailer, put pallets away in the racking and load the outbound
trailer. The truck is built from published spec-sheet numbers for a 5,000 lb LPG
counterbalance forklift. The mast and forks are part of its rigid body, so loads move the
real centre of gravity and the truck can tip. An evaluator scores the shift against OSHA
29 CFR 1910.178. The same physics runs headless behind an MCP server (18 tools), an
autonomous fleet that bids for jobs, and ML-DSA-65 signed, replayable run records.

**Tags:** forklift simulator, forklift game, warehouse, simulation, three.js, rapier,
webgl, browser game, OSHA, MCP, AI agents, multi-agent, post-quantum

**Links:** https://forklift-simulator.pages.dev · https://github.com/nirholas/forklift-simulator

**Screenshots:** `docs/media/cab.jpg`, `docs/media/overhead.jpg`, `docs/media/menu.jpg`,
`public/og.jpg` (1200×630).

## Show HN

**Title:** Show HN: Forklift Simulator – realistic forklift physics in the browser, drivable by AI agents

**First comment:**
> I wanted a forklift sim that gets the job right, not just the driving. Every number
> comes from a published spec sheet or operator manual: wheelbase, weight, lift and lower
> speeds, tilt angles, the capacity derate. The forks and mast are colliders on the truck's
> Rapier rigid body, so a high load really shifts the centre of gravity. There's no
> scripted tip-over.
>
> The shift covers the boring-but-real parts: the pre-shift inspection, the propane
> cylinder change (close the valve, run the line dry, locating pin, hand-tight coupler, leak
> check), and trailer restraints and levelers. Unrestrained trailers creep away from the dock.
>
> The sim core has no rendering, so it also runs in Node. That let me put an MCP server in
> front of it. Agents can start the truck, pick and place pallets, or run an autonomous fleet
> (contract-net auction plus cooperative A* with reservations). Runs are recorded by input
> tick and signed with ML-DSA-65. A verifier replays them headlessly and countersigns the
> score.
>
> Known rough edges: the fleet with 3+ trucks still has jobs that fail and get re-auctioned,
> and the forklift model is procedural until I add licensed scans. Feedback welcome,
> especially from people who drive forklifts for a living.

## Product Hunt

- **Name:** Forklift Simulator
- **Tagline:** Realistic forklift physics in your browser, and an MCP server for AI agents
- **Description:** the long copy above.
- **First comment:** a shortened version of the HN comment.
- **Topics:** Games, Education, Developer Tools, Artificial Intelligence

## Reddit (read each subreddit's self-promo rules first)

| Subreddit | Angle | Title |
|---|---|---|
| r/threejs | Tech | I built a forklift sim on three.js + Rapier where the mast is part of the rigid body (loads move the real CG) |
| r/WebGames | Play | Forklift Simulator: free, in-browser, realistic (inspection, propane change, trailer loading) |
| r/forklift | Realism | I made a free sim that scores you against OSHA rules: what did I get wrong? |
| r/mcp | Agents | An MCP server that lets Claude drive a physics forklift (18 tools, deterministic, signed replays) |
| r/gamedev | Build | How I made forklift physics feel right: rear-steer Ackermann, inching pedal, stability triangle |

## X / Bluesky thread

1. I built a forklift simulator that runs in your browser, and AI agents can drive it too.
   🔗 forklift-simulator.pages.dev [cab.jpg]
2. The truck uses real spec-sheet numbers: 5,000 lb LPG counterbalance, 65 in wheelbase,
   rear-wheel steer, a triplex mast with free lift. Lift a heavy load high and the centre of
   gravity really moves. [overhead.jpg]
3. It's the whole job: pre-shift inspection, propane cylinder change, dock restraints and
   levelers, racking, trailers. An evaluator scores you against OSHA 1910.178.
4. The physics core has no rendering, so it runs headless behind an MCP server. Claude can
   start the truck, pick pallets, or run an autonomous fleet that bids for jobs.
5. Every run is recorded by tick and signed with ML-DSA-65 (post-quantum). A verifier
   replays it and countersigns the score. Open source: github.com/nirholas/forklift-simulator

## LinkedIn

> Forklifts account for a steady share of workplace fatalities, and roughly a quarter of
> those deaths are tip-overs (NIOSH 2001-109). I built a free browser simulator to make the
> procedures that prevent them tangible: the stability triangle, the pre-shift inspection,
> the propane change, trailer restraints. Every rule is tied to its OSHA clause. It isn't
> certification, but it's a safe place to make mistakes. forklift-simulator.pages.dev

## Long-form article outline (dev.to / Hashnode)

**Title:** "Making forklift physics honest: a three.js + Rapier deep-dive"

1. Why a forklift (and why realism).
2. Spec sheets to colliders: the truck frame, mass breakdown that matches published axle
   loads, re-posed mast colliders.
3. Rear-steer Ackermann past 90°, torque-converter creep, the inching pedal.
4. The stability triangle as code (dynamic CG projection).
5. Determinism, replays and ML-DSA-65 signatures.
6. An MCP server over a physics world; the fleet auction and cooperative A*.
7. What's still rough.

## Demo video script (60 s)

0–5 s title over the cab view · 5–15 walk to the PPE station, gloves on · 15–25 propane
change at the cage · 25–35 start up, horn at the aisle, pick a pallet · 35–45 rack
put-away, STAB bar · 45–55 trailer: restraint green, leveler, load · 55–60 end card with the
URL and "AI agents can drive it too".

## Launch checklist

- [ ] Choose a licence (see `AGENT_LEDGER.md` → Awaiting owner)
- [ ] Deploy the current `main` to Cloudflare Pages (command in the ledger)
- [ ] Publish `@nirholas/forklift-simulator` to npm so `npx -y @nirholas/forklift-simulator` works
- [ ] Re-record README screenshots after deploy
- [ ] Seed good-first-issues (list in `docs/launch/listings.md`)
- [ ] Pick a timing (HN: weekday morning US Eastern)
