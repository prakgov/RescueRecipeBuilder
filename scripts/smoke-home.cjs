// Walk-through of the home page, guide book and feedback form in headless
// Chromium, written as Given/When/Then steps.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-home.cjs [screenshot dir]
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

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });

  // Swallow the mailto: navigation so no mail app is launched; the drafted
  // email is read from the "Open email again" link instead.
  await page.route(/^mailto:/, (r) => r.abort());

  await check('Given I open the app, Then I land on the home page with three features', async () => {
    await page.goto(BASE);
    await page.locator('.feature-card').first().waitFor();
    const names = await page.locator('.feature-card .card-title').allInnerTexts();
    assert.deepStrictEqual(names, ['Recipe builder', 'Diet planner', 'Calorie counter']);
    await shot('home');
  });

  await check('When I click "How it works" on Diet planner, Then the guide opens at that section', async () => {
    await page.locator('[data-feature="diet-planner"]').getByText('How it works').click();
    await page.locator('#diet-planner .accordion-collapse.show').waitFor();
    await page.waitForTimeout(400);
    await shot('guide');
  });

  await check('And the guide explains recovery codes', async () => {
    await page.locator('#account .accordion-button').click();
    await page.getByText('Each code works once', { exact: false }).first().waitFor();
  });

  await check('When I click "Open My Fridge" on the home page, Then I reach My Fridge', async () => {
    await page.getByRole('link', { name: '🥕 FridgeSaver' }).click();
    await page.getByText('Open My Fridge').click();
    await page.waitForURL(/#\/fridge$/);
  });

  await check('Given the Help menu, When I choose "Send feedback", Then the form shows', async () => {
    await page.getByRole('button', { name: 'Help' }).click();
    await page.getByRole('link', { name: 'Send feedback' }).click();
    await page.locator('#fb-message').waitFor();
  });

  await check('When I submit without a message, Then I am asked to write one', async () => {
    await page.getByRole('button', { name: 'Write email' }).click();
    await page.getByText('Please write a message.').waitFor();
  });

  await check('When I fill it in and submit, Then an email is drafted to the placeholder address', async () => {
    await page.locator('label[for="fb-type-Bug"]').click();
    await page.locator('#fb-message').fill('The barcode scanner misses dark labels & glossy packets.');
    await page.getByRole('radio', { name: '4 out of 5' }).click();
    await page.locator('#fb-details').check();
    await page.getByRole('button', { name: 'Write email' }).click();
    await page.locator('.feedback-draft').waitFor();
    const href = await page.locator('.feedback-mailto').getAttribute('href');
    assert.ok(href.startsWith('mailto:feedback@example.com?subject='), href);
    const body = decodeURIComponent(new URL(href).searchParams.get('body'));
    assert.match(body, /Type: Bug/);
    assert.match(body, /Rating: 4\/5/);
    assert.match(body, /dark labels & glossy packets/);
    assert.match(body, /Page: #\/feedback/);
    await shot('feedback');
  });

  await check('And at phone width the home page has no sideways scroll', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE);
    await page.locator('.feature-card').first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 0, `overflows by ${overflow}px`);
    await shot('home-phone');
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed. Screenshots in ${shotDir}/`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
