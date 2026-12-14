// Visual warehouse built from the same layout data as the physics world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DOCK_HEIGHT, RACK, TRAILER } from '../sim/layout.js';
import { asphalt, concrete, corrugated, hazard, signTexture } from './textures.js';

const M = {}; // shared materials, created lazily

/** Scale a plane's UVs to world metres so tiled textures keep their real size. */
function worldUV(g, w, h, tile = 1.6) {
	const uv = g.attributes.uv;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
	return g;
}

function mats() {
	if (M.ready) return M;
	const conc = concrete();
	M.floor = new THREE.MeshStandardMaterial({ map: conc.map, roughnessMap: conc.roughnessMap, roughness: 1, metalness: 0 });
	const asp = asphalt();
	M.asphalt = new THREE.MeshStandardMaterial({ map: asp.map, roughnessMap: asp.roughnessMap, roughness: 1 });
	M.apron = new THREE.MeshStandardMaterial({ map: conc.map.clone(), roughness: 0.85, color: 0xd8d4cc });
	const wallUpper = corrugated('#e6e8ea');
	M.wallUpper = new THREE.MeshStandardMaterial({ map: wallUpper.map, normalMap: wallUpper.normalMap, roughness: 0.6, metalness: 0.2 });
	M.wallLower = new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.9 });
	const ext = corrugated('#b9bcc0');
	M.exterior = new THREE.MeshStandardMaterial({ map: ext.map, normalMap: ext.normalMap, roughness: 0.7, metalness: 0.25 });
	M.tiltUp = new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.95 });
	M.roof = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.8, side: THREE.DoubleSide });
	M.joist = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.6, metalness: 0.5 });
	M.rackUpright = new THREE.MeshStandardMaterial({ color: 0x1f4fa3, roughness: 0.45, metalness: 0.35 });
	M.rackBeam = new THREE.MeshStandardMaterial({ color: 0xe8661c, roughness: 0.45, metalness: 0.3 });
	M.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 });
	M.paintYellow = new THREE.MeshStandardMaterial({ color: 0xf0c419, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
	M.paintWhite = new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
	M.paintGreen = new THREE.MeshStandardMaterial({ color: 0x2f9e54, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
	M.paintRed = new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
	M.hazard = new THREE.MeshStandardMaterial({ map: hazard().map, roughness: 0.6 });
	M.steel = new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.4, metalness: 0.8 });
	M.darkSteel = new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.5, metalness: 0.7 });
	M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 });
	M.door = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.5, metalness: 0.3 });
	M.doorPanelLine = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.6 });
	M.glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c8, roughness: 0.05, metalness: 0, transmission: 0.0, transparent: true, opacity: 0.35 });
	M.lightPanel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 3.2 });
	M.skylight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdde8f5, emissiveIntensity: 1.6 });
	M.trailerSkin = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.35, metalness: 0.4 });
	M.trailerInner = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide });
	M.trailerFloor = new THREE.MeshStandardMaterial({ color: 0x6a5236, roughness: 0.85 });
	M.tractorRed = new THREE.MeshStandardMaterial({ color: 0x8c1d1d, roughness: 0.3, metalness: 0.5 });
	M.tractorBlue = new THREE.MeshStandardMaterial({ color: 0x1d3b6e, roughness: 0.3, metalness: 0.5 });
	M.chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.12, metalness: 1 });
	M.tire = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
	M.office = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.9 });
	M.cage = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.6, wireframe: false });
	M.redLamp = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1a1a, emissiveIntensity: 0 });
	M.greenLamp = new THREE.MeshStandardMaterial({ color: 0x003300, emissive: 0x1aff4a, emissiveIntensity: 0 });
	M.ready = true;
	return M;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
	m.position.set(x, y, z);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
}

function geomBox(w, h, d, x, y, z, ry = 0) {
	const g = new THREE.BoxGeometry(w, h, d);
	if (ry) g.rotateY(ry);
	g.translate(x, y, z);
	return g;
}

function sign(lines, w, h, opts) {
	const tex = signTexture(lines, opts);
	const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
	return m;
}

export class WarehouseView {
	constructor(scene, layout) {
		this.scene = scene;
		this.L = layout;
		this.group = new THREE.Group();
		this.group.name = 'warehouse';
		scene.add(this.group);
		mats();
		this.dockViews = new Map();
		this.trailerViews = new Map();
		this._floor();
		this._walls();
		this._roof();
		this._racks();
		this._docks();
		this._trailers();
		this._office();
		this._cage();
		this._signs();
		this._outdoors();
	}

	_floor() {
		const L = this.L;
		const b = L.building;
		const W = b.maxX - b.minX;
		const D = b.maxZ - b.minZ;
		const f = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.floor.clone());
		f.material.map = M.floor.map.clone();
		f.material.map.repeat.set(W / 6, D / 6);
		f.material.roughnessMap = M.floor.roughnessMap.clone();
		f.material.roughnessMap.repeat.set(W / 6, D / 6);
		f.material.map.needsUpdate = true;
		f.rotation.x = -Math.PI / 2;
		f.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
		f.receiveShadow = true;
		this.group.add(f);
		this.floorMesh = f;

		// Painted lines.
		const lines = [];
		const yLine = 0.003;
		const strip = (x0, z0, x1, z1, w) => {
			const len = Math.hypot(x1 - x0, z1 - z0);
			const g = new THREE.PlaneGeometry(len, w);
			g.rotateX(-Math.PI / 2);
			g.rotateY(-Math.atan2(z1 - z0, x1 - x0));
			g.translate((x0 + x1) / 2, yLine, (z0 + z1) / 2);
			return g;
		};
		// Aisle edge lines along each rack face.
		for (const r of L.rows) {
			const z = r.face === 1 ? r.zMax + 0.12 : r.zMin - 0.12;
			lines.push(strip(L.rackX0 - 0.3, z, L.rackX1 + 0.3, z, 0.1));
		}
		// Staging lanes.
		const white = [];
		for (const lane of L.lanes) {
			white.push(strip(lane.x - 0.65, lane.zMin, lane.x - 0.65, lane.zMax, 0.08));
			white.push(strip(lane.x + 0.65, lane.zMin, lane.x + 0.65, lane.zMax, 0.08));
			white.push(strip(lane.x - 0.65, lane.zMax, lane.x + 0.65, lane.zMax, 0.08));
		}
		// Parking bays.
		for (const p of L.parking) {
			const [x, , z] = p.position;
			white.push(strip(x - 3, z - 1.4, x + 1.5, z - 1.4, 0.1));
			white.push(strip(x - 3, z + 1.4, x + 1.5, z + 1.4, 0.1));
		}
		// Pedestrian walkway (green) from the office to the docks along the west aisle.
		const green = [];
		const o = L.office;
		green.push(strip(o.maxX + 0.8, o.minZ - 0.5, o.maxX + 0.8, -12, 0.12));
		green.push(strip(o.maxX + 2.2, o.minZ - 0.5, o.maxX + 2.2, -12, 0.12));
		for (let z = -12; z < o.minZ - 0.5; z += 1.2) green.push(strip(o.maxX + 0.8, z, o.maxX + 2.2, z + 0.6, 0.08));
		green.push(strip(o.maxX + 0.8, -12.5, -6, -12.5, 0.12));
		green.push(strip(o.maxX + 0.8, -13.9, -6, -13.9, 0.12));
		// Dock edge hazard markings.
		const red = [];
		for (const d of L.docks) red.push(strip(d.x - d.levelerWidth / 2 - 0.2, b.minZ + d.levelerLength + 0.15, d.x + d.levelerWidth / 2 + 0.2, b.minZ + d.levelerLength + 0.15, 0.1));
		// Horn/stop marks at intersections.
		for (const hz of L.hornZones) {
			white.push(strip(hz.center[0] - 0.6, hz.center[1], hz.center[0] + 0.6, hz.center[1], 0.25));
		}
		const add = (geoms, mat) => {
			if (!geoms.length) return;
			const m = new THREE.Mesh(mergeGeometries(geoms), mat);
			m.receiveShadow = true;
			this.group.add(m);
		};
		add(lines, M.paintYellow);
		add(white, M.paintWhite);
		add(green, M.paintGreen);
		add(red, M.paintRed);

		// Floor stencils.
		const stencil = (text, x, z, rot, w = 2.4, color = '#f0c419') => {
			const s = sign([text], w, w / 3, { bg: 'rgba(0,0,0,0)', fg: color, border: 'rgba(0,0,0,0)', w: 512, h: 170 });
			s.material.transparent = true;
			s.material.polygonOffset = true;
			s.material.polygonOffsetFactor = -3;
			s.rotation.x = -Math.PI / 2;
			s.rotation.z = rot;
			s.position.set(x, 0.004, z);
			this.group.add(s);
		};
		for (const hz of L.hornZones) stencil('SOUND HORN', hz.center[0], hz.center[1] + 0.8, Math.PI / 2, 2.0, '#f2f2ee');
		stencil('WALKWAY', o.maxX + 1.5, 6, Math.PI / 2, 1.4, '#2f9e54');
		for (const lane of L.lanes) stencil(lane.id, lane.x, lane.zMax + 0.5, 0, 1.2, '#f2f2ee');
		for (const p of L.parking) stencil(`${p.id} FORKLIFT PARKING`, p.position[0] - 0.8, p.position[2], 0, 3.2, '#f2f2ee');
	}

	_walls() {
		const L = this.L;
		const b = L.building;
		const w = b.wall;
		const H = b.height;
		const lowerH = 2.4;
		const inner = [];
		const lower = [];
		const outer = [];
		const seg = (axis, a0, a1, at, y0, y1, outward) => {
			if (a1 - a0 < 0.01 || y1 - y0 < 0.01) return;
			const len = a1 - a0;
			const mid = (a0 + a1) / 2;
			const gi = (yA, yB, list, inset) => {
				const g = worldUV(new THREE.PlaneGeometry(len, yB - yA), len, yB - yA);
				if (axis === 'x') {
					if (outward > 0) g.rotateY(Math.PI);
					g.translate(mid, (yA + yB) / 2, at - outward * inset);
				} else {
					g.rotateY(outward > 0 ? -Math.PI / 2 : Math.PI / 2);
					g.translate(at - outward * inset, (yA + yB) / 2, mid);
				}
				list.push(g);
			};
			gi(Math.max(y0, lowerH), y1, inner, w / 2 + 0.002);
			if (y0 < lowerH) gi(y0, Math.min(lowerH, y1), lower, w / 2 + 0.004);
			// Exterior face.
			const ge = worldUV(new THREE.PlaneGeometry(len, y1 - y0), len, y1 - y0, 2.4);
			if (axis === 'x') {
				if (outward < 0) ge.rotateY(Math.PI);
				ge.translate(mid, (y0 + y1) / 2, at + outward * (w / 2 + 0.002));
			} else {
				ge.rotateY(outward > 0 ? Math.PI / 2 : -Math.PI / 2);
				ge.translate(at + outward * (w / 2 + 0.002), (y0 + y1) / 2, mid);
			}
			outer.push(ge);
		};
		const wall = (axis, from, to, at, outward, openings) => {
			let cur = from;
			for (const [a, c, h] of [...openings].sort((p, q) => p[0] - q[0])) {
				seg(axis, cur, a, at, 0, H, outward);
				seg(axis, a, c, at, h, H, outward);
				cur = c;
			}
			seg(axis, cur, to, at, 0, H, outward);
		};
		wall(
			'x',
			b.minX,
			b.maxX,
			b.minZ - w / 2,
			-1,
			L.docks.map((d) => [d.x - d.doorWidth / 2, d.x + d.doorWidth / 2, d.doorHeight]),
		);
		wall('x', b.minX, b.maxX, b.maxZ + w / 2, 1, []);
		wall('z', b.minZ, b.maxZ, b.minX - w / 2, -1, []);
		const g = L.gradeDoor;
		wall('z', b.minZ, b.maxZ, b.maxX + w / 2, 1, [[g.z - g.width / 2, g.z + g.width / 2, g.height]]);
		const addM = (list, mat, shadow = false) => {
			const m = new THREE.Mesh(mergeGeometries(list), mat);
			m.receiveShadow = true;
			m.castShadow = shadow;
			this.group.add(m);
			return m;
		};
		this.wallInner = addM(inner, M.wallUpper);
		this.wallLower = addM(lower, M.wallLower);
		this.wallOuter = addM(outer, M.exterior);
		// Wall thickness tops/door jambs are hidden by the roof; door frames get jamb guards.
		for (const d of L.docks) {
			for (const s of [-1, 1]) this.group.add(box(0.15, 1.2, 0.15, M.yellow, d.x + s * (d.doorWidth / 2 + 0.1), 0.6, b.minZ + 0.1));
		}
		for (const s of [-1, 1]) this.group.add(box(0.2, 1.2, 0.2, M.yellow, b.maxX - 0.15, 0.6, g.z + s * (g.width / 2 + 0.15)));
		// Grade door: roll-up, left open.
		const gd = box(0.1, 0.5, g.width, M.door, b.maxX, g.height + 0.2, g.z);
		this.group.add(gd);
	}

	_roof() {
		const L = this.L;
		const b = L.building;
		const W = b.maxX - b.minX;
		const D = b.maxZ - b.minZ;
		const roof = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, D + 1), M.roof);
		roof.rotation.x = Math.PI / 2;
		roof.position.set(0, b.height, 0);
		this.group.add(roof);
		const outerRoof = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.2, D + 1.2), new THREE.MeshStandardMaterial({ color: 0x7c7f83, roughness: 0.8 }));
		outerRoof.rotation.x = -Math.PI / 2;
		outerRoof.position.set(0, b.height + 0.4, 0);
		this.group.add(outerRoof);
		// Joists and girders.
		const joists = [];
		for (let x = b.minX + 1.5; x < b.maxX; x += 1.5) joists.push(geomBox(0.06, 0.6, D, x, b.height - 0.35, 0));
		for (let z = b.minZ + 10; z < b.maxZ; z += 10) joists.push(geomBox(W, 0.9, 0.25, 0, b.height - 0.5, z));
		const jm = new THREE.Mesh(mergeGeometries(joists), M.joist);
		this.group.add(jm);
		// High-bay LED fixtures in rows over the aisles, plus skylights.
		const fixtures = [];
		const zs = [-18, -8, ...L.aisles.map((a) => (a.zMin + a.zMax) / 2), 19];
		for (const z of zs) for (let x = b.minX + 4; x < b.maxX; x += 8) fixtures.push(geomBox(0.5, 0.06, 1.2, x, b.height - 1.6, z));
		const fm = new THREE.Mesh(mergeGeometries(fixtures), M.lightPanel);
		this.group.add(fm);
		this.fixtureMesh = fm;
		this.fixturePositions = [];
		for (const z of zs) for (let x = b.minX + 4; x < b.maxX; x += 8) this.fixturePositions.push([x, b.height - 1.6, z]);
		const sky = [];
		for (let x = b.minX + 8; x < b.maxX; x += 16) for (const z of [-15, 0, 15]) sky.push(geomBox(1.2, 0.02, 2.4, x, b.height - 0.02, z));
		this.group.add(new THREE.Mesh(mergeGeometries(sky), M.skylight));
		this.fixtureZs = zs;
	}

	_racks() {
		const L = this.L;
		const uprights = [];
		const braces = [];
		const beams = [];
		const guards = [];
		for (const row of L.rows) {
			const z0 = row.zMin + RACK.upright / 2;
			const z1 = row.zMax - RACK.upright / 2;
			for (let k = 0; k <= L.bays; k++) {
				const x = L.rackX0 + k * RACK.bay;
				for (const z of [z0, z1]) uprights.push(geomBox(RACK.upright, RACK.height, RACK.upright, x, RACK.height / 2, z));
				// Frame bracing: horizontals and diagonals between the two posts.
				for (let y = 0.3; y < RACK.height - 0.3; y += 1.2) {
					braces.push(geomBox(0.03, 0.03, z1 - z0, x, y, (z0 + z1) / 2));
					const len = Math.hypot(1.2, z1 - z0);
					const g = new THREE.BoxGeometry(0.025, 0.025, len);
					g.rotateX(Math.atan2(1.2, z1 - z0) * (Math.floor(y / 1.2) % 2 ? 1 : -1));
					g.translate(x, y + 0.6, (z0 + z1) / 2);
					braces.push(g);
				}
				// Column guards on the aisle side at the row ends.
				if (k === 0 || k === L.bays) guards.push(geomBox(0.18, 0.6, 0.18, x, 0.3, row.face === 1 ? z1 + 0.12 : z0 - 0.12));
			}
			for (const top of RACK.levels) {
				for (const z of [row.zMin + RACK.beamDepth / 2, row.zMax - RACK.beamDepth / 2]) {
					for (let k = 0; k < L.bays; k++) {
						const x = L.rackX0 + (k + 0.5) * RACK.bay;
						beams.push(geomBox(RACK.bay - RACK.upright, RACK.beamHeight, RACK.beamDepth, x, top - RACK.beamHeight / 2, z));
					}
				}
			}
			// End-of-row barrier.
			for (const x of [L.rackX0 - 0.35, L.rackX1 + 0.35]) guards.push(geomBox(0.12, 0.5, row.zMax - row.zMin, x, 0.4, (row.zMin + row.zMax) / 2));
		}
		const add = (list, mat) => {
			const m = new THREE.Mesh(mergeGeometries(list), mat);
			m.castShadow = true;
			m.receiveShadow = true;
			this.group.add(m);
		};
		add(uprights, M.rackUpright);
		add(braces, M.rackUpright);
		add(beams, M.rackBeam);
		add(guards, M.yellow);
		// Row and bay labels.
		for (const row of L.rows) {
			for (let k = 0; k < L.bays; k += 2) {
				const s = sign([`${row.id}-${String(k + 1).padStart(2, '0')}`], 0.42, 0.14, { w: 256, h: 86, bg: '#fafafa', fg: '#0a2a6a', border: '#0a2a6a' });
				const x = L.rackX0 + (k + 0.5) * RACK.bay;
				const z = row.face === 1 ? row.zMax + 0.006 : row.zMin - 0.006;
				s.position.set(x, RACK.levels[0] - RACK.beamHeight / 2, z);
				if (row.face !== 1) s.rotation.y = Math.PI;
				this.group.add(s);
			}
		}
	}

	_docks() {
		const L = this.L;
		const b = L.building;
		for (const d of L.docks) {
			const g = new THREE.Group();
			g.position.set(d.x, 0, b.minZ);
			// Leveler pit plate with hazard edges and hinged lip.
			const plate = box(d.levelerWidth, 0.03, d.levelerLength, M.darkSteel, 0, 0.0, d.levelerLength / 2);
			plate.position.y = -0.01;
			g.add(plate);
			for (const s of [-1, 1]) g.add(box(0.08, 0.012, d.levelerLength, M.hazard, s * (d.levelerWidth / 2 + 0.04), 0.002, d.levelerLength / 2));
			const lipPivot = new THREE.Group();
			lipPivot.position.set(0, 0.0, 0);
			const lip = box(d.levelerWidth, 0.02, d.lipLength, M.darkSteel, 0, 0, -d.lipLength / 2);
			lipPivot.add(lip);
			g.add(lipPivot);
			// Roll-up door: sections that rise into a coil.
			const door = new THREE.Group();
			const sections = [];
			const nSec = 6;
			const secH = d.doorHeight / nSec;
			for (let i = 0; i < nSec; i++) {
				const s = box(d.doorWidth, secH - 0.01, 0.05, M.door, 0, secH * (i + 0.5), -0.15);
				const line = box(d.doorWidth, 0.02, 0.055, M.doorPanelLine, 0, secH * i, -0.15);
				const sg = new THREE.Group();
				sg.add(s, line);
				door.add(sg);
				sections.push(sg);
			}
			// Vision window in section 4.
			sections[3].add(box(1.2, 0.3, 0.06, M.glass, 0, secH * 3.5, -0.15));
			g.add(door);
			// Dock seal pads and bumpers outside.
			for (const s of [-1, 1]) {
				g.add(box(0.3, d.doorHeight + 0.3, 0.3, M.rubber, s * (d.doorWidth / 2 + 0.15), d.doorHeight / 2, -0.45));
				g.add(box(0.25, 0.3, 0.12, M.rubber, s * (d.doorWidth / 2 - 0.1), -0.25, -0.16));
			}
			g.add(box(d.doorWidth + 0.6, 0.3, 0.3, M.rubber, 0, d.doorHeight + 0.15, -0.45));
			// Control panel with lights, on the wall to the right of the door.
			const panel = new THREE.Group();
			panel.position.set(d.doorWidth / 2 + 0.7, 1.35, 0.06);
			panel.add(box(0.36, 0.5, 0.12, new THREE.MeshStandardMaterial({ color: 0x3b5d8a, roughness: 0.5 }), 0, 0, 0));
			const red = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.redLamp.clone());
			red.position.set(-0.07, 0.14, 0.07);
			const green = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), M.greenLamp.clone());
			green.position.set(0.07, 0.14, 0.07);
			panel.add(red, green);
			for (let i = 0; i < 3; i++) {
				const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), new THREE.MeshStandardMaterial({ color: [0x2a9d4a, 0xd7a400, 0x2a5cd7][i] }));
				btn.rotation.x = Math.PI / 2;
				btn.position.set(-0.1 + i * 0.1, -0.06, 0.07);
				panel.add(btn);
			}
			const lab = sign([d.id, 'RESTRAINT · DOOR · LEVELER'], 0.34, 0.12, { w: 512, h: 180, bg: '#203a5c', fg: '#ffffff', border: '#203a5c' });
			lab.position.set(0, -0.18, 0.062);
			panel.add(lab);
			g.add(panel);
			// Outside traffic light for the truck driver.
			const outL = new THREE.Group();
			outL.position.set(-d.doorWidth / 2 - 0.6, 1.9, -0.25);
			outL.add(box(0.2, 0.42, 0.12, M.darkSteel));
			const oRed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.redLamp.clone());
			oRed.position.set(0, 0.09, -0.07);
			const oGreen = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.greenLamp.clone());
			oGreen.position.set(0, -0.09, -0.07);
			outL.add(oRed, oGreen);
			g.add(outL);
			this.group.add(g);
			this.dockViews.set(d.id, { group: g, sections, secH, lipPivot, lights: { red, green, oRed, oGreen }, def: d });
		}
		// Dock face below floor: concrete with hazard edge.
		const face = box(b.maxX - b.minX, DOCK_HEIGHT, 0.12, M.tiltUp, 0, -DOCK_HEIGHT / 2, b.minZ - 0.06);
		this.group.add(face);
		const edge = box(b.maxX - b.minX, 0.06, 0.03, M.hazard, 0, -0.03, b.minZ - 0.13);
		this.group.add(edge);
	}

	_trailers() {
		const L = this.L;
		const T = TRAILER;
		L.trailers.forEach((def, idx) => {
			const g = new THREE.Group();
			const len = T.innerLength;
			const outerW = T.innerWidth + 2 * T.wall;
			const outerH = T.innerHeight + 0.15;
			const zc = (def.rearZ + def.frontZ) / 2;
			g.position.set(def.x, 0, 0);
			// Box shell: open at the rear.
			const shell = new THREE.Group();
			const skinGeo = [];
			skinGeo.push(geomBox(T.wall, outerH, len, -outerW / 2 + T.wall / 2, T.floorTop + outerH / 2, zc));
			skinGeo.push(geomBox(T.wall, outerH, len, outerW / 2 - T.wall / 2, T.floorTop + outerH / 2, zc));
			skinGeo.push(geomBox(outerW, 0.06, len, 0, T.floorTop + T.innerHeight + 0.1, zc));
			skinGeo.push(geomBox(outerW, outerH, T.wall, 0, T.floorTop + outerH / 2, def.frontZ - T.wall / 2));
			const skin = new THREE.Mesh(mergeGeometries(skinGeo), M.trailerSkin);
			skin.castShadow = true;
			skin.receiveShadow = true;
			shell.add(skin);
			// Interior liner and logistic posts.
			const liner = [];
			liner.push(geomBox(0.01, T.innerHeight, len, -T.innerWidth / 2, T.floorTop + T.innerHeight / 2, zc));
			liner.push(geomBox(0.01, T.innerHeight, len, T.innerWidth / 2, T.floorTop + T.innerHeight / 2, zc));
			const linerMesh = new THREE.Mesh(mergeGeometries(liner), M.trailerInner);
			linerMesh.receiveShadow = true;
			shell.add(linerMesh);
			const floor = box(T.innerWidth, 0.04, len, M.trailerFloor, 0, T.floorTop - 0.02, zc);
			shell.add(floor);
			// Underframe: rails, rear bumper (ICC bar), tandem axles, landing gear.
			shell.add(box(0.15, 0.25, len, M.darkSteel, -0.5, T.floorTop - 0.17, zc));
			shell.add(box(0.15, 0.25, len, M.darkSteel, 0.5, T.floorTop - 0.17, zc));
			shell.add(box(outerW - 0.2, 0.12, 0.12, M.hazard, 0, -0.62, def.rearZ - 0.3));
			for (const az of [def.rearZ - 2.0, def.rearZ - 3.25]) {
				for (const s of [-1, 1]) {
					for (const dual of [0, 0.3]) {
						const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.27, 24), M.tire);
						wh.rotation.z = Math.PI / 2;
						wh.position.set(s * (outerW / 2 - 0.25 - dual), -DOCK_HEIGHT + 0.52, az);
						wh.castShadow = true;
						shell.add(wh);
					}
				}
			}
			for (const s of [-1, 1]) shell.add(box(0.12, 1.0, 0.12, M.darkSteel, s * 0.9, -DOCK_HEIGHT + 0.5, def.frontZ + 3.5));
			// Rear doors swung open against the sides.
			for (const s of [-1, 1]) {
				const door = box(outerW / 2, outerH - 0.1, 0.04, M.trailerSkin, 0, 0, 0);
				const pivot = new THREE.Group();
				pivot.position.set((s * outerW) / 2, T.floorTop + outerH / 2, def.rearZ);
				door.position.set((-s * outerW) / 4, 0, 0);
				pivot.add(door);
				pivot.rotation.y = s * -Math.PI * 0.5 * (def.doorsOpen ? 1 : 0) * -1;
				shell.add(pivot);
			}
			// Marker lights.
			for (const s of [-1, 1]) {
				const lm = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff3300, emissive: 0xff2200, emissiveIntensity: 1 }));
				lm.position.set(s * (outerW / 2 - 0.05), T.floorTop + outerH + 0.02, def.rearZ - 0.05);
				shell.add(lm);
			}
			g.add(shell);
			// Tractor coupled at the front.
			g.add(this._tractor(def.frontZ, idx));
			this.group.add(g);
			this.trailerViews.set(def.id, { group: g, def });
		});
	}

	_tractor(frontZ, idx) {
		const t = new THREE.Group();
		const paint = idx % 2 ? M.tractorBlue : M.tractorRed;
		const y0 = -DOCK_HEIGHT;
		const z = frontZ + 1.2; // fifth wheel under the trailer nose
		t.add(box(1.0, 0.3, 6.2, M.darkSteel, 0, y0 + 0.85, z - 2.6));
		// Sleeper cab and hood.
		t.add(box(2.45, 2.3, 2.4, paint, 0, y0 + 2.35, z - 2.2));
		t.add(box(2.45, 1.0, 1.8, paint, 0, y0 + 2.0, z - 4.2));
		const hood = box(2.0, 1.1, 1.9, paint, 0, y0 + 1.55, z - 6.0);
		t.add(hood);
		t.add(box(1.4, 1.0, 0.08, M.chrome, 0, y0 + 1.55, z - 6.97));
		t.add(box(2.3, 0.9, 0.06, M.glass, 0, y0 + 2.9, z - 5.12));
		t.add(box(2.6, 0.3, 0.25, M.chrome, 0, y0 + 0.75, z - 7.0));
		for (const s of [-1, 1]) {
			t.add(box(0.08, 1.7, 0.18, M.chrome, s * 1.0, y0 + 3.0, z - 1.0)); // exhaust stacks
			t.add(box(0.5, 0.5, 1.2, M.chrome, s * 1.25, y0 + 0.9, z - 3.6)); // fuel tanks
		}
		const axles = [z - 6.0, z - 0.6, z + 0.7];
		for (const az of axles) {
			for (const s of [-1, 1]) {
				const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, az === axles[0] ? 0.3 : 0.6, 24), M.tire);
				wh.rotation.z = Math.PI / 2;
				wh.position.set(s * 0.95, y0 + 0.52, az);
				wh.castShadow = true;
				t.add(wh);
			}
		}
		return t;
	}

	_office() {
		const o = this.L.office;
		const g = new THREE.Group();
		const H = o.height;
		const w = o.maxX - o.minX;
		g.add(box(w, H, 0.15, M.office, (o.minX + o.maxX) / 2, H / 2, o.minZ));
		const segA = o.doorZ - o.doorWidth / 2 - o.minZ;
		const segB = o.maxZ - o.doorZ - o.doorWidth / 2;
		g.add(box(0.15, H, segA, M.office, o.maxX, H / 2, o.minZ + segA / 2));
		g.add(box(0.15, H, segB, M.office, o.maxX, H / 2, o.maxZ - segB / 2));
		g.add(box(0.15, H - 2.1, o.doorWidth, M.office, o.maxX, 2.1 + (H - 2.1) / 2, o.doorZ));
		g.add(box(w + 0.3, 0.12, o.maxZ - o.minZ + 0.3, M.office, (o.minX + o.maxX) / 2, H, (o.minZ + o.maxZ) / 2));
		// Windows facing the floor.
		for (let x = o.minX + 1.5; x < o.maxX - 1; x += 2.5) {
			const win = box(1.8, 1.0, 0.04, M.glass, x, 1.6, o.minZ - 0.08);
			g.add(win);
		}
		const sgn = sign(['OFFICE', 'Shipping & Receiving'], 1.6, 0.45, { bg: '#ffffff', fg: '#1d3b6e', border: '#1d3b6e' });
		sgn.position.set(o.maxX + 0.08, 2.5, o.doorZ - 1.4);
		sgn.rotation.y = Math.PI / 2;
		g.add(sgn);
		// Time clock and safety board by the door.
		const board = sign(['SAFETY FIRST', 'Days without', 'a lost-time injury: 214'], 1.4, 0.9, { bg: '#ffffff', fg: '#0b6b2f', border: '#0b6b2f' });
		board.position.set(o.maxX + 0.08, 1.6, o.doorZ + 1.6);
		board.rotation.y = Math.PI / 2;
		g.add(board);
		this.group.add(g);
	}

	_cage() {
		const c = this.L.propaneCage;
		const g = new THREE.Group();
		g.position.set(c.x, 0, c.z);
		const bars = [];
		for (let x = -c.width / 2; x <= c.width / 2 + 1e-3; x += 0.1) bars.push(geomBox(0.012, c.height, 0.012, x, c.height / 2, c.depth / 2));
		for (let z = -c.depth / 2; z <= c.depth / 2 + 1e-3; z += 0.1) {
			bars.push(geomBox(0.012, c.height, 0.012, -c.width / 2, c.height / 2, z));
			bars.push(geomBox(0.012, c.height, 0.012, c.width / 2, c.height / 2, z));
		}
		for (const y of [0.05, c.height / 2, c.height]) {
			bars.push(geomBox(c.width, 0.03, 0.03, 0, y, c.depth / 2));
			bars.push(geomBox(c.width, 0.03, 0.03, 0, y, -c.depth / 2));
		}
		bars.push(geomBox(c.width, 0.02, c.depth, 0, c.height, 0));
		// Two shelves: FULL (upper) and EMPTY (lower).
		bars.push(geomBox(c.width, 0.03, c.depth, 0, 0.95, 0));
		const m = new THREE.Mesh(mergeGeometries(bars), M.cage);
		m.castShadow = true;
		g.add(m);
		const s1 = sign(['PROPANE', 'NO SMOKING · NO OPEN FLAMES'], 1.4, 0.45, { bg: '#ffffff', fg: '#b3001b', border: '#b3001b' });
		s1.position.set(0, c.height + 0.35, -c.depth / 2 - 0.02);
		s1.rotation.y = Math.PI;
		g.add(s1);
		const sFull = sign(['FULL'], 0.5, 0.18, { bg: '#0b6b2f', fg: '#fff', border: '#0b6b2f' });
		sFull.position.set(-c.width / 2 + 0.35, 1.85, -c.depth / 2 - 0.02);
		sFull.rotation.y = Math.PI;
		const sEmpty = sign(['EMPTY'], 0.5, 0.18, { bg: '#b3001b', fg: '#fff', border: '#b3001b' });
		sEmpty.position.set(-c.width / 2 + 0.35, 0.85, -c.depth / 2 - 0.02);
		sEmpty.rotation.y = Math.PI;
		g.add(sFull, sEmpty);
		this.group.add(g);
		this.cageGroup = g;
	}

	_signs() {
		const L = this.L;
		const b = L.building;
		const add = (lines, w, h, x, y, z, ry, opts) => {
			const s = sign(lines, w, h, opts);
			s.position.set(x, y, z);
			s.rotation.y = ry;
			this.group.add(s);
		};
		add(['SPEED LIMIT', '5', 'MPH'], 0.9, 1.2, b.maxX - 0.17, 2.6, 4, -Math.PI / 2, { w: 300, h: 400, bg: '#ffffff', fg: '#111' });
		add(['CAUTION', 'FORKLIFT TRAFFIC'], 1.6, 0.6, L.office.maxX + 0.09, 2.6, L.office.minZ + 2, Math.PI / 2, { bg: '#f2c200', fg: '#111', border: '#111' });
		add(['AUTHORIZED', 'OPERATORS ONLY'], 1.2, 0.5, b.maxX - 0.17, 2.0, 16.5, -Math.PI / 2, { bg: '#ffffff', fg: '#b3001b', border: '#b3001b' });
		add(['PPE REQUIRED', 'Vest · Hard hat · Safety shoes', 'Gloves + eye protection for LPG'], 1.4, 0.8, b.maxX - 0.17, 2.2, L.ppeStation.position[2] + 0.2, -Math.PI / 2, {
			bg: '#1d4e9e',
			fg: '#fff',
			border: '#fff',
		});
		add(['INBOUND'], 1.6, 0.4, L.docks[1].x, 3.6, b.minZ + 0.06, 0, { bg: '#1d3b6e', fg: '#fff' });
		add(['OUTBOUND'], 1.6, 0.4, L.docks[2].x, 3.6, b.minZ + 0.06, 0, { bg: '#0b6b2f', fg: '#fff' });
		for (const d of L.docks) add([d.id], 0.6, 0.4, d.x + d.doorWidth / 2 - 0.4, 3.6, b.minZ + 0.06, 0, { bg: '#fff', fg: '#111' });
		// PPE cabinet.
		const p = L.ppeStation.position;
		const cab = box(0.6, 0.8, 0.3, new THREE.MeshStandardMaterial({ color: 0x1d4e9e, roughness: 0.5 }), p[0], p[1] - 0.1, p[2]);
		this.group.add(cab);
		// Fire extinguishers along the walls.
		for (const [x, z, ry] of [
			[b.maxX - 0.25, 6.0, -Math.PI / 2],
			[b.minX + 0.25, 0, Math.PI / 2],
			[-10, b.minZ + 0.25, 0],
			[10, b.minZ + 0.25, 0],
		]) {
			const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 14), new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.35 }));
			ex.position.set(x, 1.0, z);
			this.group.add(ex);
			const s = sign(['FIRE', 'EXTINGUISHER'], 0.35, 0.3, { w: 256, h: 220, bg: '#c8102e', fg: '#fff', border: '#fff' });
			s.position.set(x + (ry === 0 ? 0 : 0.03 * Math.sign(-ry)), 1.75, z + (ry === 0 ? 0.03 : 0));
			s.rotation.y = ry;
			this.group.add(s);
		}
	}

	_outdoors() {
		const L = this.L;
		const tc = L.truckCourt;
		const court = new THREE.Mesh(new THREE.PlaneGeometry(tc.maxX - tc.minX, tc.maxZ - tc.minZ), M.asphalt.clone());
		court.material.map = M.asphalt.map.clone();
		court.material.map.repeat.set((tc.maxX - tc.minX) / 5, (tc.maxZ - tc.minZ) / 5);
		court.rotation.x = -Math.PI / 2;
		court.position.set((tc.minX + tc.maxX) / 2, tc.y, (tc.minZ + tc.maxZ) / 2);
		court.receiveShadow = true;
		this.group.add(court);
		this.courtMesh = court;
		// Parking stripes for trailers.
		const stripes = [];
		for (let x = -20; x <= 20; x += 3.7) {
			const g = new THREE.PlaneGeometry(0.12, 14);
			g.rotateX(-Math.PI / 2);
			g.translate(x, tc.y + 0.003, -32);
			stripes.push(g);
		}
		this.group.add(new THREE.Mesh(mergeGeometries(stripes), M.paintYellow));
		const ap = L.apron;
		const apron = new THREE.Mesh(new THREE.PlaneGeometry(ap.maxX - ap.minX, ap.maxZ - ap.minZ), M.apron);
		apron.material.map.repeat.set((ap.maxX - ap.minX) / 6, (ap.maxZ - ap.minZ) / 6);
		apron.rotation.x = -Math.PI / 2;
		apron.position.set((ap.minX + ap.maxX) / 2, 0, (ap.minZ + ap.maxZ) / 2);
		apron.receiveShadow = true;
		this.group.add(apron);
		this.apronMesh = apron;
		// Retaining wall between apron and truck court.
		this.group.add(box(0.3, DOCK_HEIGHT + 1, ap.maxZ - ap.minZ, M.tiltUp, ap.minX + 0.15, -DOCK_HEIGHT / 2 + 0.5, (ap.minZ + ap.maxZ) / 2));
		// Grass beyond.
		const grass = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x5f7d3a, roughness: 1 }));
		grass.rotation.x = -Math.PI / 2;
		grass.position.set(0, -DOCK_HEIGHT - 0.02, 0);
		grass.receiveShadow = true;
		this.group.add(grass);
		// Bollards at the grade door.
		const g = L.gradeDoor;
		for (const s of [-1, 1]) {
			const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 16), M.yellow);
			bol.position.set(L.building.maxX + 0.6, 0.55, g.z + s * (g.width / 2 + 0.3));
			bol.castShadow = true;
			this.group.add(bol);
		}
	}

	/** Per-frame: animate doors, levelers, dock lights and trailer creep from sim state. */
	update(snap) {
		for (const d of snap.docks) {
			const v = this.dockViews.get(d.id);
			if (!v) continue;
			const t = d.doorTravel;
			// Sections slide up the track and over into the header.
			v.sections.forEach((sg, i) => {
				const lift = t * (v.def.doorHeight + 0.2);
				const y = Math.min(lift, v.def.doorHeight + 0.15 - i * 0.02);
				sg.position.y = y;
				sg.position.z = -Math.min(0.6, Math.max(0, lift - (v.def.doorHeight - v.secH * i)) * 0.3);
			});
			v.lipPivot.rotation.x = d.leveler ? 0.02 : -Math.PI / 2 + 0.05;
			v.lipPivot.position.y = d.leveler ? 0.03 : 0;
			const L = v.lights;
			L.red.material.emissiveIntensity = d.lights.inside === 'red' ? 3 : 0.05;
			L.green.material.emissiveIntensity = d.lights.inside === 'green' ? 3 : 0.05;
			L.oRed.material.emissiveIntensity = d.lights.outside === 'red' ? 3 : 0.05;
			L.oGreen.material.emissiveIntensity = d.lights.outside === 'green' ? 3 : 0.05;
		}
		for (const t of snap.trailers) {
			const v = this.trailerViews.get(t.id);
			if (v) v.group.position.z = -t.creep;
		}
	}
}
