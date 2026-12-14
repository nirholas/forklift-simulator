---
title: The forklift stability triangle, load centre and capacity derate, explained
description: Why counterbalance forklifts tip, with the numbers - the stability triangle, combined centre of gravity, the load-centre derate formula, and why raised loads, forward tilt and turning are dangerous.
slug: forklift-stability-triangle
---

# The forklift stability triangle

A counterbalance forklift is a see-saw. The front axle is the pivot, the load sits on one
side, and the truck plus its counterweight sit on the other. Tip-overs account for about a
quarter of forklift deaths (NIOSH Alert 2001-109), and almost all of them come from the
physics below.

## Three points, not four

A sit-down counterbalance truck rests on **three effective points**: the two front tyre
patches and the **pivot pin at the centre of the rear steer axle**. The rear axle swings
on that pin, so the rear wheels don't add rigid support. The triangle joining these three
points is the **stability triangle** (OSHA training materials; ANSI/ITSDF B56.1 §4.4).

The truck is stable while the **combined centre of gravity** (truck plus load) stays
inside the triangle. Acceleration matters too: braking, turning and slopes tilt the
effective gravity vector, so the test is where gravity minus acceleration, drawn through
the combined centre of gravity, meets the floor.

## Real numbers: a 5,000 lb truck

From the published axle loads of a 5,000 lb pneumatic LPG truck (Toyota 8FGU25 class:
7,840 lb unloaded, 65 in wheelbase, 18.5 in from front axle to fork face):

- The unloaded centre of gravity is **40.3 in behind the front axle**.
- Counter-moment: 7,840 lb × 40.3 in ≈ **315,900 lb·in**.
- Rated load moment: 5,000 lb × (18.5 + 24) in = **212,500 lb·in**.
- Static tipping load at a 24 in load centre: 315,900 / 42.5 ≈ **7,430 lb**.

So the rated capacity is about **67% of the static tipping load**. The margin is there for
braking, slopes, raised loads and forward tilt.

## Load centre and the capacity derate

Capacity is rated at a **load centre**: the distance from the fork face to the load's
centre of gravity, usually 24 in. Push the load's centre out and the moment grows, so the
allowed weight falls. At a constant moment about the front axle:

```
W_allowed = W_rated × (d + LC_rated) / (d + LC)
```

Here `d` is the distance from the front axle to the fork face. For the truck above:

| Load centre | Allowed load |
|---|---|
| 24 in | 5,000 lb |
| 30 in | about 4,380 lb |
| 36 in | about 3,900 lb |
| 48 in | about 3,200 lb |

Many trainers teach the simpler, more conservative `W × 24 / LC`. **The truck's data plate
and load chart override both.** Tall masts also derate with height: on this class of truck
a 189 in triplex mast loses a few percent of capacity at full height, mostly because of
**lateral** stability.

## Why the classic mistakes tip trucks

- **Raising the load** lifts the combined centre of gravity, so a small lean or a little
  braking moves its projection outside the triangle.
- **Tilting forward with the load high** moves the load outward and adds moment. Tilt
  forward only directly over the stack (OSHA 1910.178(o)(5)).
- **Turning fast when empty:** an unloaded truck's centre of gravity sits far back, near
  the narrow rear tip of the triangle, so it tips sideways more easily than a truck carrying
  a load low.
- **Turning on a ramp** puts the side of the triangle downhill. Never turn on a grade.

## In a tip-over

**Don't jump.** Stay in the seat with the seatbelt on, grip the steering wheel, brace your
feet and lean away from the direction of the tip. That is the guidance in operator
manuals and NIOSH 2001-109.

## See it happen

[Forklift Simulator](/) runs on rigid-body physics: the forks and mast are part of the
truck's body, so a load really moves the centre of gravity. The dashboard's STAB bar shows
your margin to the edge of the triangle, including braking and cornering.

*Engineering summary for awareness. Always follow your truck's data plate and load chart.*
