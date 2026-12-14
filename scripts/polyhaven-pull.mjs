// Pull CC0 assets from Poly Haven (no account needed) and optimise them for the web.
//   node scripts/polyhaven-pull.mjs
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const HDRIS = [['empty_warehouse_01', '1k']];
const TEXTURES = [
	['concrete_floor_worn_001', '2k'],
	['corrugated_iron_02', '1k'],
	['asphalt_02', '1k'],
	['metal_plate', '1k'],
];
const MODELS = [
	'small_lpg_tank',
	'Barrel_01',
	'wooden_crate_01',
	'cardboard_box_01',
	'rollershutter_door',
	'mounted_fluorescent_lights',
	'metal_office_desk',
	'WetFloorSign_01',
	'hand_truck',
	'metal_trash_can',
	'CoffeeCart_01',
	'steel_frame_shelves_01',
	'concrete_road_barrier',
	'industrial_storage_cart',
	'security_camera_01',
	'wall_clock',
	'metal_stool_01',
];

const api = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: { 'User-Agent': 'forklift-simulator' } })).json();
const info = async (id) => (await fetch(`https://api.polyhaven.com/info/${id}`, { headers: { 'User-Agent': 'forklift-simulator' } })).json();
async function save(url, path) {
	const r = await fetch(url);
	if (!r.ok) throw new Error(`${r.status} ${url}`);
	mkdirSync(path.split('/').slice(0, -1).join('/'), { recursive: true });
	writeFileSync(path, Buffer.from(await r.arrayBuffer()));
}
const meta = async (id, category) => {
	const i = await info(id);
	return { uid: id, name: i.name || id, author: Object.keys(i.authors || {}).join(', '), authorUrl: null, url: `https://polyhaven.com/a/${id}`, license: 'cc0', category };
};

for (const [id, res] of HDRIS) {
	const f = await api(id);
	await save(f.hdri[res].hdr.url, `public/hdri/${id}_${res}.hdr`);
	console.log('hdri', id);
}
for (const [id, res] of TEXTURES) {
	const f = await api(id);
	const dir = `public/textures/${id}`;
	for (const [key, out] of [
		['Diffuse', 'diff'],
		['nor_gl', 'nor'],
		['arm', 'arm'],
	]) {
		if (f[key]?.[res]?.jpg) await save(f[key][res].jpg.url, `${dir}/${out}.jpg`);
	}
	writeFileSync(`${dir}/meta.json`, JSON.stringify(await meta(id, 'texture'), null, 2));
	console.log('texture', id);
}
for (const id of MODELS) {
	const out = `public/models/polyhaven/${id}`;
	if (existsSync(`${out}/model.glb`)) continue;
	const f = await api(id);
	const g = f.gltf['1k'].gltf;
	const tmp = `assets-raw/polyhaven/${id}`;
	await save(g.url, `${tmp}/${id}.gltf`);
	for (const [p, inc] of Object.entries(g.include)) await save(inc.url, `${tmp}/${p}`);
	mkdirSync(out, { recursive: true });
	execFileSync('npx', ['gltf-transform', 'optimize', `${tmp}/${id}.gltf`, `${out}/model.glb`, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024', '--simplify', 'false'], {
		stdio: 'pipe',
	});
	writeFileSync(`${out}/meta.json`, JSON.stringify(await meta(id, 'prop'), null, 2));
	console.log('model', id);
}
