// The browser game: sim + renderer + cameras + input + HUD + audio.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AssetLibrary } from './render/assets.js';
import { dressWarehouse, drumLoadGeometry } from './render/dressing.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Sim } from './sim/world.js';
import { Fleet } from './sim/fleet.js';
import { record } from './sim/replay.js';
import { WarehouseView } from './render/warehouse.js';
import { buildForklift, poseForklift, poseLpg } from './render/forkliftMesh.js';
import { PalletsView, buildCylinder, buildPerson, posePerson } from './render/props.js';
import { PeopleView } from './render/people.js';
import { SUPERVISOR_EVENTS, Supervisor, providerFromOptions, supervisorPanel } from './ui/supervisor.js';
import { Input } from './input.js';
import { Hud } from './ui/hud.js';
import { TouchControls, wantsTouch } from './ui/touch.js';
import { AudioEngine } from './audio.js';
import { getLang, initLang, onLangChange, t, tObjective, tr, tViolation } from './i18n/index.js';
import { keypair, sign } from './pq/record.js';
import { outcome } from './sim/replay.js';

const opts_touch = (o) => (o.touch === undefined ? wantsTouch() : !!o.touch);
const SEATED_CAMS = ['cab', 'chase', 'fork', 'orbit'];
const FOOT_CAMS = ['foot-fp', 'foot-tp', 'drone'];
const camLabel = (mode) => t(`cam.${mode}`);

export class Game {
	constructor(container, opts = {}) {
		this.container = container;
		this.opts = { seed: 1, embedded: false, ...opts };
		// Language: opts.lang (?lang= or the embed option), then the saved choice, then the browser.
		initLang(this.opts.lang);
		this.quality = opts.quality || (matchMedia('(pointer: coarse)').matches ? 'low' : 'medium');
		this.camMode = 'foot-fp';
		this.headYaw = 0;
		this.headPitch = -0.05;
		this.paused = true;
		this.listeners = new Set();
		this.time = 0;
	}

	on(fn) {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}
	_emit(e) {
		for (const fn of this.listeners) fn(e);
		if (this.supervisor && this.sim && this.mode !== 'preview' && SUPERVISOR_EVENTS.has(e.type)) this.supervisor.observe(e, this._supervisorContext());
	}

	/** What the supervisor may know: read-only facts, never the sim itself. */
	_supervisorContext() {
		const sim = this.sim;
		return { seed: this.opts.seed, score: sim.safety.score, playerTruck: sim.playerTruckId, people: sim.people.map((p) => ({ id: p.id, name: p.name, task: p.task.label, state: p.state })) };
	}

	/** Swap the supervisor's provider (rules, host, three.ws). Output only: the sim never sees it. */
	setSupervisorProvider(provider) {
		if (this.supervisor) this.supervisor.setProvider(provider);
	}

	async start() {
		const c = this.container;
		c.classList.add('fs-root');
		this.renderer = new THREE.WebGLRenderer({ antialias: this.quality !== 'low', powerPreference: 'high-performance' });
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1));
		this.renderer.outputColorSpace = THREE.SRGBColorSpace;
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.15;
		this.renderer.shadowMap.enabled = this.quality !== 'low';
		this.renderer.shadowMap.type = THREE.PCFShadowMap;
		c.appendChild(this.renderer.domElement);
		this.renderer.domElement.className = 'fs-canvas';
		this.renderer.domElement.tabIndex = 0;

		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 900);
		const pmrem = new THREE.PMREMGenerator(this.renderer);
		this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
		this.scene.environmentIntensity = 0.55;
		// Scanned materials, warehouse HDRI and real props (all optional).
		const loading = document.getElementById('loading');
		this.lib = new AssetLibrary(
			this.renderer,
			(f) => {
				if (loading) loading.textContent = t('app.loading', { pct: Math.round(f * 100) });
			},
			this.opts.assetBase,
		);
		await this.lib.loadAll();
		if (this.lib.env) {
			this.scene.environment = this.lib.env;
			this.scene.environmentIntensity = 0.85;
		}
		this._lights();
		this._sky();

		this.audio = new AudioEngine();
		this.input = new Input(this.renderer.domElement);
		this.hud = new Hud(c, {
			embedded: this.opts.embedded,
			quality: this.quality,
			onStart: (mode) => this.newRun(mode),
			onResume: () => this.resume(),
			onSetting: (k, v) => this.setting(k, v),
			onCamera: () => this.cycleCamera(),
		});
		if (this.opts.supervisor !== false) {
			const panel = supervisorPanel(c);
			this.supervisor = new Supervisor({
				provider: providerFromOptions(this.opts.supervisor),
				onSay: (text, meta) => {
					panel.say(text, meta);
					for (const fn of this.listeners) fn({ type: 'supervisor', text, source: meta.source, about: meta.event.type });
				},
			});
		}
		this.touch = opts_touch(this.opts) ? new TouchControls(c, this.input) : null;
		this._offLang = onLangChange((lang) => {
			if (this.hud) this.hud.setCamera(camLabel(this.camMode));
			// Only the standalone page owns <html lang>; an embedding host keeps its own.
			if (!this.opts.embedded && typeof document !== 'undefined') document.documentElement.lang = lang;
		});
		if (!this.opts.embedded) document.documentElement.lang = this.lang;
		if (this.touch) {
			c.classList.add('fs-touch-mode');
			this.hud.prompt.addEventListener('click', (e) => {
				const row = e.target.closest('.fs-act');
				if (row && row.dataset.i !== undefined) this.touch.tapAction(Number(row.dataset.i));
			});
		}
		this.renderer.domElement.addEventListener('click', () => {
			this.audio.start();
			if (!this.paused) this.input.requestLock();
		});
		addEventListener('pointerdown', () => this.audio.start(), { once: true });
		this._resize = () => this.resize();
		addEventListener('resize', this._resize);
		this._setupPost();
		this.resize();

		await this.newRun('preview');
		this.paused = true;
		this.clock = new THREE.Timer();
		this.renderer.setAnimationLoop(() => this.frame());
		return this;
	}

	async newRun(mode) {
		this.mode = mode;
		const settings = { ...(this.simSettings || {}) };
		if (mode === 'free') settings.startFuel = 1;
		// A real shift may hide a truck defect for the inspection to find.
		settings.defects = mode === 'shift';
		// Warehouse workers walk the floor during a shift (recorded in the run's settings, so replays match).
		if (mode === 'shift' && settings.people === undefined) settings.people = this.opts.people ?? 4;
		const sim = await Sim.create({ seed: this.opts.seed, settings });
		if (mode === 'free') {
			// Skip the paperwork: gear up, inspected, ready to go.
			this.recorder = record(sim);
			sim.applyFreeMode();
			const e = sim.playerTruck.entryPointWorld();
			sim.operator.body.setTranslation({ x: e.x - 0.6, y: 1, z: e.z - 0.4 }, true);
			sim.operator.yaw = sim.playerTruck.yaw + Math.PI / 2;
		}
		if (this.opts.fleet > 0) new Fleet(sim, { count: Math.min(6, this.opts.fleet) });
		this._setSim(sim);
		if (mode === 'shift' || mode === 'free') {
			if (!this.recorder || this.recorder !== sim.recorder) this.recorder = record(sim);
			this.paused = false;
			this.hud.hideMenu();
			this.input.requestLock();
			this.hud.toast(t(mode === 'shift' ? 'toast.shiftStart' : 'toast.freeDrive'), 'info', 6);
		}
		this.reported = false;
		this._emit({ type: 'run', mode });
		if (mode === 'shift') this._emit({ type: 'shift-start' });
	}

	_setSim(sim) {
		if (this.world) this.scene.remove(this.world);
		this.sim = sim;
		this.world = new THREE.Group();
		this.scene.add(this.world);
		const wv = new WarehouseView(this.world, sim.layout);
		this.warehouse = wv;
		if (this.lib) dressWarehouse(wv, this.lib, sim.layout);
		this.trucks = new Map();
		for (const t of sim.trucks.values()) this._addTruckView(t);
		const snaps = [...sim.pallets.values()].map((p) => this._palletSnap(p));
		this.pallets = new PalletsView(this.world, snaps);
		const drums = this.lib && drumLoadGeometry(this.lib);
		if (drums) this.pallets.setLoadGeometry('drums', drums);
		this.avatar = buildPerson();
		this.world.add(this.avatar);
		this.peds = sim.pedestrians.map(() => {
			const p = buildPerson({ vest: 0xff8a00, shirt: 0x4a4a4a });
			this.world.add(p);
			return p;
		});
		if (this.peopleView) this.peopleView.dispose();
		this.peopleView = new PeopleView(
			this.world,
			sim.people.map((p) => ({ id: p.id, role: p.role })),
			{ quality: this.quality, avatars: this.opts.avatars, avatarBase: this.opts.avatarBase },
		);
		const view = this.peopleView;
		view.ready.then((ok) => {
			if (ok && view === this.peopleView) this._emit({ type: 'avatars', source: view.source, count: view.items.length });
		});
		const cyl = () => (this.lib && this.lib.instance('small_lpg_tank', { height: 0.72 })) || buildCylinder();
		this.carried = cyl();
		this.carried.visible = false;
		this.world.add(this.carried);
		this.cageCyl = [];
		for (let i = 0; i < 8; i++) {
			const cy = cyl();
			this.world.add(cy);
			this.cageCyl.push(cy);
		}
		this.camMode = 'foot-fp';
		this.hud.setCamera(camLabel(this.camMode));
		if (this.orbit) this.orbit.dispose();
		this.orbit = null;
	}

	_addTruckView(t) {
		const parts = buildForklift(t.spec, { autonomous: t.autonomous, label: t.id, lib: this.lib });
		this.world.add(parts.root);
		this.trucks.set(t.id, parts);
		return parts;
	}

	_palletSnap(p) {
		const t = p.body.translation();
		const q = p.body.rotation();
		return { id: p.id, position: [t.x, t.y, t.z], rotation: [q.x, q.y, q.z, q.w], load: p.load, sleeping: p.body.isSleeping() };
	}

	_lights() {
		const hemi = new THREE.HemisphereLight(0xeef2f7, 0x6a655c, 1.1);
		this.scene.add(hemi);
		const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
		sun.position.set(30, 60, 20);
		sun.castShadow = true;
		const s = this.quality === 'high' ? 4096 : 2048;
		sun.shadow.mapSize.set(s, s);
		sun.shadow.camera.left = -30;
		sun.shadow.camera.right = 30;
		sun.shadow.camera.top = 30;
		sun.shadow.camera.bottom = -30;
		sun.shadow.camera.near = 1;
		sun.shadow.camera.far = 140;
		sun.shadow.bias = -0.0004;
		sun.shadow.normalBias = 0.03;
		sun.shadow.radius = 3;
		this.scene.add(sun);
		this.scene.add(sun.target);
		this.sun = sun;
		// Overhead high-bay light, shadowless fill under the roof.
		const fill = new THREE.DirectionalLight(0xfff6ea, 0.6);
		fill.position.set(0, 50, 0);
		this.scene.add(fill);
		// Truck work light (follows the operator's truck).
		this.workLight = new THREE.SpotLight(0xfff4dd, 0, 22, 0.6, 0.5, 1.4);
		this.scene.add(this.workLight);
		this.scene.add(this.workLight.target);
	}

	_sky() {
		const sky = new Sky();
		sky.scale.setScalar(800);
		const u = sky.material.uniforms;
		u.turbidity.value = 4;
		u.rayleigh.value = 1.2;
		u.mieCoefficient.value = 0.005;
		u.mieDirectionalG.value = 0.8;
		u.sunPosition.value.set(30, 60, 20).normalize();
		this.scene.add(sky);
		this.scene.fog = new THREE.Fog(0xcfd6dd, 120, 600);
	}

	_setupPost() {
		this.composer = null;
		if (this.quality === 'low') return;
		const c = new EffectComposer(this.renderer);
		c.addPass(new RenderPass(this.scene, this.camera));
		if (this.quality === 'high') {
			const ao = new GTAOPass(this.scene, this.camera, 512, 512);
			ao.output = GTAOPass.OUTPUT.Default;
			ao.blendIntensity = 0.9;
			ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 });
			c.addPass(ao);
			this.aoPass = ao;
		}
		this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.28, 0.45, 1.6); // only true emitters bloom
		c.addPass(this.bloom);
		c.addPass(new OutputPass());
		c.addPass(new SMAAPass());
		this.composer = c;
	}

	resize() {
		const w = this.container.clientWidth || innerWidth;
		const h = this.container.clientHeight || innerHeight;
		this.renderer.setSize(w, h);
		if (this.composer) this.composer.setSize(w, h);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
	}

	setting(k, v) {
		this.simSettings = { ...(this.simSettings || {}), [k]: v };
		if (this.sim && k in this.sim.settings) this.sim.settings[k] = v;
		if (k === 'quality') {
			this.quality = v;
			this.renderer.shadowMap.enabled = v !== 'low';
			this.renderer.setPixelRatio(Math.min(devicePixelRatio, v === 'high' ? 2 : v === 'medium' ? 1.5 : 1));
			this._setupPost();
			this.resize();
		}
	}

	pause() {
		this.paused = true;
		this.hud.showMenu('pause');
		if (document.exitPointerLock) document.exitPointerLock();
	}
	resume() {
		this.paused = false;
		this.hud.hideMenu();
		this.input.requestLock();
	}

	cycleCamera() {
		const op = this.sim.operator;
		const list = op.state === 'foot' ? FOOT_CAMS : SEATED_CAMS;
		const i = list.indexOf(this.camMode);
		this.camMode = list[(i + 1) % list.length];
		if (this.camMode === 'orbit') {
			this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
			this.orbit.enableDamping = true;
			this.orbit.maxPolarAngle = Math.PI * 0.49;
		} else if (this.orbit) {
			this.orbit.dispose();
			this.orbit = null;
		}
		this.hud.setCamera(camLabel(this.camMode));
	}

	// ---- frame --------------------------------------------------------------

	frame() {
		this.clock.update();
		const dt = Math.min(0.05, this.clock.getDelta());
		this.time += dt;
		const sim = this.sim;
		const inp = this.input.poll(dt);
		if (!this.paused) {
			this._applyInput(inp, dt);
			sim.advance(dt);
		} else if (this.mode === 'preview') {
			sim.advance(dt);
		}
		for (const e of sim.drainEvents()) this._onEvent(e);
		this._render(dt);
	}

	_applyInput(inp, dt) {
		const sim = this.sim;
		const op = sim.operator;
		const truck = op.truck;
		for (const k of inp.pressed) {
			if (k === 'Escape') return this.pause();
			if (k === 'F1') this.hud.toggleHelp();
			if (k === 'Tab') this.hud.toggleTasks();
			if (k === 'KeyC' || k === 'PadBack') this.cycleCamera();
		}
		const sens = 0.0022;
		if (op.state === 'foot') {
			sim.setWalk({ forward: inp.moveForward, strafe: inp.moveStrafe, run: inp.run });
			if (this.camMode === 'foot-fp' || this.camMode === 'foot-tp') {
				const yaw = op.yaw - inp.lookDX * sens;
				const pitch = Math.max(-1.4, Math.min(1.3, op.pitch - inp.lookDY * sens));
				sim.setLook(yaw, pitch);
			}
			for (const k of inp.pressed) {
				const n = k.startsWith('Digit') ? Number(k.slice(5)) : 0;
				if (k === 'KeyE' || k === 'PadA') this._interact(0);
				else if (n >= 1 && n <= 9) this._interact(n === 1 ? 0 : n - 1);
			}
		} else if (op.state === 'seated' && truck) {
			sim.setWalk({ forward: 0, strafe: 0, run: false });
			const ctl = {
				accelerator: inp.accelerator,
				brake: inp.brake,
				inching: inp.inching,
				lift: inp.lift,
				tilt: inp.tilt,
				sideShift: inp.sideShift,
				horn: inp.horn,
			};
			if (inp.steerAbs !== null) Object.assign(ctl, { steerMode: 'absolute', steer: inp.steerAbs });
			else Object.assign(ctl, { steerMode: 'rate', steer: inp.steerRate });
			const prev = this._lastCtl || {};
			const diff = {};
			for (const k of Object.keys(ctl)) if (prev[k] !== ctl[k]) diff[k] = ctl[k];
			if (Object.keys(diff).length) sim.setControls(truck.id, diff);
			this._lastCtl = { ...ctl };
			// Head look inside the cab.
			if (this.camMode === 'cab') {
				this.headYaw = Math.max(-2.6, Math.min(2.6, this.headYaw - inp.lookDX * sens));
				this.headPitch = Math.max(-1.0, Math.min(0.9, this.headPitch - inp.lookDY * sens));
			}
			this.lookBack = inp.lookBack;
			for (const k of inp.pressed) {
				if (k === 'KeyB' || k === 'PadY') sim.command('seatbelt');
				else if (k === 'KeyP' || k === 'PadB') sim.command('parking-brake');
				else if (k === 'KeyG' || k === 'PadRB') sim.command('lights');
				else if (k === 'KeyF' || k === 'PadUp') sim.command('direction', { direction: 'F' });
				else if (k === 'KeyR' || k === 'PadDown') sim.command('direction', { direction: 'R' });
				else if (k === 'KeyN' || k === 'PadL3') sim.command('direction', { direction: 'N' });
				else if (k === 'KeyE' || k === 'PadA') {
					const r = sim.command('dismount');
					if (r.ok) {
						this.camMode = 'foot-fp';
						this.hud.setCamera(camLabel(this.camMode));
						this._lastCtl = null;
					}
				} else if (k === 'KeyT' || k === 'PadStart') {
					if (truck.key === 'off') {
						sim.command('key', { position: 'on' });
						this._keyJustOn = true;
					} else if (truck.engine === 'running') sim.command('key', { position: 'off' });
					else {
						sim.command('key', { position: 'start' });
						this._cranking = true;
					}
				}
			}
			for (const k of inp.released) {
				if ((k === 'KeyT' || k === 'PadStart') && this._cranking) {
					sim.command('key', { position: 'on' });
					this._cranking = false;
				}
			}
		}
		void dt;
	}

	_interact(index) {
		const list = this.sim.interactables();
		const it = list[index];
		if (!it) return;
		const r = this.sim.command('interact', { id: it.id });
		if (r.ok && it.id.startsWith('mount:')) {
			this.camMode = 'cab';
			this.headYaw = 0;
			this.headPitch = -0.08;
			this.hud.setCamera(camLabel(this.camMode));
		}
	}

	_onEvent(e) {
		this.audio.event(e);
		this._emit(e);
		if (e.type === 'message' && e.message) this.hud.toast(e.message, e.ok === false ? 'warn' : 'info');
		else if (e.type === 'violation') this.hud.toast(`${tViolation(e)} (−${e.points}) · ${e.ref}`, 'bad', 6);
		else if (e.type === 'objective') {
			const o = this.sim.tasks.objectives.find((x) => x.id === e.id);
			this.hud.toast(`✔ ${o ? tObjective(o, 'title') : e.title}`, 'good', 5);
		} else if (e.type === 'tipover') this.hud.toast(t(e.seatbelt ? 'toast.tipBelt' : 'toast.tipNoBelt'), 'bad', 10);
		else if (e.type === 'engine-stop' && e.reason === 'fuel') this.hud.toast(t('toast.stall'), 'warn');
		else if (e.type === 'defect-found') this.hud.toast(t('toast.defect', { truck: e.truck, defect: tr(e.label) }), 'bad', 8);
		if (e.type === 'objective' && e.id === 'park' && !this.reported) this._finishShift();
	}

	_finishShift() {
		this.reported = true;
		let cert = null;
		try {
			const rec = this.recorder ? this.recorder.toJSON(this.sim.tick) : null;
			if (rec) {
				const record = { ...rec, outcome: outcome(this.sim), client: 'web' };
				let seed = null;
				try {
					seed = localStorage.getItem('fs-device-key');
				} catch {
					/* storage blocked */
				}
				const kp = keypair(seed || undefined);
				try {
					if (!seed) localStorage.setItem('fs-device-key', kp.seed);
				} catch {
					/* storage blocked */
				}
				cert = sign(record, kp, 'device');
			}
		} catch (err) {
			console.warn('signing failed', err);
		}
		this.lastCert = cert;
		this.paused = true;
		if (document.exitPointerLock) document.exitPointerLock();
		this.hud.showReport(this.sim.snapshot({ pallets: false }), cert);
		this._emit({ type: 'shift-complete', score: this.sim.safety.score, cert });
	}

	// ---- render -------------------------------------------------------------

	_render(dt) {
		const sim = this.sim;
		const snap = sim.snapshot({ pallets: false });
		const op = snap.operator;
		for (const t of snap.trucks) {
			let parts = this.trucks.get(t.id);
			if (!parts) parts = this._addTruckView(sim.trucks.get(t.id));
			poseForklift(parts, t, this.time);
			const m = snap.lpg.mounts[t.id];
			poseLpg(parts, m, m && snap.lpg.cylinders.find((c) => c.id === m.cylinderId));
		}
		// Pallets: only awake ones need new matrices.
		const awake = [];
		for (const p of sim.pallets.values()) if (!p.body.isSleeping()) awake.push(this._palletSnap(p));
		this.pallets.update(awake);
		this.warehouse.update(snap);

		// Operator avatar (hidden in first person views).
		const showAvatar = !(this.camMode === 'foot-fp' || this.camMode === 'cab');
		this.avatar.visible = showAvatar && op.state !== 'mounting' && op.state !== 'dismounting';
		if (op.state === 'seated') {
			const tr = sim.trucks.get(op.truck);
			const p = tr.toWorld({ x: -0.92, y: 0.62, z: 0 });
			this.avatar.position.set(p.x, p.y, p.z);
			this.avatar.rotation.set(0, tr.yaw, 0);
			posePerson(this.avatar, { seated: true });
		} else {
			this.avatar.position.set(op.position[0], op.position[1], op.position[2]);
			this.avatar.rotation.set(0, op.yaw, 0);
			posePerson(this.avatar, { walkPhase: op.walkPhase, speed: op.speed, carrying: !!op.carrying });
		}
		snap.pedestrians.forEach((p, i) => {
			const m = this.peds[i];
			m.position.set(p.position[0], 0, p.position[2]);
			m.rotation.set(0, p.yaw, 0);
			posePerson(m, { walkPhase: this.time * 1.7, speed: p.walking ? 1.1 : 0 });
		});
		this.peopleView.update(snap.people, dt);
		// Carried cylinder and cage contents.
		this.carried.visible = !!(op.carrying && op.carrying.kind === 'cylinder');
		if (this.carried.visible) {
			const fwd = { x: Math.cos(op.yaw), z: -Math.sin(op.yaw) };
			this.carried.position.set(op.position[0] + fwd.x * 0.45, op.position[1] + 0.85, op.position[2] + fwd.z * 0.45);
			this.carried.rotation.set(0, op.yaw, Math.PI / 2);
		}
		const cage = sim.layout.propaneCage;
		let k = 0;
		const place = (arr, y) => {
			arr.forEach((id, i) => {
				const cy = this.cageCyl[k++];
				if (!cy) return;
				cy.visible = !!id;
				cy.position.set(cage.x - cage.width / 2 + 0.35 + i * 0.5, y, cage.z);
				cy.rotation.set(0, i * 0.7, 0);
			});
		};
		place(snap.lpg.cage.full, 0.98);
		place(snap.lpg.cage.empty, 0.05);
		for (; k < this.cageCyl.length; k++) this.cageCyl[k].visible = false;

		if (this.touch) this.touch.setMode(this.paused || this.hud.menuOpen ? 'hidden' : op.state === 'seated' ? 'seated' : op.state === 'foot' ? 'foot' : 'hidden');
		this._camera(dt, snap);
		// Shadows follow the view.
		const focus = this.camera.position;
		this.sun.position.set(focus.x + 30, 60, focus.z + 20);
		this.sun.target.position.set(focus.x, 0, focus.z);
		// Work light on the operator's truck.
		const pt = snap.trucks.find((t) => t.id === sim.playerTruckId);
		const ptruck = sim.playerTruck;
		if (pt.lights) {
			const a = ptruck.toWorld({ x: -0.1, y: 2.0, z: 0 });
			const b = ptruck.toWorld({ x: 6, y: 0, z: 0 });
			this.workLight.position.set(a.x, a.y, a.z);
			this.workLight.target.position.set(b.x, b.y, b.z);
			this.workLight.intensity = 60;
		} else this.workLight.intensity = 0;

		// Audio from the operator's truck, attenuated by distance on foot.
		const ear = op.eye;
		const d = Math.hypot(pt.position[0] - ear[0], pt.position[2] - ear[2]);
		this.audio.update({ ...pt, controls: ptruck.controls }, dt, { listenerDist: op.state === 'seated' ? 0 : d });

		this.hud.update(
			{ ...snap, interactables: op.state === 'foot' ? sim.interactables().map((i) => ({ id: i.id, label: i.label })) : [] },
			{ truck: pt, seated: op.state === 'seated', onFoot: op.state === 'foot', camMode: this.camMode },
		);
		if (this.composer) this.composer.render(dt);
		else this.renderer.render(this.scene, this.camera);
	}

	_camera(dt, snap) {
		const cam = this.camera;
		const sim = this.sim;
		const op = snap.operator;
		const truck = op.truck ? sim.trucks.get(op.truck) : sim.playerTruck;
		const k = 1 - Math.exp(-dt * 6);
		const eye = op.eye;
		if (this.mode === 'preview' && this.paused) {
			// Slow orbit inside the building around the parked truck and the racking.
			const a = 2.3 + this.time * 0.04;
			cam.position.set(29 + Math.cos(a) * 7.5, 3.6, 15.5 + Math.sin(a) * 6.5);
			cam.lookAt(31, 1.1, 17.5);
			return;
		}
		if (op.state === 'mounting' || op.state === 'dismounting') {
			cam.position.set(eye[0], eye[1], eye[2]);
			const yaw = truck.yaw;
			cam.rotation.set(-0.1, yaw - Math.PI / 2, 0, 'YXZ');
			return;
		}
		switch (this.camMode) {
			case 'foot-fp': {
				cam.position.set(eye[0], eye[1], eye[2]);
				cam.rotation.set(op.pitch, op.yaw - Math.PI / 2, 0, 'YXZ');
				break;
			}
			case 'foot-tp': {
				const back = { x: -Math.cos(op.yaw), z: Math.sin(op.yaw) };
				const target = new THREE.Vector3(op.position[0] + back.x * 3.2, op.position[1] + 2.1 - op.pitch * 1.5, op.position[2] + back.z * 3.2);
				cam.position.lerp(target, k);
				cam.lookAt(op.position[0], op.position[1] + 1.4, op.position[2]);
				break;
			}
			case 'drone': {
				const target = new THREE.Vector3(op.position[0] - 6, 18, op.position[2] + 8);
				cam.position.lerp(target, k * 0.5);
				cam.lookAt(op.position[0], 0, op.position[2]);
				break;
			}
			case 'cab': {
				const look = this.lookBack ? Math.PI : this.headYaw;
				cam.position.set(eye[0], eye[1], eye[2]);
				cam.rotation.set(this.headPitch, truck.yaw - Math.PI / 2 + look, 0, 'YXZ');
				break;
			}
			case 'chase': {
				const behind = truck.toWorld({ x: -7.5, y: 3.8, z: 0 });
				cam.position.lerp(new THREE.Vector3(behind.x, behind.y, behind.z), k);
				const ahead = truck.toWorld({ x: 2.5, y: 1.2, z: 0 });
				cam.lookAt(ahead.x, ahead.y, ahead.z);
				break;
			}
			case 'fork': {
				const parts = this.trucks.get(truck.id);
				const p = new THREE.Vector3();
				parts.forkCam.getWorldPosition(p);
				cam.position.copy(p);
				const q = new THREE.Quaternion();
				parts.forkCam.getWorldQuaternion(q);
				cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)));
				cam.rotateX(-0.12);
				break;
			}
			case 'orbit': {
				const t = truck.body.translation();
				if (this.orbit) {
					this.orbit.target.set(t.x, t.y + 1.2, t.z);
					if (!this._orbitInit) {
						cam.position.set(t.x + 6, t.y + 4, t.z + 6);
						this._orbitInit = true;
					}
					this.orbit.update();
				}
				break;
			}
			default:
		}
	}

	/** Programmatic access for agents (WebMCP, three.ws, tests). */
	get state() {
		return this.sim ? this.sim.snapshot({ pallets: false }) : null;
	}

	/** Current UI language code (en, es, pt-BR, fr, de, zh-CN). */
	get lang() {
		return getLang();
	}

	dispose() {
		if (this._offLang) this._offLang();
		if (this.hud) this.hud.dispose();
		if (this.touch) this.touch.dispose();
		this.renderer.setAnimationLoop(null);
		removeEventListener('resize', this._resize);
		this.input.dispose();
		this.renderer.dispose();
		this.container.innerHTML = '';
	}
}
