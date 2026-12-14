// Browser check: a phone (touch only) can climb on and use the cab buttons.
// Needs: npm run build, npm run serve:dist (port 4174), npx playwright install chromium.
import { chromium, devices } from 'playwright';
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
let failures = 0;
const check = (ok, msg) => {
	console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`);
	if (!ok) failures++;
};

// 2. Touch
{
	const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
	const page = await ctx.newPage();
	page.setDefaultTimeout(600000);
	const errs = [];
	page.on('pageerror', (e) => errs.push(e.message));
	await page.goto('http://localhost:4174/?quality=low&mode=free&embed', { waitUntil: 'domcontentloaded', timeout: 600000 });
	await page.waitForFunction(() => window.forkliftSimulator && window.forkliftSimulator.state().operator.state === 'foot', null, { timeout: 300000 });
	const vis = await page.locator('.fs-stick').isVisible();
	check(vis, 'touch stick visible on a phone');
	// Free mode spawns beside the step: tap the first prompt row to climb on.
	await page.locator('.fs-prompt .fs-act').first().tap();
	await page.waitForFunction(() => window.forkliftSimulator.state().operator.state === 'seated', null, { timeout: 900000 }).catch(() => {});
	const seated = await page.evaluate(() => window.forkliftSimulator.state().operator.state);
	check(seated === 'seated', `tapping the prompt climbs on (state: ${seated})`);
	const btn = (label) => page.locator(`.fs-tbtn[aria-label="${label}"]`);
	check(await btn('Seatbelt').isVisible(), 'seated buttons shown');
	await btn('Seatbelt').tap();
	await btn('Forward').tap();
	await page
		.waitForFunction(
			() => {
				const t = window.forkliftSimulator.state().trucks[0];
				return t.seatbelt && t.direction === 'F';
			},
			null,
			{ timeout: 600000 },
		)
		.catch(() => {});
	const st = await page.evaluate(() => {
		const t = window.forkliftSimulator.state().trucks[0];
		return { belt: t.seatbelt, dir: t.direction };
	});
	check(st.belt === true && st.dir === 'F', `buttons work (belt ${st.belt}, direction ${st.dir})`);
	check(errs.length === 0, `no page errors${errs.length ? `: ${errs.join(' | ')}` : ''}`);
	await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
