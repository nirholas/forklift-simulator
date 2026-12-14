// DOM heads-up display: instrument cluster, interaction prompts, shift tasks,
// coaching messages, violations, menus. Plain DOM, no framework.
import { BINDINGS } from '../input.js';

const h = (tag, cls, html) => {
	const e = document.createElement(tag);
	if (cls) e.className = cls;
	if (html !== undefined) e.innerHTML = html;
	return e;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Hud {
	constructor(root, { onStart, onResume, onSetting, onCamera, embedded = false }) {
		this.root = root;
		this.units = 'imperial';
		this.el = h('div', 'fs-hud');
		root.appendChild(this.el);
		this.cb = { onStart, onResume, onSetting, onCamera };

		this.dash = h('div', 'fs-dash fs-hidden');
		this.dash.innerHTML = `
			<div class="fs-gauge fs-speed"><b data-k="speed">0</b><small data-k="speedUnit">mph</small></div>
			<div class="fs-dir"><span data-d="F">F</span><span data-d="N">N</span><span data-d="R">R</span></div>
			<div class="fs-bars">
				<label>RPM <i class="fs-bar"><em data-k="rpm"></em></i></label>
				<label>LPG <i class="fs-bar fs-fuel"><em data-k="fuel"></em></i></label>
				<label>STAB <i class="fs-bar fs-stab"><em data-k="stab"></em></i></label>
			</div>
			<div class="fs-readouts">
				<span>Forks <b data-k="fork">0</b></span>
				<span>Tilt <b data-k="tilt">0°</b></span>
				<span>Load <b data-k="load">0</b></span>
				<span>Hours <b data-k="hours">0</b></span>
			</div>
			<div class="fs-lamps">
				<span data-l="key" title="Key on">KEY</span>
				<span data-l="brake" title="Parking brake">(P)</span>
				<span data-l="belt" title="Seatbelt">BELT</span>
				<span data-l="lpg" title="Low fuel">LPG</span>
				<span data-l="relief" title="Hydraulic relief">HYD</span>
				<span data-l="lights" title="Lights">☀</span>
			</div>`;
		this.el.appendChild(this.dash);

		this.prompt = h('div', 'fs-prompt');
		this.el.appendChild(this.prompt);
		this.crosshair = h('div', 'fs-crosshair fs-hidden');
		this.el.appendChild(this.crosshair);

		this.tasks = h('div', 'fs-tasks');
		this.el.appendChild(this.tasks);
		this.checklist = h('div', 'fs-checklist fs-hidden');
		this.el.appendChild(this.checklist);

		this.top = h('div', 'fs-top');
		this.top.innerHTML = `<span class="fs-score">Score <b data-k="score">100</b></span><button class="fs-btn fs-cam" data-k="cam">Cab</button><button class="fs-btn fs-menu-btn">☰</button>`;
		this.el.appendChild(this.top);
		this.top.querySelector('.fs-menu-btn').onclick = () => this.showMenu('pause');
		this.top.querySelector('.fs-cam').onclick = () => this.cb.onCamera && this.cb.onCamera();

		this.toasts = h('div', 'fs-toasts');
		this.el.appendChild(this.toasts);

		this.menu = h('div', 'fs-menu');
		this.el.appendChild(this.menu);
		this.help = h('div', 'fs-help fs-hidden');
		this.el.appendChild(this.help);
		this._buildHelp();
		this.embedded = embedded;
		this.showMenu('start');
		this._k = (k) => this.el.querySelector(`[data-k="${k}"]`);
		this.lastTasksJson = '';
	}

	showMenu(kind) {
		this.menuKind = kind;
		const resume = kind === 'pause' ? '<button class="fs-btn fs-primary" data-a="resume">Resume</button>' : '';
		const start =
			kind === 'start'
				? `<button class="fs-btn fs-primary" data-a="shift">Start shift</button>
				   <button class="fs-btn" data-a="free">Free drive</button>`
				: `<button class="fs-btn" data-a="shift">Restart shift</button><button class="fs-btn" data-a="free">Free drive</button>`;
		this.menu.innerHTML = `
			<div class="fs-card">
				<h1>Forklift Simulator</h1>
				<p class="fs-sub">Realistic LPG counterbalance forklift, warehouse and dock. Walk, inspect, fuel, drive, lift, load trailers. Scored to OSHA 1910.178.</p>
				<div class="fs-row">${resume}${start}</div>
				<div class="fs-row">
					<button class="fs-btn" data-a="help">Controls</button>
					<label class="fs-opt"><input type="checkbox" data-s="steerAutoCenter" checked> Steering returns to centre</label>
					<label class="fs-opt"><select data-s="units"><option value="imperial">mph / lb / ft</option><option value="metric">km/h / kg / m</option></select></label>
					<label class="fs-opt"><select data-s="quality"><option value="high">High graphics</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>
				</div>
				<p class="fs-fine">Keyboard, mouse, gamepad or touch. Click the view to look around. Sound starts on first click.</p>
			</div>`;
		this.menu.classList.remove('fs-hidden');
		this.menu.querySelectorAll('[data-a]').forEach((b) => {
			b.onclick = () => {
				const a = b.dataset.a;
				if (a === 'help') return this.toggleHelp(true);
				this.menu.classList.add('fs-hidden');
				if (a === 'resume') this.cb.onResume && this.cb.onResume();
				else this.cb.onStart && this.cb.onStart(a);
			};
		});
		this.menu.querySelectorAll('[data-s]').forEach((inp) => {
			const fire = () => {
				const v = inp.type === 'checkbox' ? inp.checked : inp.value;
				if (inp.dataset.s === 'units') this.units = v;
				this.cb.onSetting && this.cb.onSetting(inp.dataset.s, v);
			};
			inp.onchange = fire;
			if (inp.dataset.s === 'units') inp.value = this.units;
		});
	}

	get menuOpen() {
		return !this.menu.classList.contains('fs-hidden');
	}

	hideMenu() {
		this.menu.classList.add('fs-hidden');
	}

	_buildHelp() {
		const table = (title, rows) => `<h3>${title}</h3><table>${rows.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table>`;
		this.help.innerHTML = `<div class="fs-card fs-wide">
			<button class="fs-btn fs-close">✕</button>
			<div class="fs-cols">
				<div>${table('In the seat', BINDINGS.seated)}</div>
				<div>${table('On foot', BINDINGS.foot)}${table('Anywhere', BINDINGS.common)}
				<h3>Gamepad</h3><p>RT accelerator · LT brake · LB inching · left stick steer · right stick lift/tilt · D-pad up/down F/R, left/right side shift · A use/climb · B parking brake · X horn · Y seatbelt · Start key (hold to crank) · Back camera</p>
				<h3>Real procedure</h3><p>Three points of contact to mount. Seatbelt before the key. Neutral to start. Release the parking brake, horn at every intersection, forks 4–6 in off the floor and tilted back when travelling. Park with forks flat, neutral, brake set, key off.</p></div>
			</div></div>`;
		this.help.querySelector('.fs-close').onclick = () => this.toggleHelp(false);
	}

	toggleHelp(on = this.help.classList.contains('fs-hidden')) {
		this.help.classList.toggle('fs-hidden', !on);
	}

	toast(text, kind = 'info', ttl = 4.5) {
		const t = h('div', `fs-toast fs-${kind}`, esc(text));
		this.toasts.prepend(t);
		setTimeout(() => t.classList.add('fs-fade'), ttl * 1000);
		setTimeout(() => t.remove(), ttl * 1000 + 600);
		while (this.toasts.children.length > 6) this.toasts.lastChild.remove();
	}

	setCamera(label) {
		this._k('cam').textContent = label;
	}

	/** Called every frame with the latest snapshot pieces. */
	update(snap, { truck, seated, onFoot, camMode }) {
		const imp = this.units === 'imperial';
		this.dash.classList.toggle('fs-hidden', !seated);
		this.crosshair.classList.toggle('fs-hidden', !(onFoot && camMode === 'foot-fp'));
		if (truck && seated) {
			const spd = Math.abs(truck.speed) * (imp ? 2.23694 : 3.6);
			this._k('speed').textContent = spd.toFixed(1);
			this._k('speedUnit').textContent = imp ? 'mph' : 'km/h';
			this._k('rpm').style.width = `${Math.min(100, (truck.rpm / 2600) * 100)}%`;
			this._k('fuel').style.width = `${Math.round(truck.fuel * 100)}%`;
			const st = truck.stability ? truck.stability.index : 1;
			const stEl = this._k('stab');
			stEl.style.width = `${Math.max(2, Math.round(Math.max(0, st) * 100))}%`;
			stEl.style.background = st < 0.25 ? '#ff3b30' : st < 0.5 ? '#ffb020' : '#34c759';
			this._k('fork').textContent = imp ? `${(truck.forkHeight / 0.0254).toFixed(0)} in` : `${truck.forkHeight.toFixed(2)} m`;
			this._k('tilt').textContent = `${truck.tiltDeg >= 0 ? '↶' : '↷'} ${Math.abs(truck.tiltDeg).toFixed(1)}°`;
			const kgTo = (kg) => (imp ? `${Math.round(kg / 0.4536).toLocaleString()} lb` : `${Math.round(kg).toLocaleString()} kg`);
			this._k('load').textContent = truck.loadKg > 0 ? `${kgTo(truck.loadKg)} / ${kgTo(truck.capacityKg)}` : '—';
			this._k('load').classList.toggle('fs-bad', truck.loadKg > truck.capacityKg);
			this._k('hours').textContent = truck.hourMeter.toFixed(1);
			this.dash.querySelectorAll('[data-d]').forEach((e) => e.classList.toggle('fs-on', e.dataset.d === truck.direction));
			const lamp = (k, on, warn = false) => {
				const e = this.dash.querySelector(`[data-l="${k}"]`);
				e.classList.toggle('fs-on', !!on);
				e.classList.toggle('fs-warn', !!warn);
			};
			lamp('key', truck.key !== 'off');
			lamp('brake', truck.parkingBrake, truck.parkingBrake);
			lamp('belt', !truck.seatbelt, !truck.seatbelt);
			lamp('lpg', truck.fuel < 0.12, truck.fuel < 0.12);
			lamp('relief', truck.relief, truck.relief);
			lamp('lights', truck.lights);
		}
		this._k('score').textContent = snap.safety.score;

		// Interaction prompt.
		const list = snap.interactables || [];
		let html = '';
		if (onFoot && list.length) {
			html = list
				.slice(0, 9)
				.map((it, i) => `<div class="fs-act${i === 0 ? ' fs-first' : ''}" data-i="${i}"><kbd>${i === 0 ? 'E' : i + 1}</kbd> ${esc(it.label)}</div>`)
				.join('');
		} else if (seated && truck && Math.abs(truck.speed) < 0.2) {
			const tips = [];
			if (!truck.seatbelt) tips.push('<kbd>B</kbd> Fasten seatbelt');
			if (truck.engine !== 'running') tips.push(truck.key === 'off' ? '<kbd>T</kbd> Key on' : '<kbd>T</kbd> hold to start (lever in N)');
			else if (truck.parkingBrake) tips.push('<kbd>P</kbd> Release parking brake');
			else if (truck.direction === 'N') tips.push('<kbd>F</kbd>/<kbd>R</kbd> Select direction');
			tips.push('<kbd>E</kbd> Climb down');
			html = tips.map((t) => `<div class="fs-act">${t}</div>`).join('');
		}
		if (this.prompt.innerHTML !== html) this.prompt.innerHTML = html;

		// Tasks (only re-render when they change).
		const tj = JSON.stringify(snap.tasks.objectives.map((o) => [o.done, o.progress]));
		if (tj !== this.lastTasksJson) {
			this.lastTasksJson = tj;
			const current = snap.tasks.objectives.find((o) => !o.done);
			this.tasks.innerHTML = `<h4>Shift</h4>${snap.tasks.objectives
				.map(
					(o) =>
						`<div class="fs-task${o.done ? ' fs-done' : ''}${o === current ? ' fs-cur' : ''}"><span>${o.done ? '✔' : '○'}</span> ${esc(o.title)}${o.progress ? ` <em>${esc(o.progress)}</em>` : ''}${o === current ? `<p>${esc(o.detail)}</p>` : ''}</div>`,
				)
				.join('')}`;
		}
		// Pre-shift checklist while the inspection objective is current.
		const insp = snap.tasks.objectives.find((o) => o.id === 'inspect');
		const showCheck = insp && !insp.done && (onFoot || seated);
		this.checklist.classList.toggle('fs-hidden', !showCheck);
		if (showCheck) {
			const cj = JSON.stringify([snap.tasks.inspected, snap.tasks.operational]);
			if (cj !== this.lastCheckJson) {
				this.lastCheckJson = cj;
				this.checklist.innerHTML = `<h4>Pre-shift checklist · FL-1</h4><div class="fs-cols2"><div><b>Visual (walk around)</b>${snap.tasks.inspectionPoints.map((p) => `<div class="${p.done ? 'fs-done' : ''}">${p.done ? '☑' : '☐'} ${esc(p.label)}</div>`).join('')}</div><div><b>Operational (from the seat)</b>${snap.tasks.operationalChecks.map((p) => `<div class="${p.done ? 'fs-done' : ''}">${p.done ? '☑' : '☐'} ${esc(p.label)}</div>`).join('')}</div></div>`;
			}
		}
	}

	toggleTasks() {
		this.tasks.classList.toggle('fs-collapsed');
	}

	showReport(snap, cert) {
		const v = snap.safety.violations;
		const rows = v.map((x) => `<tr><td>${x.t.toFixed(0)} s</td><td>${esc(x.label)}</td><td>−${x.points}</td><td>${esc(x.ref)}</td></tr>`).join('');
		this.menu.innerHTML = `<div class="fs-card fs-wide">
			<h1>Shift complete · Score ${snap.safety.score}</h1>
			<p class="fs-sub">${v.length ? `${v.length} observation(s) by the evaluator:` : 'Clean evaluation: no violations observed.'}</p>
			${v.length ? `<table class="fs-report"><tr><th>Time</th><th>Observation</th><th>Pts</th><th>Reference</th></tr>${rows}</table>` : ''}
			${cert ? `<p class="fs-fine">Run record signed with <b>ML-DSA-65</b> (FIPS 204 post-quantum signature). Record hash <code>${esc(cert.hash.slice(0, 16))}…</code>. <button class="fs-btn" data-a="dl">Download signed record</button></p>` : ''}
			<div class="fs-row"><button class="fs-btn fs-primary" data-a="shift">New shift</button><button class="fs-btn" data-a="free">Free drive</button></div>
		</div>`;
		this.menu.classList.remove('fs-hidden');
		this.menu.querySelectorAll('[data-a]').forEach((b) => {
			b.onclick = () => {
				if (b.dataset.a === 'dl' && cert) {
					const blob = new Blob([JSON.stringify(cert, null, 2)], { type: 'application/json' });
					const a = document.createElement('a');
					a.href = URL.createObjectURL(blob);
					a.download = `forklift-run-${cert.record.seed}-${cert.hash.slice(0, 8)}.json`;
					a.click();
					return;
				}
				this.menu.classList.add('fs-hidden');
				this.cb.onStart && this.cb.onStart(b.dataset.a);
			};
		});
	}
}
