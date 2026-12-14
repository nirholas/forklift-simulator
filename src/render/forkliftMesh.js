// Detailed procedural forklift built to the sim's spec dimensions, with every
// moving part as its own node: mast stages, carriage, forks, steer wheels,
// steering wheel, levers, seatbelt, LPG cylinder, strobe and blue spot.
//
// A licensed GLB can replace it: see render/assets.js for the node-name map.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { signTexture, tread } from './textures.js';

const PAINT = 0xe2a514; // generic industrial yellow, no brand trade dress
const CW = 0x2a2b2d;

function mat(color, rough = 0.5, metal = 0.1, extra = {}) {
	return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

function mesh(geo, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) {
	const m = new THREE.Mesh(geo, material);
	m.position.set(x, y, z);
	m.rotation.set(rx, ry, rz);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
}

function tube(points, radius, material) {
	const curve = new THREE.CatmullRomCurve3(
		points.map((p) => new THREE.Vector3(...p)),
		false,
		'catmullrom',
		0.1,
	);
	return mesh(new THREE.TubeGeometry(curve, 24, radius, 10, false), material);
}

/** I-beam (mast channel) profile extruded vertically. */
function channel(h, w, d, material) {
	const s = new THREE.Shape();
	const t = 0.014;
	s.moveTo(-w / 2, -d / 2);
	s.lineTo(w / 2, -d / 2);
	s.lineTo(w / 2, -d / 2 + t);
	s.lineTo(t / 2, -d / 2 + t);
	s.lineTo(t / 2, d / 2 - t);
	s.lineTo(w / 2, d / 2 - t);
	s.lineTo(w / 2, d / 2);
	s.lineTo(-w / 2, d / 2);
	s.lineTo(-w / 2, d / 2 - t);
	s.lineTo(-t / 2, d / 2 - t);
	s.lineTo(-t / 2, -d / 2 + t);
	s.lineTo(-w / 2, -d / 2 + t);
	s.closePath();
	const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
	g.rotateX(-Math.PI / 2);
	return mesh(g, material);
}

export function buildForklift(spec, { autonomous = false, label = '', lib = null } = {}) {
	const root = new THREE.Group();
	root.name = 'forklift';
	// Clearcoated industrial enamel.
	const paint = new THREE.MeshPhysicalMaterial({ color: autonomous ? 0x2c6fb7 : PAINT, roughness: 0.42, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.22 });
	const cw = mat(CW, 0.55, 0.3);
	const steel = mat(0x5d6166, 0.4, 0.75);
	const darkSteel = mat(0x26282b, 0.5, 0.6);
	const chrome = mat(0xd9dde1, 0.12, 1);
	const rubber = mat(0x141414, 0.92, 0);
	const black = mat(0x0e0e0f, 0.6, 0.2);
	const seatMat = mat(0x1c1c1e, 0.8, 0);
	const orange = mat(0xff7a00, 0.6, 0);

	const L = spec.wheelbase;
	const halfW = spec.overallWidth / 2;
	const forkFaceX = spec.mastToFrontAxle + 0.12;
	const rearX = forkFaceX - spec.lengthToForkFace;
	const body = new THREE.Group();
	body.name = 'chassis';
	root.add(body);

	// --- Counterweight: rounded rear profile extruded across the truck width.
	const cwShape = new THREE.Shape();
	const cwLen = 0.72;
	cwShape.moveTo(0, 0.16);
	cwShape.lineTo(cwLen, 0.16);
	cwShape.lineTo(cwLen, 1.12);
	cwShape.lineTo(0.18, 1.12);
	cwShape.quadraticCurveTo(0.0, 1.1, -0.02, 0.9);
	cwShape.lineTo(-0.04, 0.42);
	cwShape.quadraticCurveTo(-0.02, 0.18, 0.12, 0.16);
	const cwGeo = new THREE.ExtrudeGeometry(cwShape, { depth: spec.overallWidth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
	cwGeo.translate(rearX + 0.04, 0, -halfW);
	body.add(mesh(cwGeo, cw));
	// Tow pin slot and rear lamps.
	body.add(mesh(new THREE.BoxGeometry(0.04, 0.12, 0.2), black, { x: rearX + 0.0, y: 0.5 }));
	for (const s of [-1, 1]) {
		body.add(mesh(new THREE.BoxGeometry(0.03, 0.08, 0.12), mat(0x550000, 0.3, 0, { emissive: 0xff0000, emissiveIntensity: 0.6 }), { x: rearX + 0.01, y: 0.95, z: s * (halfW - 0.12) }));
	}

	// --- Frame, fenders, floor plate, step.
	const frameLen = rearX + cwLen - 0.02 + 0.0;
	body.add(mesh(new THREE.BoxGeometry(-frameLen + 0.05, 0.42, spec.overallWidth - 0.06), paint, { x: (frameLen + 0.05) / 2, y: 0.52 }));
	// Hood/engine cover the seat sits on.
	const hood = new THREE.Group();
	hood.name = 'hood';
	hood.add(mesh(new THREE.BoxGeometry(0.95, 0.32, spec.overallWidth - 0.1), paint, { x: rearX + cwLen + 0.45, y: 0.9 }));
	body.add(hood);
	// Front fenders over the drive tyres.
	for (const s of [-1, 1]) {
		const f = mesh(new THREE.CylinderGeometry(spec.driveTireRadius + 0.06, spec.driveTireRadius + 0.06, 0.24, 24, 1, true, Math.PI * 0.1, Math.PI * 0.8), paint, {
			x: 0,
			y: spec.driveTireRadius,
			z: s * (halfW - 0.12),
			rx: Math.PI / 2,
			rz: -Math.PI / 2,
		});
		f.material = paint;
		body.add(f);
	}
	const floor = mesh(new THREE.BoxGeometry(0.75, 0.03, spec.overallWidth - 0.3), mat(0x2b2b2b, 0.9, 0.2), { x: -0.32, y: 0.74 });
	body.add(floor);
	// Left step with tread, and grab handle on the front-left guard leg.
	body.add(mesh(new THREE.BoxGeometry(0.32, 0.03, 0.16), mat(0x9a9a9a, 0.5, 0.8), { x: -0.45, y: 0.36, z: -halfW - 0.02 }));
	body.add(
		tube(
			[
				[-0.1, 1.05, -halfW + 0.02],
				[-0.1, 1.5, -halfW - 0.04],
				[-0.12, 1.85, -halfW + 0.02],
			],
			0.016,
			black,
		),
	);

	// --- Cowl, dash and steering.
	const cowl = mesh(new THREE.BoxGeometry(0.28, 0.48, spec.overallWidth - 0.18), paint, { x: -0.06, y: 1.0 });
	body.add(cowl);
	const dashTex = signTexture(['0000.0 h', 'F N R'], { w: 256, h: 128, bg: '#0c1418', fg: '#4cf08a', border: '#203038' });
	const dash = mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshStandardMaterial({ map: dashTex, emissive: 0xffffff, emissiveMap: dashTex, emissiveIntensity: 0.6 }), {
		x: -0.205,
		y: 1.2,
		z: 0,
		ry: -Math.PI / 2,
		rz: 0,
	});
	dash.rotation.set(0, -Math.PI / 2, 0);
	dash.rotateX(-0.5);
	body.add(dash);
	const plate = signTexture(['CAP 5000 lb @ 24 in', 'MFH 189 in · LPG · Class V', 'TRUCK WT 7840 lb'], { w: 512, h: 256, bg: '#d7d7d0', fg: '#111', border: '#555' });
	body.add(
		mesh(new THREE.PlaneGeometry(0.16, 0.08), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.5, metalness: 0.4 }), { x: -0.06, y: 1.05, z: -(spec.overallWidth / 2 - 0.08), ry: Math.PI }),
	);
	const column = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 12), black, { x: -0.3, y: 1.25, rz: 0.55 });
	body.add(column);
	const wheelPivot = new THREE.Group();
	wheelPivot.position.set(-0.42, 1.42, 0);
	wheelPivot.rotation.z = 0.55 + Math.PI / 2;
	const wheel = new THREE.Group();
	wheel.name = 'steeringWheel';
	wheel.add(mesh(new THREE.TorusGeometry(0.17, 0.016, 10, 32), black, { rx: Math.PI / 2 }));
	for (let i = 0; i < 3; i++) wheel.add(mesh(new THREE.BoxGeometry(0.16, 0.015, 0.03), black, { ry: (i * Math.PI * 2) / 3, x: 0 }));
	wheel.children.slice(1).forEach((sp, i) => {
		sp.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.08, 0, -Math.sin((i * Math.PI * 2) / 3) * 0.08);
	});
	const knob = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 10), black, { x: 0.15, y: 0.04 });
	wheel.add(knob);
	wheelPivot.add(wheel);
	body.add(wheelPivot);

	// Hydraulic levers on the cowl, right hand: lift, tilt, side shift. Direction lever on the column.
	const levers = {};
	['lift', 'tilt', 'sideShift'].forEach((name, i) => {
		const p = new THREE.Group();
		p.position.set(-0.16, 1.26, 0.18 + i * 0.07);
		p.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), steel, { y: 0.11 }));
		p.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), mat([0x111111, 0x111111, 0x1144aa][i], 0.4), { y: 0.23 }));
		body.add(p);
		levers[name] = p;
	});
	const dirLever = new THREE.Group();
	dirLever.position.set(-0.34, 1.33, -0.07);
	dirLever.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 8), black, { y: 0.08, rz: Math.PI / 2 }));
	body.add(dirLever);
	levers.direction = dirLever;

	// Pedals: inching (left), brake (centre), accelerator (right).
	const pedals = {};
	['inching', 'brake', 'accelerator'].forEach((name, i) => {
		const p = new THREE.Group();
		p.position.set(-0.16, 0.8, -0.16 + i * 0.16);
		p.add(mesh(new THREE.BoxGeometry(0.03, 0.12, 0.08), mat(0x333333, 0.8, 0.3), { y: 0.06 }));
		body.add(p);
		pedals[name] = p;
	});

	// Seat with belt.
	const seatX = -0.9;
	const seat = new THREE.Group();
	seat.position.set(seatX, 1.06, 0);
	seat.add(mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), seatMat, { y: 0.05 }));
	seat.add(mesh(new THREE.BoxGeometry(0.1, 0.5, 0.44), seatMat, { x: -0.22, y: 0.32, rz: -0.12 }));
	seat.add(mesh(new THREE.BoxGeometry(0.04, 0.16, 0.5), seatMat, { x: -0.04, y: 0.12 }));
	const belt = new THREE.Group();
	belt.name = 'seatbelt';
	belt.add(mesh(new THREE.BoxGeometry(0.04, 0.012, 0.5), orange, { x: 0.12, y: 0.16 }));
	belt.add(mesh(new THREE.BoxGeometry(0.05, 0.03, 0.06), chrome, { x: 0.12, y: 0.16, z: 0.12 }));
	seat.add(belt);
	const beltLoose = mesh(new THREE.BoxGeometry(0.03, 0.3, 0.04), orange, { x: -0.1, y: 0.18, z: -0.25 });
	seat.add(beltLoose);
	body.add(seat);

	// --- Overhead guard: four legs and a slatted canopy.
	const gH = spec.overheadGuardHeight;
	const gFrontX = -0.08;
	const gRearX = rearX + 0.62;
	const legs = [];
	for (const s of [-1, 1]) {
		legs.push(
			tube(
				[
					[gFrontX + 0.05, 0.98, s * (halfW - 0.06)],
					[gFrontX, 1.6, s * (halfW - 0.06)],
					[gFrontX - 0.05, gH, s * (halfW - 0.06)],
				],
				0.032,
				black,
			),
		);
		legs.push(
			tube(
				[
					[gRearX, 1.04, s * (halfW - 0.06)],
					[gRearX - 0.02, gH, s * (halfW - 0.06)],
				],
				0.03,
				black,
			),
		);
	}
	legs.forEach((l) => body.add(l));
	const slats = [];
	for (let x = gRearX - 0.05; x < gFrontX; x += 0.11) slats.push(new THREE.BoxGeometry(0.05, 0.03, spec.overallWidth - 0.1).translate(x, gH, 0));
	slats.push(new THREE.BoxGeometry(gFrontX - gRearX + 0.1, 0.05, 0.05).translate((gFrontX + gRearX) / 2, gH, -(halfW - 0.06)));
	slats.push(new THREE.BoxGeometry(gFrontX - gRearX + 0.1, 0.05, 0.05).translate((gFrontX + gRearX) / 2, gH, halfW - 0.06));
	body.add(mesh(mergeGeometries(slats), black));
	// Work lights, strobe, mirror, blue spot projector.
	const lights = {};
	for (const s of [-1, 1]) {
		const wl = mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), black, { x: gFrontX - 0.02, y: gH - 0.08, z: s * (halfW - 0.12) });
		const lens = mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dd, emissiveIntensity: 0 }), {
			x: gFrontX + 0.031,
			y: gH - 0.08,
			z: s * (halfW - 0.12),
			ry: Math.PI / 2,
		});
		body.add(wl, lens);
		(lights.work ||= []).push(lens);
	}
	const strobe = mesh(
		new THREE.CylinderGeometry(0.045, 0.05, 0.1, 16),
		new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff7700, emissiveIntensity: 0, transparent: true, opacity: 0.9 }),
		{ x: gRearX + 0.05, y: gH + 0.07, z: halfW - 0.15 },
	);
	body.add(strobe);
	lights.strobe = strobe;
	body.add(mesh(new THREE.BoxGeometry(0.02, 0.1, 0.16), mat(0x88aacc, 0.05, 0.9), { x: gFrontX + 0.02, y: gH - 0.2, z: -(halfW + 0.05) }));
	const blueSpot = mesh(new THREE.CircleGeometry(0.35, 24), new THREE.MeshBasicMaterial({ color: 0x2a6cff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), {
		x: rearX - 3.2,
		y: 0.012,
		rx: -Math.PI / 2,
	});
	body.add(blueSpot);
	lights.blueSpot = blueSpot;
	// Backup alarm box.
	body.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.1), black, { x: rearX + 0.02, y: 0.3, z: 0.25 }));
	if (label) {
		const lt = signTexture([label], { w: 256, h: 96, bg: '#111', fg: '#fff', border: '#111' });
		for (const s of [-1, 1])
			body.add(mesh(new THREE.PlaneGeometry(0.4, 0.15), new THREE.MeshStandardMaterial({ map: lt }), { x: rearX + 0.35, y: 0.8, z: s * (halfW + 0.021), ry: s > 0 ? 0 : Math.PI }));
	}

	// --- LPG cylinder on its swing-down bracket (hidden when removed).
	const lpg = new THREE.Group();
	lpg.name = 'lpgCylinder';
	lpg.position.set(rearX + 0.32, 1.42, 0);
	const cylMat = mat(0xc9ccd0, 0.35, 0.85);
	const real = lib && lib.instance('small_lpg_tank', { height: 0.72 });
	if (real) {
		// Upright scan laid on its side, valve end towards +Z.
		real.rotation.x = Math.PI / 2;
		real.position.z = -0.36;
		lpg.add(real);
	} else lpg.add(mesh(new THREE.CapsuleGeometry(0.155, 0.4, 8, 24), cylMat, { rx: Math.PI / 2 }));
	const valve = new THREE.Group();
	valve.position.set(0, 0.0, 0.38);
	valve.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 12), mat(0xb08d3a, 0.3, 0.9), { rx: Math.PI / 2 }));
	const handwheel = mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), mat(0xcc2222, 0.5, 0.3), { z: 0.05 });
	valve.add(handwheel);
	lpg.add(valve);
	const collar = mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 24), cylMat, { z: 0.34 });
	lpg.add(collar);
	const strap = mesh(new THREE.TorusGeometry(0.165, 0.012, 6, 24, Math.PI), black, { rz: 0, rx: 0, ry: Math.PI / 2 });
	strap.name = 'strap';
	lpg.add(strap);
	body.add(lpg);
	const bracket = mesh(new THREE.BoxGeometry(0.5, 0.04, 0.6), darkSteel, { x: rearX + 0.32, y: 1.24 });
	body.add(bracket);
	const hose = tube(
		[
			[rearX + 0.32, 1.42, 0.45],
			[rearX + 0.5, 1.3, 0.5],
			[rearX + 0.7, 1.05, 0.45],
		],
		0.012,
		black,
	);
	hose.name = 'fuelHose';
	body.add(hose);

	// --- Wheels: front drive and rear steer, each with a steer pivot and a spin node.
	const tr = tread().map;
	const tireMat = new THREE.MeshStandardMaterial({ map: tr, roughness: 0.92 });
	const rimMat = mat(0xd02020, 0.4, 0.5);
	const wheels = [];
	const defs = [
		{ x: 0, z: -spec.frontTread / 2, r: spec.driveTireRadius, w: spec.driveTireWidth * 1.4 },
		{ x: 0, z: spec.frontTread / 2, r: spec.driveTireRadius, w: spec.driveTireWidth * 1.4 },
		{ x: -L, z: -spec.rearTread / 2, r: spec.steerTireRadius, w: spec.steerTireWidth * 1.3 },
		{ x: -L, z: spec.rearTread / 2, r: spec.steerTireRadius, w: spec.steerTireWidth * 1.3 },
	];
	for (const d of defs) {
		const steer = new THREE.Group();
		steer.position.set(d.x, d.r, d.z);
		const spin = new THREE.Group();
		const tireGeo = new THREE.CylinderGeometry(d.r, d.r, d.w, 32, 1, true);
		tireGeo.rotateX(Math.PI / 2);
		const tireSide = new THREE.RingGeometry(d.r * 0.62, d.r, 32);
		spin.add(mesh(tireGeo, tireMat));
		for (const s of [-1, 1]) {
			const side = mesh(tireSide, rubber, { z: (s * d.w) / 2, ry: s > 0 ? 0 : Math.PI });
			spin.add(side);
		}
		const rim = mesh(new THREE.CylinderGeometry(d.r * 0.62, d.r * 0.62, d.w * 0.9, 24), rimMat, { rx: Math.PI / 2 });
		spin.add(rim);
		for (let k = 0; k < 6; k++) {
			const a = (k / 6) * Math.PI * 2;
			spin.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, d.w * 0.95, 6), chrome, { x: Math.cos(a) * d.r * 0.3, y: Math.sin(a) * d.r * 0.3, rx: Math.PI / 2 }));
		}
		steer.add(spin);
		body.add(steer);
		wheels.push({ steer, spin, r: d.r, x: d.x, z: d.z });
	}
	// Rear steer axle beam.
	body.add(mesh(new THREE.BoxGeometry(0.16, 0.14, spec.rearTread - 0.2), darkSteel, { x: -L, y: spec.steerTireRadius + 0.02 }));

	// --- Mast assembly, all under the tilt pivot.
	const mastPivot = new THREE.Group();
	mastPivot.name = 'mastTilt';
	mastPivot.position.set(spec.mastToFrontAxle, 0.3, 0);
	body.add(mastPivot);
	const H = spec.loweredMastHeight;
	const outer = new THREE.Group();
	outer.name = 'mastOuter';
	for (const s of [-1, 1]) {
		const ch = channel(H, 0.1, 0.13, steel);
		ch.position.set(-0.04, -0.25, s * 0.36);
		outer.add(ch);
	}
	outer.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.82), steel, { x: -0.04, y: -0.2 }));
	outer.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 0.82), steel, { x: -0.04, y: H - 0.32 }));
	// Tilt cylinders from the frame to the outer mast.
	for (const s of [-1, 1]) {
		body.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.45, 12), darkSteel, { x: 0.05, y: 0.85, z: s * 0.42, rz: Math.PI / 2 - 0.25 }));
	}
	// Lift cylinder (centre) with chrome rod.
	outer.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, H * 0.92, 16), darkSteel, { x: -0.1, y: -0.25 + H * 0.46 }));
	mastPivot.add(outer);
	const middle = new THREE.Group();
	middle.name = 'mastMiddle';
	for (const s of [-1, 1]) {
		const ch = channel(H - 0.05, 0.085, 0.11, steel);
		ch.position.set(0.0, -0.23, s * 0.3);
		middle.add(ch);
	}
	middle.add(mesh(new THREE.BoxGeometry(0.07, 0.08, 0.66), steel, { x: 0, y: H - 0.32 }));
	mastPivot.add(middle);
	const inner = new THREE.Group();
	inner.name = 'mastInner';
	for (const s of [-1, 1]) {
		const ch = channel(H - 0.1, 0.075, 0.1, steel);
		ch.position.set(0.04, -0.21, s * 0.25);
		inner.add(ch);
	}
	inner.add(mesh(new THREE.BoxGeometry(0.06, 0.08, 0.54), steel, { x: 0.04, y: H - 0.35 }));
	const freeLiftRod = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.0, 12), chrome, { x: 0.02, y: 0.6 });
	inner.add(freeLiftRod);
	mastPivot.add(inner);
	// Chains: drawn per frame between the inner mast crosshead and carriage.
	const chainMat = new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.4, metalness: 0.8 });
	const chains = [-1, 1].map((s) => {
		const c = mesh(new THREE.BoxGeometry(0.02, 1, 0.035), chainMat, { x: 0.075, z: s * 0.12 });
		mastPivot.add(c);
		return c;
	});

	const carriage = new THREE.Group();
	carriage.name = 'carriage';
	carriage.add(mesh(new THREE.BoxGeometry(0.05, 0.42, spec.carriageWidth), darkSteel, { x: 0.06, y: 0.17 }));
	carriage.add(mesh(new THREE.BoxGeometry(0.03, 0.06, spec.carriageWidth + 0.02), steel, { x: 0.09, y: 0.33 }));
	carriage.add(mesh(new THREE.BoxGeometry(0.03, 0.06, spec.carriageWidth + 0.02), steel, { x: 0.09, y: 0.02 }));
	// Load backrest grille.
	const grille = [];
	for (let z = -spec.carriageWidth / 2 + 0.03; z <= spec.carriageWidth / 2 - 0.02; z += 0.11) grille.push(new THREE.BoxGeometry(0.02, 1.2, 0.02).translate(0.08, 0.38 + 0.6, z));
	grille.push(new THREE.BoxGeometry(0.03, 0.04, spec.carriageWidth).translate(0.08, 1.58, 0));
	grille.push(new THREE.BoxGeometry(0.03, 0.04, spec.carriageWidth).translate(0.08, 0.98, 0));
	carriage.add(mesh(mergeGeometries(grille), darkSteel));
	// Forks: L-shaped tines with tapered tips.
	const forkMat = mat(0x202224, 0.55, 0.6);
	const spread = spec.forkSpread / 2 - spec.forkWidth / 2;
	const forks = [];
	for (const s of [-1, 1]) {
		const f = new THREE.Group();
		f.position.z = s * spread;
		f.add(mesh(new THREE.BoxGeometry(spec.forkThickness, 0.52, spec.forkWidth), forkMat, { x: 0.1, y: 0.26 - spec.forkThickness }));
		const bladeShape = new THREE.Shape();
		bladeShape.moveTo(0, 0);
		bladeShape.lineTo(spec.forkLength - 0.08, 0);
		bladeShape.lineTo(spec.forkLength, -spec.forkThickness * 0.65);
		bladeShape.lineTo(spec.forkLength, -spec.forkThickness);
		bladeShape.lineTo(0, -spec.forkThickness);
		bladeShape.closePath();
		const blade = new THREE.ExtrudeGeometry(bladeShape, { depth: spec.forkWidth, bevelEnabled: false });
		blade.translate(0.12, 0, -spec.forkWidth / 2);
		f.add(mesh(blade, forkMat));
		carriage.add(f);
		forks.push(f);
	}
	mastPivot.add(carriage);

	// Fork-tip camera mount.
	const forkCam = new THREE.Object3D();
	forkCam.position.set(0.14, 0.28, 0);
	carriage.add(forkCam);

	return {
		root,
		body,
		mastPivot,
		outer,
		middle,
		inner,
		carriage,
		chains,
		forks,
		wheels,
		wheel,
		levers,
		pedals,
		belt,
		beltLoose,
		lpg,
		lpgStrap: strap,
		lpgHose: hose,
		lpgValveWheel: handwheel,
		lights,
		forkCam,
		seatX,
		spec,
	};
}

/** Pose every node from a truck snapshot. */
export function poseForklift(parts, t, time) {
	const { root, mastPivot, middle, inner, carriage, chains, wheels, spec } = parts;
	root.position.set(t.position[0], t.position[1], t.position[2]);
	root.quaternion.set(t.rotation[0], t.rotation[1], t.rotation[2], t.rotation[3]);
	mastPivot.rotation.z = (t.tiltDeg * Math.PI) / 180;
	const ext = t.mastExtension;
	middle.position.y = ext * 0.5;
	inner.position.y = ext;
	const fy = t.forkHeight - 0.3;
	carriage.position.set(0, fy, t.sideShift);
	// Chains run from the inner crosshead down to the carriage.
	const top = spec.loweredMastHeight - 0.55 + ext;
	const bottom = fy + 0.3;
	const len = Math.max(0.05, top - bottom);
	for (const c of chains) {
		c.scale.y = len;
		c.position.y = bottom + len / 2;
	}
	t.wheels.forEach((w, i) => {
		const v = wheels[i];
		v.steer.position.y = w.connY - w.suspension;
		v.steer.rotation.y = w.steer;
		v.spin.rotation.z = -w.rotation;
	});
	parts.wheel.rotation.y = ((-t.steerDeg * Math.PI) / 180) * 5.5;
	const c = t.controls || {};
	parts.levers.lift.rotation.z = -(c.lift || 0) * 0.35;
	parts.levers.tilt.rotation.z = -(c.tilt || 0) * 0.35;
	parts.levers.sideShift.rotation.x = (c.sideShift || 0) * 0.35;
	parts.levers.direction.rotation.y = t.direction === 'F' ? -0.35 : t.direction === 'R' ? 0.35 : 0;
	parts.pedals.accelerator.rotation.z = -(c.accelerator || 0) * 0.4;
	parts.pedals.brake.rotation.z = -(c.brake || 0) * 0.4;
	parts.pedals.inching.rotation.z = -(c.inching || 0) * 0.4;
	parts.belt.visible = !!t.seatbelt;
	parts.beltLoose.visible = !t.seatbelt;
	const running = t.engine === 'running';
	const strobeOn = running && Math.floor(time * 2.2) % 2 === 0;
	parts.lights.strobe.material.emissiveIntensity = strobeOn ? 6 : 0.1;
	for (const l of parts.lights.work) l.material.emissiveIntensity = t.lights ? 5 : 0;
	parts.lights.blueSpot.material.opacity = running && t.direction === 'R' ? 0.75 : 0;
	// Idle shake.
	if (running) parts.body.position.y = Math.sin(time * (t.rpm / 60) * Math.PI) * 0.0015;
}

export function poseLpg(parts, mount, cylinder) {
	parts.lpg.visible = !!(mount && mount.cylinderId);
	if (!parts.lpg.visible) return;
	parts.lpgStrap.visible = !!mount.strap;
	parts.lpgHose.visible = !!mount.coupler;
	parts.lpg.rotation.z = mount.pinAligned ? 0 : 0.35;
	parts.lpgValveWheel.rotation.z = cylinder && cylinder.valveOpen ? 1.2 : 0;
}
