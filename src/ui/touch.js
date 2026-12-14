// On-screen controls for phones and tablets.
//
// A virtual stick drives (seated: steer + accelerator/brake) or walks (on foot),
// dragging the rest of the screen looks around, and buttons press the same key
// codes as the keyboard, so touch goes through exactly the same input path.

const SEATED = [
	['KeyI', '▲', 'Lift'],
	['KeyK', '▼', 'Lower'],
	['KeyJ', '↶', 'Tilt back'],
	['KeyL', '↷', 'Tilt fwd'],
	['KeyF', 'F', 'Forward'],
	['KeyN', 'N', 'Neutral'],
	['KeyR', 'R', 'Reverse'],
	['KeyH', '📯', 'Horn'],
	['KeyB', '⛓', 'Seatbelt'],
	['KeyT', '🔑', 'Key (hold to start)'],
	['KeyP', 'P', 'Parking brake'],
	['KeyQ', '⏸', 'Inching'],
	['KeyE', '⤓', 'Climb down'],
	['KeyC', '🎥', 'Camera'],
];
const FOOT = [
	['KeyE', 'Use', 'Use / climb on'],
	['ShiftLeft', 'Run', 'Run (hold)'],
	['KeyC', '🎥', 'Camera'],
];

export function wantsTouch() {
	return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

export class TouchControls {
	constructor(root, input) {
		this.input = input;
		this.mode = null;
		this.el = document.createElement('div');
		this.el.className = 'fs-touch fs-hidden';
		this.el.innerHTML = `<div class="fs-look" aria-hidden="true"></div>
			<div class="fs-stick" role="slider" aria-label="Drive or walk"><div class="fs-knob"></div></div>
			<div class="fs-tbtns"></div>`;
		root.appendChild(this.el);
		this.stick = this.el.querySelector('.fs-stick');
		this.knob = this.el.querySelector('.fs-knob');
		this.btns = this.el.querySelector('.fs-tbtns');
		this._stick();
		this._look();
	}

	_press(code) {
		const i = this.input;
		if (!i.keys.has(code)) i.pressed.push(code);
		i.keys.add(code);
	}
	_release(code) {
		const i = this.input;
		i.keys.delete(code);
		i.released.push(code);
	}

	/** Tap a prompt row: row 0 is E, the rest are number keys. */
	tapAction(index) {
		const code = index === 0 ? 'KeyE' : `Digit${index + 1}`;
		this._press(code);
		setTimeout(() => this._release(code), 60);
	}

	_stick() {
		let id = null;
		const R = 55;
		const set = (x, y) => {
			const t = this.input.touch;
			t.steer = x;
			t.accel = Math.max(0, -y);
			t.brake = Math.max(0, y);
			t.moveX = x;
			t.moveY = -y;
			this.knob.style.transform = `translate(${x * R}px, ${y * R}px)`;
		};
		const move = (e) => {
			const r = this.stick.getBoundingClientRect();
			let x = (e.clientX - (r.left + r.width / 2)) / R;
			let y = (e.clientY - (r.top + r.height / 2)) / R;
			const m = Math.hypot(x, y);
			if (m > 1) {
				x /= m;
				y /= m;
			}
			set(x, y);
		};
		this.stick.addEventListener('pointerdown', (e) => {
			id = e.pointerId;
			this.stick.setPointerCapture(id);
			move(e);
		});
		this.stick.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
		const end = (e) => {
			if (e.pointerId !== id) return;
			id = null;
			set(0, 0);
		};
		this.stick.addEventListener('pointerup', end);
		this.stick.addEventListener('pointercancel', end);
	}

	_look() {
		const area = this.el.querySelector('.fs-look');
		let id = null;
		let last = null;
		area.addEventListener('pointerdown', (e) => {
			id = e.pointerId;
			last = [e.clientX, e.clientY];
			area.setPointerCapture(id);
		});
		area.addEventListener('pointermove', (e) => {
			if (e.pointerId !== id || !last) return;
			this.input.touch.lookX += (e.clientX - last[0]) * 1.6;
			this.input.touch.lookY += (e.clientY - last[1]) * 1.6;
			last = [e.clientX, e.clientY];
		});
		const end = (e) => {
			if (e.pointerId === id) {
				id = null;
				last = null;
			}
		};
		area.addEventListener('pointerup', end);
		area.addEventListener('pointercancel', end);
	}

	setMode(mode) {
		if (mode === this.mode) return;
		this.mode = mode;
		this.el.classList.toggle('fs-hidden', mode === 'hidden');
		const set = mode === 'seated' ? SEATED : mode === 'foot' ? FOOT : [];
		this.btns.innerHTML = '';
		for (const [code, glyph, label] of set) {
			const b = document.createElement('button');
			b.className = 'fs-tbtn';
			b.type = 'button';
			b.textContent = glyph;
			b.title = label;
			b.setAttribute('aria-label', label);
			b.addEventListener('pointerdown', (e) => {
				e.preventDefault();
				b.setPointerCapture(e.pointerId);
				this._press(code);
			});
			const up = () => this._release(code);
			b.addEventListener('pointerup', up);
			b.addEventListener('pointercancel', up);
			this.btns.appendChild(b);
		}
		// Releasing the stick between modes avoids a stuck pedal.
		Object.assign(this.input.touch, { steer: 0, accel: 0, brake: 0, moveX: 0, moveY: 0 });
	}
}
