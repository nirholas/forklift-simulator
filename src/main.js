import { mountForkliftSimulator } from './embed.js';

const el = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const embedded = params.has('embed') || window.parent !== window;
document.body.classList.toggle('embedded', embedded);
mountForkliftSimulator(el, { seed, embedded, quality: params.get('quality') || undefined, fleet: Number(params.get('fleet')) || 0 })
	.then((game) => {
		document.getElementById('loading')?.remove();
		if (params.get('mode') === 'free' || params.get('mode') === 'shift') game.newRun(params.get('mode'));
	})
	.catch((err) => {
		console.error(err);
		const l = document.getElementById('loading');
		if (l) l.textContent = `Could not start WebGL: ${err.message}`;
	});
