// Asset library: scanned PBR textures, the warehouse HDRI and CC0/CC-BY models.
// Everything is optional: if a file is missing the procedural fallback stays.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './';
// Hosted copy of public/ (CORS open), for apps that embed the npm package without copying the assets.
export const HOSTED_ASSETS = 'https://forklift-simulator.pages.dev/';

export const PROPS = [
	'small_lpg_tank',
	'Barrel_01',
	'wooden_crate_01',
	'cardboard_box_01',
	'rollershutter_door',
	'mounted_fluorescent_lights',
	'metal_office_desk',
	'WetFloorSign_01',
	'hand_truck',
	'metal_trash_can',
	'CoffeeCart_01',
	'steel_frame_shelves_01',
	'concrete_road_barrier',
	'industrial_storage_cart',
	'security_camera_01',
	'wall_clock',
	'metal_stool_01',
];

export class AssetLibrary {
	constructor(renderer, onProgress = () => {}, base = BASE) {
		this.renderer = renderer;
		this.base = base.endsWith('/') ? base : `${base}/`;
		this.onProgress = onProgress;
		this.gltf = new GLTFLoader();
		this.gltf.setMeshoptDecoder(MeshoptDecoder);
		this.tex = new THREE.TextureLoader();
		this.models = new Map();
		this.textures = new Map();
		this.env = null;
		this.forklifts = []; // optional licensed forklift GLBs (public/models/forklifts/index.json)
	}

	async loadAll() {
		const jobs = [
			this._env(),
			...['concrete_floor_worn_001', 'corrugated_iron_02', 'asphalt_02', 'metal_plate'].map((id) => this._pbr(id)),
			...PROPS.map((id) => this._model(id, `models/polyhaven/${id}/model.glb`)),
			this._forkliftIndex(),
		];
		let done = 0;
		await Promise.all(jobs.map((p) => p.catch((err) => console.warn('asset missing', err && err.message)).finally(() => this.onProgress(++done / jobs.length))));
		return this;
	}

	async _env() {
		const hdr = await new HDRLoader().loadAsync(`${this.base}hdri/empty_warehouse_01_1k.hdr`);
		hdr.mapping = THREE.EquirectangularReflectionMapping;
		const pmrem = new THREE.PMREMGenerator(this.renderer);
		this.env = pmrem.fromEquirectangular(hdr).texture;
		hdr.dispose();
		pmrem.dispose();
	}

	async _pbr(id) {
		const load = (n, srgb) =>
			this.tex.loadAsync(`${this.base}textures/${id}/${n}.jpg`).then((t) => {
				t.wrapS = t.wrapT = THREE.RepeatWrapping;
				t.anisotropy = 8;
				if (srgb) t.colorSpace = THREE.SRGBColorSpace;
				return t;
			});
		const [map, normalMap, arm] = await Promise.all([load('diff', true), load('nor', false), load('arm', false)]);
		this.textures.set(id, { map, normalMap, arm });
	}

	/** A tiled PBR material using the ARM (ao/roughness/metal) texture, repeated per `tile` metres of UV. */
	pbrMaterial(id, { repeat = [1, 1], color = 0xffffff, normalScale = 1, metalness, roughness, envMapIntensity } = {}) {
		const t = this.textures.get(id);
		if (!t) return null;
		const clone = (tx) => {
			const c = tx.clone();
			c.repeat.set(repeat[0], repeat[1]);
			c.needsUpdate = true;
			return c;
		};
		const arm = clone(t.arm);
		return new THREE.MeshStandardMaterial({
			color,
			map: clone(t.map),
			normalMap: clone(t.normalMap),
			normalScale: new THREE.Vector2(normalScale, normalScale),
			aoMap: arm,
			roughnessMap: arm,
			metalnessMap: arm,
			roughness: roughness ?? 1,
			metalness: metalness ?? 1,
			envMapIntensity: envMapIntensity ?? 1,
		});
	}

	async _model(id, path) {
		const g = await this.gltf.loadAsync(`${this.base}${path}`);
		g.scene.traverse((o) => {
			if (o.isMesh) {
				o.castShadow = true;
				o.receiveShadow = true;
			}
		});
		this.models.set(id, g.scene);
	}

	async _forkliftIndex() {
		const r = await fetch(`${this.base}models/forklifts/index.json`);
		if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return;
		this.forklifts = await r.json();
	}

	/** A fresh copy of a model scaled so its largest bounding dimension (or a given axis) matches `size` metres, resting on y = 0. */
	instance(id, { size = null, axis = 'max', height = null } = {}) {
		const src = this.models.get(id);
		if (!src) return null;
		const o = src.clone(true);
		const box = new THREE.Box3().setFromObject(o);
		const dim = box.getSize(new THREE.Vector3());
		let s = 1;
		if (height) s = height / dim.y;
		else if (size) s = size / (axis === 'max' ? Math.max(dim.x, dim.y, dim.z) : dim[axis]);
		o.scale.setScalar(s);
		const b2 = new THREE.Box3().setFromObject(o);
		const c = b2.getCenter(new THREE.Vector3());
		const wrap = new THREE.Group();
		o.position.set(-c.x, -b2.min.y, -c.z);
		wrap.add(o);
		wrap.userData.size = b2.getSize(new THREE.Vector3());
		return wrap;
	}

	/** Merge a model into one float geometry + its first material (for InstancedMesh), scaled like instance(). */
	merged(id, opts) {
		const inst = this.instance(id, opts);
		if (!inst) return null;
		inst.updateMatrixWorld(true);
		const parts = [];
		let material = null;
		const v = new THREE.Vector3();
		const nm = new THREE.Matrix3();
		inst.traverse((o) => {
			if (!o.isMesh) return;
			const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
			const P = g.attributes.position;
			const N = g.attributes.normal;
			const U = g.attributes.uv;
			const pos = new Float32Array(P.count * 3);
			const nor = new Float32Array(P.count * 3);
			const uv = new Float32Array(P.count * 2);
			nm.getNormalMatrix(o.matrixWorld);
			for (let i = 0; i < P.count; i++) {
				v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
				pos.set([v.x, v.y, v.z], i * 3);
				if (N) {
					v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
					nor.set([v.x, v.y, v.z], i * 3);
				}
				if (U) uv.set([U.getX(i), U.getY(i)], i * 2);
			}
			parts.push({ pos, nor, uv });
			material ||= o.material;
		});
		if (!parts.length) return null;
		return { geometry: mergeSimple(parts), material };
	}
}

function mergeSimple(parts) {
	let n = 0;
	for (const p of parts) n += p.pos.length / 3;
	const pos = new Float32Array(n * 3);
	const nor = new Float32Array(n * 3);
	const uv = new Float32Array(n * 2);
	let o = 0;
	for (const p of parts) {
		pos.set(p.pos, o * 3);
		nor.set(p.nor, o * 3);
		uv.set(p.uv, o * 2);
		o += p.pos.length / 3;
	}
	const out = new THREE.BufferGeometry();
	out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
	out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	out.computeBoundingSphere();
	return out;
}
