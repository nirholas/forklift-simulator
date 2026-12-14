// Pallets (instanced: ~300 in the building), people and LPG cylinders.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALLET } from '../sim/specs.js';
import { cardboard, wood } from './textures.js';

export class PalletsView {
	constructor(scene, palletSnaps) {
		this.scene = scene;
		const P = PALLET;
		const deck = P.deckThickness;
		const sH = P.height - 2 * deck;
		const g = [];
		// Top deck boards (7 boards across the stringers).
		for (let i = 0; i < 7; i++) {
			const z = -P.width / 2 + 0.07 + (i * (P.width - 0.14)) / 6;
			g.push(new THREE.BoxGeometry(P.length, deck, 0.12).translate(0, P.height - deck / 2, z));
		}
		for (const z of [-P.width / 2 + P.stringerWidth / 2, 0, P.width / 2 - P.stringerWidth / 2]) {
			const s = new THREE.BoxGeometry(P.length, sH, P.stringerWidth).translate(0, deck + sH / 2, z);
			g.push(s);
		}
		for (const x of [-P.length / 2 + 0.06, 0, P.length / 2 - 0.06]) g.push(new THREE.BoxGeometry(0.1, deck, P.width).translate(x, deck / 2, 0));
		const palletGeo = mergeGeometries(g);
		const woodMat = new THREE.MeshStandardMaterial({ map: wood().map, roughness: 0.9 });
		const n = palletSnaps.length + 64;
		this.palletMesh = new THREE.InstancedMesh(palletGeo, woodMat, n);
		this.palletMesh.castShadow = true;
		this.palletMesh.receiveShadow = true;
		this.palletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		scene.add(this.palletMesh);

		// Load meshes per type, unit height (scaled per instance).
		const drums = mergeGeometries(
			[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.CylinderGeometry(0.28, 0.28, 1, 20).translate(sx * 0.3, 0.5, sz * 0.25))),
		);
		const bags = new THREE.BoxGeometry(P.length * 0.95, 1, P.width * 0.95, 4, 3, 4).translate(0, 0.5, 0);
		{
			// Puff the bag sides a little.
			const pos = bags.attributes.position;
			for (let i = 0; i < pos.count; i++) {
				const y = pos.getY(i);
				const k = 1 + 0.06 * Math.sin(y * Math.PI);
				pos.setX(i, pos.getX(i) * k);
				pos.setZ(i, pos.getZ(i) * k);
			}
			bags.computeVertexNormals();
		}
		const loadMats = {
			cartons: new THREE.MeshStandardMaterial({ map: cardboard().map, roughness: 0.85 }),
			drums: new THREE.MeshStandardMaterial({ color: 0x1f56a8, roughness: 0.35, metalness: 0.4 }),
			bags: new THREE.MeshStandardMaterial({ color: 0xe9e3d6, roughness: 0.95 }),
			blocks: new THREE.MeshStandardMaterial({ color: 0x9a9a96, roughness: 1 }),
		};
		const loadGeo = { cartons: cartonStack(P), drums, bags, blocks: blockStack(P) };
		this.loadMeshes = {};
		for (const type of Object.keys(loadMats)) {
			const m = new THREE.InstancedMesh(loadGeo[type], loadMats[type], n);
			m.castShadow = true;
			m.receiveShadow = true;
			m.count = 0;
			m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
			scene.add(m);
			this.loadMeshes[type] = m;
		}
		// Shrink-wrap sheen over carton loads.
		this.index = new Map();
		this._m = new THREE.Matrix4();
		this._q = new THREE.Quaternion();
		this._p = new THREE.Vector3();
		this._s = new THREE.Vector3(1, 1, 1);
		this._assign(palletSnaps);
		this.update(palletSnaps, true);
	}

	/** Swap the geometry/material used for one load type (e.g. real barrels). */
	setLoadGeometry(type, { geometry, material }) {
		const m = this.loadMeshes[type];
		if (!m) return;
		m.geometry = geometry;
		m.material = material;
	}

	_assign(snaps) {
		const counts = { cartons: 0, drums: 0, bags: 0, blocks: 0 };
		snaps.forEach((p, i) => {
			const type = p.load && p.load.type !== 'empty' ? p.load.type : null;
			const entry = { pallet: i, type, load: type ? counts[type]++ : -1, height: p.load ? p.load.height : 0 };
			this.index.set(p.id, entry);
		});
		this.palletMesh.count = snaps.length;
		for (const [t, m] of Object.entries(this.loadMeshes)) m.count = counts[t];
	}

	update(snaps, force = false) {
		let dirtyPallet = false;
		const dirtyLoads = new Set();
		for (const p of snaps) {
			if (p.sleeping && !force) continue;
			const e = this.index.get(p.id);
			if (!e) continue;
			this._p.set(p.position[0], p.position[1], p.position[2]);
			this._q.set(p.rotation[0], p.rotation[1], p.rotation[2], p.rotation[3]);
			this._s.set(1, 1, 1);
			this._m.compose(this._p, this._q, this._s);
			this.palletMesh.setMatrixAt(e.pallet, this._m);
			dirtyPallet = true;
			if (e.type) {
				const up = new THREE.Vector3(0, PALLET.height, 0).applyQuaternion(this._q);
				this._p.add(up);
				this._s.set(1, e.height, 1);
				this._m.compose(this._p, this._q, this._s);
				this.loadMeshes[e.type].setMatrixAt(e.load, this._m);
				dirtyLoads.add(e.type);
			}
		}
		if (dirtyPallet) this.palletMesh.instanceMatrix.needsUpdate = true;
		for (const t of dirtyLoads) this.loadMeshes[t].instanceMatrix.needsUpdate = true;
		if (force) {
			this.palletMesh.computeBoundingSphere();
			for (const m of Object.values(this.loadMeshes)) m.computeBoundingSphere();
		}
	}
}

/** Simple rigged-by-hand humanoid: hi-vis vest, hard hat, swinging limbs. */
export function buildPerson({ vest = 0xc6ff1a, shirt = 0x2b4d7a, skin = 0xc99a7a } = {}) {
	const g = new THREE.Group();
	const m = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
	const skinM = m(skin, 0.7);
	const pants = m(0x2a2f38);
	const boots = m(0x2b1d12, 0.6);
	const part = (geo, mat, x, y, z) => {
		const o = new THREE.Mesh(geo, mat);
		o.position.set(x, y, z);
		o.castShadow = true;
		return o;
	};
	const hips = new THREE.Group();
	hips.position.y = 0.95;
	g.add(hips);
	const torso = part(new THREE.CapsuleGeometry(0.17, 0.42, 6, 12), m(shirt), 0, 0.32, 0);
	torso.scale.set(1, 1, 0.7);
	hips.add(torso);
	const vestM = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 12), new THREE.MeshStandardMaterial({ color: vest, roughness: 0.6, emissive: vest, emissiveIntensity: 0.08 }));
	vestM.scale.set(1.02, 0.95, 0.74);
	vestM.position.y = 0.33;
	hips.add(vestM);
	for (const y of [0.22, 0.4]) {
		const stripe = part(new THREE.CylinderGeometry(0.185, 0.185, 0.035, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.2 }), 0, y, 0);
		stripe.scale.set(1, 1, 0.75);
		hips.add(stripe);
	}
	const head = part(new THREE.SphereGeometry(0.11, 16, 12), skinM, 0, 0.75, 0);
	hips.add(head);
	const hat = part(new THREE.SphereGeometry(0.125, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(0xffffff, 0.35), 0, 0.79, 0);
	const brim = part(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 20), m(0xffffff, 0.35), 0.02, 0.79, 0);
	hips.add(hat, brim);
	const limb = (len, r, mat) => {
		const pivot = new THREE.Group();
		const seg = part(new THREE.CapsuleGeometry(r, len, 4, 8), mat, 0, -len / 2 - r, 0);
		pivot.add(seg);
		return pivot;
	};
	const armL = limb(0.5, 0.05, m(shirt));
	armL.position.set(0, 0.58, -0.22);
	const armR = limb(0.5, 0.05, m(shirt));
	armR.position.set(0, 0.58, 0.22);
	const legL = limb(0.75, 0.07, pants);
	legL.position.set(0, 0.0, -0.1);
	const legR = limb(0.75, 0.07, pants);
	legR.position.set(0, 0.0, 0.1);
	for (const lg of [legL, legR]) lg.add(part(new THREE.BoxGeometry(0.24, 0.09, 0.11), boots, 0.05, -0.92, 0));
	for (const a of [armL, armR]) a.add(part(new THREE.SphereGeometry(0.05, 8, 6), skinM, 0, -0.62, 0));
	hips.add(armL, armR);
	g.add(legL, legR);
	legL.position.y = legR.position.y = 0.95;
	g.userData = { hips, armL, armR, legL, legR, head };
	return g;
}

export function posePerson(p, { walkPhase = 0, speed = 0, seated = false, carrying = false }) {
	const { hips, armL, armR, legL, legR } = p.userData;
	if (seated) {
		legL.rotation.z = legR.rotation.z = Math.PI / 2.2;
		hips.position.y = legL.position.y = legR.position.y = 0.48;
		armL.rotation.z = armR.rotation.z = 0.9;
		return;
	}
	hips.position.y = legL.position.y = legR.position.y = 0.95;
	const sw = Math.min(1, speed / 1.4) * 0.55;
	const s = Math.sin(walkPhase * Math.PI);
	legL.rotation.z = s * sw;
	legR.rotation.z = -s * sw;
	if (carrying) {
		armL.rotation.z = armR.rotation.z = 1.1;
	} else {
		armL.rotation.z = -s * sw * 0.8;
		armR.rotation.z = s * sw * 0.8;
	}
	hips.position.y += Math.abs(Math.cos(walkPhase * Math.PI)) * 0.03 * (sw > 0 ? 1 : 0);
}

export function buildCylinder() {
	const g = new THREE.Group();
	const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.4, 8, 20), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.35, metalness: 0.85 }));
	body.castShadow = true;
	g.add(body);
	const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 20), body.material);
	collar.rotation.x = Math.PI / 2;
	collar.position.y = 0.34;
	g.add(collar);
	const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xb08d3a, metalness: 0.9, roughness: 0.3 }));
	valve.position.y = 0.38;
	g.add(valve);
	return g;
}

/** 3 x 2 cartons per layer, 3 layers, small gaps; unit height (scaled by load height). */
function cartonStack(P) {
	const L = P.length * 0.96;
	const W = P.width * 0.96;
	const nx = 3;
	const nz = 2;
	const ny = 3;
	const gap = 0.006;
	const g = [];
	for (let y = 0; y < ny; y++) {
		for (let x = 0; x < nx; x++) {
			for (let z = 0; z < nz; z++) {
				const bw = L / nx - gap;
				const bd = W / nz - gap;
				const bh = 1 / ny - gap / 2;
				const jitter = ((x * 7 + z * 13 + y * 5) % 5) * 0.002;
				g.push(new THREE.BoxGeometry(bw - jitter, bh, bd - jitter).translate(-L / 2 + (x + 0.5) * (L / nx), (y + 0.5) / ny, -W / 2 + (z + 0.5) * (W / nz)));
			}
		}
	}
	return mergeGeometries(g);
}

/** Concrete block cubes: 4 x 3 per layer, 4 layers, unit height. */
function blockStack(P) {
	const L = P.length * 0.95;
	const W = P.width * 0.95;
	const g = [];
	for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let z = 0; z < 3; z++) g.push(new THREE.BoxGeometry(L / 4 - 0.01, 0.25 - 0.004, W / 3 - 0.01).translate(-L / 2 + (x + 0.5) * (L / 4), (y + 0.5) * 0.25, -W / 2 + (z + 0.5) * (W / 3)));
	return mergeGeometries(g);
}
