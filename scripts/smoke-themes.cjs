// Walk-through of the light and dark colour themes in headless Chromium,
// written as Given/When/Then steps, with screenshots of key screens in both.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-themes.cjs [screenshot dir]
//
// Needs Playwright with Chromium.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const shotDir = process.argv[2] || 'smoke-shots';

let step = 0;
async function check(label, fn) {
  step++;
  process.stdout.write(`${String(step).padStart(2)}. ${label} … `);
  await fn();
  console.log('ok');
}

// Seed a small cooking log so the Saved from Waste chart has bars.
function seedLog() {
  const day = 86400000;
  const entries = [0, 1, 1, 3, 4, 4, 4, 6].map((d, i) => ({
    id: `seed-${i}`,
    date: new Date(Date.now() - d * day).toISOString(),
    mealId: String(52770 + i),
    mealName: ['Shakshuka', 'Veg curry', 'Omelette', 'Fried rice'][i % 4],
    thumb: '',
    items: [{ name: ['eggs', 'spinach', 'rice', 'peppers'][i % 4], status: 'soon' }],
  }));
  localStorage.setItem('fs-log', JSON.stringify(entries));
}

// WCAG contrast of two CSS rgb() colours.
function contrast(a, b) {
  const lum = (s) => {
    const [r, g, bl] = s.match(/\d+(\.\d+)?/g).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await context.addInitScript(seedLog);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });
  const theme = () => page.evaluate(() => document.documentElement.getAttribute('data-bs-theme'));
  const choose = async (label) => {
    await page.locator('#theme-nav').click();
    await page.getByRole('button', { name: label }).click();
  };
  const textContrast = () =>
    page.evaluate(() => {
      const s = getComputedStyle(document.body);
      return [s.color, s.backgroundColor];
    });

  await check('Given my device prefers dark, When the page starts, Then it is dark before the app code runs', async () => {
    const p = await context.newPage();
    await p.route('**/assets/*.js', (r) => r.abort()); // only the inline script in index.html can act
    await p.goto(BASE);
    assert.strictEqual(await p.evaluate(() => document.documentElement.getAttribute('data-bs-theme')), 'dark');
    await p.close();
  });

  await check('And with the app loaded, the theme is dark and body text is readable', async () => {
    await page.goto(BASE);
    await page.locator('.feature-card').first().waitFor();
    assert.strictEqual(await theme(), 'dark');
    const [fg, bg] = await textContrast();
    assert.ok(contrast(fg, bg) >= 7, `contrast ${contrast(fg, bg).toFixed(2)}`);
    await shot('dark-home');
  });

  for (const [route, name, ready] of [
    ['#/saved', 'saved', '.recharts-bar-rectangle'],
    ['#/guide#account', 'guide', '#account .accordion-collapse.show'],
    ['#/feedback', 'feedback', '#fb-message'],
    ['#/account', 'account', '#signin-name, input'],
  ]) {
    await check(`And the ${name} screen renders in dark`, async () => {
      await page.goto(`${BASE}${route}`);
      await page.locator(ready).first().waitFor();
      await page.waitForTimeout(300);
      await shot(`dark-${name}`);
    });
  }

  await check('And the guide accordion arrows use the app colours, not Bootstrap blue', async () => {
    await page.goto(`${BASE}#/guide#account`);
    await page.locator('#account .accordion-collapse.show').waitFor();
    const strokes = await page.evaluate(() =>
      [...document.querySelectorAll('.accordion-button')].map((b) => getComputedStyle(b, '::after').backgroundImage),
    );
    assert.ok(strokes.every((bg) => !/6ea8fe|052c65/i.test(bg)), 'an accordion arrow is still blue');
  });

  await check('When I choose Light, Then the app turns light and stays light after a reload', async () => {
    await page.goto(BASE);
    await choose('Light');
    assert.strictEqual(await theme(), 'light');
    await page.reload();
    await page.locator('.feature-card').first().waitFor();
    assert.strictEqual(await theme(), 'light');
    const [fg, bg] = await textContrast();
    assert.ok(contrast(fg, bg) >= 7, `contrast ${contrast(fg, bg).toFixed(2)}`);
    // The navbar sets data-bs-theme="dark" on itself; it must still use the light-theme green.
    const nav = await page.evaluate(() => getComputedStyle(document.querySelector('.app-navbar')).backgroundColor);
    assert.strictEqual(nav, 'rgb(25, 135, 84)');
    await shot('light-home');
    await page.goto(`${BASE}#/saved`);
    await page.locator('.recharts-bar-rectangle').first().waitFor();
    await page.waitForTimeout(300);
    await shot('light-saved');
  });

  await check('When I choose "Same as device", Then it follows the device as it changes', async () => {
    await page.goto(BASE);
    await choose('Same as device');
    assert.strictEqual(await theme(), 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-bs-theme') === 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.getAttribute('data-bs-theme') === 'dark');
  });

  await check('And at phone width the theme switcher is in the menu', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE);
    await page.locator('.navbar-toggler').click();
    await page.locator('#theme-nav').click();
    await page.getByRole('button', { name: 'Dark' }).waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `overflows by ${overflow}px`);
    await shot('dark-phone-menu');
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed. Screenshots in ${shotDir}/`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
