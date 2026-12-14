// Browser check: the game boots under the production CSP (public/_headers) with no violations.
// Needs: npm run build, npm run serve:dist (port 4174), npx playwright install chromium.
import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(600000);
const log = [];
page.on('console', (m) => log.push(`[${m.type()}] ${m.text().slice(0, 220)}`));
page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`));
page.on('crash', () => log.push('[crash] page crashed'));
const resp = await page.goto('http://localhost:4174/?quality=low', { waitUntil: 'domcontentloaded' });
console.log('csp header present:', !!resp.headers()['content-security-policy']);
const t0 = Date.now();
let ready = false;
while (Date.now() - t0 < 600000) {
	ready = await page.evaluate(() => !!window.forkliftSimulator).catch(() => false);
	if (ready) break;
	await new Promise((r) => setTimeout(r, 3000));
}
console.log('ready', ready, 'after', ((Date.now() - t0) / 1000).toFixed(0), 's');
const csp = log.filter((l) => /Content Security Policy|Refused to/.test(l));
console.log('csp violations:', csp.length);
console.log(
	log
		.filter((l) => !/THREE\.|deprecated/.test(l))
		.slice(0, 15)
		.join('\n') || '(no other console output)',
);
await browser.close();
process.exit(ready && csp.length === 0 ? 0 : 1);
