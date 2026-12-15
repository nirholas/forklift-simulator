# Forklift Operations Reference for a Realistic Browser Simulator

Compiled 2026-12-13. Reference truck: **Toyota 8FGU25** (5,000 lb, LPG/gas, pneumatic tires, Class V) and its cushion-tire twin, the **8FGCU25** (Class IV).

**How to read the tags.** Every number carries a source tag (`[S#]`). The URLs are in the source list at the end, and each section also names its key URLs.

- **[DERIVED]**: I calculated it from sourced numbers. The working is shown.
- **[ESTIMATE]**: a tuning value. No primary source publishes it, so treat it as a knob to adjust, not a fact.
- **[PRACTICE]**: common industry or site practice, not a regulation.

**Which rules win when sources disagree.** OSHA 1910.178 is the US legal minimum. It is based on ANSI B56.1-1969, so in places it is older and looser than the current ANSI/ITSDF B56.1. Where the two differ, this document says so. For scoring, the sim should generally apply the stricter rule.

---

## 1. Forklift classes and reference-truck specifications

**Sources for this section:**
- https://www.osha.gov/etools/powered-industrial-trucks/types-fundamentals/types/classes
- https://d3is8fue1tbsks.cloudfront.net/PDF/Toyota/Toyota_8FGU25_Forklift.pdf (Toyota Core IC Pneumatic spec sheet, 8FGU15-32)
- https://cdn.toyotaforklift.com/wp-content/uploads/2018/03/30154342/2020_Core-IC-Cushion_Spec-Sheet_Digital.pdf
- https://www.liftincorporated.com/catalog/forklifts/internal-combustion-cushion-forklifts/8fgcu25
- https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf (ANSI/ITSDF B56.1-2009)

### 1.1 The seven OSHA classes [S2]

The "typical" figures below are approximate market ranges [PRACTICE].

| Class | OSHA name | Codes and subtypes (OSHA eTool) | Typical use and specs |
|---|---|---|---|
| I | Electric Motor Rider Trucks | 1 stand-up counterbalanced; 4 three-wheel sit-down; 5 sit-down, cushion tires; 6 sit-down, pneumatic or either tire | Indoor counterbalance, 3,000–12,000 lb, lead-acid or Li-ion battery, 36/48/80 V |
| II | Electric Motor Narrow Aisle Trucks | 1 high-lift straddle; 2 order picker; 3 reach type outrigger; 4 side loaders and turret trucks; 6 low-lift platform/pallet | Reach trucks and VNA. Lift heights of 30–45 ft, aisles of 8–10 ft or less |
| III | Electric Motor Hand or Hand/Rider Trucks | 1 low-lift platform; 2 low-lift walkie pallet; 3 tractors; 4 walkie/center control; 5 reach outrigger; 6 high-lift straddle; 7 high-lift counterbalanced; 8 walkie/rider pallet, end control | Pallet jacks and walkie stackers, 4,000–8,000 lb. Walking speed is about 5.6 km/h (B56.1 7.23.3) |
| IV | Internal Combustion Engine Trucks, solid/cushion tires | 3 counterbalanced fork, cushion tire | Indoor, smooth floors. 3,000–15,500 lb, LPG most common. **8FGCU25** |
| V | Internal Combustion Engine Trucks, pneumatic tires | 4 counterbalanced fork, pneumatic tire | Indoor and outdoor, 3,000–36,000+ lb, LPG/gas/diesel. **8FGU25** |
| VI | Electric and IC Engine Tractors | 1 sit-down rider (drawbar pull over 999 lb) | Tuggers that tow carts |
| VII | Rough Terrain Forklift Trucks | Vertical mast; variable reach (telehandler); truck/trailer mounted | Construction sites. Large pneumatic tires, often 4WD |

UL/OSHA fire-safety type designations [S1, 1910.178(b)] are D, DS, DY, E, ES, EE, EX, G, GS, **LP, LPS**. A standard LPG truck is **"LP"**. "LPS" adds safeguards to the exhaust, fuel and electrical systems. Toyota offers UL-LP, UL-LPS, UL-LPG dual-fuel and others [S13].

### 1.2 Toyota 8FGU25: pneumatic, Class V (Toyota spec sheet [S13])

| Parameter | Value |
|---|---|
| Rated capacity | **5,000 lb (2,250 kg) at a 24 in (610 mm) load center** |
| Drive/steer | 2 driven front wheels, 2 steered rear wheels |
| Tires | Front 7.00-12-12PR; rear 6.00-9-10PR (pneumatic) |
| Wheelbase | **65 in (1,650 mm)** |
| Tread (track), front/rear | 37.8 in (960 mm) / 38.0 in (965 mm) |
| Turning radius, outside/inside | **87.5 in (2,220 mm) / 5.91 in (150 mm)** |
| Load distance (front axle centerline to fork face) | **18.5 in (470 mm)** |
| Rear overhang | 20.5 in (520 mm) |
| Length to fork face | 103.9 in (2,640 mm) |
| Overall width | 45.3 in (1,150 mm) |
| Overhead guard height | 83.1 in (2,110 mm) |
| Basic right-angle stacking aisle | 105.9 in (2,690 mm), plus load length and clearance |
| Standard mast | V (limited free lift, 2-stage). Max fork height (MFH) 131.5 in (3,340 mm); free lift 6.1 in (155 mm) |
| Mast lowered / extended height | 84.5 in (2,145 mm) / 179.5 in (4,560 mm), to the top of the 48 in load backrest |
| Tilt, forward/back | **6° / 11°** (V and FV masts) |
| Forks (T x W x L) | **1.6 x 5 x 42 in (40 x 125 x 1,070 mm)** |
| Fork spread, outer edges | 10–40 in (250–1,020 mm) |
| Travel speed, loaded / empty | **10.9 mph (17.5 km/h) / 11.2 mph (18.0 km/h)**, the same forward and reverse |
| Lift speed, loaded / empty | **118 fpm (600 mm/s) / 126 fpm (640 mm/s)** |
| Lowering speed, loaded / empty | **98 fpm (500 mm/s) / 98 fpm (500 mm/s)** |
| Drawbar pull, maximum loaded / empty | 4,250 lb / 1,910 lb |
| Gradeability, maximum loaded / empty | 34% / 20%. At 1 mph loaded: 31% |
| Truck weight (unloaded) | **7,840 lb (3,560 kg)** |
| Axle loads, unloaded front/rear | **2,980 / 4,860 lb** |
| Axle loads, rated load front/rear | **11,260 / 1,580 lb** |
| Underclearance, loaded | 3.7 in minimum; 5.5 in at center of wheelbase |
| Engine | Toyota 4Y-ECS, 2.237 L inline-4 OHV. 51 hp (38 kW) at 2,570 rpm; 118 lb-ft at 2,100 rpm |
| Transmission | Powershift (torque converter), 1 forward / 1 reverse speed |
| Brakes | Hydraulic service brake; mechanical parking brake. **Foot-operated parking brake is standard** |
| Hydraulics | 2,275 psi maximum operating pressure for auxiliary functions; 20 gpm flow |
| Electrical | 12 V, 48 Ah battery |

Other 4Y engine data from the Toyota 8FG operator's manual [S15]:
- Idle speed: **750 ± 30 rpm**
- No-load governed maximum: **2,570 rpm**
- Main relief set pressure (2–2.5 t trucks): **lift 191 kg/cm² (2,710 psi)**, **tilt 150 kg/cm² (2,130 psi)**
- The travel speed limiter can be set between about 8 and 15 km/h

### 1.3 Toyota 8FGCU25: cushion, Class IV [S14]

| Parameter | Value |
|---|---|
| Capacity | 5,000 lb at a 24 in load center |
| Weight | 8,000 lb (3,630 kg). Cushion trucks carry more counterweight to make up for the shorter wheelbase |
| Axle loads, unloaded front/rear | 2,820 / 5,180 lb |
| Axle loads, rated load front/rear | 11,310 / 1,690 lb |
| Wheelbase | 58.5 in (1,485 mm) |
| Outside turning radius | 77.6 in (1,970 mm) |
| Length to fork face | 93.7 in |
| Width | 41.9 in |
| Overhead guard height | 80.7 in |
| Tires | 21x7x15 front; 16x5x10.5 rear (press-on solid) |
| Tilt | 6° forward / 10° back |
| Travel speed | About 10.6–10.9 mph |
| Lift speed, loaded | About 120 fpm |
| Gradeability, maximum loaded | 30% |
| Right-angle stack aisle | 94.3 in |
| Hydraulics | 2,275 psi, 20 gpm |
| Derived load distance [DERIVED] | 16.8 in. Rear axle load at rated load = (8000·37.88 − 5000·(d+24))/58.5 = 1690, so d ≈ 16.8 in |

### 1.4 Mast types and the height derate (8FGU25 table [S13])

**Mast terms:**
- **Simplex:** one stage. Rare on counterbalance trucks.
- **Duplex:** 2-stage.
  - **V** has limited free lift (6.1 in).
  - **FV** has full free lift. A free-lift cylinder raises the carriage up the inner rail before the inner mast moves, so the forks reach 61 in without the mast getting taller (36.4 in with the standard 48 in load backrest).
- **Triplex (FSV):** 3-stage, full free lift.
- **Quad (QFV):** 4-stage.

**Free lift** is how far the forks rise before the overall mast height increases. It matters inside trailers and containers.

**Chain multiplication.** On a staged mast, the carriage moves at 2× the speed of the inner rail it rides on, through the lift chains [PRACTICE/engineering]. For the sim: the fork position is the sum of the stage extensions, with the free-lift stage taking up height first.

8FGU25 capacity at a 24 in load center, from Toyota's mast table:

| Mast | MFH (in) | Lowered height (in) | Free lift, no LBR / with LBR (in) | Tilt F/B | Capacity, single tire narrow / wide / dual (lb) |
|---|---|---|---|---|---|
| V | 80 – 159 | 58.9 – 102.2 | 6.1 | 6/11 | 5,000 at every height |
| FV | 119.5 / 131.5 / 139 | 78.5 / 84.5 / 88.4 | 55.1–65 / 30.5–40.4 | 6/11 | 5,000 |
| FSV | 159 / 170.5 | 74.6 / 78.5 | 52.4–56.3 | 6/6 | 5,000 |
| FSV | 189 | 84.5 | 62.2 / 36.4 | 6/6 | 3,950 / 4,850 / 4,950 |
| FSV | 198 | 88.4 | 66.1 / 40.4 | 6/6 | 3,550 / 4,500 / 4,850 |
| FSV | 218 | 94.7 | 72.4 / 46.7 | 6/6 | 2,850 / 3,850 / 4,500 |
| FSV | 237.5 | 102.2 | 79.9 / 54.2 | 6/6 | 2,000 / 2,550 / 3,500 |
| FSV | 257.5 / 277 | 112 / 121.9 | 89.8 / 99.6 | 6/6 | dual only: 3,200 / 2,500 |
| QFV | 240 / 258 | 84.8 / 90.7 | 61 / 67 | 6/3 | Submit a technical request (TSDR) to Toyota for capacity |

The table shows that tall masts lose capacity sharply, and that wide tread and dual tires buy it back. That is the lateral-stability effect: a wider triangle base (section 5).

### 1.5 LPG fuel system and cylinder

**Cylinder** [S23, S22, S10]:
- DOT forklift cylinders come in 20, 33.5 and 43.5 lb sizes. The standard is **33.5 lb of propane, about 7.7–7.9 US gal**.
- Size: about 12.2 in diameter, 27–28 in long.
- Empty (tare) weight: steel ~35 lb, aluminum ~23–24 lb. **Full weight: steel ~68–70 lb, aluminum ~56–58 lb.**
- Forklift cylinders deliver liquid propane. The engine vaporizes it in a vaporizer/regulator, which is why regulators and cylinders frost up.
- A truck may carry at most **2 LP containers** for motor fuel [S10, 1910.110(e)(13)(ii)].

**Runtime** [S23]: 33.5 lb lasts about **6–8 h** on a typical duty cycle; 43.5 lb lasts about 8–10 h. Runtime = usable fuel ÷ consumption, at about 1.0–1.5 gal/h depending on load.
- Sim model [ESTIMATE]: fuel burn ∝ engine power. About 0.6 gal/h at idle up to about 2 gal/h at full power with hydraulics working. Tune so a mixed shift empties 33.5 lb in 7 h.

**Toyota LPG system parts** [S15]: tank band, set pin, tank bracket stopper, tank clamp, swing-out/down bracket, LPG switch, filter, solenoid lock-off valve, regulator. The cylinder has a service (outflow) valve, a fill (inflow) valve and a pressure relief valve. Toyota also offers an optional **LPG low-fuel warning light and alarm** [S13]. The standard dash fuel gauge does **not** work on LPG models ("Fuel gauge (excluding LPG models)") [S15].

### 1.6 Data plate (nameplate) fields

**ANSI/ITSDF B56.1-2009 §7.5 requires** [S12]:
- (a) truck model and serial number
- (b) truck weight, accurate to within ±5%
- (c) compliance designation for the Standard
- (d) type designation (UL/FM, such as LP)
- On high-lift trucks: **capacity and load center at maximum elevation of the forks**. Capacities at other load centers and heights may also be shown.
- With a factory attachment: the attachment identified, the combined truck-and-attachment weight, and the combined capacity at maximum elevation with the load laterally centered (or at maximum offset, if used that way)
- On electrics also: truck weight without battery, minimum and maximum battery service weight, nominal voltage, and the battery type (E/EE/EO/EX)
- Each fork is stamped with its own rating, for example "2000 x 600" = 2,000 kg at a 600 mm load center (§7.27.2)

**Toyota 8FG nameplate layout** [S15]:
1. vehicle type
2. special vehicle or attachment type
3. frame number
4. vehicle weight
5. mast lifting height
6. front tread
7. tire size
8. air pressure
9. year of manufacture
10. UL specification
11. load capacity
12. load center

**OSHA rules on plates** [S1]:
- (a)(4): capacity-affecting modifications need the manufacturer's written approval, and the plates must be changed to match.
- (a)(5): a non-factory attachment requires a re-marked plate.
- (a)(6): plates must stay legible.

The pre-shift check includes confirming that the plate matches the truck and its attachments [S3].

**Sim implementation:** show a capacity chart as a lookup of (fork height, load center) → capacity. Interpolate between rows. Beyond the chart, refuse or warn.

---

## 2. Controls and cab layout (Toyota 8-series torque-converter truck as the template)

**Sources for this section:**
- https://uploads.prod01.sydney.platformos.com/instances/623/assets/documents/toyota-8fg-d-10-35j-forklift-operator-manual-1745461287884.pdf (Toyota 8FG/8FD10-35 operator's manual [S15])
- https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf (B56.1 §7.18–7.25, Table 14)
- https://d3is8fue1tbsks.cloudfront.net/PDF/Toyota/Toyota_8FGU25_Forklift.pdf
- https://www.toyotaforklift.com/resource-library/blog/parts-and-service/forklift-option-highlights-lighting-options
- https://www.osha.gov/etools/powered-industrial-trucks/types-fundamentals/parts/warning-safety-devices

### 2.1 Pedals, left to right [S15]

Torque-converter trucks have, from the right: **accelerator, brake, inching pedal**. Read left to right that is **inching (left foot) | brake (center, wide) | accelerator (right foot)**. Clutch (manual) models have clutch | brake | accelerator.

- **Accelerator (right foot):** press to increase engine speed (B56.1 7.21.7).
  - Engine speed must stay at low idle unless the accelerator is deliberately pressed (B56.1 7.21.2).
  - Toyota: *"Accelerator pedal stays neutral even when control lever is shifted to forward-reverse, due to accelerator switch. The vehicle will move only when accelerator pedal is depressed."* So a Toyota 8-series does **not creep at idle in gear**.
  - Toyota's "sudden start prevention" limits drive torque if the accelerator is already pressed when the brake or inching pedal is released abruptly, or when shifting out of neutral.
- **Service brake (center):** press to apply, right foot (B56.1 7.21.4). Hydraulic drum brakes on the front drive wheels.
- **Inching pedal (left foot):** a combined clutch-slip and brake pedal.
  - The first part of the stroke lowers transmission clutch pressure, so drive torque fades and the truck creeps.
  - Further down, the pedal mechanically picks up the brake linkage. Toyota's shop manual measures "stroke A of the inching pedal until interlocking with the brake".
  - At full stroke the drive is disconnected and the brakes are applied.
  - **Purpose:** keep the engine at high rpm, so the hydraulic pump delivers fast lift and tilt, while the truck moves at millimetre-level creep speed.
  - Toyota warns that resting a foot on the inching pedal overheats the transmission and slips the clutch.
  - US 8FGU: independent brake and inching pedals are standard; a combination brake/inching pedal is optional [S13].
- **Parking brake (8FGU torque-converter, US spec):** a **foot-operated parking brake pedal** [S13, S15].
  - To set: hold the service brake, then fully press the parking brake pedal.
  - To release: hold the service brake and pull the release lever.
  - Clutch models and older trucks use a **hand ratchet lever**: pull it toward you to set; press the release knob and push it forward to release.
  - **Warnings:** driving with the parking brake on makes the indicator blink and a buzzer sound. **Leaving the seat or switching the key off with the parking brake released sounds a buzzer.**
  - B56.1 §7.17: the parking brake must hold the truck on the lesser of its loaded gradeability or **15%** for sit-down riders. It may be applied manually, or **automatically on leaving the operating position**. Trucks with only manual parking brakes must carry a warning to apply the brake before leaving.

### 2.2 Direction control (FNR) [S15, S12]

- A **column-mounted control lever on the left of the steering column**: **push forward = forward (load end leading), pull back = reverse, neutral in the middle.** B56.1 7.21.1(a) requires this sense: motion away from the operator = load end leading. A labeled "H" pattern is allowed as an alternative.
- The engine **will not start unless the lever is in neutral** (neutral start switch) [S13, S15]. B56.1 7.21.9 says starting must not turn the wheels.
- Toyota says to stop before shifting between forward and reverse. In real life operators "power reverse"; the sim can allow it, but it should cost transmission wear and give a load-shift jolt.
- **Optional alternatives:**
  - **Pedal direction controls.** Toyota EZ Pedal; Hyster/Yale "Monotrol" style, a single rocker pedal where the toe side = forward and the heel side = reverse. B56.1 7.21.1(c)/(d): with two pedals separated by the brake, the right pedal = load end leading and the left = load end trailing.
  - **Fingertip direction switches** on mini-lever or joystick trucks (Toyota ErgoShift) [S13].
- B56.1 7.21.10–7.21.11: powered travel is possible **only with the operator in the normal operating position**, and must **not resume automatically** when they sit back down. A reset is required, such as returning the direction lever to neutral.

### 2.3 Ignition and start sequence [S15]

- **Key positions:** OFF (key goes in and out) → ON (one click clockwise) → START (spring-returns to ON).
- **Toyota's precautions:**
  - Never turn the key unless seated.
  - Do not crank for more than **30 s**; wait 30 s before trying again.
  - Never turn to START with the engine running. The anti-restart switch option enforces this.
  - Do not leave the key ON with the engine stopped, because it drains the battery.
- **Lamp check:** all warning lamps light at key ON. Oil pressure and charge lamps go out once the engine runs.
- **Diesel only:** a glow or preheat lamp lights at key ON; wait for it to go out, then crank. The 1DZ-II lamp stays on 2 s when the coolant is above 50 °C.
- **LPG start sequence** [S15]:
  1. Open the cylinder service (outflow) valve **slowly, counter-clockwise**. Check the hose valve is open.
  2. Key ON, then START. Do **not pump or floor the accelerator**: excess LPG chills and freezes the regulator. At first firing, press the accelerator lightly.
  3. Let it **warm up for 5–6 minutes**. That is Toyota's guidance for LPG; the sim can shorten it to a gauge needle rising.
- **Dual-fuel gas/LPG trucks:** a 3-position fuel switch (OFF / LPG / GAS). Never switch from GAS to LPG while running; Toyota warns of a sharp rpm rise.
- **Key-off lift lock:** with the key OFF, **the forks will not lower even if the lift lever is pushed**. Seated with the key ON, the forks can be lowered even with the engine off. There is a manual lowering valve under the floorboard for emergencies.

### 2.4 Hydraulic levers: cowl-mounted, right hand [S15, S12]

Standard Toyota layout, from left to right on the cowl: **Lift | Tilt | (Aux 1: side shift) | (Aux 2: fork positioner)**. B56.1 Table 14 sets the preferred sequence and direction:

| Function | Lever pulled back (toward operator) | Lever pushed forward |
|---|---|---|
| **Lift (hoist)** | **Raise** | **Lower** |
| **Tilt** | **Mast back** | **Mast forward** |
| Side shift | Load moves **right** | Load moves **left** |
| Fork positioner | Forks **together** | Forks **apart** |
| Clamp | Clamp | Release, which needs **two distinct motions** (§7.25.7) |

- Levers must be **self-centering** and labeled with their function and direction (B56.1 7.25.1).
- **Lift speed** depends on **lever stroke × engine rpm** (accelerator). **Lowering speed** depends on **lever stroke only**: gravity drives it through a flow-control valve [S15].
- Toyota "idle-up": pulling the lift lever raises idle automatically, for a steady lift without the accelerator.
- B56.1 7.25.9: a **velocity fuse** stops the load lowering faster than **0.6 m/s** if a hydraulic line fails. Normal lowering is 500 mm/s.
- **Tilt lock valve:** the mast will not tilt forward with the engine off.
- **Toyota SAS active mast functions** [S15, S28]:
  - **Forward-tilt angle control:** with a heavy load at high lift, forward tilt is automatically limited.
  - **Rear-tilt speed control:** back-tilt speed is halved when high and heavy.
  - **Automatic fork leveling:** press the knob on the tilt lever while tilting forward, and the mast stops with the forks level.
  - **Active control rear stabilizer:** a swing-lock cylinder locks the rear-axle oscillation when sensors detect instability, such as a fast turn or a high load.
- **Options:** mini-levers or a joystick with fingertip FNR (ErgoShift) [S13]. **The OPS behaviour differs on these** (see 2.6).

### 2.5 Steering, horn, lights and warning devices

- **Steering:** an 11.8 in two-spoke wheel with a tilting column, and **load-sensing hydrostatic power steering** [S13]. Rear wheels steer.
  - Hydrostatic steering has **no mechanical link and no self-centering**. The knob position drifts relative to the wheel angle. That is why Toyota sells **"synchronized steering"** as an option.
  - The **steering knob (spinner) is an option** on the 8-series [S13]. Most fleet trucks have one.
  - Steering wheel free play is 20–50 mm at idle [S15].
- **Horn:** a button in the steering wheel center. Optional second horn button on the rear assist grip, for use when reversing [S15]. **The horn works with the key OFF.**
  - Every truck must have an operator-controlled horn, whistle, gong or other sound device (1910.178 via B56.1; B56.1 4.15.1) [S7, S12].
- **Lights:** a combined light and turn-signal stalk on the column. The light switch works regardless of key position [S15].
  - OSHA 1910.178(h)(2): **auxiliary directional lighting is required where general lighting is below 2 lumens/ft²** [S1].
- **Optional warning devices** [S13, S16, S7]:
  - **Backup alarm** (Toyota "back buzzer"). It sounds when the lever is in reverse and can have a cab ON/OFF switch.
  - **Strobe** in blue, red, amber or clear.
  - **Blue spot:** projected onto the floor ahead of or behind the truck, so pedestrians see it coming.
  - **Red Zone lights:** red lines projected on the floor at both sides, marking the tail-swing and clearance zone.
  - Mirrors, turn and brake lights, fire extinguisher.
  - The user (employer) decides whether extra sound or visual devices are needed (B56.1 4.15.2).

### 2.6 Operator presence system (OPS / OPSS) [S15]

Toyota 8-series behaviour, which is a good template:

- **Seat switch:** sitting closes it.
- **Leaving the seat:**
  - OPS lamp lights and a 1-s buzzer sounds ("pi, pi").
  - **After 2 s unseated, travel is cut.** It is *not braked*: Toyota says "this does not forcibly brake traveling", so **on a slope the truck rolls**.
  - **Load handling** (lift, lower, tilt) also stops after 2 s. If a lever is held while getting up, the motion continues for 2–4 s.
  - Back in the seat within 2 s: nothing happens.
- **Reset:**
  - Travel: release the accelerator, put the **direction lever to neutral**, and sit.
  - Load handling (standard levers): **tilt lever to neutral** and sit. Hydraulics come back **1 s later**. If you sit with the lever still held, the motion **resumes after 1 s**.
  - Mini-lever/joystick: all levers to neutral.
- **Return-to-neutral warning:** sitting down with a lever not in neutral sounds the buzzer ("pi, pi, pi...") and the function stays locked.
- **Fault:** the OPS lamp (non-SAS) or diagnosis lamp (SAS models) blinks.
- **US legal basis:** B56.1 7.21.10/11 for travel. OSHA does not require OPS, but it is standard on modern trucks.

### 2.7 Seatbelt and interlocks

- Toyota fits a **non-cinching (retractor) lap belt** as standard; an orange high-visibility belt is optional [S13]. The manual says: *"Always wear your seat belt... in the event of a tipover, don't jump, grip the steering wheel, brace your feet, lean away from the direction of tipover, and stay with the truck."* [S15]
- B56.1 §7.41: sit-down counterbalanced trucks **must have an operator restraint** to reduce head and torso entrapment in a tipover [S12].
- **OSHA:** 1910.178 does not mention seatbelts, because it is based on B56.1-1969. **OSHA enforces their use under the General Duty Clause, §5(a)(1)**, on any truck fitted with them, and 1910.178(q)(6) bars removing them [S8].
- **Seatbelt interlock:** offered as an option by several makers. When fitted, travel is inhibited or speed-limited until the buckle latches. Treat it as configurable in the sim [PRACTICE].

### 2.8 Structure

- **Overhead guard:** bolt-on [S13]. Protects against falling objects; impact-tested per B56.1 §7.29 and Table 15.
- **Load backrest extension (LBR):** 48 in tall as standard on the Toyota V/FV/FSV masts [S13]. Openings must not exceed 150 mm in one dimension (B56.1 7.28.2).
  - OSHA (m)(10): use an LBR whenever needed to keep the load from falling rearward [S1].
- **Mast interlocks and limits:**
  - key-off lift lock
  - tilt lock valve
  - OPS hydraulic lock
  - SAS forward-tilt limit
  - velocity fuse
  - **Height or capacity limiters** are an option on some makers' trucks [PRACTICE]

### 2.9 Instrument cluster (Toyota 8-series) [S15, S13]

| Item | Behaviour |
|---|---|
| **Hour meter** | Digital, right-most digit = 0.1 h. Runs only with key ON. Shows error codes alternately with hours |
| Coolant temperature gauge | 10 segments. The top two blink at ≥115 °C |
| Fuel gauge | 10 segments; the bottom two blink when low. **Not used on LPG models.** LPG has an optional low-fuel lamp and buzzer that can be silenced, leaving the lamp lit |
| Engine oil pressure lamp | On at key ON, off once running. On while running = stop now |
| Charge lamp | Same pattern. Points to the fan belt or alternator |
| Check engine lamp | EFI fault |
| **OPS lamp** | Lit = operator out of seat. Blinking = system fault |
| Diagnosis / SAS lamp | SAS, OPS (SAS models), mini-lever or speed-limiter faults; code shown in the hour meter |
| Brake warning (option) | Parking brake applied or low brake fluid |
| Glow / preheat lamp | Diesel only |
| Optional multifunction display | Speed, eco mode, speed limit, self-diagnostics, engine protection |

### 2.10 Electric trucks: emergency disconnect

- B56.1 7.19.3 and 7.19.7: electric sit-down riders must have a key-type switch that cuts all control circuits, **plus a means within reach that shuts off all power to the truck** [S12]. In practice this is a red **emergency power disconnect** (a mushroom knob, or a pull on the battery connector).
- Electric travel must re-arm only by **resetting the speed and direction controls** after the operator sits (7.19.1). Travel cuts automatically when the operator leaves (7.19.2).
- Typical direction controls on electrics: a fingertip FNR switch or column lever. B56.1 7.19.1(a) keeps the same away = forward sense.

---

## 3. Full operating sequence

**Sources for this section:**
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/pre-operation
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/traveling-maneuvering
- https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178
- B56.1-2009 §5.2–5.5 (https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf)
- Toyota operator's manual [S15]
- https://www.hse.gov.uk/pubns/priced/l117.pdf

### 3.1 Pre-shift inspection

- **Legal requirement:** OSHA 1910.178(q)(7) says trucks must be examined **before being placed in service, and at least daily**. In round-the-clock operation, **after each shift**. Defects are corrected before use [S1].
- B56.1 §5.5.1 says to check at the start of each shift [S12].
- A truck found unsafe is **removed from service, reported and tagged out** (1910.178(p)(1)) [S1].
- **No operation with a fuel leak** (1910.178(p)(4)) [S1].

**A. Visual check, key OFF, walk-around** [S3, S15, S12]:
1. Previously reported defects have been fixed.
2. The truck stands level. A lean means a flat tire or undercarriage damage [S15].
3. No puddles or leaks under the truck: oil, coolant, hydraulic fluid, fuel.
4. **Tires:** cuts, gouges, chunking, wear, and **pressure on pneumatic tires** (Toyota front about 100 psi; check the decal). Lug and hub nuts tight. Rims not bent [S15].
5. **Forks:** cracks (especially at the heel), bends, uneven tips, the **top clip retaining pin** (fork locking pin) engaged, and even wear [S3].
6. **Mast and chains:** cracks, **chain tension equal on both sides**, lubrication, hose leaks. *Do not reach into the mast; check chains with a stick* [S3].
7. Load backrest extension and finger guards in place [S3].
8. Overhead guard intact.
9. **Data plate and decals** present, legible, and matching the model, serial and attachments [S3].
10. Operator manual on board [S3]. Cab floor free of grease and debris [S3].
11. **Seatbelt** latches and retracts, with no cuts [S3].
12. **IC engine checks:** engine oil, coolant (in the reservoir), brake fluid, hydraulic oil, air filter, belts and hoses, radiator, hood latch [S3, S15].
13. **LPG checks (PPE: face shield, long sleeves, gauntlet gloves)** [S3]:
    - cylinder correctly mounted in the bracket, **relief valve pointing up**, locating pin engaged
    - hose and coupler in good order
    - restraint bracket or strap latched
    - cylinder free of dents, gouges and cracks
    - cylinder **within the truck's profile**
    - no smell or hiss of leaking gas
14. **Electric trucks:** cables and connectors (fraying), battery restraint, electrolyte level (with face shield, apron and rubber gloves), hood latch [S3].

**B. Operational check, engine running, seated and belted** [S3, S15, S12]:
1. All warning lamps light at key ON, then go out [S15].
2. Hour meter reads; note the hours on the checklist [S3].
3. **Horn** [S3].
4. **Lights**, strobe, blue spot, backup alarm (if fitted) [S3].
5. **Service brake:** pedal play (Toyota 1–5 mm), firm pedal, and a stop in a short distance at low speed [S15].
6. **Parking brake** holds; Toyota specifies its operating force [S15].
7. **Inching pedal:** clutch disengages, then brakes [S3, S15].
8. **Steering:** full lock both ways, no excessive play, no veering [S15].
9. **Drive:** forward and reverse engage [S3].
10. **Lift and lower** through full height, unloaded: smooth, no chatter, no drift [S3].
11. **Tilt** forward and back [S3].
12. **Attachments** (side shift, positioner) [S3].
13. OPS works: stand up and confirm the lamp lights and hydraulics lock [S15].
14. SAS works, if fitted [S15].
15. Listen for unusual noises and vibration, and report them [S3].

**Sim:** a clickable checklist. Randomly seeded defects (low tire, cracked fork heel, leaking LPG coupler, frayed belt, dead horn) teach the operator to find them. Score: the defect was found and the truck tagged out = pass; drove a defective truck = fail (1910.178(p)(1)).

### 3.2 Mounting and dismounting

- **Three points of contact:** two hands and one foot, or one hand and two feet. B56.1 §7.35.1 requires grab points and steps that allow this when the floor is ≥300 mm high; steps are mandatory above 550 mm [S12]. Toyota fits 12 in dual assist grips and low, wide steps [S13].
- **Face the truck** going up and coming down. **Never use the steering wheel as a handhold**, because it moves. **Never jump down** [S4].
- Hands and soles clean and dry; slip-resistant footwear [S4].

### 3.3 Seat, belt and controls before starting

1. Adjust the seat: pull the slide lever, slide, release, and rock the seat to confirm it locked. The weight-adjust knob suits 40–120 kg [S15].
2. Adjust the tilt column. **Only before moving; never while driving** [S15].
3. Mirrors.
4. **Fasten the seatbelt** [S15, S8].
5. Direction lever in **neutral**, parking brake **set**, forks **down** [S15].

### 3.4 Start-up

Follow 2.3. For LPG: open the cylinder valve slowly, then key to START. Warm up, then do the operational check (3.1B). Release the parking brake: foot on the brake, pull the release lever.

### 3.5 Travel rules

Each rule is shown as: rule → source → sim test.

| Rule | Source | Sim detection |
|---|---|---|
| Forks or load **low (about 4–6 in, max ~8 in)** and **tilted back** when travelling. B56.1: "low and, where possible, tilted back. Do not elevate the load except during stacking." Toyota: "Keep the fork at 10–20 cm above the ground when traveling." OSHA eTool: lower the load so its lowest point is **6–8 in** above the floor | B56.1 5.3.10 [S12]; [S15]; [S5] | `forkHeight > 8 in && speed > 1 mph` → warning; `> 12 in` → violation. Mast not tilted back while loaded and moving → minor |
| Look in the direction of travel and keep a clear view | OSHA (n)(6) [S1] | Camera or head-look check in reverse; require a shoulder-check input |
| **If the load blocks the forward view, travel in reverse** (load trailing) | OSHA (n)(4); B56.1 5.3.7 | Load top above operator eye height and driving forward → violation |
| **Slow down and sound the horn at cross aisles and blind spots** | OSHA (n)(4); B56.1 5.3.4 | Trigger volumes at intersections: horn within X ft **and** speed below the zone limit |
| Speed that lets the truck stop safely; observe plant speed limits. There is no federal mph number. Many sites post about 5 mph indoors / 8 mph outdoors [PRACTICE] | OSHA (n)(1), (n)(8); B56.1 5.3.1, 5.3.9 | Zone speed limits; braking-distance check |
| Slow down for wet or slippery floors | OSHA (n)(10) | Lower µ; check speed on wet tiles |
| Reduce speed for turns; steer smoothly | OSHA (n)(15); B56.1 5.3.17 | Lateral acceleration vs the threshold (section 5) |
| Keep **about three truck lengths** behind the truck ahead | eTool [S4]; B56.1 5.3.1 | Distance to the AI truck ahead |
| Don't pass trucks going the same way at intersections or blind spots | OSHA (n)(3) | AI-truck overtake detection |
| Yield to pedestrians (B56.1) and emergency vehicles | B56.1 5.3.2; OSHA (n)(2) | Pedestrian proximity |
| Cross rail tracks diagonally; don't park within **6 ft** of a rail (B56.1) or **8 ft** (eTool) | OSHA (n)(5); B56.1 5.3.5; [S4] | — |
| Dockboards and bridge plates secured before crossing; never exceed their rating | OSHA (n)(11); B56.1 5.3.14 | Leveler state check |
| Avoid running over loose objects | OSHA (n)(14) | Debris hit → load jolt plus penalty |
| No stunt driving or horseplay | OSHA (n)(9) | Doughnuts, high yaw rate |
| Starts, stops, turns and reversals smooth, so the load doesn't shift and the truck doesn't overturn | B56.1 5.3.11 | Jerk thresholds |
| **Grades: loaded = load upgrade; unloaded = forks downgrade.** Raise only enough to clear, tilt back, travel straight, **no turning on grades** | OSHA (n)(7): >10% loaded upgrade. **B56.1 5.3.8: >5% loaded upgrade; unloaded forks downgrade on all grades.** eTool: never turn on a grade [S4] | Use the stricter **5%** threshold. Grade sign vs heading; yaw rate on a grade > ε → violation |
| Keep clear of dock and ramp edges | OSHA (m)(6); B56.1 5.2.13; [S6] | Edge distance |
| Headroom under lights, pipes and sprinklers; watch the mast and overhead guard height | OSHA (m)(8); B56.1 5.2.17 | Collision volumes at mast-top height |
| No passengers | OSHA (m)(3); B56.1 5.2.9 | Passenger NPC on the truck |
| **No one stands or passes under raised forks** | OSHA (m)(2) | Pedestrian under the fork footprint while the forks are above about 1 ft |
| Never drive up to a person standing in front of a bench or fixed object | OSHA (m)(1) | Pedestrian between the truck and a wall within N ft |
| Arms and legs inside the running lines; never between the mast uprights | OSHA (m)(4) | — |

### 3.6 Parking and shutdown

The OSHA and B56.1 definitions [S1, S12]:

- **Attended:** the operator is within 25 ft (8 m) **and** the truck is in view. Before leaving the seat, even briefly:
  1. stop completely
  2. **direction control to neutral**
  3. **parking brake set**
  4. **forks fully lowered**

  (B56.1 5.2.12(a); OSHA (m)(5)(iii))
- **Unattended:** the operator is **more than 25 ft away with the truck in view, or out of view**. Additionally:
  1. **engine stopped / power off**
  2. **wheels blocked if on an incline**
  3. forks fully lowered

  (OSHA (m)(5)(i)-(ii); B56.1 5.2.11–5.2.12(b))

**End-of-shift sequence (Toyota and HSE L117)** [S15, S20]:
1. Park on level ground in the designated area, away from exits, stairways, aisles, fire equipment and heat sources [S18, S20, S10 (e)(13)(v)].
2. Lower the forks **flat on the floor**: tilt forward until the tips touch, so nobody trips on raised tips.
3. Direction lever to neutral.
4. Set the parking brake.
5. **LPG:** for a short stop, turn the fuel switch OFF if fitted. For a long stop or end of shift, **close the cylinder valve and let the engine run until it stalls**, which empties the fuel line [S15]. L117 also says to turn the gas off at the tank at the end of a shift or overnight [S20].
6. Key OFF and **remove it**. L117 says never leave keys in an unattended truck, and to return them to the responsible person [S20].
7. Dismount with three points of contact.
8. Chock the wheels if on any incline [S1, S15].
9. Report defects. Toyota's "before garaging": check for leaks and damage; cycle the forks fully up and down to lubricate the lift cylinder [S15].

---

## 4. LPG cylinder change procedure

**Sources for this section:**
- https://www.ccohs.ca/oshanswers/safety_haz/forklift/safe_lpg.html
- https://www.sunflowerrental.com/files/Hyster_H50XT_Warehouse_Forklift_Operating_Manual.pdf (Hyster H40-60XT operating manual)
- https://propane.com/in-your-workplace-safety-videos/ (PERC)
- https://www.sdcexec.com/safety-security/worker-safety/article/22766466/propane-education-research-council-perc-safe-forklift-operations-with-the-help-of-propane (PERC)
- https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.110_2
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/pre-operation
- Toyota operator's manual [S15]
- https://www.hse.gov.uk/pubns/priced/l117.pdf

### 4.1 Where and who

- **Only trained, authorized people change cylinders** [S22, S15].
- **Location:** a designated area, outdoors where possible, well ventilated, away from **pits, drains, lift shafts** and ignition sources, with no-smoking signs. LPG vapour is about 2× heavier than air and pools in low spots [S20, S15].
- **Hyster:** indoors only if the truck is at least **8 m (25–26 ft)** from any open flame, motor vehicle, electrical equipment or ignition source [S17].
- **No smoking**, no flames, no sparking tools nearby [S15, S18].

### 4.2 PPE

- **Gloves:** leather or insulated neoprene, because liquid propane causes freeze burns [S18].
- **Eye protection** [S18]. For inspection, the OSHA eTool specifies a **face shield, long sleeves and gauntlet gloves** [S3]. HSE adds protective footwear [S20].
- Keep hands and face away from the relief valve opening [S22].

### 4.3 Step by step

This is a synthesis of CCOHS, Hyster, Toyota and PERC. Each step lists its sources.

1. **Park in the change area.** Direction lever in neutral, forks lowered, parking brake set [S18].
2. **Close the cylinder service valve** by turning it **clockwise**. Hyster: until fully closed. CCOHS: get off the truck with the engine running, then close the valve [S18, S17, S15].
3. **Let the engine run until it stalls** from lack of fuel. This empties the hose between the cylinder and the regulator. OSHA 1910.110(e)(5)(iv)(e) recognizes "closing the container valve and running the engine until the line empties" as the accepted way to limit escaping fuel during an exchange [S10, S17, S18].
4. **Key OFF** [S17]. Toyota: lights off too [S15].
5. **Disconnect the hose** at the quick coupler. On the US style, unscrew the coupling nut counter-clockwise **by hand** [S17, S15].
6. **Release the bracket latch or straps** (toggle clamp, tank band). On swing-out or swing-down brackets, unlock and pivot the bracket. Toyota: **never stand under a swing-down bracket while unlocking it**, and never unlock the set pin with a full tank, because the bracket drops hard [S15, S18].
7. **Lift the empty cylinder off with both hands, using proper lifting technique.** An "empty" steel cylinder still weighs about 35 lb [S18, S22, S23]. Never drag, drop, roll or slide cylinders [S18].
8. **Tag the empty and put it in the storage cage.** Close its valve; empties are stored with valves closed [S18, S10].
9. **Inspect the replacement:**
   - dents, gouges, bulges, corrosion, fire damage
   - valve damage
   - the **filler-valve dust cap in place**
   - the **liquid service valve O-ring** present and undamaged
   - the requalification date
   
   Reject and tag any damaged cylinder [S18, S22, S23].
10. **Lift the full cylinder** (about 57–70 lb) into the cradle. The **locating (alignment) pin on the bracket must pass through the matching hole in the cylinder collar** [S17, S22].
    - That orientation puts the **pressure relief valve at 12 o'clock** (pointing up, about 180° from the pin), in the **vapour space**. The liquid pickup tube then points down into the liquid [S22, S3].
    - Why it matters: an upside-down or rotated cylinder puts the relief valve in the liquid. A relief event then **vents liquid** (about 250× expansion) instead of vapour, and the hose and fittings can be damaged [S17, S15].
    - **Check that the pin is not broken**; with a broken pin the cylinder can be mounted at any angle [S22]. Hyster: replace a damaged tank pin [S17].
    - Cylinder and hose must stay **within the truck's outline** [S3, S22].
11. **Secure the bracket and strap.** Close the band or toggle clamp and confirm the cylinder can't rotate or slide. 1910.110(e)(4): secured against jarring loose, slipping or rotating [S10, S22].
12. **Connect the hose coupling: hand-tight only, no tools.** CCOHS: "Do not use tools because the valve is designed to be tightened by hand." Never use metal tools on the valve [S18, S17].
13. **Open the service valve slowly**, counter-clockwise [S18, S22].
14. **Leak check.** If there is no leak, open the valve fully [S18]. Things to check:
    - A hiss of 1–2 s is normal; **longer means a leak**.
    - Smell (the odorant smells of rotten eggs), listen, and look for **frost or bubbles**.
    - Apply **soap solution** or leak detector to the coupling. **Never use a flame** [S18, S15, S22].
    - Hyster: soap-test the whole line from the cylinder to the engine after every change [S17].
15. **If it leaks:**
    1. close the valve, disconnect, clean the coupling, reconnect and retest
    2. if it still leaks, try another cylinder
    3. if it still leaks, **tag the truck out of service** [S18]

    Toyota: don't restart until all smell of gas is gone. If the truck won't restart, get a mechanic [S15].
16. **Check the hose** for kinks, twists or rubbing, then start the engine [S18].

### 4.4 Empty or full: how the operator knows

- **On the truck:** power fades, the engine stumbles or surges, then stalls. An optional low-fuel lamp and buzzer may warn first [S13, S15]. There is **no dash fuel gauge on LPG Toyotas** [S15].
- **On the cylinder:** some cylinders have a **float-type fuel gauge** (dial) [PRACTICE].
  - All have a **fixed maximum liquid-level gauge** (bleeder) set at **80% fill** (OSHA 1910.110(e)(5)(iv)(b) covers marking for both orientations) [S10]. Operators don't use it; filling staff do.
  - **Weight:** compare against the stamped tare weight [S23].
  - A **frost line** on the shell during heavy draw shows the liquid level [PRACTICE].
- **Sim:** model the cylinder as `propaneLb` (0–33.5). The gauge reads `propaneLb/33.5`. Below about 5% (≈1.5 lb), add fuel starvation (rpm sag, misfire); at 0, stall.

### 4.5 Storage cage rules

**Orientation:**
- PERC: store cylinders **horizontally** in a **secure, padlocked rack or cage**, **relief valve uppermost (12 o'clock)**, protected from sun and rain [S22].
- CCOHS and some suppliers allow **upright** storage, as long as the relief valve is in the vapour space [S18, S23]. **Horizontal with the valve at 12 o'clock is the common US exchange-cage practice; vertical is acceptable for cylinders designed for it.**

**Location:**
- Not near **exits, stairways** or exit routes (1910.110(f)(2)(ii)) [S10].
- Away from doorways, aisles, elevators, heat and ignition sources [S18].
- Protected from vehicle impact and tampering (1910.110(f)(6)(ii)) [S10].

**Quantity limits (OSHA 1910.110(f))** [S10]:
- **Indoors** in buildings not frequented by the public: **≤300 lb of LP-gas**, which is about **8 full 33.5 lb cylinders** (f)(4)(i).
- Special storage rooms: ≤10,000 lb (f)(5)(i).
- **Outdoors**, Table H-33 distance to important buildings:

  | Stored LP-gas | Minimum distance |
  |---|---|
  | ≤500 lb | 0 ft |
  | 501–2,500 lb | 10 ft from adjoining buildings and sidewalks |
  | 2,501–6,000 lb | 10 ft |
  | 6,001–10,000 lb | 20 ft |
  | >10,000 lb | 25 ft |

- At least one portable extinguisher rated **8-B:C** (f)(7).
- NFPA 58 (adopted by 1910.178(f)(2)) and local fire codes may be stricter [S1].

**Handling:** don't let cylinders overheat; don't mount more cylinders than the truck is designed for; no smoking in the storage area [S18].

**Sim:** a cage object with slots. Score these events:
- cylinder placed with the relief valve away from 12 o'clock
- cage door left unlocked
- cylinders left outside the cage
- more than 300 lb indoors

---

## 5. Load-handling physics: a tip model you can implement

**Sources for this section:**
- B56.1-2009 §4.3–4.4, §5.3.18, §7.6 and Table 1 (https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf)
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/load-handling
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/traveling-maneuvering
- https://www.ccohs.ca/oshanswers/safety_haz/forklift/load.html
- Toyota spec sheet [S13] (axle loads used to locate the CG)
- https://www.cdc.gov/niosh/docs/2001-109/pdfs/2001-109.pdf

### 5.1 Definitions

- **Load center (LC):** horizontal distance from the **vertical face of the fork shanks** to the load's center of gravity [S5].
  - Rated LC is 24 in for this class, which is half of a 48 in pallet.
  - B56.1's stability test load is a **homogeneous cube with sides of 2 × LC**: a 48 in cube with its CG 24 in out and 24 in up [S12].
- **Load distance (d):** front axle centerline to the fork face. **18.5 in on the 8FGU25** [S13]; about 16.8 in on the 8FGCU25 [DERIVED].
- **Front axle = fulcrum.** The counterbalance truck is a see-saw: load moment ahead of the front axle, truck moment behind it.

### 5.2 Locating the truck's CG from published axle loads [DERIVED]

Take x as positive **rearward** from the front axle centerline, and L as the wheelbase.

```
x_T = L * W_rear_unloaded / W_truck
8FGU25:  x_T = 65 * 4860 / 7840 = 40.29 in behind front axle
8FGCU25: x_T = 58.5 * 5180 / 8000 = 37.88 in
```

Check against the loaded axle loads. The spec gives 1,580 lb, so the model agrees within 0.6%:

```
R_rear = (W_T*x_T - W_L*(d+LC)) / L = (7840*40.29 - 5000*42.5)/65 = 1,590 lb
```

**CG height is not published.** The rest of the model needs an estimate [ESTIMATE]:
- Unloaded IC counterbalance truck, mast lowered: CG at about **20–26 in** above the floor.
- Mast plus carriage plus forks: about **1,300–1,800 lb** (5,000 lb class). Its own CG rises with lift: carriage and forks travel the full fork height; the inner rail travels about half.

Calibrate the CG height so that the B56.1 tilt-table tests in 5.6 just pass.

### 5.3 Longitudinal (forward) static stability and the capacity derate

Forward tip-over happens when the load moment about the front axle exceeds the truck's counter-moment:

```
M_load  = W_L * (d + LC) + W_mast * x_mastCG_fwd      (forward moments)
M_truck = W_T' * x_T'                                   (truck minus mast, rearward)
Tip if M_load >= M_truck
```

8FGU25, with the mast folded into the truck CG as the spec does:
- M_truck = 7,840 × 40.29 = **315,900 lb·in**
- Rated load moment = 5,000 × 42.5 = **212,500 lb·in**
- Static tipping load at 24 in LC on level ground, mast vertical = 315,900 / 42.5 = **7,430 lb**

So the rating sits at **about 67% of static tip**. The margin exists for dynamics, slopes, raised loads and forward tilt. A sim that tips only above 7,430 lb at rest is physically right, but the operator should be scored as **overloaded above 5,000 lb** (OSHA (o)(2) [S1]).

**Load-center derate, the physically correct version** [DERIVED]. Constant moment about the fulcrum:

```
W_allow(LC) = W_rated * (d + LC_rated) / (d + LC)
8FGU25: LC 30 in -> 4,381 lb ; LC 36 -> 3,899 lb ; LC 48 -> 3,195 lb
```

The rule of thumb **W_rated × 24/LC** (LC 30 in → 4,000 lb; 36 → 3,333; 48 → 2,500) ignores d. It is more conservative and is what most trainers teach. **The manufacturer's load chart overrides both.** CCOHS: capacity decreases as the load center increases [S19].

**Height derate:** use Toyota's mast table (1.4). Above about 170 in, the FSV mast loses capacity to **lateral** stability and mast deflection, not to the forward moment. Model it as a lookup table, not physics.

### 5.4 The stability triangle and the combined CG

A counterbalance truck rests on **three effective points**:
- the two front tire contact patches
- the **pivot pin at the center of the oscillating rear steer axle**

The rear axle swings on that pin, so the rear wheels don't add rigid support until the axle hits its oscillation stops, or until Toyota SAS locks it with the swing-lock cylinder [S28]. The **stability triangle** joins these three points (OSHA training materials and B56.1 §4.4).

- **Rule:** the truck is stable while the **line of action of the effective gravity vector through the combined CG** meets the ground **inside the triangle**.
- **Combined CG** of the truck plus load, with each mass m_i at position r_i:

```
r_cg = (Σ m_i r_i) / Σ m_i
```

- Adding a load moves the combined CG **forward and up**. Raising the load moves it **up**, so a small lean or acceleration pushes its ground projection out of the triangle.
- **Why an unloaded truck is laterally tippy:** its CG sits far back, near the rear apex where the triangle is narrow. Loading moves the CG forward to the wide base. Raising the load moves it up, which narrows the margin again. This matches OSHA's training statement that an unloaded truck can tip sideways more easily than a loaded one carried low.

8FGU25 front track T = 37.8 in, L = 65 in [DERIVED]:
- Half-width of the triangle at distance x behind the front axle: `w(x) = (T/2)(1 - x/L)`.
- Perpendicular distance from a centerline CG at x to a lateral tip line (front contact → rear pivot):

```
d_lat(x) = (T/2) * (L - x) / sqrt(L^2 + (T/2)^2)
Unloaded (x = 40.29): d_lat = 18.9*24.71/67.69 = 6.90 in
Rated load low (combined x = (315,900-212,500)/12,840 = 8.05 in): d_lat = 15.9 in
```

### 5.5 General dynamic tip test (recommended implementation)

Work in the truck body frame. The effective gravity is

```
g_eff = g_vec - a_cg
```

where `a_cg` is the CG's acceleration in the world frame. It includes:
- longitudinal acceleration and braking: `a_x`
- centripetal acceleration in turns: `a_y = v^2 / R_cg = v * yaw_rate`
- the slope, through the orientation of g_vec

**Algorithm, per physics tick:**

```
1. compute r_cg (truck + mast stages + carriage + load), height h above ground plane
2. g_eff = R_world_to_body * (0,0,-g) - a_cg_body
3. project CG along g_eff to the ground plane:
      p = r_cg_xy + h * (g_eff_xy / -g_eff_z)
4. polygon = triangle(FL_contact, FR_contact, rearPivot)
      (if rear axle at oscillation stop or SAS lock engaged: use the
       quadrilateral FL, FR, RR, RL instead)
5. margin = signed distance from p to nearest polygon edge
6. if margin < 0: begin tip about that edge (switch to rigid-body rotation
   about the edge; integrate until restored or rolled past the static
   point-of-no-return where the CG passes vertically over the edge)
```

Closed-form limits for tuning and debugging [DERIVED]:

| Event | Threshold (rigid body) |
|---|---|
| Forward tip under braking (forward travel) or reverse→forward acceleration | `a_decel / g >= x_cg / h_cg` (x_cg rearward of the front axle) |
| Lateral tip in a turn | `v^2 / (R*g) >= d_lat / h_cg` |
| Static tip on a side slope θ | `tan θ >= d_lat / h_cg` |
| Static forward tip on a downslope θ (load downhill) | `tan θ >= x_cg / h_cg` |

Worked examples, 8FGU25, using **h_T = 24 in [ESTIMATE]**:

| Case | x_cg (in) | h_cg (in) | Forward decel to tip | Lateral accel to tip |
|---|---|---|---|---|
| Rated 5,000 lb, forks at 6 in (load CG 30 in) | 8.05 | 26.3 | **0.31 g** | 0.60 g |
| Rated 5,000 lb at 131.5 in MFH (load CG 155.5 in) | 8.05 | 75.2 | **0.11 g** | 0.21 g |
| Unloaded, mast down | 40.29 | 24 | n/a (tips rearward only on big back-tilt or upslope) | **0.29 g** |

- B56.1 requires service brakes able to develop a drawbar drag of **D = 1.86·V(km/h) %, up to 25%**, which is about 0.25 g [S12]. So **hard braking with a rated load raised tips the truck forward, and with the load low it doesn't.** That matches B56.1 5.3.18(c): forward tipping is likelier with overloading, a load tilted forward or raised, **hard braking while going forward**, or **sudden acceleration while reversing**.
- **Turning example:** at full lock the CG path radius is about 2.2 m. The unloaded truck tips at about 0.29 g, so `v = sqrt(0.29*9.81*2.2) ≈ 2.5 m/s ≈ 5.6 mph`. At the 11 mph top speed a full-lock turn is about 1.1 g, a guaranteed rollover.
- **Lateral tipping is likelier with** overloading, a raised load, **braking or accelerating sharply while turning**, rear tilt or an off-center load, uneven surfaces, and excessive speed (B56.1 5.3.18(b)). Warning signs to model as feedback: **tire skid, side sway, wheel lift, the operator sliding in the seat** (5.3.18(a)) [S12].
- **Hard rule for the sim:** tip-overs are the leading cause of forklift deaths, about **22–25%** of fatalities (NIOSH: overturns 22%, pedestrians struck 20%, crushed by the truck 16%, falls from the truck 9%; about 100 deaths a year) [S21].

### 5.6 Calibrating against the ANSI B56.1 tilt-table tests

These are the minimum stability values every compliant counterbalance truck must pass (B56.1 Table 1). Tune h_T, the mast mass and the axle-stop behaviour so the model just passes each one [S12]:

| Test | Load | Position | Platform slope |
|---|---|---|---|
| 1. Longitudinal stacking | Rated test load (2·LC cube) | Max height, **mast vertical** | **4%** (3.5% above 5,000 kg) |
| 2. Longitudinal travel | Rated test load | **300 mm high, full back tilt** | **18%** |
| 3. Lateral stacking | Rated test load | Max height, full back tilt | **6%** |
| 4. Lateral travel | **Unloaded** | Lowered, full back tilt | **(15 + 1.1·V)%**, V = max speed in km/h, max 50% |

For the 8FGU25 (V = 18 km/h), test 4 = **34.8%**, so tan θ ≥ 0.348. With the rigid triangle that needs `d_lat / h_T >= 0.348 → h_T <= 19.8 in`. Two ways to meet it:
- set h_T ≈ 19–20 in, or
- keep h_T about 24 in and let the rear axle hit its oscillation stops after a few degrees of body roll, which widens the support polygon toward the rear wheels.

The second is closer to the real truck; Toyota SAS exists to lock that axle early [S28].

### 5.7 Why forward tilt with a raised load is dangerous

Tilting the mast forward by φ about its pivot (height h_p) moves the load CG forward by `Δx = (h_loadCG - h_p) · sin φ`. The mast and carriage CG move forward too.

- 8FGU25 at full height, 6° forward, h_p ≈ 20 in [ESTIMATE]: Δx ≈ (155.5 − 20)·0.1045 ≈ **14 in**.
- Load moment goes 212,500 → 5,000 × 56.6 = **283,000 lb·in** against 315,900, so the static margin drops from 1.49 to **1.12**.
- Add the forward shift of the mast weight and any braking, and the truck is at the tipping point [DERIVED].

That is why the rules are:
- **"Do not tilt forward with load-engaging means elevated except to pick up or deposit a load over a rack or stack"** (B56.1 5.4.4; OSHA (o)(6)) [S12, S1].
- Toyota: "Be sure to avoid forward tilt when the loaded fork is raised... may cause overturning" [S15].
- Toyota SAS automatically limits forward tilt when high and heavy [S28].
- eTool: return the mast to vertical before lowering the load; never travel with the load tilted forward [S5].

### 5.8 Ramps, and "never turn on a grade"

- On a slope θ, gravity has a component along the slope, `g·sin θ`. The tip tests above already include it through g_eff.
- **Loaded, going downhill forks-first:** the slope adds to the forward moment, `tan θ` in the forward-tip test. Braking on the way down adds more. Hence **load upgrade** (OSHA (n)(7)(i) above 10%; B56.1 5.3.8(a) above 5%) [S1, S12].
- **Unloaded:** the CG is far back. Driving up a steep grade forks-first, or reversing down, risks a **rearward** tip, and the drive wheels go light. Hence **forks downgrade when unloaded** (B56.1 5.3.8(b)) [S12].
- **Turning on a grade** turns the slope component sideways, onto the narrow lateral axis of the triangle, and adds centripetal load on top. "Avoid turning... normally travel straight up and down" (B56.1 5.3.8(d)); "never turn on a grade" (eTool) [S12, S4]. NIOSH cases include fatal overturns on grades of only **3–4%** while turning [S21].
- **Stopping distance on a grade, from B56.1 §4.3.2** [S12]:

```
s_ft = 3.34 * v_mph^2 / (D - G)        s_m = 0.394 * v_kmh^2 / (D - G)
D = drawbar drag % (≈ min(1.86*V_kmh, 25)), G = grade % (+ downhill)
e.g. 11.2 mph, level, D=25: s ≈ 16.8 ft (5.1 m); on a 10% downgrade: 28 ft
```

### 5.9 The load itself: slipping and falling

The sim needs a simple friction model for the load on the forks [ESTIMATE]:
- Wood pallet on steel forks: µ_s ≈ 0.3–0.4.
- The load slides when the horizontal acceleration component along the forks is greater than µ·(normal component).
- Back-tilt adds a "ramp" that keeps the load against the backrest; forward tilt does the opposite.
- **Falling-load events:**
  - load slides off the fork tips (forward decel, forward tilt)
  - unstable or unbanded stack topples (a per-layer friction check)
  - load hits overhead structure or racking
  - forks inserted less than **2/3 of the load length** (B56.1 5.4.3)

---

## 6. Picking up and placing pallets

**Sources for this section:**
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/load-handling
- B56.1-2009 §5.4 (https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf)
- https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178 ((o)(1)-(o)(6))
- https://www.ccohs.ca/oshanswers/safety_haz/forklift/load.html

### 6.1 The pallet

- GMA standard 48 × 40 in. Stringers run the 48 in length, so **fork entry is on the 40 in face** (2-way entry, or partial 4-way with notched stringers).
- A uniform load centered on a 48 in deep pallet has **LC = 24 in**.
- 42 in forks cover 42/48 = **87.5%** of the depth, meeting the **≥2/3 rule** (B56.1 5.4.3) [S12].

### 6.2 Pickup sequence (ground or stack)

1. **Check the load:** weight (label or bill of lading) ≤ chart capacity at its load center and lift height. Stable, banded, not damaged (OSHA (o)(1)-(o)(3)) [S1].
2. **Approach square**, centered on the pallet, slowly, forks low and **level**.
3. **Stop 8–12 in in front of the load**, square, direction control in **neutral**, parking or service brake applied [S5].
4. **Set the fork spread:** forks **as wide as the pallet openings allow**, centered on the load's CG, so the weight is centered between the forks [S5].
   - Stop the truck, set the brake, and get off with three points of contact to slide the forks: lift the locking pin and slide.
   - Or use a hydraulic fork positioner.
   - **Never adjust forks with the engine running and the brake off.**
5. **Set the fork height:** level the forks with the pallet openings. **Raise and lower only when stopped and braked** [S5].
6. **Check overhead clearance** before lifting [S5].
7. **Insert:** drive slowly straight in until the **heels touch the pallet**, or as far under as possible (OSHA (o)(5)). Forks must cover at least 2/3 of the load length (B56.1 5.4.3) [S1, S12].
   - **Don't spear the pallet or push it along.** Fork tips hitting the next pallet beyond = damage event.
8. **Lift** a few inches clear: off the floor, or about **4 in above the lower stack** when picking from a stack [S5].
9. **Tilt back** slightly so the load rests against the backrest. Use only enough back tilt to stabilize it, especially when high (B56.1 5.4.3–5.4.4; OSHA (o)(5)) [S12, S1].
10. **Check behind**, then **reverse straight out**. **Lower to travel height** (4–6 in, lowest point 6–8 in max) only once clear of the stack or rack [S5].
11. **Travel** under the section 3.5 rules.

### 6.3 Placing on the floor or a stack

1. Approach square, stop **8–12 in** short [S5].
2. Raise the load to clear the stack (about 4 in above it), creep forward, and **return the mast to vertical before lowering** [S5].
3. Lower until the forks are free, then tilt slightly forward if needed to free the fork tips.
4. Check behind, reverse straight out, then lower the forks to travel height.
5. **Stacking:** heaviest loads on the bottom, lightest on top [S5]. Interlock or column-stack per the product. Don't exceed stack height or crush limits [PRACTICE].

### 6.4 Rack placement (selective pallet rack)

1. Approach the rack face **square**, stop 8–12 in short, brake applied, direction in neutral.
2. **Raise the load** with the mast vertical or slightly back until the load bottom is **about 4–6 in above the beam** [PRACTICE].
   - The truck must be **stationary**. Raising while moving is a violation.
   - Watch the overhead sprinklers and the top beam.
3. **Creep forward** until the load is fully over both beams, with the pallet front edge flush with or slightly past the front beam, and the rear clear of the flue space and back rack row [PRACTICE].
4. **Level the forks.** Forward tilt is allowed here, and only here, at height: "except to deposit a load over a rack or stack" [S12].
5. **Lower** until the pallet sits on the beams and the forks are free and centered in the openings.
6. **Back straight out**, checking behind, until the fork tips clear the pallet.
7. **Lower the forks** to travel height **only after they clear the rack**, then tilt back.

**Retrieval is the reverse:**
- forks level at the pallet openings
- insert fully
- lift about 2–4 in off the beams
- tilt back slightly
- back out straight
- lower to travel height only once clear

**Scoring events:**
- rack upright or beam strike (very common real damage)
- load pushed through the back of the rack
- forks dragged across the beam
- travel with an elevated load
- forward tilt while elevated with no rack under the load
- lowering while moving

---

## 7. Loading and unloading semi trailers at a dock

**Sources for this section:**
- https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178 ((k), (m)(7), (n)(11))
- https://www.osha.gov/laws-regs/standardinterpretations/2008-04-14 (jack stands)
- https://www.osha.gov/etools/powered-industrial-trucks/workplace/loading-docks
- B56.1-2009 §5.2.15 (https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf)
- https://www.hse.gov.uk/pubns/priced/l117.pdf (§155–157)
- Rite-Hite RHR40 vehicle restraint manual: http://www.ritehite.net/ark/rhweb/rhtrunk.nsf/b7b2c942575c982b862572580004d864/0b1b4af2e424343786257a410050e6f1/$FILE/RHR40_OM_1332_02_14.pdf
- Pallet counts: https://groupeolt.ca/en/guides/pallets-in-a-53-foot-trailer/ and https://haletrailer.com/blog/how-many-pallets-fit-in-53-trailer/
- Truck weight limits: https://www.ecfr.gov/current/title-23/chapter-I/subchapter-G/part-658/section-658.17

### 7.1 Securing the trailer: before any forklift enters

1. **Trailer brakes set and wheels chocked**, **or a vehicle restraint (dock lock) engaged**.
   - OSHA 1910.178(k)(1): brakes set and wheel chocks under the **rear wheels** while trucks are boarded with powered industrial trucks.
   - B56.1 5.2.15: wheel chocks "or other positive mechanical means".
   - OSHA policy accepts mechanical dock restraints that give protection equivalent to chocks [S1, S12].
   - A **restraint** hooks the trailer's rear impact guard (ICC bar). It prevents **early departure** (the driver pulling away) and **trailer creep**, where the trailer walks away from the dock under repeated forklift braking and acceleration [PRACTICE, S24].
2. **Uncoupled trailer** (no tractor under the nose): **place jack stands (trailer stands) under the nose.** That stops it upending or collapsing the landing gear when the forklift drives to the front.
   - OSHA (k)(3): "fixed jacks may be necessary to support a semi-trailer and prevent upending". OSHA's 2008 letter calls this **advisory**, but **strongly recommends** following the trailer and jack makers' instructions on number and placement [S1, S9].
   - B56.1 5.2.15: supports may be needed to prevent upending or corner dipping [S12].
   - HSE L117: uncoupled trailers are less stable; **make sure the landing legs can carry the forklift's weight** [S20].
3. **Check the trailer floor** for breaks, rot, holes and weakness before driving on (OSHA (m)(7)) [S1]. HSE: the deck must carry the truck plus load [S20].
   - Weight check, 8FGU25: 7,840 + 5,000 = **12,840 lb**, mostly on the **front axle: 11,260 lb across two tires, about 5,630 lb per tire patch** [DERIVED from S13].
   - Floors are rated for a forklift **axle load** (for example 16,000–20,000 lb on modern vans) [PRACTICE].
4. Check the **lighting** inside the trailer: use a dock light or the truck's headlights. OSHA requires auxiliary lighting below 2 lm/ft² (1910.178(h)(2)) [S1].

### 7.2 Dock communication lights (typical restraint system) [S24]

| State | Inside light (forklift operator) | Outside light (truck driver) | Meaning |
|---|---|---|---|
| Restraint released | **Red** | **Green** | Driver may back in or pull out. **Forklift must NOT enter the trailer** |
| Restraint engaged | **Green** | **Red** | Trailer secured. Driver must not move. Loading allowed |
| Not locked during loading (fault or bypass) | Flashing red + horn | Red | Alarm |
| Secured by other means (chocks) | Flashing red/green | Red | Proceed with caution |

**Interlocks on advanced systems:**
- the leveler can't be used until the restraint is engaged ("green light interlock")
- the overhead door must be open before the leveler works
- the restraint can't release until the leveler is stored

**Caution:** a few brands (BrinkAlert) use the opposite colour logic. The sim should use one consistent, labeled convention.

### 7.3 Dock leveler sequence

1. Trailer backed in against the bumpers, restraint engaged (inside light **green**), door open.
2. **Activate the leveler** (push-button hydraulic, or pull-chain mechanical): the deck rises, the **lip extends**, and the deck lowers until the **lip rests on the trailer bed** with adequate overlap. Typical leveler lips are 16–18 in long with ≥4 in of bed overlap [PRACTICE].
3. Dockboards and levelers must be **secured before driving over** them (OSHA (n)(11)). Drive "carefully and slowly" and never exceed their rated capacity (B56.1 5.3.14) [S1, S12].
4. The leveler's grade comes from the dock-to-bed height difference over the deck length. The trailer bed sinks a few inches as it is loaded (suspension).
   - Cushion-tire trucks have little underclearance (8FGU25 loaded: 3.7 in minimum) [S13]. A steep crest can **high-center** the truck or **scrape the forks or load**.
   - Keep **forks slightly raised over the crest** and **drive straight across**.
5. **When finished:** forklift out → leveler stored (lip retracts, deck to dock level) → door closed → restraint released (inside **red**, outside **green**) → driver departs.

### 7.4 Inside the trailer

- **Unloading:**
  - Enter slowly, forks low, **straight**.
  - Watch for loads shifted in transit that are leaning, and for a load that has fallen against the doors. Open the doors carefully, which is the driver's job; check the load before entering.
  - Take the rear pallets first and work toward the nose.
  - Reverse out with the load: the forward view inside the trailer is usually blocked.
  - **Use the horn and check for pedestrians** when exiting [S6].
- **Loading:**
  - Load **from the nose toward the doors**.
  - Push pallets **tight to the nose** and to each other.
  - **Do not use the forks or the forklift to shove the load** (product damage, pallet push-through) [PRACTICE].
- **Mast height:** the 8FGU25 V mast is 84.5 in lowered and free lift is only 6.1 in. A typical dry-van door is about 108–110 in [PRACTICE].
  - Double-stacking inside a trailer needs a **full-free-lift mast (FV/FSV)**, so the forks can raise a pallet without the mast hitting the roof [S13].
  - Collision check: the mast top vs the trailer ceiling.
- **Speed:** walking pace inside trailers. Watch the leveler edge, the trailer side walls and the tail swing.

### 7.5 53 ft trailer load patterns (48 × 40 GMA pallets)

- Interior: about 630 in (52.5 ft) long × 98–101 in wide [S25].
- **Straight load:** 48 in side along the trailer, 2 across (80 in), 13 rows (636/48 = 13.25) → **26 pallet positions per tier** [S25].
- **Turned load:** 40 in side along the trailer, 2 across (96 in), 15 rows → **30 positions**. Only fits with full 630 in of floor and 4-way pallets; very tight [S25].
- **Pinwheel:** alternate rows of 1 straight + 1 turned (48 + 40 = 88 in across) → **about 28 positions**. Some sources quote 30 [S25].
- **Double stacking** doubles the counts (52–60) if the freight can bear it, but payload limits usually govern first [S25].

### 7.6 Weight distribution

- **US federal limits** (23 CFR 658.17) [S26]:
  - **80,000 lb gross vehicle weight**
  - **20,000 lb on a single axle**
  - **34,000 lb on a tandem axle**

  Practical dry-van payload is about **42,000–45,000 lb**, about 1,600–1,700 lb per position across 26 positions [S25].
- **Loading guidance** [PRACTICE]:
  - Spread weight **evenly along the length**, so the tractor drive tandem and the trailer tandem both stay legal.
  - Don't load all heavy freight at the nose (overloads the drive axles and kingpin) or at the tail (overloads the trailer tandem and lightens the steer axle).
  - Keep the side-to-side balance even.
  - Put heavy, dense pallets on the floor and light ones on top.
  - Fill voids with airbags or dunnage, and use **load bars** across the load near the doors.
- **Sim:** a per-axle weight readout computed from pallet masses and positions. Score overweight axles and lateral imbalance above about 10%.
- **Implemented (src/sim/axles.js, "Trailer axle loads"):** the trailer is a beam on two supports, the kingpin and the centre of the rear tandem, and each pallet's mass is split by lever arm. Geometry and tare are estimates for a typical 53 ft dry van, not from a spec sheet: kingpin 36 in behind the nose, kingpin to tandem centre about 41 ft (a common slider setting), tare about 15,000 lb with its centroid at mid-length. Limits are the 34,000 lb tandem figure [S26] for both the trailer tandem and the tractor drive tandem that carries the kingpin load. The HUD flags axle groups over the limit, more than 10% of the cargo on one side and gaps ahead of the load, and suggests the next slot (frontmost free row, lighter side). There is no score penalty yet.

### 7.7 Driver and dock communication

- Driver-side signals: outside red/green lights, plus "**keys in the office**" or **glad-hand lock** programs, where the driver hands over the keys or the trailer airline is locked until the trailer is released [PRACTICE].
- The forklift operator must **verify the green inside light, or chocks, before every entry**. The light state can change if someone releases the restraint, so checking only once is not enough.

---

## 8. Hazards and violations to detect and score, and operator certification

**Sources for this section:**
- https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178
- B56.1-2009 §5 (https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf)
- https://www.cdc.gov/niosh/docs/2001-109/pdfs/2001-109.pdf
- https://www.osha.gov/laws-regs/standardinterpretations/1996-10-09
- https://www.hse.gov.uk/pubns/priced/l117.pdf

### 8.1 Scoring catalogue

Severity scale: **C** = critical (fail or instant end), **M** = major, **m** = minor.

| # | Event | Detection logic (suggested) | Severity | Basis |
|---|---|---|---|---|
| 1 | **Tip-over**, longitudinal or lateral | Margin < 0 past the point of no return (section 5.5) | C | NIOSH: leading cause of death [S21] |
| 2 | Operator **jumps** during a tip | Exit input while tipping | C | B56.1 5.3.18(d); eTool [S4] |
| 3 | **No seatbelt** while moving | `!belted && speed > 0` | M (C if combined with a tip) | OSHA GDC policy [S8]; Toyota [S15] |
| 4 | **Overload** | Load > chart capacity at the current LC and height | M (C if lifted high) | OSHA (o)(2); nameplate |
| 5 | **Speeding** | Speed > zone limit, or > safe-stop speed (section 5.8) | M | OSHA (n)(1), (n)(8) |
| 6 | **No horn** at intersections, blind corners, doorways, reversing out of trailers | Trigger volume entered without a horn press in the last N s | M | OSHA (n)(4) |
| 7 | **Raised-fork / raised-load travel** | Fork height > 8–12 in and speed > creep | M | B56.1 5.3.10; Toyota 10–20 cm |
| 8 | Travel with the mast **tilted forward** while loaded | Tilt < 0 and moving | M | eTool [S5] |
| 9 | **Forward tilt with an elevated load** not over a rack | Tilt rate < 0 and fork height > X and nothing under the load | C-ish | B56.1 5.4.4; OSHA (o)(6) |
| 10 | **Turning on a grade** / wrong direction on a grade | Grade > 5% and (yaw rate > ε, or loaded heading downhill forks-first, or unloaded forks-uphill) | M | B56.1 5.3.8; OSHA (n)(7) |
| 11 | **Fast turn** | Lateral acceleration > 60% of the tip threshold | m/M | B56.1 5.3.17–5.3.18 |
| 12 | **Passenger** on the truck | Any NPC attached to the truck | C | OSHA (m)(3) |
| 13 | **Pedestrian proximity** | Pedestrian inside the dynamic danger zone (path ahead over the stopping distance, plus a tail-swing radius of 87.5 in) | M; contact = C | B56.1 5.3.2; OSHA (m)(1) |
| 14 | **Person under raised forks** | Pedestrian in the fork footprint while forks > ~12 in | C | OSHA (m)(2) |
| 15 | **Driving forward with the view blocked** | Load height > eye line and forward travel | M | OSHA (n)(4) |
| 16 | **Leaving the truck running unattended** | Operator > 25 ft away or out of view with engine on, forks up, brake off or neutral not set | M (each missing item) | OSHA (m)(5)(i); B56.1 5.2.11–5.2.12 |
| 17 | Leaving the seat with the **forks raised / no parking brake / not in neutral** (attended) | On seat exit | M | OSHA (m)(5)(iii) |
| 18 | **Falling load** | Load slides or topples from the forks | M/C | OSHA (o)(1); B56.1 5.4 |
| 19 | **Rack or structure strike** | Collision of the mast, forks or load with uprights, beams, sprinklers or door headers | M | OSHA (m)(8) |
| 20 | **Following too close** | Gap < 3 truck lengths (about 25 ft) | m | eTool [S4] |
| 21 | **Unsafe overtaking** at intersections | — | m | OSHA (n)(3) |
| 22 | **Dock edge** too close / driving off the dock | Distance to edge < 1 truck width; fall = C | M/C | OSHA (m)(6); NIOSH falls [S21] |
| 23 | **Entering an unsecured trailer** | Inside light red, no chocks, no jack stand on an uncoupled trailer | C | OSHA (k)(1), (k)(3) |
| 24 | **Weak trailer floor** not checked / breakthrough | Floor inspection skipped | M | OSHA (m)(7) |
| 25 | **Unsecured dockboard or leveler** | Crossing while the lip isn't deployed | M | OSHA (n)(11) |
| 26 | **Pre-shift inspection skipped** or defect ignored | — | M | OSHA (q)(7), (p)(1) |
| 27 | **Operating with an LPG leak** | Leak flag and engine on | C | OSHA (p)(4) |
| 28 | LPG change errors | No PPE; tools on the coupler; relief valve not at 12; no leak test; changing near ignition; cylinder outside the cage | M | Section 4 |
| 29 | **Stunt driving** | Spins, two-wheel tricks | M | OSHA (n)(9) |
| 30 | **Lifting or tilting while moving** | Hydraulic motion and speed > creep near a rack | m | eTool: raise or lower only when stopped [S5] |
| 31 | Riding the inching pedal; driving with the parking brake on | Brake temperature or wear model; buzzer | m | Toyota [S15] |
| 32 | Forks raised with nobody seated; tampering with the OPS | — | M | Toyota [S15] |
| 33 | Wet floor overspeed | — | m | OSHA (n)(10) |
| 34 | Running over debris | — | m | OSHA (n)(14) |
| 35 | Parking blocking exits, fire equipment or stairways, or near heat | — | m | 1910.110(e)(13)(v); [S20] |

**Sim design note:** keep a **near-miss log** too. OSHA (l)(4)(ii)(B) makes a near-miss a refresher-training trigger, and that fits an in-game "remedial lesson" loop well.

### 8.2 OSHA operator certification and evaluation (1910.178(l)) [S1]

- **Competence:** the employer must ensure each operator is competent, shown by **successful training and evaluation** (l)(1)(i). Prior training counts if it covers the required topics and the operator passes an evaluation (l)(5).
- **Trainees** may operate only **under the direct supervision** of a qualified trainer, and only where it doesn't endanger anyone (l)(2)(i).
- **Training method** (l)(2)(ii) combines:
  - **Formal instruction:** lecture, discussion, **interactive computer learning**, video, written material. A simulator fits here.
  - **Practical training:** trainer demonstrations plus trainee exercises.
  - **Evaluation of the operator's performance in the workplace.**

  Trainers and evaluators must have the knowledge, training and experience to do it (l)(2)(iii).
- **Truck-related topics (l)(3)(i):**
  - A. operating instructions, warnings, precautions
  - B. differences from an automobile
  - C. controls and instruments
  - D. engine or motor operation
  - E. steering and maneuvering
  - F. visibility, including load restrictions
  - G. forks and attachments
  - H. capacity
  - I. stability
  - J. operator-performed inspection and maintenance
  - K. **refuelling and battery charging** (this covers the LPG change)
  - L. operating limitations
  - M. other operator-manual warnings (OSHA uses this to cite seatbelt training [S8])
- **Workplace-related topics (l)(3)(ii):**
  - A. surface conditions
  - B. load composition and stability
  - C. load manipulation, stacking, unstacking
  - D. pedestrian traffic
  - E. narrow aisles and restricted places
  - F. hazardous (classified) locations
  - G. **ramps and sloped surfaces**
  - H. closed environments and ventilation (CO from IC engines)
  - I. other unique hazards
- **Refresher training plus evaluation is required when** (l)(4)(ii):
  - A. the operator is seen operating unsafely
  - B. there is an **accident or near-miss**
  - C. an evaluation shows unsafe operation
  - D. the operator is assigned a different type of truck
  - E. a workplace change affects safe operation
- **Evaluation at least once every three years** (l)(4)(iii).
- **Certification record** (l)(6): the operator's name, **training date, evaluation date, and the identity of the trainer or evaluator**.
- **UK comparison:** HSE L117 is an Approved Code of Practice. Training has three stages (basic, specific job, familiarization), with a test at the end. It sets **no fixed refresher interval** but recommends regular refreshers and reassessment. Seat-restraint use must be part of training [S20].

**Sim design:** produce a "practical evaluation" report that mirrors a real evaluator form:
- pre-op check
- mounting
- belt
- start-up
- travel (horn, speed, view)
- load pickup and placement
- stacking or racking
- dock and trailer procedure
- parking
- an LPG change

Each item is pass/fail, timestamped with the trainee name and evaluator ID, so it can serve as supporting evidence. A simulator alone **cannot** satisfy OSHA's workplace evaluation.

---

## 9. Real sounds and behaviours worth simulating

**Sources for this section:**
- Toyota operator's manual [S15]
- https://d3is8fue1tbsks.cloudfront.net/PDF/Toyota/Toyota_8FGU25_Forklift.pdf
- https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/traveling-maneuvering
- https://shop.crown.com/crown/en/Forklift-Parts-And-Accessories/Electric-Truck-Components/Warning-Devices---Back-Up-Alarms/Back-Up-Alarm/p/115565
- https://brigade-electronics.com/en-us/warning-systems/backup-and-warning-alarms/self-adjusting-white-sound-reversing-alarms/
- https://www.ccohs.ca/oshanswers/safety_haz/forklift/safe_lpg.html

### 9.1 Engine (Toyota 4Y-ECS, LPG) [S15, S13]

- **Idle: 750 ± 30 rpm. Governed no-load maximum: 2,570 rpm.** Peak torque at 2,100 rpm.
- **Firing frequency** (4-stroke inline-4 = 2 firings per revolution) [DERIVED]: `f = rpm/60 × 2` → **25 Hz at idle**, **about 86 Hz at maximum**. Synthesize from this fundamental with strong 2nd and 4th harmonics, and add induction and exhaust noise rising with throttle.
- **Hydraulic load:** pulling a lever under load (especially into relief) **drags rpm down** by about 100–300 rpm at idle [ESTIMATE]. Toyota's optional idle-up raises idle when the lift lever is pulled [S15].
- **LPG character:**
  - a quieter, smoother note than diesel, with no smoke
  - a regulator hiss or click at key ON (lock-off solenoid)
  - a cold start can be rough: Toyota warm-up is 5–6 minutes
  - **fuel starvation near empty:** stumble, surge, then stall
  - frost forms on the regulator after heavy work
- **Torque converter:**
  - engine rpm flares before the truck moves (converter slip)
  - a heavy load or ramp makes it "stall" up toward about 1,800–2,200 rpm while barely moving [ESTIMATE]
  - **Toyota 8-series doesn't creep at idle**, because the accelerator switch keeps the drive disengaged until the pedal is pressed [S15]

### 9.2 Hydraulics

- **Pump whine:** a gear pump. Pitch is proportional to rpm × number of gear teeth: about 12 teeth gives roughly 150 Hz at idle and 500 Hz at maximum rpm [ESTIMATE]. It is louder under pressure.
- **Relief "squeal" at end of stroke:**
  - When the lift cylinder bottoms out at full height, or full tilt is reached, and the operator keeps holding the lever, all pump flow dumps across the main relief valve.
  - Toyota set pressure for 2–2.5 t trucks: **lift 191 kg/cm² (2,710 psi), tilt 150 kg/cm² (2,130 psi)** [S15].
  - The result is a sharp, high-pitched whine or groan, an rpm sag and heat build-up.
  - **Holding a lever over relief is bad practice**: score it as minor.
- **Overload behaviour, free and realistic:**
  - Required lift pressure ≈ (load + carriage + mast stage weights) × chain multiplier ÷ cylinder area. If that exceeds the relief pressure, the **forks simply won't lift; the relief valve squeals.**
  - The relief setting sits well above rated load, so a 6,000 lb load *will* lift on a 5,000 lb truck. Detect that overload through the chart, not through hydraulics.
- **Lift speed** ∝ pump flow ∝ engine rpm × lever stroke:
  - at idle, flow is about 750/2570 ≈ 29% of maximum, so the forks crawl
  - floor the accelerator (with the inching pedal held to stop the truck) for **118–126 fpm**
  - loaded lift is slightly slower than empty (600 vs 640 mm/s)
- **Lowering:** gravity-driven, 500 mm/s at full lever regardless of rpm. Metered by lever stroke [S13, S15].
- **Mast staging:** on FV/FSV masts, a **"clunk" and a change in speed** as free lift ends and the inner stage picks up. Chains rattle over the sheaves. The carriage moves at 2× the stage speed.
- **Tilt:** tilt speed is not published; use about 3–6°/s at full lever and high rpm [ESTIMATE]. SAS halves rear-tilt speed when high and heavy [S28].

### 9.3 Inching pedal behaviour (the signature skill)

Pedal travel splits into three regions [S15]:
1. **0–~60%:** progressive clutch slip. Drive torque falls toward 0 while the engine stays free to rev.
2. **~60–100%:** drive fully disconnected, and the **service brake engages progressively**.
3. The service brake pedal works independently.

**Skill loop:** inch toward the rack (inching pedal at about 40%) while flooring the accelerator and pulling the lift lever. The forks rise fast while the truck creeps forward millimetres at a time. Penalize long periods of clutch slip, which raise a transmission-oil temperature value ("resting the foot on the pedal overheats the transmission").

### 9.4 Steering and tail swing

**Rear-wheel steer kinematics** (bicycle model about the front drive axle) [DERIVED]:

```
yaw_rate = v_front * tan(δ_rear) / L        (sign: wheel right -> rear wheels left -> truck yaws right)
R_front_axle_center = L / tan(δ)
Counterweight corner path radius = sqrt((R + W/2)^2 + (L + overhang)^2)
```

For the 8FGU25 at full lock, the outer counterweight corner sweeps the **87.5 in outside radius**. The inner turning radius is only **5.9 in**: the truck pivots almost about the inner front tire [S13].
- Maximum inner steer angle is therefore close to 80° [DERIVED].
- Use Ackermann on the rear: `δ_i = atan(L/(R − t/2))`, `δ_o = atan(L/(R + t/2))`.

**Feel:**
- The **tail swings out, opposite to the direction of the turn** [S4]. In a left turn the counterweight swings right.
  - Start turns **close to the inside corner** [S4].
  - Tail swing hits racking and pedestrians, hence Red Zone lights.
- **Steering in reverse feels natural, like a car going forward.** Going forward it is inverted relative to a car: small inputs, a big rear swing.
- **Hydrostatic steering:** light effort, **no self-centering, and the knob position drifts** relative to the wheel angle (unless synchronized steering is fitted). The steering wheel turns even when stationary. Use about 4–5 turns lock to lock [ESTIMATE].
- **Pneumatic vs cushion:**
  - pneumatic: softer and bouncier, with more lateral compliance
  - cushion: harsh, transmits every floor joint, prone to scrub and squeal on sealed concrete
  - the cushion truck's shorter wheelbase (58.5 vs 65 in) makes it **twitchier**

### 9.5 Warning sounds

- **Backup alarm:**
  - Common forklift units are **97 dB(A), SAE J994 Type C**, 12–48 V (Crown part) [S27]. Other classes: Type D 87 dB, Type B 107 dB, Type A 112 dB.
  - **Tonal "beep-beep"** at about 1 Hz pulse rate, around 1–1.2 kHz tone [ESTIMATE/PRACTICE].
  - **Broadband "white sound"** alarms ("shh-shh") are increasingly common indoors. Self-adjusting models track **5–10 dB above ambient** (77–97 dB) [S27].
  - Triggered by reverse selection, with an optional cab ON/OFF switch [S15].
- **Horn:** an electric automotive-style horn, usually a single tone around 400–500 Hz [ESTIMATE]. It **works with the key off** [S15].
- **Toyota buzzers:**
  - OPS warning "pi, pi" (1 s)
  - return-to-neutral "pi, pi, pi..."
  - parking brake on while driving: blinking lamp plus buzzer
  - parking brake off when leaving the seat or key-off: buzzer
  - LPG low-fuel buzzer (silenceable)
  
  [S15]
- **Strobe:** silent. Blue spot and red zone lights: silent.

### 9.6 Other worthwhile behaviours

- **LPG hiss** of 1–2 s on opening the cylinder valve, which is normal. A longer hiss means a leak, plus the rotten-egg smell cue and frost or bubbles in the soap test [S18].
- **Fork tips scraping** concrete. Sparks on a rough floor, which also matters for LPS/hazardous areas.
- **Pallet sounds:** creak and crack when a pallet is speared or overloaded. Load **shift thump** on hard braking.
- **Tire squeal** on sealed floors in tight turns. **Wet floor** = lower µ and longer stops.
- **Trailer bounce** as the forklift drives onto the trailer: the suspension compresses a few inches, the leveler grade changes, and the restraint hook creaks.
- **Brake fade** if the operator rides the inching pedal or drives with the parking brake applied [S15].
- **Overheat:** coolant gauge segments 9–10 blink at ≥115 °C. The optional engine-protection function derates power [S15].
- **CO exposure:** in enclosed areas, IC exhaust CO is a workplace training topic (OSHA (l)(3)(ii)(H)). The sim can show a CO meter in a closed trailer or freezer [S1].
- **Hour meter** ticks in 0.1 h steps while the key is on [S15], which is useful as a run log.

---

## Source list

| Tag | Source | URL |
|---|---|---|
| S1 | OSHA 29 CFR 1910.178, Powered Industrial Trucks | https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.178 |
| S2 | OSHA eTool: Types & Classes | https://www.osha.gov/etools/powered-industrial-trucks/types-fundamentals/types/classes |
| S3 | OSHA eTool: Pre-Operation | https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/pre-operation |
| S4 | OSHA eTool: Traveling & Maneuvering | https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/traveling-maneuvering |
| S5 | OSHA eTool: Load Handling | https://www.osha.gov/etools/powered-industrial-trucks/operating-forklift/load-handling |
| S6 | OSHA eTool: Loading Docks | https://www.osha.gov/etools/powered-industrial-trucks/workplace/loading-docks |
| S7 | OSHA eTool: Warning & Safety Devices | https://www.osha.gov/etools/powered-industrial-trucks/types-fundamentals/parts/warning-safety-devices |
| S8 | OSHA memo 1996-10-09, enforcement of seat belt use (General Duty Clause) | https://www.osha.gov/laws-regs/standardinterpretations/1996-10-09 |
| S9 | OSHA interpretation 2008-04-14, jack stands under semi-trailers | https://www.osha.gov/laws-regs/standardinterpretations/2008-04-14 |
| S10 | OSHA 29 CFR 1910.110 (LP-gas), page 2: (e) industrial trucks, (f) storage | https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.110_2 |
| S12 | ANSI/ITSDF B56.1-2009, Safety Standard for Low Lift and High Lift Trucks (copy hosted by PPSA). Later editions (2020 and newer) are available from ITSDF | https://ppsa.memberclicks.net/assets/TechnicalReferences/low_lift_and_high_lift_trucks.pdf ; https://www.itsdf.org |
| S13 | Toyota Core IC Pneumatic spec sheet, 8FGU15-32 / 8FDU15-32 (©2016 TMHU) | https://d3is8fue1tbsks.cloudfront.net/PDF/Toyota/Toyota_8FGU25_Forklift.pdf |
| S14 | Toyota Core IC Cushion spec sheet (2020), plus dealer data for 8FGCU25 | https://cdn.toyotaforklift.com/wp-content/uploads/2018/03/30154342/2020_Core-IC-Cushion_Spec-Sheet_Digital.pdf ; https://www.liftincorporated.com/catalog/forklifts/internal-combustion-cushion-forklifts/8fgcu25 ; https://machinemaxxusa.com/forklift-specifications/toyota/toyota-8fgcu25/ |
| S15 | Toyota 8FG/8FD10-35 operator's manual (international edition; same 4Y engine, OPS, SAS, controls and LPG system family as the US 8FGU) | https://uploads.prod01.sydney.platformos.com/instances/623/assets/documents/toyota-8fg-d-10-35j-forklift-operator-manual-1745461287884.pdf |
| S16 | Toyota Material Handling USA: Forklift lighting options (blue spot, red zone, strobes) | https://www.toyotaforklift.com/resource-library/blog/parts-and-service/forklift-option-highlights-lighting-options |
| S17 | Hyster H40-60XT (A380) operating manual, LPG tank change | https://www.sunflowerrental.com/files/Hyster_H50XT_Warehouse_Forklift_Operating_Manual.pdf |
| S18 | CCOHS: Forklift Trucks, Safe Handling of Propane (LPG) Fuel | https://www.ccohs.ca/oshanswers/safety_haz/forklift/safe_lpg.html |
| S19 | CCOHS: Forklift Trucks, Load Handling | https://www.ccohs.ca/oshanswers/safety_haz/forklift/load.html |
| S20 | HSE L117 (3rd ed.), Rider-operated lift trucks: operator training and safe use | https://www.hse.gov.uk/pubns/priced/l117.pdf |
| S21 | NIOSH Alert 2001-109, Preventing Injuries and Deaths of Workers Who Operate or Work Near Forklifts | https://www.cdc.gov/niosh/docs/2001-109/pdfs/2001-109.pdf |
| S22 | PERC (Propane Education & Research Council): workplace safety guidance; PERC cylinder tips via SDCExec | https://propane.com/in-your-workplace-safety-videos/ ; https://www.sdcexec.com/safety-security/worker-safety/article/22766466/propane-education-research-council-perc-safe-forklift-operations-with-the-help-of-propane |
| S23 | Forklift cylinder sizes, weights and runtime (vendor guides) | https://propanetanks4less.com/guides/forklift-propane-tanks ; https://mh-usa.com/blogs/forklift-propane-tank/ ; https://propanefacts.org/propane-forklift-cylinders/ |
| S24 | Rite-Hite RHR40 vehicle restraint owner's manual (communication light logic) | http://www.ritehite.net/ark/rhweb/rhtrunk.nsf/b7b2c942575c982b862572580004d864/0b1b4af2e424343786257a410050e6f1/$FILE/RHR40_OM_1332_02_14.pdf |
| S25 | 53 ft trailer pallet counts (straight 26, turned 30, pinwheel about 28) | https://groupeolt.ca/en/guides/pallets-in-a-53-foot-trailer/ ; https://haletrailer.com/blog/how-many-pallets-fit-in-53-trailer/ |
| S26 | 23 CFR 658.17, federal vehicle weight limits | https://www.ecfr.gov/current/title-23/chapter-I/subchapter-G/part-658/section-658.17 |
| S27 | Backup alarms: Crown 97 dB SAE J994 Type C; Brigade self-adjusting broadband | https://shop.crown.com/crown/en/Forklift-Parts-And-Accessories/Electric-Truck-Components/Warning-Devices---Back-Up-Alarms/Back-Up-Alarm/p/115565 ; https://brigade-electronics.com/en-us/warning-systems/backup-and-warning-alarms/self-adjusting-white-sound-reversing-alarms/ |
| S28 | Toyota System of Active Stability explainer (swing lock cylinder, active mast) | https://thompsonandjohnson.com/lift-logic/technology/toyotas-system-of-active-stability/ |

### Gaps and caveats

- **CG heights, mast mass, tilt speed, steering turns and sound frequencies are not published.** They are marked [ESTIMATE]. Calibrate them against the B56.1 tilt-table tests in 5.6.
- **The manual used is not the US 8FGU edition.** S15 is the international 8FG/8FD 10-35 manual. Its LPG tank hardware (Japanese-style tank with outflow and pipe valves, set-pin bracket) differs from the US 33.5 lb DOT cylinder with a locating pin and quick coupler. Section 4 therefore leans on Hyster, PERC, CCOHS and OSHA for the US-style change. Its OPS, controls, ignition, inching and parking-brake behaviour match the US Toyota 8-series.
- **Rules that differ between sources:**
  - grade threshold: OSHA >10% vs B56.1-2009 >5%
  - parking distance from rails: 6 ft (B56.1) vs 8 ft (eTool)
  - pinwheel trailer count: 28 vs 30

  The sim should use the stricter value.
- **Manufacturers checked:** I did not pull CAT/Mitsubishi or Yale manuals directly. Yale shares the Hyster-Yale platform and procedures; Crown is represented only by its alarm part. The control conventions here follow ANSI B56.1 Table 14 and §7.21, which bind every US-market manufacturer.
- **Standard editions:** ANSI B56.1 has been revised since 2009 (a 2020 edition and later). The 2009 text was used because a copy is freely available. The cited operator rules and stability tables are substantially unchanged in later editions, but check the current edition for compliance work.
