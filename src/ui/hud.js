// DOM heads-up display: instrument cluster, interaction prompts, shift tasks,
// coaching messages, violations, menus. Plain DOM, no framework.
import { BINDINGS } from '../input.js';
import { LANGS, getLang, hasKey, onLangChange, setLang, t, tAction, tObjective, tViolation } from '../i18n/index.js';

const h = (tag, cls, html) => {
	const e = document.createElement(tag);
	if (cls) e.className = cls;
	if (html !== undefined) e.innerHTML = html;
	return e;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class Hud {
	constructor(root, { onStart, onResume, onSetting, onCamera, embedded = false, quality = 'medium' }) {
		this.root = root;
		this.units = 'imperial';
		this.settings = { units: 'imperial', quality, steerAutoCenter: true };
		this.el = h('div', 'fs-hud');
		root.appendChild(this.el);
		this.cb = { onStart, onResume, onSetting, onCamera };

		this.dash = h('div', 'fs-dash fs-hidden');
		this.el.appendChild(this.dash);

		this.prompt = h('div', 'fs-prompt');
		this.el.appendChild(this.prompt);
		this.crosshair = h('div', 'fs-crosshair fs-hidden');
		this.el.appendChild(this.crosshair);

		this.tasks = h('div', 'fs-tasks');
		this.el.appendChild(this.tasks);
		this.checklist = h('div', 'fs-checklist fs-hidden');
		this.el.appendChild(this.checklist);
		this.axles = h('div', 'fs-axles fs-hidden');
		this.axles.setAttribute('role', 'status');
		this.el.appendChild(this.axles);

		this.top = h('div', 'fs-top');
		this.el.appendChild(this.top);

		this.toasts = h('div', 'fs-toasts');
		this.el.appendChild(this.toasts);

		this.menu = h('div', 'fs-menu');
		this.el.appendChild(this.menu);
		this.help = h('div', 'fs-help fs-hidden');
		this.el.appendChild(this.help);
		this.embedded = embedded;
		this.camLabel = t('cam.cab');
		this._k = (k) => this.el.querySelector(`[data-k="${k}"]`);
		this._renderStatic();
		this.showMenu('start');
		// Re-render everything translatable when the language changes.
		this._offLang = onLangChange(() => {
			this._renderStatic();
			if (this.menuKind === 'report' && this.lastReport) this.showReport(...this.lastReport);
			else if (this.menuKind) this.showMenu(this.menuKind, { keepHidden: true });
		});
	}

	dispose() {
		if (this._offLang) this._offLang();
	}

	/** Dashboard, top bar and help card: rebuilt on language change; update() refreshes values every frame. */
	_renderStatic() {
		this.dash.innerHTML = `
			<div class="fs-gauge fs-speed"><b data-k="speed">0</b><small data-k="speedUnit">mph</small></div>
			<div class="fs-dir"><span data-d="F">F</span><span data-d="N">N</span><span data-d="R">R</span></div>
			<div class="fs-bars">
				<label>${t('dash.rpm')} <i class="fs-bar"><em data-k="rpm"></em></i></label>
				<label>${t('dash.lpg')} <i class="fs-bar fs-fuel"><em data-k="fuel"></em></i></label>
				<label>${t('dash.stab')} <i class="fs-bar fs-stab"><em data-k="stab"></em></i></label>
			</div>
			<div class="fs-readouts">
				<span>${t('dash.forks')} <b data-k="fork">0</b></span>
				<span>${t('dash.tilt')} <b data-k="tilt">0°</b></span>
				<span>${t('dash.load')} <b data-k="load">0</b></span>
				<span>${t('dash.hours')} <b data-k="hours">0</b></span>
			</div>
			<div class="fs-lamps">
				<span data-l="key" title="${t('lamp.keyTitle')}">${t('lamp.key')}</span>
				<span data-l="brake" title="${t('lamp.brakeTitle')}">(P)</span>
				<span data-l="belt" title="${t('lamp.beltTitle')}">${t('lamp.belt')}</span>
				<span data-l="lpg" title="${t('lamp.lpgTitle')}">${t('lamp.lpg')}</span>
				<span data-l="relief" title="${t('lamp.hydTitle')}">${t('lamp.hyd')}</span>
				<span data-l="lights" title="${t('lamp.lightsTitle')}">☀</span>
			</div>`;
		this.top.innerHTML = `<span class="fs-score">${esc(t('top.score'))} <b data-k="score">100</b></span><button class="fs-btn fs-cam" data-k="cam">${esc(this.camLabel)}</button><button class="fs-btn fs-menu-btn" aria-label="${esc(t('menu.open'))}" title="${esc(t('menu.open'))}">☰</button>`;
		this.top.querySelector('.fs-menu-btn').onclick = () => this.showMenu('pause');
		this.top.querySelector('.fs-cam').onclick = () => this.cb.onCamera && this.cb.onCamera();
		this._buildHelp();
		this.lastTasksJson = '';
		this.lastCheckJson = '';
		this.lastAxlesHtml = '';
	}

	showMenu(kind, { keepHidden = false } = {}) {
		const wasHidden = this.menu.classList.contains('fs-hidden');
		this.menuKind = kind;
		const resume = kind === 'pause' ? `<button class="fs-btn fs-primary" data-a="resume">${esc(t('menu.resume'))}</button>` : '';
		const start =
			kind === 'start'
				? `<button class="fs-btn fs-primary" data-a="shift">${esc(t('menu.startShift'))}</button>
				   <button class="fs-btn" data-a="free">${esc(t('menu.freeDrive'))}</button>`
				: `<button class="fs-btn" data-a="shift">${esc(t('menu.restartShift'))}</button><button class="fs-btn" data-a="free">${esc(t('menu.freeDrive'))}</button>`;
		const lang = getLang();
		const langOpts = LANGS.map((l) => `<option value="${l.code}"${l.code === lang ? ' selected' : ''} lang="${l.code}">${esc(l.name)}</option>`).join('');
		const opt = (v, key) => `<option value="${v}"${this.settings[v === 'imperial' || v === 'metric' ? 'units' : 'quality'] === v ? ' selected' : ''}>${esc(t(key))}</option>`;
		this.menu.innerHTML = `
			<div class="fs-card">
				<h1>${esc(t('app.title'))}</h1>
				<p class="fs-sub">${esc(t('menu.sub'))}</p>
				<div class="fs-row">${resume}${start}</div>
				<div class="fs-row">
					<button class="fs-btn" data-a="help">${esc(t('menu.controls'))}</button>
					<label class="fs-opt"><input type="checkbox" data-s="steerAutoCenter"${this.settings.steerAutoCenter ? ' checked' : ''}> ${esc(t('menu.steerCentre'))}</label>
					<label class="fs-opt"><select data-s="units">${opt('imperial', 'menu.unitsImperial')}${opt('metric', 'menu.unitsMetric')}</select></label>
					<label class="fs-opt"><select data-s="quality">${opt('high', 'menu.qualityHigh')}${opt('medium', 'menu.qualityMedium')}${opt('low', 'menu.qualityLow')}</select></label>
					<label class="fs-opt"><span aria-hidden="true">🌐</span> <select data-s="lang" aria-label="${esc(t('menu.language'))}" title="${esc(t('menu.language'))}">${langOpts}</select></label>
				</div>
				<p class="fs-fine">${esc(t('menu.fine'))}</p>
			</div>`;
		this.menu.classList.toggle('fs-hidden', keepHidden && wasHidden);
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
				const k = inp.dataset.s;
				const v = inp.type === 'checkbox' ? inp.checked : inp.value;
				if (k === 'lang') return setLang(v, { save: true }); // re-renders via onLangChange
				this.settings[k] = v;
				if (k === 'units') this.units = v;
				this.cb.onSetting && this.cb.onSetting(k, v);
			};
			inp.onchange = fire;
		});
	}

	get menuOpen() {
		return !this.menu.classList.contains('fs-hidden');
	}

	hideMenu() {
		this.menu.classList.add('fs-hidden');
	}

	_buildHelp() {
		const row = ([k, v, id]) => `<tr><td><kbd>${esc(hasKey(`keys.${id}`) ? t(`keys.${id}`) : k)}</kbd></td><td>${esc(id ? t(`bind.${id}`) : v)}</td></tr>`;
		const table = (title, rows) => `<h3>${esc(title)}</h3><table>${rows.map(row).join('')}</table>`;
		this.help.innerHTML = `<div class="fs-card fs-wide">
			<button class="fs-btn fs-close" aria-label="${esc(t('help.close'))}">✕</button>
			<div class="fs-cols">
				<div>${table(t('help.seated'), BINDINGS.seated)}</div>
				<div>${table(t('help.foot'), BINDINGS.foot)}${table(t('help.common'), BINDINGS.common)}
				<h3>${esc(t('help.gamepad'))}</h3><p>${esc(t('help.gamepadText'))}</p>
				<h3>${esc(t('help.procedure'))}</h3><p>${esc(t('help.procedureText'))}</p></div>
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
		this.camLabel = label;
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
				.map((it, i) => `<div class="fs-act${i === 0 ? ' fs-first' : ''}" data-i="${i}"><kbd>${i === 0 ? 'E' : i + 1}</kbd> ${esc(tAction(it))}</div>`)
				.join('');
		} else if (seated && truck && Math.abs(truck.speed) < 0.2) {
			const tips = [];
			if (!truck.seatbelt) tips.push(`<kbd>B</kbd> ${esc(t('prompt.seatbelt'))}`);
			if (truck.engine !== 'running') tips.push(`<kbd>T</kbd> ${esc(t(truck.key === 'off' ? 'prompt.keyOn' : 'prompt.crank'))}`);
			else if (truck.parkingBrake) tips.push(`<kbd>P</kbd> ${esc(t('prompt.releaseBrake'))}`);
			else if (truck.direction === 'N') tips.push(`<kbd>F</kbd>/<kbd>R</kbd> ${esc(t('prompt.direction'))}`);
			tips.push(`<kbd>E</kbd> ${esc(t('prompt.climbDown'))}`);
			html = tips.map((t) => `<div class="fs-act">${t}</div>`).join('');
		}
		if (this.prompt.innerHTML !== html) this.prompt.innerHTML = html;

		// Tasks (only re-render when they change).
		const tj = JSON.stringify(snap.tasks.objectives.map((o) => [o.done, o.progress]));
		if (tj !== this.lastTasksJson) {
			this.lastTasksJson = tj;
			const current = snap.tasks.objectives.find((o) => !o.done);
			this.tasks.innerHTML = `<h4>${esc(t('tasks.header'))}</h4>${snap.tasks.objectives
				.map(
					(o) =>
						`<div class="fs-task${o.done ? ' fs-done' : ''}${o === current ? ' fs-cur' : ''}"><span>${o.done ? '✔' : '○'}</span> ${esc(tObjective(o, 'title'))}${o.progress ? ` <em>${esc(o.progress)}</em>` : ''}${o === current ? `<p>${esc(tObjective(o, 'detail'))}</p>` : ''}</div>`,
				)
				.join('')}`;
		}
		this._updateAxles(snap, truck, seated);
		// Pre-shift checklist while the inspection objective is current.
		const insp = snap.tasks.objectives.find((o) => o.id === 'inspect');
		const showCheck = insp && !insp.done && (onFoot || seated);
		this.checklist.classList.toggle('fs-hidden', !showCheck);
		if (showCheck) {
			const cj = JSON.stringify([snap.tasks.inspected, snap.tasks.operational]);
			if (cj !== this.lastCheckJson) {
				this.lastCheckJson = cj;
				const item = (p) => `<div class="${p.done ? 'fs-done' : ''}">${p.done ? '☑' : '☐'} ${esc(hasKey(`check.${p.id}`) ? t(`check.${p.id}`) : p.label)}</div>`;
				this.checklist.innerHTML = `<h4>${esc(t('checklist.header', { truck: 'FL-1' }))}</h4><div class="fs-cols2"><div><b>${esc(t('checklist.visual'))}</b>${snap.tasks.inspectionPoints.map(item).join('')}</div><div><b>${esc(t('checklist.operational'))}</b>${snap.tasks.operationalChecks.map(item).join('')}</div></div>`;
			}
		}
	}

	/** Trailer the seated player is working: inside it, or on the dock in front of its open door. */
	_workTrailer(snap, truck) {
		const p = truck.position;
		for (const tr of snap.trailers || []) {
			if (!tr.axles || tr.x === undefined) continue;
			const dock = (snap.docks || []).find((d) => d.id === tr.dock);
			if (!dock || !dock.doorOpen) continue;
			if (Math.abs(p[0] - tr.x) < 2.2 && p[2] >= tr.frontZ && p[2] <= tr.rearZ + 7) return tr;
		}
		return null;
	}

	/** Estimated axle loads and the next-pallet hint while loading or unloading a trailer. */
	_updateAxles(snap, truck, seated) {
		const tr = seated && truck && truck.position ? this._workTrailer(snap, truck) : null;
		this.axles.classList.toggle('fs-hidden', !tr);
		if (!tr) return;
		const a = tr.axles;
		const imp = this.units === 'imperial';
		const w = (kg) => (imp ? `${Math.round(kg / 0.45359237).toLocaleString()} lb` : `${Math.round(kg).toLocaleString()} kg`);
		const side = (s) => t(s === 'left' ? 'axles.left' : 'axles.right').toLowerCase();
		const bar = (kg, limit) =>
			`<i class="fs-bar"><em style="width:${Math.max(2, Math.min(100, Math.round((kg / limit) * 100)))}%;background:${kg > limit ? '#ff3b30' : kg > limit * 0.9 ? '#ffb020' : '#34c759'}"></em></i>`;
		let hint;
		let bad = false;
		if (a.warnings.includes('tandem-over') || a.warnings.includes('kingpin-over')) {
			hint = t('axles.over');
			bad = true;
		} else if (a.warnings.includes('gap')) {
			hint = t('axles.gap', { row: a.gaps[0].row, side: side(a.gaps[0].side) });
			bad = true;
		} else if (!a.next) hint = t('axles.full');
		else {
			hint = t('axles.next', { row: a.next.row, side: side(a.next.side) });
			if (a.warnings.includes('left-heavy') || a.warnings.includes('right-heavy')) {
				hint = `${t(a.warnings.includes('left-heavy') ? 'axles.leftHeavy' : 'axles.rightHeavy')} ${hint}`;
				bad = true;
			}
		}
		const html = `<h4>${esc(t('axles.title', { trailer: tr.id }))}</h4>
			<div class="fs-axrow"><span>${esc(t('axles.kingpin'))}</span>${bar(a.kingpinKg, a.limitsKg.kingpin)}<b>${w(a.kingpinKg)}</b></div>
			<div class="fs-axrow"><span>${esc(t('axles.tandem'))}</span>${bar(a.tandemKg, a.limitsKg.tandem)}<b>${w(a.tandemKg)}</b></div>
			<div class="fs-axsub">${esc(t('axles.cargo', { n: a.pallets, weight: w(a.cargoKg) }))}${a.pallets ? ` · ${esc(t('axles.split', { front: a.cargoFrontPct, rear: 100 - a.cargoFrontPct }))} · ${esc(t('axles.left'))} ${w(a.leftKg)} / ${esc(t('axles.right'))} ${w(a.rightKg)}` : ''}</div>
			<div class="fs-axhint${bad ? ' fs-bad' : ''}">${esc(hint)}</div>`;
		if (html !== this.lastAxlesHtml) {
			this.lastAxlesHtml = html;
			this.axles.innerHTML = html;
		}
	}

	toggleTasks() {
		this.tasks.classList.toggle('fs-collapsed');
	}

	showReport(snap, cert) {
		this.menuKind = 'report';
		this.lastReport = [snap, cert];
		const v = snap.safety.violations;
		const rows = v.map((x) => `<tr><td>${x.t.toFixed(0)} s</td><td>${esc(tViolation(x))}</td><td>−${x.points}</td><td>${esc(x.ref)}</td></tr>`).join('');
		// Placeholders without vars stay literal, so the escaped text can take markup.
		const signed = cert
			? esc(t('report.signed'))
					.replace('{alg}', '<b>ML-DSA-65</b>')
					.replace('{hash}', `<code>${esc(cert.hash.slice(0, 16))}…</code>`)
			: '';
		this.menu.innerHTML = `<div class="fs-card fs-wide">
			<h1>${esc(t('report.title', { score: snap.safety.score }))}</h1>
			<p class="fs-sub">${esc(v.length ? t('report.observations', { n: v.length }) : t('report.clean'))}</p>
			${v.length ? `<table class="fs-report"><tr><th>${esc(t('report.time'))}</th><th>${esc(t('report.observation'))}</th><th>${esc(t('report.points'))}</th><th>${esc(t('report.reference'))}</th></tr>${rows}</table>` : ''}
			${cert ? `<p class="fs-fine">${signed} <button class="fs-btn" data-a="dl">${esc(t('report.download'))}</button></p>` : ''}
			<div class="fs-row"><button class="fs-btn fs-primary" data-a="shift">${esc(t('report.newShift'))}</button><button class="fs-btn" data-a="free">${esc(t('menu.freeDrive'))}</button></div>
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
