// Build the SEO guide pages from docs/guides/*.md into public/guides/, with a
// Markdown mirror per page, plus sitemap.xml and llms-full.txt.
//   node scripts/build-guides.mjs
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { marked } from 'marked';

const SITE = 'https://forklift-simulator.pages.dev';
const SRC = 'docs/guides';
const OUT = 'public/guides';
const today = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function parse(file) {
	const raw = readFileSync(`${SRC}/${file}`, 'utf8');
	const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
	if (!m) throw new Error(`${file}: missing front matter`);
	const meta = Object.fromEntries(
		m[1].split('\n').map((l) => {
			const i = l.indexOf(':');
			return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
		}),
	);
	for (const k of ['title', 'description', 'slug']) if (!meta[k]) throw new Error(`${file}: front matter needs ${k}`);
	return { ...meta, body: m[2].trim(), file };
}

const guides = readdirSync(SRC)
	.filter((f) => f.endsWith('.md'))
	.sort()
	.map(parse);

const STYLE = `html,body{margin:0;background:#0d1014;color:#e5e7eb;font:17px/1.65 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
a{color:#7cc4ff}header,main,footer{max-width:820px;margin:0 auto;padding:0 20px}
header{display:flex;justify-content:space-between;align-items:center;padding-top:18px;padding-bottom:18px;border-bottom:1px solid #1f2933}
header a{color:#fff;text-decoration:none;font-weight:700}.play{background:#f2b705;color:#15120a!important;padding:8px 14px;border-radius:8px}
h1{font-size:34px;line-height:1.2;color:#fff;margin:32px 0 12px}h2{color:#f2b705;margin-top:36px}
table{border-collapse:collapse;width:100%;font-size:15px}td,th{border-bottom:1px solid #222c37;padding:6px 8px;text-align:left;vertical-align:top}
code,pre{background:#161b22;border-radius:6px}code{padding:1px 5px}pre{padding:12px;overflow:auto}kbd{background:#1b232c;border:1px solid #334;border-radius:4px;padding:0 5px}
.cta{margin:36px 0;padding:18px;border:1px solid #2a3542;border-radius:12px;background:#121820}.more li{margin:4px 0}
footer{color:#8a97a6;font-size:14px;padding-top:24px;padding-bottom:48px;border-top:1px solid #1f2933;margin-top:40px}`;

function page({ title, description, canonical, bodyHtml, jsonld, mdHref }) {
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">
${mdHref ? `<link rel="alternate" type="text/markdown" href="${mdHref}">` : ''}
<meta property="og:type" content="article">
<meta property="og:site_name" content="Forklift Simulator">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<style>${STYLE}</style>
</head>
<body>
<header><a href="/">Forklift Simulator</a><nav><a href="/guides/">Guides</a> &nbsp; <a class="play" href="/">Play free</a></nav></header>
<main>
${bodyHtml}
</main>
<footer>Forklift Simulator is a free, open-source 3D forklift game in your browser. <a href="https://github.com/nirholas/forklift-simulator">Source on GitHub</a>. These guides are for awareness and practice, not operator certification. No third-party analytics or ads.<span data-gpc-note hidden> Opt-out preference signal honored.</span></footer>
<script src="/gpc.js" defer></script>
</body>
</html>
`;
}

const breadcrumb = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });

for (const g of guides) {
	const url = `${SITE}/guides/${g.slug}/`;
	const others = guides.filter((o) => o !== g);
	const bodyHtml = `${marked.parse(g.body)}
<div class="cta"><b>Practise it for free.</b> <a href="/">Forklift Simulator</a> runs in your browser with real physics and scores your shift against OSHA rules. No download.</div>
<h2>More guides</h2><ul class="more">${others.map((o) => `<li><a href="/guides/${o.slug}/">${esc(o.title)}</a></li>`).join('')}</ul>`;
	const jsonld = {
		'@context': 'https://schema.org',
		'@graph': [
			{
				'@type': 'Article',
				headline: g.title,
				description: g.description,
				url,
				dateModified: today,
				author: { '@type': 'Person', name: 'nirholas', url: 'https://github.com/nirholas' },
				publisher: { '@type': 'Organization', name: 'Forklift Simulator', url: `${SITE}/` },
				image: `${SITE}/og.jpg`,
				mainEntityOfPage: url,
			},
			breadcrumb([
				['Forklift Simulator', `${SITE}/`],
				['Guides', `${SITE}/guides/`],
				[g.title, url],
			]),
		],
	};
	mkdirSync(`${OUT}/${g.slug}`, { recursive: true });
	writeFileSync(`${OUT}/${g.slug}/index.html`, page({ title: g.title, description: g.description, canonical: url, bodyHtml, jsonld, mdHref: `/guides/${g.slug}/index.md` }));
	writeFileSync(`${OUT}/${g.slug}/index.md`, `${g.body}\n\nSource: ${url}\n`);
}

// Guides index.
const indexBody = `<h1>Forklift guides</h1>
<p>Practical, sourced guides to operating a counterbalance forklift safely. Each one cites the OSHA, ANSI/ITSDF or manufacturer source it comes from, and each topic can be practised in <a href="/">Forklift Simulator</a>.</p>
<ul class="more">${guides.map((g) => `<li><a href="/guides/${g.slug}/"><b>${esc(g.title)}</b></a><br>${esc(g.description)}</li>`).join('')}</ul>`;
writeFileSync(
	`${OUT}/index.html`,
	page({
		title: 'Forklift guides: controls, inspection, propane, stability, docks',
		description: 'Sourced how-to guides for forklift operators: driving and controls, the pre-shift inspection, changing the propane tank, the stability triangle and loading trailers.',
		canonical: `${SITE}/guides/`,
		bodyHtml: indexBody,
		jsonld: {
			'@context': 'https://schema.org',
			'@graph': [
				{ '@type': 'CollectionPage', name: 'Forklift guides', url: `${SITE}/guides/` },
				breadcrumb([
					['Forklift Simulator', `${SITE}/`],
					['Guides', `${SITE}/guides/`],
				]),
			],
		},
	}),
);

// Sitemap.
const urls = [`${SITE}/`, `${SITE}/guides/`, ...guides.map((g) => `${SITE}/guides/${g.slug}/`)];
writeFileSync(
	'public/sitemap.xml',
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u, i) => `\t<url><loc>${u}</loc><lastmod>${today}</lastmod><changefreq>${i === 0 ? 'weekly' : 'monthly'}</changefreq><priority>${i === 0 ? '1.0' : '0.7'}</priority></url>`).join('\n')}\n</urlset>\n`,
);

// llms-full.txt: every guide as Markdown, for AI search.
writeFileSync(
	'public/llms-full.txt',
	`# Forklift Simulator: full guides\n\n> ${readFileSync('llms.txt', 'utf8')
		.split('\n')
		.find((l) => l.startsWith('> '))
		.slice(2)}\n\n${guides.map((g) => `${g.body}\n\nSource: ${SITE}/guides/${g.slug}/`).join('\n\n---\n\n')}\n`,
);
console.log(`guides: ${guides.length}, sitemap urls: ${urls.length}`);
