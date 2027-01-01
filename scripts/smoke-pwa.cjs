// Walk-through of the installable app in headless Chromium: manifest, offline
// launch and cached recipes, written as Given/When/Then steps.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-pwa.cjs [screenshot dir]
//
// Needs Playwright with Chromium. TheMealDB is faked, so an outage there can't fail this.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const shotDir = process.argv[2] || 'smoke-shots';
const RECIPES = 'https://www.themealdb.com/api/json/v1/1/filter.php?i=rice';
const PHOTO = 'https://www.themealdb.com/images/media/meals/fake.jpg';
const MEALS = { meals: [{ idMeal: '1', strMeal: 'Fake rice', strMealThumb: PHOTO }] };
const ICON = path.join(__dirname, '..', 'public', 'icons', 'icon-192.png');

let step = 0;
async function check(label, fn) {
  step++;
  process.stdout.write(`${String(step).padStart(2)}. ${label} … `);
  await fn();
  console.log('ok');
}

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  // On the context, because the service worker makes these requests, not the page.
  let offline = false;
  await context.route('https://www.themealdb.com/**', (route) => {
    if (offline) return route.abort('internetdisconnected');
    const headers = { 'access-control-allow-origin': '*' };
    return route.request().url().includes('/images/')
      ? route.fulfill({ path: ICON, headers })
      : route.fulfill({ json: MEALS, headers });
  });
  const home = () => page.locator('.feature-card').first().waitFor();
  const recipeCount = () => page.evaluate(async (url) => (await (await fetch(url)).json()).meals.length, RECIPES);
  const loadImage = (src) =>
    page.evaluate(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth);
          img.onerror = () => resolve(0);
          img.src = url;
        }),
      src,
    );
  let online;
  let thumb;

  await check('Given I open the app, Then its manifest and icons are served', async () => {
    await page.goto(BASE);
    await home();
    const url = await page.evaluate(() => document.querySelector('link[rel="manifest"]').href);
    const res = await context.request.get(url);
    assert.ok(res.ok(), url);
    for (const icon of (await res.json()).icons) {
      const iconRes = await context.request.get(new URL(icon.src, url).href);
      assert.strictEqual(iconRes.headers()['content-type'], 'image/png', icon.src);
    }
  });

  await check('And the footer links to the portfolio', async () => {
    const href = await page.locator('footer').getByRole('link', { name: 'Portfolio' }).getAttribute('href');
    assert.strictEqual(href, 'https://prakirth-govardhanam.netlify.app/');
  });

  await check('When I open it a second time, Then the service worker is in charge', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await home();
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
  });

  await check('And I look up recipes while online', async () => {
    online = await recipeCount();
    assert.ok(online > 0);
    thumb = await page.evaluate(async (url) => (await (await fetch(url)).json()).meals[0].strMealThumb, RECIPES);
    assert.ok((await loadImage(`${thumb}/medium`)) > 0);
    // Responses are stored after they're returned, so wait for both.
    await page.waitForFunction(
      async ([api, img]) => (await caches.match(api)) && (await caches.match(img)),
      [RECIPES, `${thumb}/medium`],
    );
  });

  await check('When I go offline and reopen the app, Then it still opens', async () => {
    offline = true;
    await context.setOffline(true);
    await page.goto('about:blank');
    await page.goto(BASE);
    await home();
    await page.screenshot({ path: path.join(shotDir, 'pwa-offline.png') });
  });

  await check('And a screen I never visited opens too', async () => {
    await page.goto(`${BASE}#/feedback`);
    await page.locator('#fb-message').waitFor();
  });

  await check('And recipes and photos I already saw are still there', async () => {
    assert.strictEqual(await recipeCount(), online);
    assert.ok((await loadImage(`${thumb}/medium`)) > 0);
  });

  await browser.close();
  console.log('\nAll steps passed.');
})().catch((e) => {
  console.error('\nFAILED:', e);
  process.exit(1);
});
