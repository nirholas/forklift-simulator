// Write ASSETS.md attribution for every third-party asset shipped in public/ (models, textures, HDRI).
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
const rows = [];
if (existsSync('public/hdri/meta.json')) rows.push(JSON.parse(readFileSync('public/hdri/meta.json', 'utf8')));
for (const root of ['public/models/sketchfab', 'public/models/polyhaven', 'public/textures']) {
	if (!existsSync(root)) continue;
	for (const d of readdirSync(root)) {
		const f = `${root}/${d}/meta.json`;
		if (existsSync(f)) rows.push(JSON.parse(readFileSync(f, 'utf8')));
	}
}
const lic = { by: 'CC BY 4.0', 'by-sa': 'CC BY-SA 4.0', cc0: 'CC0 1.0' };
const md = `# Third-party assets\n\nEvery model, texture and HDRI below is redistributable. CC BY / CC BY-SA works are credited as their licences require; the models were optimised (simplified, textures resized and re-encoded) for real-time use, and manufacturer logos were removed where present.\n\n| Asset | Author | Licence | Source |\n|---|---|---|---|\n${rows
	.sort((a, b) => (a.category || '').localeCompare(b.category || '') || a.name.localeCompare(b.name))
	.map((r) => `| ${r.name.replace(/\|/g, '/')} | ${r.authorUrl ? `[${r.author}](${r.authorUrl})` : r.author} | ${lic[r.license] || r.license} | ${r.url} |`)
	.join('\n')}\n\nProcedural textures, the procedural forklift and all synthesised audio are original to this project.\n`;
writeFileSync('ASSETS.md', md);
console.log(`ASSETS.md: ${rows.length} assets`);
