// Tiny i18n for the player-facing UI. No dependencies.
//
//   import { t, setLang } from './i18n/index.js';
//   t('menu.startShift');                    // "Start shift" / "Iniciar turno" / ...
//   t('act.mount', { truck: 'FL-1' });       // "{truck}" placeholders are filled from vars
//
// Language order: explicit choice (?lang= or the embed `lang` option), then the
// saved choice, then navigator.languages, else English. Missing keys fall back
// to English, then to the key itself. OSHA / NFPA / ANSI references are never
// translated. The simulation (src/sim) stays English and deterministic; the UI
// translates what it shows (see tr() for English strings that come from the sim).
import en from './en.js';
import es from './es.js';
import ptBR from './pt-BR.js';
import fr from './fr.js';
import de from './de.js';
import zhCN from './zh-CN.js';

export const LANGS = Object.freeze([
	{ code: 'en', name: 'English' },
	{ code: 'es', name: 'Español' },
	{ code: 'pt-BR', name: 'Português (Brasil)' },
	{ code: 'fr', name: 'Français' },
	{ code: 'de', name: 'Deutsch' },
	{ code: 'zh-CN', name: '简体中文' },
]);

const DICTS = { en, es, 'pt-BR': ptBR, fr, de, 'zh-CN': zhCN };
const STORAGE_KEY = 'forklift-simulator:lang';

let current = 'en';
const listeners = new Set();

/** Map any BCP 47 tag ("es-MX", "pt", "zh-Hans-CN", "DE") to a supported code, or null. */
export function normalizeLang(tag) {
	if (!tag || typeof tag !== 'string') return null;
	const low = tag.trim().toLowerCase().replace('_', '-');
	if (!low) return null;
	for (const { code } of LANGS) if (code.toLowerCase() === low) return code;
	const base = low.split('-')[0];
	if (base === 'pt') return 'pt-BR';
	if (base === 'zh') return 'zh-CN';
	for (const { code } of LANGS) if (code === base) return code;
	return null;
}

/** Pure language choice, so it can be unit tested. */
export function detectLang({ explicit, stored, languages } = {}) {
	return normalizeLang(explicit) || normalizeLang(stored) || (languages || []).map(normalizeLang).find(Boolean) || 'en';
}

function readStored() {
	try {
		return globalThis.localStorage ? globalThis.localStorage.getItem(STORAGE_KEY) : null;
	} catch {
		return null; // storage blocked (sandboxed iframe, privacy mode)
	}
}

/** Pick the language at startup. `explicit` is ?lang= or the embed `lang` option. */
export function initLang(explicit) {
	const nav = globalThis.navigator;
	const languages = nav ? (nav.languages && nav.languages.length ? nav.languages : [nav.language]) : [];
	return setLang(detectLang({ explicit, stored: readStored(), languages }));
}

export function getLang() {
	return current;
}

/** Switch language; `save` remembers the player's choice. Returns the code in use. */
export function setLang(code, { save = false } = {}) {
	const next = normalizeLang(code) || 'en';
	if (save) {
		try {
			globalThis.localStorage && globalThis.localStorage.setItem(STORAGE_KEY, next);
		} catch {
			/* not persisted */
		}
	}
	if (next === current) return current;
	current = next;
	for (const fn of listeners) fn(current);
	return current;
}

/** Subscribe to language changes; returns an unsubscribe function. */
export function onLangChange(fn) {
	listeners.add(fn);
	return () => listeners.delete(fn);
}

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m)) : s);

/** Translate a key. Falls back to English, then to the key. */
export function t(key, vars) {
	const d = DICTS[current];
	const s = (d && d[key]) ?? en[key] ?? key;
	return fill(s, vars);
}

/** True when the key exists (in English, the reference language). */
export function hasKey(key) {
	return Object.prototype.hasOwnProperty.call(en, key);
}

let reverse = null;
/**
 * Translate an English string that came from the simulation (defect labels,
 * violation labels, checklist items). Unknown text is returned unchanged.
 */
export function tr(english) {
	if (english === undefined || english === null) return '';
	if (current === 'en') return String(english);
	if (!reverse) {
		reverse = new Map();
		for (const [k, v] of Object.entries(en)) if (!v.includes('{') && !reverse.has(v)) reverse.set(v, k);
	}
	const key = reverse.get(String(english));
	return key ? t(key) : String(english);
}

// Interaction prompts come from the sim as { id, label }. The id says what the
// action is; the label carries state (open/close), so both are used.
const ACTIONS = [
	[/^mount:(.+)$/, (m) => t('act.mount', { truck: m[1] })],
	[/^tagout:(.+)$/, (m) => t('act.tagout', { truck: m[1] })],
	[/^inspect:(.+)$/, (m, label) => (hasKey(`check.${m[1]}`) ? t('act.inspect', { item: t(`check.${m[1]}`) }) : label)],
	[/^(lpg|ppe):([\w-]+)$/, (m, label) => (hasKey(`act.${m[1]}.${m[2]}`) ? t(`act.${m[1]}.${m[2]}`) : label)],
	[/^cage:([\w-]+):\d+$/, (m, label) => (hasKey(`act.cage.${m[1]}`) ? t(`act.cage.${m[1]}`) : label)],
	[
		/^dock:(.+):(door|restraint|leveler)$/,
		(m, label) => {
			const on = { door: /^Close/, restraint: /^Release/, leveler: /^Stow/ }[m[2]].test(label);
			return t(`act.dock.${m[2]}.${on ? 'off' : 'on'}`, { dock: m[1] });
		},
	],
];

/** Translate an interaction prompt from sim.interactables(). */
export function tAction({ id, label }) {
	if (current === 'en' || !id) return label;
	for (const [re, fn] of ACTIONS) {
		const m = re.exec(id);
		if (m) return fn(m, label);
	}
	return label;
}

/** Objective title / detail from tasks.snapshot(); vars carry dock and trailer ids. */
export function tObjective(o, field) {
	const key = `obj.${o.id}.${field}`;
	if (current === 'en' || !hasKey(key)) return o[field];
	const vars = { ...(o.vars || {}) };
	if (vars.defect) vars.defect = tr(vars.defect);
	return t(key, vars);
}

/** Violation label by rule code, falling back to the sim's English label. */
export function tViolation(v) {
	const key = `viol.${v.code}`;
	return current !== 'en' && v.code && hasKey(key) ? t(key) : v.label;
}
