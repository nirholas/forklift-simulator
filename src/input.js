// Keyboard, mouse, gamepad and touch -> continuous controls + discrete actions.
// Bindings follow real cab layout where a keyboard allows: right hand on the
// hydraulic levers (I/K lift, J/L tilt, U/O side shift), feet on W/S/Q.

// [keys, description, i18n id] -> the HUD shows t(`bind.${id}`) (src/i18n).
export const BINDINGS = Object.freeze({
	seated: [
		['W / ↑', 'Accelerator', 'accel'],
		['S / ↓ / Space', 'Service brake', 'brake'],
		['Q', 'Inching pedal (slow creep, full hydraulic speed)', 'inching'],
		['A / D or ← / →', 'Steer (rear wheels: the tail swings out)', 'steer'],
		['F / N / R', 'Direction lever: forward, neutral, reverse', 'direction'],
		['I / K', 'Lift / lower forks', 'lift'],
		['J / L', 'Tilt mast back / forward', 'tilt'],
		['U / O', 'Side shift left / right', 'sideShift'],
		['T', 'Key: off → on, hold to start, tap to stop', 'key'],
		['B', 'Seatbelt', 'seatbelt'],
		['P', 'Parking brake', 'parkingBrake'],
		['H', 'Horn', 'horn'],
		['G', 'Lights', 'lights'],
		['E', 'Climb down', 'climbDown'],
		['C / V', 'Camera / look behind (hold)', 'camera'],
	],
	foot: [
		['W A S D', 'Walk', 'walk'],
		['Shift', 'Run', 'run'],
		['Mouse', 'Look (click to capture)', 'look'],
		['E or 1–9', 'Use / choose action', 'use'],
		['C', 'Camera', 'cameraFoot'],
	],
	common: [
		['Tab', 'Shift tasks', 'tasks'],
		['Esc', 'Menu', 'menu'],
		['F1', 'Controls', 'controls'],
	],
});

export class Input {
	constructor(target) {
		this.target = target;
		this.keys = new Set();
		this.pressed = []; // discrete key presses this frame
		this.released = [];
		this.mouseDX = 0;
		this.mouseDY = 0;
		this.locked = false;
		this.touch = { steer: 0, accel: 0, brake: 0, lift: 0, moveX: 0, moveY: 0, lookX: 0, lookY: 0 };
		this.ramp = { accel: 0, brake: 0, inching: 0 };
		this.padPrev = [];
		this._onKey = (e) => this._key(e, true);
		this._onKeyUp = (e) => this._key(e, false);
		this._onMouse = (e) => {
			if (!this.locked) return;
			this.mouseDX += e.movementX || 0;
			this.mouseDY += e.movementY || 0;
		};
		this._onLock = () => {
			this.locked = document.pointerLockElement === target;
		};
		addEventListener('keydown', this._onKey);
		addEventListener('keyup', this._onKeyUp);
		addEventListener('mousemove', this._onMouse);
		document.addEventListener('pointerlockchange', this._onLock);
		addEventListener('blur', () => this.keys.clear());
	}

	dispose() {
		removeEventListener('keydown', this._onKey);
		removeEventListener('keyup', this._onKeyUp);
		removeEventListener('mousemove', this._onMouse);
		document.removeEventListener('pointerlockchange', this._onLock);
	}

	requestLock() {
		if (this.target.requestPointerLock && !this.locked) {
			try {
				const p = this.target.requestPointerLock();
				if (p && p.catch) p.catch(() => {});
			} catch {
				/* not allowed here (iframe without permission) */
			}
		}
	}

	_key(e, down) {
		const tag = (e.target && e.target.tagName) || '';
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
		const k = e.code;
		if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F1', 'PageUp', 'PageDown'].includes(k)) e.preventDefault();
		if (down) {
			if (!this.keys.has(k)) this.pressed.push(k);
			this.keys.add(k);
		} else {
			this.keys.delete(k);
			this.released.push(k);
		}
	}

	down(...codes) {
		return codes.some((c) => this.keys.has(c));
	}

	/** Read everything for this frame. */
	poll(dt) {
		const pad = this._pad();
		const kb = (a, b) => (this.down(...a) ? 1 : 0) - (this.down(...b) ? 1 : 0);
		const r = this.ramp;
		const accelKey = this.down('KeyW', 'ArrowUp');
		const brakeKey = this.down('KeyS', 'ArrowDown', 'Space');
		const inchKey = this.down('KeyQ');
		const toward = (v, on, up, down) => (on ? Math.min(1, v + dt * up) : Math.max(0, v - dt * down));
		r.accel = toward(r.accel, accelKey, this.down('ShiftLeft', 'ShiftRight') ? 4 : 1.6, 4);
		r.brake = toward(r.brake, brakeKey, 3, 6);
		r.inching = toward(r.inching, inchKey, 2.5, 5);
		const out = {
			accelerator: Math.max(r.accel, pad.rt, this.touch.accel),
			brake: Math.max(r.brake, pad.lt, this.touch.brake),
			inching: Math.max(r.inching, pad.lb ? 1 : 0),
			steerRate: kb(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']),
			steerAbs: Math.abs(pad.lx) > 0.08 ? -pad.lx : Math.abs(this.touch.steer) > 0.05 ? -this.touch.steer : null,
			lift: kb(['KeyI', 'PageUp'], ['KeyK', 'PageDown']) || (Math.abs(pad.ry) > 0.15 ? -pad.ry : 0) || this.touch.lift,
			tilt: kb(['KeyJ'], ['KeyL']) || (Math.abs(pad.rx) > 0.15 && !pad.lookMode ? -pad.rx : 0),
			sideShift: kb(['KeyO'], ['KeyU']) || (pad.dRight ? 1 : 0) - (pad.dLeft ? 1 : 0),
			horn: this.down('KeyH') || pad.x,
			lookBack: this.down('KeyV') || pad.r3,
			moveForward: kb(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) || (Math.abs(pad.ly) > 0.12 ? -pad.ly : 0) || this.touch.moveY,
			moveStrafe: kb(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) || (Math.abs(pad.lx) > 0.12 ? pad.lx : 0) || this.touch.moveX,
			run: this.down('ShiftLeft', 'ShiftRight') || pad.l3,
			lookDX: this.mouseDX + pad.lookX * dt * 900 + this.touch.lookX,
			lookDY: this.mouseDY + pad.lookY * dt * 600 + this.touch.lookY,
			pressed: [...this.pressed, ...pad.pressed],
			released: [...this.released, ...pad.released],
			padConnected: pad.connected,
		};
		this.mouseDX = this.mouseDY = 0;
		this.touch.lookX = this.touch.lookY = 0;
		this.pressed = [];
		this.released = [];
		return out;
	}

	_pad() {
		const none = { connected: false, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0, lookX: 0, lookY: 0, pressed: [], released: [] };
		const pads = navigator.getGamepads ? navigator.getGamepads() : [];
		const p = pads && [...pads].find((x) => x && x.connected);
		if (!p) return none;
		const b = (i) => (p.buttons[i] ? p.buttons[i].value || (p.buttons[i].pressed ? 1 : 0) : 0);
		const dz = (v) => (Math.abs(v) < 0.08 ? 0 : v);
		const map = ['PadA', 'PadB', 'PadX', 'PadY', 'PadLB', 'PadRB', 'PadLT', 'PadRT', 'PadBack', 'PadStart', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight'];
		const pressed = [];
		const released = [];
		map.forEach((name, i) => {
			const now = b(i) > 0.5;
			const prev = this.padPrev[i] || false;
			if (now && !prev) pressed.push(name);
			if (!now && prev) released.push(name);
			this.padPrev[i] = now;
		});
		const rx = dz(p.axes[2] || 0);
		const ry = dz(p.axes[3] || 0);
		return {
			connected: true,
			lt: b(6),
			rt: b(7),
			lb: b(4) > 0.5,
			x: b(2) > 0.5,
			r3: b(11) > 0.5,
			l3: b(10) > 0.5,
			dLeft: b(14) > 0.5,
			dRight: b(15) > 0.5,
			lx: dz(p.axes[0] || 0),
			ly: dz(p.axes[1] || 0),
			rx,
			ry,
			lookX: rx,
			lookY: ry,
			pressed,
			released,
		};
	}
}
