// Warehouse workers on screen. Each worker in the sim (src/sim/people.js) is
// drawn as a three.ws 3D avatar when the avatars can be fetched, and as the
// procedural hi-vis figure from props.js otherwise (offline, blocked by a
// CSP, quality=low, the Global Privacy Control signal, or avatars: false).
//
// three.ws serves its avatars and animation clips as plain static files with
// open CORS (https://three.ws/avatars/*.glb, https://three.ws/animations/clips/*.json),
// so no SDK script runs in the page: the GLBs load through our own three.js.
// Credit: see ASSETS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildPerson, posePerson } from './props.js';

export const THREE_WS = 'https://three.ws';
export const THREE_WS_AVATARS = ['/avatars/default.glb', '/avatars/realistic-female.glb', '/avatars/realistic-male.glb'];
const CLIPS = { idle: '/animations/clips/idle.json', walk: '/animations/clips/walk.json' };
const VEST = { picker: 0xc6ff1a, dock: 0xff8a00 };

/** Whether the remote three.ws avatars should be tried at all. */
export function remoteAvatarsAllowed({ quality, avatars } = {}) {
	if (avatars === false || quality === 'low') return false;
	if (typeof navigator !== 'undefined') {
		if (navigator.globalPrivacyControl === true) return false; // no third-party requests under GPC
		if (navigator.onLine === false) return false;
	}
	return typeof fetch === 'function';
}

let shared = null; // one fetch of the avatars and clips per page

async function loadThreeWs(base) {
	const loader = new GLTFLoader();
	loader.setMeshoptDecoder(MeshoptDecoder);
	loader.setCrossOrigin('anonymous');
	const models = await Promise.all(
		THREE_WS_AVATARS.map((p) =>
			loader.loadAsync(base + p).then(
				(g) => g.scene,
				() => null,
			),
		),
	);
	const clips = {};
	await Promise.all(
		Object.entries(CLIPS).map(async ([k, p]) => {
			try {
				const r = await fetch(base + p, { credentials: 'omit' });
				if (r.ok) clips[k] = THREE.AnimationClip.parse(await r.json());
			} catch {
				/* stay on the procedural pose */
			}
		}),
	);
	const ok = models.filter(Boolean);
	if (!ok.length) throw new Error('no three.ws avatars');
	return { models: ok, clips };
}

/** Keep only rotation tracks whose bone exists: no root motion, no binding warnings. */
function fitClip(clip, root) {
	const names = new Set();
	root.traverse((o) => names.add(o.name));
	const tracks = clip.tracks.filter((t) => {
		const [node, prop] = t.name.split('.');
		return prop === 'quaternion' && names.has(node);
	});
	return tracks.length ? new THREE.AnimationClip(clip.name, clip.duration, tracks) : null;
}

export class PeopleView {
	/**
	 * @param {THREE.Object3D} parent
	 * @param {Array} people sim snapshot entries (id, role)
	 * @param {{ quality?: string, avatars?: boolean, avatarBase?: string }} opts
	 */
	constructor(parent, people, opts = {}) {
		this.parent = parent;
		this.time = 0;
		this.source = 'procedural';
		this.items = people.map((p, i) => {
			const fallback = buildPerson({ vest: VEST[p.role] || VEST.picker, shirt: 0x3d4652 });
			parent.add(fallback);
			return { id: p.id, root: fallback, fallback, avatar: null, mixer: null, actions: null, phase: i * 0.37 };
		});
		this.ready = this.items.length && remoteAvatarsAllowed(opts) ? this._upgrade(opts.avatarBase || THREE_WS) : Promise.resolve(false);
	}

	async _upgrade(base) {
		try {
			shared ||= loadThreeWs(base);
			const { models, clips } = await shared;
			if (this.disposed) return false;
			let upgraded = 0;
			this.items.forEach((it, i) => {
				const src = models[i % models.length];
				const avatar = cloneSkinned(src);
				const mixer = new THREE.AnimationMixer(avatar);
				const actions = {};
				for (const [k, c] of Object.entries(clips)) {
					const fit = fitClip(c, avatar);
					if (fit) actions[k] = mixer.clipAction(fit);
				}
				if (!actions.idle && !actions.walk) return; // a bind-pose avatar looks worse than the fallback
				avatar.rotation.y = Math.PI / 2; // three.ws avatars face +Z; sim yaw 0 faces +X
				avatar.traverse((o) => {
					if (o.isMesh) {
						o.castShadow = true;
						o.frustumCulled = false; // skinned bounds do not follow the animation
					}
				});
				const holder = new THREE.Group();
				holder.add(avatar);
				holder.position.copy(it.root.position);
				holder.rotation.copy(it.root.rotation);
				this.parent.add(holder);
				this.parent.remove(it.fallback);
				Object.assign(it, { root: holder, avatar, mixer, actions, playing: actions.idle ? 'idle' : 'walk' });
				actions[it.playing].play();
				upgraded++;
			});
			if (!upgraded) return false;
			this.source = 'three.ws';
			return true;
		} catch {
			shared = null;
			return false;
		}
	}

	/** Place and animate from the sim snapshot's `people`. */
	update(people, dt) {
		this.time += dt;
		people.forEach((p, i) => {
			const it = this.items[i];
			if (!it) return;
			it.root.position.set(p.position[0], 0, p.position[2]);
			it.root.rotation.set(0, p.yaw, 0);
			if (it.mixer) {
				const want = p.walking && it.actions.walk ? 'walk' : it.actions.idle ? 'idle' : 'walk';
				if (want !== it.playing) {
					const next = it.actions[want];
					next.reset().play();
					it.actions[it.playing].crossFadeTo(next, 0.3, false);
					it.playing = want;
				}
				it.mixer.update(dt);
			} else if (!it.avatar) {
				posePerson(it.fallback, { walkPhase: (this.time + it.phase) * 1.8, speed: p.walking ? 1.2 : 0 });
			}
		});
	}

	dispose() {
		this.disposed = true;
		for (const it of this.items) {
			this.parent.remove(it.root);
			if (it.mixer) it.mixer.stopAllAction();
		}
		this.items = [];
	}
}
