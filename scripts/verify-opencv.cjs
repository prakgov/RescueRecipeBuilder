// Manual check of the OpenCV plate and food detection in headless Chromium.
// Draws a synthetic photo (white plate tilted into a 600x400 px ellipse, a
// 100x67 px food blob) and prints what analyzePlatePhoto finds.
// Expected: plate about 600 x 400 px, food about 20944 px².
//
// Usage: node scripts/verify-opencv.cjs src/lib/camera/opencv.js <path to opencv.js>
// Needs Playwright with Chromium; opencv.js from @techstark/opencv-js@4.10.0-release.1.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const src = fs.readFileSync(process.argv[2], 'utf8').replace(/^export /gm, '');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<canvas id="c" width="800" height="600"></canvas>');
  await page.evaluate(() => {
    const ctx = document.getElementById('c').getContext('2d');
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(0, 0, 800, 600);           // table
    for (let i = 0; i < 4000; i++) { ctx.fillStyle = `rgba(0,0,0,${Math.random()*0.15})`; ctx.fillRect(Math.random()*800, Math.random()*600, 3, 3); }
    ctx.fillStyle = '#f4f4f0'; ctx.beginPath(); ctx.ellipse(400, 300, 300, 200, 0, 0, 2*Math.PI); ctx.fill(); // plate
    ctx.fillStyle = '#c8841c'; ctx.beginPath(); ctx.ellipse(380, 290, 100, 66.7, 0, 0, 2*Math.PI); ctx.fill(); // food
  });
  await page.addScriptTag({ path: process.argv[3] });
  await page.waitForFunction(() => window.cv && window.cv.Mat, null, { timeout: 90000 });
  await page.addScriptTag({ content: src + '\nwindow.analyzePlatePhoto = analyzePlatePhoto;' });
  const r = await page.evaluate(() => analyzePlatePhoto(cv, document.getElementById('c')));
  console.log(JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
