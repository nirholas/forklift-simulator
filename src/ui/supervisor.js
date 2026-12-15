// The shift supervisor: briefs the operator at the start of a shift and reacts
// on the radio to what happens (violations, near misses with people on foot,
// completed jobs, the end of the shift).
//
// Output only: the supervisor reads game events and never calls into the sim,
// so it cannot change a run or its replay.
//
// Providers (pluggable, each answers `say(event, context) -> Promise<string|null>`):
//   rules     default. Deterministic lines from the event, offline, no keys.
//   host      the embedding page answers with its own LLM over postMessage:
//             host -> game  { type: 'forklift:supervisor', enable: true }
//             game -> host  { type: 'forklift:supervisor-request', id, event, context, prompt }
//             host -> game  { type: 'forklift:supervisor-reply', id, text }
//   three.ws  a three.ws agent through its public LLM proxy
//             (POST https://three.ws/api/llm/anthropic?agent=<id>, no key: the agent's
//             owner pays and must list this site's origin in the agent's embed policy).
// Any provider that fails or is slow falls back to the rule line.

const SYSTEM_PROMPT =
	'You are the shift supervisor in a warehouse forklift simulator, talking to the operator on the radio. ' +
	'Answer in one or two short sentences, plain text, no markdown. Be direct and practical; cite OSHA 29 CFR 1910.178 only when the event gives the reference.';

const RULE_LINES = {
	SPEEDING: (e) => `Ease off: you hit ${e.kmh} km/h in a ${e.limit} km/h area. People walk these aisles.`,
	NO_HORN: () => 'Horn at every cross aisle and blind corner, every time. Slow down and sound it before you pull out.',
	PEDESTRIAN_PROXIMITY: (e, c) => `Too close to ${c.name(e.person) || 'a pedestrian'}. Stop, let them clear, and give people on foot the right of way.`,
	PERSON_UNDER_FORKS: (e, c) => `Forks down! ${c.name(e.person) || 'Someone'} is under your raised forks. Nobody stands or walks under them, loaded or empty.`,
	NO_SEATBELT_TRAVEL: () => 'Seatbelt on before you move. If she tips, the belt is what keeps you in the cage.',
	RAISED_LOAD_TRAVEL: () => 'Travel with the forks low, a few inches off the floor.',
	TURN_RAISED_LOAD: () => 'Do not turn with the load up high. Lower it first.',
	OVERLOAD: (e) => `That is over the data plate: ${e.loadKg} kg against ${e.capacityKg} kg at that height. Set it down.`,
	DROPPED_LOAD: () => 'Load on the floor. Stop, check nobody is hurt, then we clean it up.',
	COLLISION_RACK: () => 'You hit the racking. Stop and report it: damaged uprights can drop a whole bay.',
	COLLISION_TRUCK: () => 'Truck contact. Keep about three truck lengths behind the truck ahead.',
	TRAILER_NOT_RESTRAINED: () => 'Never enter a trailer before the restraint is engaged. Check the dock lights.',
	DISMOUNT_RUNNING: () => 'Do not walk away from a running truck. Key off, brake set, forks down.',
	NO_INSPECTION: () => 'Pre-shift inspection first, before the truck moves.',
};

const OPENERS = ['Supervisor here.', 'Radio check.', 'Morning, operator.'];

/** The deterministic line for an event, or null if the supervisor stays quiet. */
export function ruleLine(event, context = {}) {
	const name = (id) => (context.people || []).find((p) => p.id === id)?.name;
	const c = { ...context, name };
	switch (event.type) {
		case 'shift-start': {
			const people = context.people || [];
			const crew = people.length ? `${people.length} people on the floor today: ${people.map((p) => `${p.name} (${p.task})`).join(', ')}. ` : '';
			return `${OPENERS[(context.seed || 0) % OPENERS.length]} ${crew}PPE and the pre-shift inspection first. Horn at the cross aisles, yield to anyone on foot, and nobody under raised forks.`;
		}
		case 'violation': {
			const f = RULE_LINES[event.code];
			return f ? `${f(event, c)} (${event.ref})` : `${event.label}. That cost you ${event.points} points (${event.ref}).`;
		}
		case 'near-miss':
			return context.playerTruck && event.truck !== context.playerTruck
				? null
				: `Near miss with ${name(event.person) || event.name || 'a pedestrian'}: you were closing at ${event.kmh} km/h. Slow down where people walk.`;
		case 'objective':
			return `Good: ${event.title} done.`;
		case 'defect-found':
			return `Good catch on ${event.truck}. Do not run it: tag it out and take the spare.`;
		case 'tipover':
			return event.seatbelt ? 'Tip-over. Stay in the seat, you did it right. Do not move until I get there.' : 'Tip-over without the belt. Stay where you are, help is on the way.';
		case 'shift-complete':
			return event.score >= 90 ? `Shift done, score ${event.score}. Clean work.` : `Shift done, score ${event.score}. We will go over the write-ups before your next shift.`;
		default:
			return null;
	}
}

/** Events the supervisor listens to (sim events plus the game's own). */
export const SUPERVISOR_EVENTS = new Set(['shift-start', 'violation', 'near-miss', 'objective', 'defect-found', 'tipover', 'shift-complete']);

export const rulesProvider = { id: 'rules', say: async (event, context) => ruleLine(event, context) };

function promptFor(event, context) {
	const facts = { event, score: context.score, people: (context.people || []).map((p) => ({ name: p.name, task: p.task, state: p.state })) };
	return `Game event (JSON): ${JSON.stringify(facts)}\nA sensible line would be: "${ruleLine(event, context) || ''}"\nSay it your way.`;
}

/**
 * Ask the embedding page. `win` is the game window (for incoming replies),
 * `target` the parent window and `origin` its origin (never '*').
 */
export function hostProvider({ win = globalThis, target = globalThis.parent, origin, timeoutMs = 8000 } = {}) {
	let seq = 0;
	const pending = new Map();
	const onMessage = (ev) => {
		const m = ev.data;
		if (!m || m.type !== 'forklift:supervisor-reply' || ev.origin !== origin) return;
		const p = pending.get(m.id);
		if (!p) return;
		pending.delete(m.id);
		p(typeof m.text === 'string' ? m.text.slice(0, 400) : null);
	};
	win.addEventListener('message', onMessage);
	return {
		id: 'host',
		say(event, context) {
			const id = `sup-${++seq}`;
			return new Promise((resolve) => {
				const timer = setTimeout(() => {
					pending.delete(id);
					resolve(null);
				}, timeoutMs);
				pending.set(id, (text) => {
					clearTimeout(timer);
					resolve(text);
				});
				target.postMessage(
					{ type: 'forklift:supervisor-request', id, event, context: { score: context.score, people: context.people }, prompt: promptFor(event, context), system: SYSTEM_PROMPT },
					origin,
				);
			});
		},
		dispose: () => win.removeEventListener('message', onMessage),
	};
}

/** A three.ws agent through its public, keyless LLM proxy. */
export function threeWsProvider({ agentId, base = 'https://three.ws', fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
	if (!agentId || !/^[\w-]{1,80}$/.test(agentId)) throw new Error('three.ws supervisor needs an agentId');
	return {
		id: 'three.ws',
		async say(event, context) {
			const ctl = typeof AbortController === 'function' ? new AbortController() : null;
			const timer = ctl && setTimeout(() => ctl.abort(), timeoutMs);
			try {
				const r = await fetchImpl(`${base}/api/llm/anthropic?agent=${encodeURIComponent(agentId)}`, {
					method: 'POST',
					credentials: 'omit',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ system: SYSTEM_PROMPT, max_tokens: 120, stream: false, messages: [{ role: 'user', content: promptFor(event, context) }] }),
					signal: ctl ? ctl.signal : undefined,
				});
				if (!r.ok) return null;
				const j = await r.json();
				const text = Array.isArray(j.content)
					? j.content
							.filter((b) => b.type === 'text')
							.map((b) => b.text)
							.join(' ')
					: null;
				return text ? text.trim().slice(0, 400) : null;
			} finally {
				if (timer) clearTimeout(timer);
			}
		},
	};
}

/**
 * The supervisor: filters and paces events, asks the provider, falls back to
 * the rule line, and hands each line to `onSay(text, meta)`.
 */
export class Supervisor {
	constructor({ provider = rulesProvider, onSay, minGap = 6, now = () => Date.now() / 1000 } = {}) {
		this.provider = provider;
		this.onSay = onSay || (() => {});
		this.minGap = minGap; // seconds between remote calls; rule lines are never dropped for urgent events
		this.now = now;
		this.lastRemote = -1e9;
		this.log = [];
	}

	setProvider(p) {
		if (this.provider && this.provider.dispose) this.provider.dispose();
		this.provider = p || rulesProvider;
	}

	/** Feed one event; resolves to the line said (or null). */
	async observe(event, context = {}) {
		if (!event || !SUPERVISOR_EVENTS.has(event.type)) return null;
		const fallback = ruleLine(event, context);
		if (fallback === null) return null;
		let text = null;
		let source = 'rules';
		if (this.provider.id !== 'rules' && this.now() - this.lastRemote >= this.minGap) {
			this.lastRemote = this.now();
			try {
				text = await this.provider.say(event, context);
				if (text) source = this.provider.id;
			} catch {
				text = null;
			}
		}
		const line = text || fallback;
		this.log.push({ type: event.type, text: line, source });
		if (this.log.length > 50) this.log.shift();
		this.onSay(line, { source, event });
		return line;
	}
}

/** Pick a provider from mount options: 'rules' | 'host' | { provider: 'three.ws', agentId }. */
export function providerFromOptions(opt, { parentOrigin } = {}) {
	const gpc = typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true;
	if (opt && typeof opt === 'object' && opt.provider === 'three.ws' && !gpc) {
		try {
			return threeWsProvider({ agentId: opt.agentId, base: opt.base });
		} catch {
			return rulesProvider;
		}
	}
	if (opt === 'host' && parentOrigin) return hostProvider({ origin: parentOrigin });
	return rulesProvider;
}

/** A small radio panel in the corner of the game. Returns { say, el }. */
export function supervisorPanel(root) {
	const doc = root.ownerDocument;
	const el = doc.createElement('div');
	el.className = 'fs-supervisor';
	el.setAttribute('role', 'log');
	el.setAttribute('aria-live', 'polite');
	el.setAttribute('aria-label', 'Shift supervisor');
	root.appendChild(el);
	return {
		el,
		say(text, { source } = {}) {
			const line = doc.createElement('div');
			line.className = 'fs-sup-line';
			const who = doc.createElement('b');
			who.textContent = source === 'rules' || !source ? 'Supervisor: ' : `Supervisor (${source}): `;
			line.append(who, doc.createTextNode(text));
			el.prepend(line);
			while (el.children.length > 3) el.lastChild.remove();
			setTimeout(() => line.classList.add('fs-sup-old'), 9000);
		},
	};
}
