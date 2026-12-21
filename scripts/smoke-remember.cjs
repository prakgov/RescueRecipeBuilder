// Walk-through of "keep me signed in on this device" in headless Chromium,
// written as Given/When/Then steps.
//
// Usage:
//   npm run build && npx vite preview --port 4173 &
//   BASE_URL=http://localhost:4173/ node scripts/smoke-remember.cjs [screenshot dir]
//
// Needs Playwright with Chromium.

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const shotDir = process.argv[2] || 'smoke-shots';
const DAY = 86400000;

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
  const shot = (name) => page.screenshot({ path: path.join(shotDir, `${name}.png`), fullPage: true });
  const signedInAs = (name) => page.getByText(`Signed in as ${name}`).waitFor({ timeout: 20000 });
  const signInForm = () => page.locator('#signin-name').waitFor({ timeout: 20000 });
  const reloadAccount = async () => {
    await page.goto(`${BASE}#/account`);
    await page.reload();
  };
  const signIn = async (keep) => {
    await page.goto(`${BASE}#/account`);
    await page.locator('#signin-name').fill('alex');
    await page.locator('#signin-password').fill('correct horse');
    if (!keep) await page.locator('#signin-remember').uncheck();
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await signedInAs('alex');
  };
  const signOut = async () => {
    await page.getByRole('button', { name: 'Sign out' }).click();
    await signInForm();
  };

  await check('Given I create an account with "Keep me signed in" ticked (the default)', async () => {
    await page.goto(`${BASE}#/account`);
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.locator('#create-name').fill('alex');
    await page.locator('#create-password').fill('correct horse');
    await page.locator('#create-confirm').fill('correct horse');
    assert.ok(await page.locator('#create-remember').isChecked());
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.locator('#codes-saved').check();
    await page.getByRole('button', { name: 'Done' }).click();
    await signedInAs('alex');
  });

  await check('When I reload the page, Then I am still signed in and the switch shows when it ends', async () => {
    await reloadAccount();
    await signedInAs('alex');
    assert.ok(await page.locator('#remember-switch').isChecked());
    await page.getByText('If you don’t use it until', { exact: false }).waitFor();
    await shot('remember-account');
  });

  await check('And a screen that needs an account opens straight away', async () => {
    await page.goto(`${BASE}#/plan`);
    await page.reload();
    await page.getByText('Sign in or create an account', { exact: false }).waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
    assert.strictEqual(await page.getByText('Sign in or create an account', { exact: false }).count(), 0);
  });

  await check('And the device key is a non-extractable key in IndexedDB; localStorage has no password', async () => {
    const info = await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('fridgesaver-keys');
          open.onsuccess = () => {
            const get = open.result.transaction('keys').objectStore('keys').get('fs-device-key');
            get.onsuccess = () => resolve({ type: get.result?.type, extractable: get.result?.extractable, all: JSON.stringify(localStorage) });
            get.onerror = () => reject(get.error);
          };
        }),
    );
    assert.strictEqual(info.type, 'secret');
    assert.strictEqual(info.extractable, false);
    assert.ok(!info.all.includes('correct horse'));
  });

  await check('When a week passes without use, Then reopening signs me out and says why', async () => {
    await page.evaluate((ms) => {
      const r = JSON.parse(localStorage.getItem('fs-remembered'));
      r.lastActive = Date.now() - ms;
      localStorage.setItem('fs-remembered', JSON.stringify(r));
    }, 7 * DAY + 60000);
    await reloadAccount();
    await page.getByText('signed out after a week', { exact: false }).waitFor();
    await signInForm();
    assert.strictEqual(await page.evaluate(() => localStorage.getItem('fs-remembered')), null);
    await shot('remember-expired');
  });

  await check('When I sign in without "Keep me signed in", Then a reload signs me out', async () => {
    await signIn(false);
    await reloadAccount();
    await signInForm();
  });

  await check('When I sign in with it and then sign out, Then the device forgets me', async () => {
    await signIn(true);
    await signOut();
    await reloadAccount();
    await signInForm();
    assert.strictEqual(await page.evaluate(() => localStorage.getItem('fs-remembered')), null);
  });

  await check('When I turn the switch off while signed in, Then a reload signs me out', async () => {
    await signIn(true);
    await page.locator('#remember-switch').click();
    await page.getByText('Off: closing or reloading the tab signs you out.').waitFor();
    await reloadAccount();
    await signInForm();
  });

  await browser.close();
  console.log(`\nAll ${step} steps passed. Screenshots in ${shotDir}/`);
})().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});
