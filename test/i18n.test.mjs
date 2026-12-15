import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, detectLang, normalizeLang, setLang, t, tAction, tObjective, tViolation, tr } from '../src/i18n/index.js';
import en from '../src/i18n/en.js';
import es from '../src/i18n/es.js';
import ptBR from '../src/i18n/pt-BR.js';
import fr from '../src/i18n/fr.js';
import de from '../src/i18n/de.js';
import zhCN from '../src/i18n/zh-CN.js';
import { RULES } from '../src/sim/safety.js';
import { INSPECTION_POINTS, OPERATIONAL_CHECKS } from '../src/sim/tasks.js';
import { DEFECTS } from '../src/sim/defects.js';
import { BINDINGS } from '../src/input.js';
import { newSim } from './helpers.mjs';

const DICTS = { es, 'pt-BR': ptBR, fr, de, 'zh-CN': zhCN };
const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('every locale only uses English keys and keeps the same placeholders', () => {
	assert.deepEqual(
		LANGS.map((l) => l.code),
		['en', 'es', 'pt-BR', 'fr', 'de', 'zh-CN'],
	);
	for (const [code, d] of Object.entries(DICTS)) {
		for (const [k, v] of Object.entries(d)) {
			assert.ok(k in en, `${code}: unknown key ${k}`);
			assert.deepEqual(holes(v), holes(en[k]), `${code}: placeholders differ in ${k}`);
			assert.ok(v.trim().length > 0, `${code}: empty ${k}`);
		}
		// Only unit labels may fall back to English.
		const missing = Object.keys(en).filter((k) => !(k in d) && !k.startsWith('menu.units'));
		assert.deepEqual(missing, [], `${code}: missing keys`);
	}
});

test('OSHA references stay untranslated', () => {
	for (const [code, d] of Object.entries(DICTS)) assert.ok(d['menu.sub'].includes('OSHA 1910.178'), code);
});

test('English dictionary matches the sim labels it translates (no drift)', () => {
	for (const [code, r] of Object.entries(RULES)) assert.equal(en[`viol.${code}`], r.label, code);
	for (const p of [...INSPECTION_POINTS, ...OPERATIONAL_CHECKS]) assert.equal(en[`check.${p.id}`], p.label, p.id);
	for (const [id, d] of Object.entries(DEFECTS)) assert.equal(en[`defect.${id}`], d.label, id);
	for (const rows of Object.values(BINDINGS)) for (const [, desc, id] of rows) assert.equal(en[`bind.${id}`], desc, id);
});

test('language detection: explicit, then saved, then browser, else English', () => {
	assert.equal(normalizeLang('es-MX'), 'es');
	assert.equal(normalizeLang('pt'), 'pt-BR');
	assert.equal(normalizeLang('pt-PT'), 'pt-BR');
	assert.equal(normalizeLang('zh-Hans-CN'), 'zh-CN');
	assert.equal(normalizeLang('DE'), 'de');
	assert.equal(normalizeLang('ja'), null);
	assert.equal(detectLang({ explicit: 'fr', stored: 'de', languages: ['es'] }), 'fr');
	assert.equal(detectLang({ explicit: 'xx', stored: 'de', languages: ['es'] }), 'de');
	assert.equal(detectLang({ languages: ['ja-JP', 'pt-BR'] }), 'pt-BR');
	assert.equal(detectLang({ languages: ['ja'] }), 'en');
	assert.equal(detectLang(), 'en');
});

test('t() fills placeholders and falls back to English, then to the key', () => {
	setLang('es');
	assert.equal(t('menu.startShift'), 'Iniciar turno');
	assert.equal(t('act.mount', { truck: 'FL-1' }), 'Subir a FL-1');
	assert.equal(t('menu.unitsMetric'), 'km/h / kg / m');
	assert.equal(t('no.such.key'), 'no.such.key');
	assert.equal(tr('Crack at the heel of the right fork'), 'Grieta en el talón de la horquilla derecha');
	assert.equal(tr('Some new sim text'), 'Some new sim text');
	assert.equal(tViolation({ code: 'SPEEDING', label: 'x' }), 'Superó el límite de velocidad señalizado');
	assert.equal(tViolation({ code: 'NEW_RULE', label: 'New rule' }), 'New rule');
	setLang('en');
	assert.equal(t('menu.startShift'), 'Start shift');
	assert.equal(tViolation({ code: 'SPEEDING', label: 'Exceeded the posted speed limit' }), 'Exceeded the posted speed limit');
});

test('interaction prompts and objectives from a real sim translate', async () => {
	const sim = await newSim();
	setLang('de');
	assert.equal(tAction({ id: 'mount:FL-1', label: 'Climb onto FL-1' }), 'Auf FL-1 aufsteigen');
	assert.equal(tAction({ id: 'inspect:forks', label: 'Inspect: Forks...' }), `Prüfen: ${de['check.forks']}`);
	assert.equal(tAction({ id: 'cage:take-full:2', label: 'Take a FULL cylinder' }), 'VOLLE Flasche nehmen');
	assert.equal(tAction({ id: 'dock:D2:door', label: 'Close dock door D2' }), 'Rampentor D2 schließen');
	assert.equal(tAction({ id: 'dock:D2:door', label: 'Open dock door D2' }), 'Rampentor D2 öffnen');
	assert.equal(tAction({ id: 'dock:D2:leveler', label: 'Stow dock leveler D2' }), 'Ladebrücke D2 einfahren');
	assert.equal(tAction({ id: 'unknown:thing', label: 'Raw label' }), 'Raw label');
	const objs = sim.snapshot({ pallets: false }).tasks.objectives;
	for (const o of objs) {
		const title = tObjective(o, 'title');
		assert.ok(title && !title.includes('{'), `${o.id}: ${title}`);
		assert.ok(!tObjective(o, 'detail').includes('{'), o.id);
	}
	const unload = objs.find((o) => o.id === 'unload');
	assert.ok(tObjective(unload, 'detail').includes(unload.vars.trailer));
	setLang('en');
	for (const o of objs) assert.equal(tObjective(o, 'title'), o.title);
	// English templates reproduce the sim text exactly, so vars are complete.
	for (const o of objs) assert.equal(t(`obj.${o.id}.title`, o.vars), o.title, o.id);
	for (const o of objs) assert.equal(t(`obj.${o.id}.detail`, o.vars), o.detail, o.id);
});
