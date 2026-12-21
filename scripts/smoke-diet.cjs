// End-to-end walk-through of the diet features in headless Chromium, written
// as Given/When/Then steps. It checks the built app and saves screenshots.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   node scripts/smoke-diet.cjs [opencv.js path] [screenshot dir]
//
// Needs Playwright with Chromium. If an opencv.js path is given, requests for
// OpenCV.js are answered from that file (for offline runs); otherwise the
// photo step is skipped.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:4173/RescueRecipeBuilder/';
const [, , opencvPath, shotDir = 'smoke-shots'] = process.argv;

let step = 0;
async function check(label, fn) {
  step++;
  process.stdout.write(`${String(step).padStart(2)}. ${label} … `);
  await fn();
  console.log('ok');
}

async function expectText(page, text, timeout = 15000) {
  await page.getByText(text, { exact: false }).first().waitFor({ timeout });
}

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  if (opencvPath) {
    await page.route('**/opencv.js', (route) => route.fulfill({ path: opencvPath, contentType: 'text/javascript' }));
  }
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });
  const go = (hash) => page.goto(`${BASE}#/${hash}`);

  await check('Given I open the app with no account, When I open My Plan, Then I am asked to sign in', async () => {
    await go('plan');
    await expectText(page, 'Sign in or create an account');
  });

  await check('When I create the account "alex", Then I am signed in', async () => {
    await go('account');
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.locator('#create-name').fill('alex');
    await page.locator('#create-password').fill('correct horse');
    await page.locator('#create-confirm').fill('correct horse');
    await page.getByRole('button', { name: 'Create account' }).click();
    // New accounts are shown their recovery codes once; confirm they're saved.
    await page.locator('#codes-saved').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await expectText(page, 'Signed in as');
  });

  await check('Then health data storage is off, camera is "ask" and online lookup is off', async () => {
    if (await page.locator('#pref-health').isChecked()) throw new Error('health data should start off');
    if ((await page.locator('#pref-camera').inputValue()) !== 'ask') throw new Error('camera should start as ask');
    if (await page.locator('#pref-barcode').isChecked()) throw new Error('barcode lookup should start off');
    await shot('01-account');
  });

  await check('When I turn on health data, Then My Plan opens its form', async () => {
    await page.locator('#pref-health').check();
    await go('plan');
    await page.locator('#plan-age').waitFor();
  });

  await check('When I enter a 30-year-old man, 180 cm, 80 kg, moderately active, Then the target is 2350 kcal', async () => {
    await page.locator('#plan-sex').selectOption('male');
    await page.locator('#plan-age').fill('30');
    await page.locator('#plan-height').fill('180');
    await page.locator('#plan-weight').fill('80');
    await page.locator('#plan-activity').selectOption('moderate');
    await expectText(page, '2350');
    await expectText(page, '144');
    await shot('02-plan');
    await page.getByRole('button', { name: 'Save my plan' }).click();
    await expectText(page, 'Diet plan saved');
  });

  await check('When I log 200 g of chicken breast, Then the diary shows 216 of 2350 kcal', async () => {
    await go('diary');
    await page.getByLabel('Food', { exact: true }).fill('chicken breast');
    await page.getByLabel('Grams').fill('200');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expectText(page, '216 / 2350 kcal');
  });

  if (opencvPath) {
    await check('When I snap a meal from a photo, Then the plate is found and a portion range is shown', async () => {
      const photo = path.join(shotDir, 'plate-photo.png');
      const maker = await context.newPage();
      await maker.setContent('<canvas id="c" width="1000" height="750"></canvas>');
      const dataUrl = await maker.evaluate(() => {
        const c = document.getElementById('c');
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#6b5a48';
        ctx.fillRect(0, 0, 1000, 750);
        ctx.fillStyle = '#f5f5f2';
        ctx.beginPath();
        ctx.ellipse(500, 375, 380, 260, 0, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = '#d9a066';
        ctx.beginPath();
        ctx.ellipse(470, 360, 150, 100, 0.2, 0, 2 * Math.PI);
        ctx.fill();
        return c.toDataURL('image/png');
      });
      fs.writeFileSync(photo, Buffer.from(dataUrl.split(',')[1], 'base64'));
      await maker.close();

      await page.getByRole('button', { name: /Snap a meal/ }).click();
      await page.getByRole('button', { name: 'Upload a photo instead' }).click();
      await page.locator('#snap-file').setInputFiles(photo);
      await page.locator('#snap-food').selectOption('chicken breast');
      await page.getByRole('button', { name: 'Estimate portion' }).click();
      // First use downloads and compiles OpenCV.js (about 10 MB), so allow longer.
      await expectText(page, 'Food covers about', 90000).catch(async (e) => {
        await shot('03-snap-meal-failed');
        throw e;
      });
      await shot('03-snap-meal');
      await page.getByRole('button', { name: 'Add to diary' }).click();
      await expectText(page, 'Added to your diary');
    });
  }

  await check('When I type a barcode with online lookup off, Then nothing is looked up and I am told why', async () => {
    await page.getByRole('button', { name: /Scan a barcode/ }).click();
    const typeButton = page.getByRole('button', { name: 'Type the number' });
    if (await typeButton.isVisible().catch(() => false)) await typeButton.click();
    await page.locator('#snap-barcode').fill('4006381333931');
    await page.getByRole('button', { name: 'Look up' }).click();
    await expectText(page, 'Online barcode lookup is off');
    await page.keyboard.press('Escape');
    await shot('04-diary');
  });

  await check('When I log a weigh-in of 80 kg, Then Progress says it needs more data first', async () => {
    await go('progress');
    await page.getByLabel('Weight in kg').fill('80');
    await page.getByRole('button', { name: 'Save' }).click();
    await expectText(page, 'Weigh-in saved');
    await expectText(page, 'After 14 days');
    await shot('05-progress');
  });

  await check('When I open Diet Recipes, Then recipes show calories per serving and a fit score', async () => {
    await go('diet-recipes');
    await expectText(page, 'per serving');
    await expectText(page, 'Fit for one meal');
    await shot('06-diet-recipes');
  });

  await check('Then browser storage holds nothing readable from my plan', async () => {
    const dump = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('\n'));
    for (const secret of ['2350', 'chicken breast', '"kcal"']) {
      if (dump.includes(secret)) throw new Error(`found "${secret}" in localStorage`);
    }
  });

  await check('When I reload, Then I am still signed in (kept by default) and my plan is there', async () => {
    await page.reload();
    await go('plan');
    await expectText(page, '2350');
  });

  await check('When I sign out, reload, sign back in and open My Plan, Then my plan is still there', async () => {
    await go('account');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.reload();
    await go('account');
    await page.locator('#signin-name').fill('alex');
    await page.locator('#signin-password').fill('correct horse');
    await page.getByRole('button', { name: 'Sign in' }).last().click();
    await expectText(page, 'Signed in as');
    await go('plan');
    await expectText(page, '2350');
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed. Screenshots in ${shotDir}/`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
