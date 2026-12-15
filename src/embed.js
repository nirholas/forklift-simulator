// Embeddable entry: mount the full game into any element.
//
//   import { mountForkliftSimulator, HOSTED_ASSETS } from '@nirholas/forklift-simulator';
//   const game = await mountForkliftSimulator(document.getElementById('app'), { seed: 7, assetBase: HOSTED_ASSETS });
//
// Options: seed, quality ('low' | 'medium' | 'high'), fleet (0-6 autonomous trucks),
// embedded, lang ('en' | 'es' | 'pt-BR' | 'fr' | 'de' | 'zh-CN'; default: saved choice, then the
// browser language), agentApi (false to skip WebMCP / window API), allowedOrigins (postMessage
// callers allowed to drive the game; default '*'), assetBase (where public/ is
// served; HOSTED_ASSETS uses the public copy, missing assets fall back to procedural),
// people (warehouse workers in shift mode, 0-8, default 4), avatars (false keeps the
// workers procedural instead of fetching three.ws avatars), avatarBase (three.ws origin).
//
// Host pages such as three.ws (/play/forklift) mount the game through this entry.
import './style.css';
import { Game } from './game.js';
import { exposeAgentApi } from './agent/webmcp.js';

export async function mountForkliftSimulator(el, opts = {}) {
	const game = new Game(el, opts);
	await game.start();
	if (opts.agentApi !== false) exposeAgentApi(game, { allowedOrigins: opts.allowedOrigins });
	return game;
}

export { Game };
export { HOSTED_ASSETS } from './render/assets.js';
export * as sim from './sim/index.js';
export { t, setLang, getLang, LANGS } from './i18n/index.js';
