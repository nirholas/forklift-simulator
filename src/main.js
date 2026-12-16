import { mountForkliftSimulator } from './embed.js';
import { t } from './i18n/index.js';

const el = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const embedded = params.has('embed') || window.parent !== window;
document.body.classList.toggle('embedded', embedded);
const people = params.has('people') ? Number(params.get('people')) || 0 : undefined;
mountForkliftSimulator(el, {
	seed,
	embedded,
	lang: params.get('lang') || undefined,
	quality: params.get('quality') || undefined,
	fleet: Number(params.get('fleet')) || 0,
	people,
	avatars: params.get('avatars') !== 'off',
})
	.then((game) => {
		document.getElementById('loading')?.remove();
		if (params.get('mode') === 'free' || params.get('mode') === 'shift') game.newRun(params.get('mode'));
	})
	.catch((err) => {
		console.error(err);
		const l = document.getElementById('loading');
		if (l) l.textContent = t('app.webglError', { message: err.message });
	});
