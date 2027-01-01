// Walk-through of adding your own food in headless Chromium, written as
// Given/When/Then steps: add it from "Snap a meal" when the photo's food
// isn't listed, then use, change and remove it in the Food Diary.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-custom-foods.cjs [opencv.js path] [screenshot dir]
//
// Needs Playwright with Chromium. With an opencv.js path, requests for the
// library are served from that file (for machines that can't reach the CDN);
// without one, the photo is still added but the portion is typed by hand.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const [, , opencvPath, shotDir = 'smoke-shots'] = process.argv;

let step = 0;
async function check(label, fn) {
  step++;
  process.stdout.write(`${String(step).padStart(2)}. ${label} … `);
  await fn();
  console.log('ok');
}

const text = (page, t, timeout = 15000) => page.getByText(t, { exact: false }).first().waitFor({ timeout });

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  if (opencvPath) await page.route('**/opencv.js', (r) => r.fulfill({ path: opencvPath, contentType: 'text/javascript' }));
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });
  const go = (hash) => page.goto(`${BASE}#/${hash}`);
  const diaryKcal = async () => Number((await page.locator('text=/\\d+ \\/ 2350 kcal/').first().innerText()).split(' ')[0]);

  await check('Given an account with health data on and a 2350 kcal plan', async () => {
    await go('account');
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.locator('#create-name').fill('alex');
    await page.locator('#create-password').fill('correct horse');
    await page.locator('#create-confirm').fill('correct horse');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.locator('#codes-saved').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.locator('#pref-health').check();
    await go('plan');
    await page.locator('#plan-sex').selectOption('male');
    await page.locator('#plan-age').fill('30');
    await page.locator('#plan-height').fill('180');
    await page.locator('#plan-weight').fill('80');
    await page.locator('#plan-activity').selectOption('moderate');
    await page.getByRole('button', { name: 'Save my plan' }).click();
    await text(page, 'Diet plan saved');
  });

  await check('When I snap a meal whose food isn\'t listed, Then I can add it there and it is chosen', async () => {
    const photo = path.join(shotDir, 'jollof-photo.png');
    const maker = await context.newPage();
    await maker.setContent('<canvas id="c" width="1000" height="750"></canvas>');
    const dataUrl = await maker.evaluate(() => {
      const ctx = document.getElementById('c').getContext('2d');
      ctx.fillStyle = '#6b5a48';
      ctx.fillRect(0, 0, 1000, 750);
      ctx.fillStyle = '#f5f5f2';
      ctx.beginPath();
      ctx.ellipse(500, 375, 380, 260, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#c8452a'; // jollof red-orange
      ctx.beginPath();
      ctx.ellipse(480, 370, 170, 110, 0.1, 0, 2 * Math.PI);
      ctx.fill();
      return document.getElementById('c').toDataURL('image/png');
    });
    fs.writeFileSync(photo, Buffer.from(dataUrl.split(',')[1], 'base64'));
    await maker.close();

    await go('diary');
    await page.getByRole('button', { name: /Snap a meal/ }).click();
    await page.getByRole('button', { name: 'Upload a photo instead' }).click();
    await page.locator('#snap-file').setInputFiles(photo);
    assert.strictEqual(await page.locator('#snap-food option', { hasText: 'jollof rice' }).count(), 0);
    await page.getByRole('button', { name: 'Food not listed? Add it' }).click();
    await page.locator('#snap-new-food-name').fill('Jollof Rice');
    await page.locator('#snap-new-food-kcal').fill('160');
    await page.locator('#snap-new-food-proteinG').fill('3.5');
    await page.locator('#snap-new-food-fatG').fill('4');
    await page.locator('#snap-new-food-carbsG').fill('28');
    await page.locator('#snap-new-food-shape').selectOption('heap');
    await shot('custom-food-form');
    await page.getByRole('button', { name: 'Add and use this food' }).click();
    await text(page, 'Added “Jollof Rice” to your foods');
    assert.strictEqual(await page.locator('#snap-food').inputValue(), 'jollof rice');
    assert.strictEqual(await page.locator('#snap-food optgroup[label="My foods"] option').count(), 1);
  });

  if (opencvPath) {
    await check('And estimating the portion uses my food\'s calories', async () => {
      await page.getByRole('button', { name: 'Estimate portion' }).click();
      await text(page, 'Food covers about', 90000);
      const summary = await page.locator('.modal .alert-success').innerText();
      const g = Number(summary.match(/About (\d+) g/)[1]);
      const kcal = Number(summary.match(/about (\d+) kcal/)[1]);
      assert.ok(g > 0, summary);
      assert.ok(Math.abs(kcal - Math.round((g * 160) / 100)) <= 1, `expected ${g} g × 160 kcal/100 g, got ${kcal}`);
      await shot('custom-food-photo');
    });
  } else {
    await check('And with no vision library here, I type the grams myself', async () => {
      await page.locator('#snap-grams').fill('300');
    });
  }

  await check('When I add it to the diary, Then the day total includes it', async () => {
    const before = await diaryKcal();
    const grams = Number(await page.locator('#snap-grams').inputValue());
    await page.getByRole('button', { name: 'Add to diary' }).click();
    await text(page, 'Added to your diary');
    // \b, because "480 / 2350 kcal" also contains "0 / 2350 kcal"
    await page.waitForFunction((b) => !new RegExp(`\\b${b} / 2350 kcal`).test(document.body.innerText), before);
    assert.strictEqual(await diaryKcal(), before + Math.round((grams * 160) / 100));
  });

  await check('And My foods lists it, and typing it in the diary uses my numbers', async () => {
    await page.locator('.my-foods').getByText('jollof rice', { exact: true }).waitFor();
    await page.getByLabel('Food', { exact: true }).fill('jollof rice');
    await page.getByLabel('Grams', { exact: true }).fill('250');
    await text(page, 'Using your food “jollof rice”');
    assert.strictEqual(await page.getByLabel('Calories', { exact: true }).inputValue(), '400');
    await shot('custom-food-diary');
  });

  await check('When I enter a food with impossible numbers, Then it is refused with a reason', async () => {
    await page.locator('.my-foods').getByRole('button', { name: '+ Add a food' }).click();
    await page.locator('#new-food-name').fill('protein bar');
    await page.locator('#new-food-kcal').fill('380');
    await page.locator('#new-food-proteinG').fill('60');
    await page.locator('#new-food-fatG').fill('30');
    await page.locator('#new-food-carbsG').fill('40');
    await page.locator('.my-foods').getByRole('button', { name: 'Save food' }).click();
    await text(page, 'together at most 100');
    await page.locator('.my-foods').getByRole('button', { name: 'Cancel' }).click();
  });

  await check('When I change it to 175 kcal, Then My foods shows the new value', async () => {
    await page.locator('.my-foods').getByRole('button', { name: 'Edit' }).click();
    await page.locator('.my-foods input[id$="-kcal"]').fill('175');
    await page.locator('.my-foods').getByRole('button', { name: 'Save food' }).click();
    await text(page, '175 kcal · 3.5 g protein');
  });

  await check('When I remove it, Then the meal I already logged stays', async () => {
    const before = await diaryKcal();
    await page.locator('.my-foods').getByRole('button', { name: 'Remove jollof rice' }).click();
    await text(page, 'Meals you already logged stay as they are');
    await text(page, 'Eat something the app doesn’t list?');
    assert.strictEqual(await diaryKcal(), before);
  });

  await check('And at phone width the diary with My foods has no sideways scroll', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await go('diary');
    await page.locator('.my-foods').waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `overflows by ${overflow}px`);
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed. Screenshots in ${shotDir}/`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
