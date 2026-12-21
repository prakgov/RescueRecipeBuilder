// Walk-through of password recovery with offline codes in headless Chromium,
// written as Given/When/Then steps.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-recovery.cjs [screenshot dir]
//
// Needs Playwright with Chromium.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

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
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => console.error('\n[page error]', e.message));
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`) });
  const text = (t) => page.getByText(t, { exact: false }).first().waitFor({ timeout: 15000 });
  const codesShown = async () => page.locator('.recovery-codes li').allInnerTexts();
  const confirmSaved = async () => {
    await page.locator('#codes-saved').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.locator('.recovery-codes').waitFor({ state: 'detached' });
  };
  const signOut = async () => {
    await page.goto(`${BASE}#/account`);
    await page.getByRole('button', { name: 'Sign out' }).click();
  };
  const recover = async (code, password) => {
    await page.goto(`${BASE}#/account`);
    await page.getByRole('button', { name: 'Forgot your password?' }).click();
    await page.locator('#recover-name').fill('alex');
    await page.locator('#recover-code').fill(code);
    await page.locator('#recover-password').fill(password);
    await page.locator('#recover-confirm').fill(password);
    await page.getByRole('button', { name: 'Recover account' }).click();
  };
  let codes;

  await check('When I create the account "alex", Then I am shown 8 recovery codes I must confirm saving', async () => {
    await page.goto(`${BASE}#/account`);
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.locator('#create-name').fill('alex');
    await page.locator('#create-password').fill('correct horse');
    await page.locator('#create-confirm').fill('correct horse');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.locator('.recovery-codes').waitFor();
    codes = await codesShown();
    if (codes.length !== 8) throw new Error(`expected 8 codes, got ${codes.length}`);
    if (!(await page.getByRole('button', { name: 'Done' }).isDisabled())) throw new Error('Done should wait for the checkbox');
    await shot('recovery-01-codes');
    await confirmSaved();
    await text('8 one-time codes');
  });

  await check('Then no code is in browser storage', async () => {
    const dump = await page.evaluate(() => Object.values(localStorage).join('\n'));
    for (const c of codes) if (dump.includes(c) || dump.includes(c.replace(/-/g, ''))) throw new Error('code found in storage');
  });

  let replacement;
  await check('When I forget my password and use code 1, Then I am signed in and given 1 replacement code', async () => {
    await signOut();
    await recover(codes[0].toLowerCase(), 'purple staple');
    await page.locator('.recovery-codes').waitFor();
    replacement = await codesShown();
    if (replacement.length !== 1) throw new Error(`expected 1 code, got ${replacement.length}`);
    await shot('recovery-02-replacement');
    await confirmSaved();
    await text('Signed in as');
    await text('8 one-time codes');
  });

  await check('When I try code 1 again, Then it is refused', async () => {
    await signOut();
    await recover(codes[0], 'another password');
    await text('Each code works once');
  });

  await check('When I sign in with the new password, Then it works', async () => {
    await page.goto(`${BASE}#/account`);
    await page.getByRole('tab', { name: 'Sign in' }).click();
    await page.locator('#signin-name').fill('alex');
    await page.locator('#signin-password').fill('purple staple');
    await page.getByRole('button', { name: 'Sign in' }).last().click();
    await text('Signed in as');
  });

  await check('When I make a new set of codes, Then 8 new codes are shown and the replacement code stops working', async () => {
    await page.getByRole('button', { name: 'Make a new set of codes' }).click();
    await page.getByRole('button', { name: 'Make new codes' }).click();
    await page.locator('.recovery-codes').waitFor();
    const fresh = await codesShown();
    if (fresh.length !== 8 || fresh.includes(replacement[0])) throw new Error('expected 8 new codes');
    await confirmSaved();
    await signOut();
    await recover(replacement[0], 'fourth password');
    await text('Each code works once');
    await shot('recovery-03-refused');
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed.`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
