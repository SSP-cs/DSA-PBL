/**
 * Browser test of the built app, opened straight from disk with the network
 * blocked. Uses the installed Microsoft Edge or Chrome; downloads nothing.
 * Run `npm run build` first. Pass --shots to refresh docs/screenshots.
 */
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = pathToFileURL(path.join(root, 'dist', 'index.html')).href;
const shots = process.argv.includes('--shots');

const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }));
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
const page = await context.newPage();
page.setDefaultTimeout(8000);
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));

let passed = 0;
const check = async (name, fn) => {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
};
const go = async (hash, heading) => {
  await page.goto(`${app}#/${hash}`);
  await page.getByRole('heading', { level: 1, name: heading }).waitFor();
};
const shot = async (name, full = true) => {
  if (!shots) return;
  // Grow the window to the page height so the sidebar fills the picture.
  if (full) await page.setViewportSize({ width: 1440, height: Math.max(900, Math.min(1500, await page.evaluate(() => document.documentElement.scrollHeight))) });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(root, 'docs', 'screenshots', `${name}.png`) });
  if (full) await page.setViewportSize({ width: 1440, height: 900 });
};
const stat = async (label) => (await page.locator('.stats > div', { hasText: label }).locator('dd').evaluate((el) => el.firstChild.textContent)).trim();
const number = (s) => Number(s.replace(/[^\d.]/g, ''));
const toast = (text) => page.locator('.toast', { hasText: text }).waitFor();

try {
  let before;
  await check('dashboard shows live figures', async () => {
    await go('dashboard', 'Dashboard');
    before = { total: number(await stat('Total donations')), meals: number(await stat('Meals distributed')) };
    assert.ok(before.total > 30 && before.meals > 1000);
    await shot('01-dashboard');
  });

  await check('every page opens from the sidebar', async () => {
    for (const name of ['Donors', 'NGOs', 'Matching', 'City map', 'Deliveries', 'Analytics', 'DSA Lab', 'Dashboard']) {
      await page.getByRole('navigation').getByRole('link', { name }).click();
      await page.locator('main h1').waitFor();
    }
  });

  await check('donation form explains invalid input', async () => {
    await go('donors', 'Donors and donations');
    await page.getByRole('button', { name: 'Add donation' }).click();
    await page.getByLabel('Quantity (kg)').fill('-4');
    await page.getByRole('dialog').getByRole('button', { name: 'Add donation' }).click();
    await page.getByText('Describe the food').waitFor();
    await page.getByText('Enter a quantity above 0 kg').waitFor();
  });

  await check('an urgent donation goes straight to the top of the queue', async () => {
    await page.getByLabel('Food', { exact: true }).fill('Lemon rice boxes');
    await page.getByLabel('Quantity (kg)').fill('16');
    await page.getByRole('button', { name: '35 min' }).click();
    await shot('02-add-donation', false);
    await page.getByRole('dialog').getByRole('button', { name: 'Add donation' }).click();
    await toast('now at the top of the queue');
    assert.match(await page.locator('tbody tr').first().innerText(), /Lemon rice boxes/);
    await shot('03-donors');
  });

  await check('a donor can be registered by clicking the map', async () => {
    await page.getByRole('button', { name: 'Register donor' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Business name').fill('Test Tiffin House');
    await dialog.getByLabel('Contact person').fill('Asha');
    await dialog.locator('.city-map svg').first().click({ position: { x: 100, y: 100 } });
    await dialog.getByRole('button', { name: 'Register donor' }).click();
    await page.getByRole('cell', { name: 'Test Tiffin House' }).waitFor();
  });

  await check('an NGO can be added, edited and deactivated', async () => {
    await go('ngos', 'NGOs and shelters');
    await page.getByRole('button', { name: 'Add NGO' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Test Meals Trust');
    await dialog.getByLabel('Storage capacity (kg)').fill('75');
    await dialog.getByLabel('Dairy', { exact: true }).check();
    await dialog.getByLabel('Dairy required, kg').fill('20');
    await dialog.getByLabel('East (km)').fill('6.9');
    await dialog.getByLabel('South (km)').fill('7.0');
    await dialog.getByRole('button', { name: 'Add NGO' }).click();
    await toast('added and indexed in the quadtree');
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByRole('dialog').getByLabel('Storage capacity (kg)').fill('90');
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('0 of 90 kg').waitFor();
    await page.getByRole('switch', { name: 'Test Meals Trust active' }).click();
    await toast('deactivated');
    await shot('04-ngos');
  });

  await check('matching explains the choice, and rejecting shows another NGO', async () => {
    await go('matching', 'Matching');
    await page.getByRole('heading', { name: 'Lemon rice boxes' }).waitFor();
    const first = await page.locator('.recommend h2').innerText();
    assert.ok((await page.locator('tr.rejected', { hasText: 'food expires in' }).count()) > 0, 'an NGO is too far for the shelf life');
    await page.getByRole('button', { name: 'Reject this NGO' }).click();
    await page.waitForFunction((n) => document.querySelector('.recommend h2')?.innerText !== n, first);
    // Put this one aside, then show the capacity-versus-distance example.
    await page.getByRole('button', { name: 'Put on hold' }).click();
    await page.getByText('Why not the nearest?').waitFor();
    assert.match(await page.locator('.why-not').innerText(), /Evergreen Senior Care.*ruled out/);
    await page.locator('.toast').waitFor({ state: 'detached' });
    await shot('05-matching');
  });

  await check('confirming a match opens the delivery', async () => {
    await page.getByRole('button', { name: 'Confirm match' }).click();
    await page.getByRole('button', { name: 'Start delivery' }).waitFor();
  });

  await check('the vehicle drives along the drawn Dijkstra route and delivers', async () => {
    await page.getByRole('button', { name: '1 min', exact: true }).click();
    await page.getByRole('button', { name: 'Start delivery' }).click();
    await page.locator('.m-vehicle').waitFor();
    // Skip the loading time, then sample the marker against the visible route.
    await page.waitForFunction(() => document.querySelector('.progress strong')?.textContent === 'On the road');
    const offsets = [];
    for (let i = 0; i < 6; i++) {
      offsets.push(await page.evaluate(() => {
        const at = document.querySelector('.m-vehicle').transform.baseVal[0].matrix;
        let best = Infinity;
        for (const p of document.querySelectorAll('.m-route:not(.alt) path')) {
          const length = p.getTotalLength();
          for (let d = 0; d <= length; d += 2) {
            const q = p.getPointAtLength(d);
            best = Math.min(best, Math.hypot(q.x - at.e, q.y - at.f));
          }
        }
        return best;
      }));
      await page.waitForTimeout(700);
    }
    assert.ok(Math.max(...offsets) < 3, `offsets ${offsets}`);
    await page.locator('.toast').waitFor({ state: 'detached' });
    await shot('06-delivery');
    await page.getByRole('button', { name: '5 min', exact: true }).click();
    await page.locator('.progress strong', { hasText: 'Delivered' }).waitFor({ timeout: 15000 });
  });

  await check('dashboard totals moved with the activity', async () => {
    await go('dashboard', 'Dashboard');
    assert.equal(number(await stat('Total donations')), before.total + 1);
    assert.equal(number(await stat('Meals distributed')), before.meals + 64);
  });

  await check('data survives a page refresh', async () => {
    await page.reload();
    assert.equal(number(await stat('Total donations')), before.total + 1);
    await go('donors', 'Donors and donations');
    await page.getByText('Lemon rice boxes').waitFor();
  });

  await check('on hold donations return to the queue, and can be cancelled', async () => {
    await page.getByRole('button', { name: 'Return to queue' }).click();
    await toast('back in the queue');
    await page.getByRole('button', { name: 'Cancel Lemon rice boxes' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel donation' }).click();
    await toast('removed from the heap');
  });

  await check('closing a bridge changes the route on the map', async () => {
    await go('map', 'City map');
    const route = () => page.locator('.facts .path').innerText();
    const open = await route();
    await shot('07-city-map');
    const used = open.includes('J24') ? 'Central Bridge' : open.includes('J10') ? 'North Bridge' : 'South Bridge';
    const row = page.locator('.closures li', { hasText: used });
    await row.getByRole('button', { name: 'Close' }).click();
    await page.waitForFunction((old) => document.querySelector('.facts .path')?.innerText !== old, open);
    await page.locator('.toast').waitFor({ state: 'detached' });
    await shot('08-road-closed');
    await row.getByRole('button', { name: 'Reopen' }).click();
  });

  await check('analytics renders its charts', async () => {
    await go('analytics', 'Analytics');
    await page.locator('.toast').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.recharts-surface[role="application"]').count() >= 4, true);
    await shot('09-analytics');
  });

  await check('lab: heap insert and extract', async () => {
    await go('lab/heap', 'DSA Lab');
    await page.getByRole('button', { name: 'Insert' }).click();
    await page.getByText(/Inserted X-1 with \d swap/).waitFor({ timeout: 15000 });
    assert.match(await page.locator('.heap-tree .root').innerHTML(), /X-1/);
    await shot('10-lab-heap');
    await page.getByRole('button', { name: 'Extract minimum' }).click();
    await page.getByText(/Extracted X-1 with/).waitFor({ timeout: 15000 });
  });

  await check('lab: quadtree search follows a click', async () => {
    await go('lab/quadtree', 'DSA Lab');
    await shot('11-lab-quadtree');
    const text = await page.locator('.narration').innerText();
    await page.locator('.city-map svg').first().click({ position: { x: 640, y: 420 } });
    await page.waitForFunction((t) => document.querySelector('.narration').innerText !== t, text);
  });

  await check('lab: Dijkstra steps to the target', async () => {
    await go('lab/dijkstra', 'DSA Lab');
    for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Next step' }).click();
    await shot('12-lab-dijkstra');
    await page.getByRole('button', { name: 'Last step' }).click();
    await page.getByText('That is the target').waitFor();
    await shot('13-lab-dijkstra-path');
  });

  await check('lab: matching decisions', async () => {
    await go('lab/matching', 'DSA Lab');
    assert.ok((await page.locator('tr.rejected').count()) > 0);
    await shot('14-lab-matching');
  });

  await check('no sideways scrolling on a phone', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hash of ['dashboard', 'donors', 'ngos', 'matching', 'map', 'deliveries', 'analytics', 'lab/heap', 'lab/dijkstra']) {
      await page.goto(`${app}#/${hash}`);
      await page.waitForTimeout(150);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(extra <= 0, `${hash} overflows by ${extra}px`);
    }
    await go('dashboard', 'Dashboard');
    await shot('15-mobile', false);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check('reset restores the demo data', async () => {
    await page.getByRole('button', { name: 'Reset demo data' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reset demo data' }).click();
    await toast('Demo data reset');
    assert.equal(number(await stat('Total donations')), before.total);
  });

  await check('no console errors or warnings', async () => assert.deepEqual(problems, []));
  console.log(`\n${passed} browser checks passed`);
} catch (error) {
  console.error('\nFAILED:', error.message, problems);
  await page.screenshot({ path: path.join(root, 'e2e-failure.png') });
  process.exitCode = 1;
} finally {
  await browser.close();
}
