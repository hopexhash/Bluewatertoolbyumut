// The Bluewater favourites-bar bookmark on a (mock) Freshservice ticket page. Run `npm run build` first.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, '..', 'dist');
const shots = join(here, 'screenshots');
mkdirSync(shots, { recursive: true });
const HOST = 'https://toolkit.test/bw/';
const FD = 'https://bluewater.freshservice.com';

let passed = 0;
const failed = [];
const check = (name, ok, info = '') => {
  if (ok) passed++;
  else failed.push(name);
  console.log(`${ok ? '✓' : '✗'} ${name}${info ? ` — ${info}` : ''}`);
};

const TICKET_PAGE = `<!doctype html><html><head><title>Laptop pickup : Bluewater</title></head><body>
  <header>Bluewater support · Tickets</header>
  <h2>Laptop pickup</h2><span>SR-48213</span>
  <aside><h3>Contact details</h3><div>Requester</div><div>Sanne de Vries</div><div>Email</div><div>sanne.devries@bluewater.example</div><div>Work phone</div><div>+31 20 123 4567</div></aside>
  <div>Agent</div><div>Umut Bagdatli</div>
</body></html>`;

const browser = await chromium.launch();
async function run(api) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, locale: 'en-GB' });
  await ctx.route('https://toolkit.test/**', async (route) => {
    const p = new URL(route.request().url()).pathname.replace('/bw/', '');
    const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', woff2: 'font/woff2', woff: 'font/woff', json: 'application/json' };
    try {
      await route.fulfill({ body: readFileSync(join(dist, p)), contentType: types[p.split('.').pop()] || 'application/octet-stream' });
    } catch {
      await route.fulfill({ status: 404, body: '' });
    }
  });
  await ctx.route(`${FD}/**`, (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.startsWith('/api/')) {
      if (api && u.pathname === '/api/_/tickets/48213') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ticket: { id: 48213, requester_id: 77, type: 'Service Request', subject: 'Laptop pickup', requester: { name: 'Sanne de Vries', email: 'sanne.devries@bluewater.example', mobile: '+31 6 1234 5678' } } }) });
      if (api && u.pathname === '/api/_/assets' && u.searchParams.get('filter') === '"user_id:77"')
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ assets: [{ name: '104233', asset_tag: 'BW-104233', asset_type_name: 'Laptop' }, { name: '220871', asset_type_name: 'Monitor' }] }) });
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
    return route.fulfill({ status: 200, contentType: 'text/html', body: TICKET_PAGE });
  });
  const page = await ctx.newPage();
  await page.goto(`${HOST}bookmark.html`);
  const href = await page.locator('#bm').getAttribute('href');
  const code = decodeURIComponent(href.replace(/^javascript:/, ''));
  return { ctx, page, code };
}

// 1) Freshservice returns the ticket (agent session) → form filled from it
{
  const { ctx, page, code } = await run(true);
  check('bookmark page offers a draggable favourite', code.includes('bluewater.freshservice.com'));
  await page.goto(`${FD}/a/tickets/48213`);
  await page.evaluate(code);
  const host = page.locator('#bluewater-toolkit-host');
  await host.getByRole('radiogroup', { name: 'Form type' }).waitFor({ timeout: 15000 });
  check('opens the hardware form on the Freshservice ticket (no permission question)', true);
  await page.waitForTimeout(800);
  const vals = await host.locator('input').evaluateAll((els) => els.map((e) => e.value));
  check('ticket read automatically: requester name', vals.includes('Sanne de Vries'), vals.slice(0, 6).join(' | '));
  check('ticket read automatically: email', vals.includes('sanne.devries@bluewater.example'));
  check('ticket read automatically: reference #SR-48213', vals.includes('#SR-48213'), vals.join(' | '));
  check('laptop from Freshservice assets → current device', vals.includes('104233'), vals.join(' | '));
  const text = await host.evaluate((h) => [...h.shadowRoot.children].filter((e) => e.tagName !== 'STYLE').map((e) => e.innerText || e.textContent).join('\n'));
  check('only the hardware form (no ServiceNow ticket tabs)', text.includes('Form type') && !/Contact User|Update Ticket|AI Assistant/.test(text));
  check('lists the requester\'s assets to choose from', text.includes('104233') && text.includes('220871'));
  check('no SharePoint laptop list for Bluewater', !/Load laptop list|SharePoint/.test(text));
  check('"Check in Freshservice" button', text.includes('Check in Freshservice'));
  check('"Read ticket" button in the header', await host.getByRole('button', { name: 'Read ticket', exact: true }).isVisible());
  await host.getByRole('button', { name: 'Read ticket', exact: true }).click();
  await page.waitForTimeout(600);
  check('"Read ticket" reads the ticket again', (await host.locator('input').evaluateAll((els) => els.map((e) => e.value))).includes('Sanne de Vries'));
  await page.screenshot({ path: join(shots, 'freshservice-bookmark.png') });
  // Pop out: the form, filled in, in its own window
  const [pop] = await Promise.all([ctx.waitForEvent('page'), host.getByRole('button', { name: 'Open in a separate window' }).click()]);
  await pop.locator('#root').getByRole('radiogroup', { name: 'Form type' }).waitFor({ timeout: 15000 });
  await pop.waitForTimeout(500);
  const pv = await pop.locator('#root input').evaluateAll((els) => els.map((e) => e.value));
  check('pop out: opens the form in a separate window, filled in', pv.includes('Sanne de Vries') && pv.includes('#SR-48213') && pv.includes('104233'), pv.slice(0, 7).join(' | '));
  check('pop out: the data is removed from the address', !pop.url().includes('#hw='), pop.url());
  await pop.screenshot({ path: join(shots, 'freshservice-popout.png') });
  await pop.close();
  check('labels say Freshservice', /Freshservice/.test(text) && !/ServiceNow/.test(text));
  const sn = text.indexOf('ServiceNow'); if (sn >= 0) console.log('   ServiceNow at:', JSON.stringify(text.slice(Math.max(0, sn - 80), sn + 40)));
  await ctx.close();
}

// 2) No ticket data from Freshservice → reads the text on the page
{
  const { ctx, page, code } = await run(false);
  await page.goto(`${FD}/a/tickets/48213`);
  await page.evaluate(code);
  const host = page.locator('#bluewater-toolkit-host');
  await host.getByRole('radiogroup', { name: 'Form type' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  const vals = await host.locator('input').evaluateAll((els) => els.map((e) => e.value));
  check('fallback: reads requester and ticket number (SR-…) from the page text', vals.includes('Sanne de Vries') && vals.includes('#SR-48213'), vals.slice(0, 6).join(' | '));
  await ctx.close();
}

// 3) Not Freshservice → refuses
{
  const { ctx, page, code } = await run(true);
  let msg = '';
  page.on('dialog', async (d) => {
    msg = d.message();
    await d.dismiss();
  });
  await page.goto(`${HOST}hardware.html`);
  await page.evaluate(code);
  await page.waitForTimeout(300);
  check('other websites: the favourite refuses', /only works on/.test(msg), msg);
  await ctx.close();
}

await browser.close();
if (failed.length) {
  console.log(`\n✗ ${failed.length} Freshservice check(s) failed`);
  process.exit(1);
}
console.log(`\n${passed}/${passed} Freshservice checks passed.`);
