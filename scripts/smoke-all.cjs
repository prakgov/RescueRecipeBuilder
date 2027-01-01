// Serves the built app and runs every scripts/smoke-*.cjs against it. CI runs
// this too. A new smoke script is picked up by its name.
//
// Usage:
//   npx playwright install chromium   (once)
//   npm run build && npm run smoke
//
// Screenshots and a log per script go to smoke-shots/.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 4173;
const BASE_URL = `http://localhost:${PORT}/`;
const OUT = 'smoke-shots';
const AT_ONCE = 2; // each script starts its own browser
const LIMIT_MS = 3 * 60 * 1000;
// These take an opencv.js path first. Empty skips the photo estimate (10 MB download).
const TAKES_OPENCV = ['smoke-custom-foods.cjs', 'smoke-diet.cjs'];

const scripts = fs
  .readdirSync(__dirname)
  .filter((f) => /^smoke-.*\.cjs$/.test(f) && f !== path.basename(__filename))
  .sort();

async function waitForServer(server) {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`The preview server stopped. Is port ${PORT} in use, or dist/ missing?`);
    const up = await fetch(BASE_URL).then((r) => r.ok, () => false);
    if (up) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No answer from ${BASE_URL}`);
}

function run(script) {
  const shots = path.join(OUT, path.basename(script, '.cjs'));
  const args = [path.join(__dirname, script), ...(TAKES_OPENCV.includes(script) ? [''] : []), shots];
  return new Promise((resolve) => {
    let log = '';
    const child = spawn(process.execPath, args, { env: { ...process.env, BASE_URL }, timeout: LIMIT_MS });
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('close', (code) => {
      const ok = code === 0;
      console.log(`\n${ok ? 'PASS' : 'FAIL'} ${script}\n${log}`);
      fs.writeFileSync(path.join(OUT, `${path.basename(script, '.cjs')}.log`), log);
      resolve({ script, ok });
    });
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const vite = path.join(__dirname, '..', 'node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  try {
    await waitForServer(server);
    const queue = [...scripts];
    const results = [];
    const worker = async () => {
      while (queue.length) results.push(await run(queue.shift()));
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    const failed = results.filter((r) => !r.ok).map((r) => r.script);
    console.log(`${results.length - failed.length} of ${scripts.length} smoke scripts passed.`);
    if (failed.length) {
      console.error(`Failed: ${failed.join(', ')}`);
      process.exitCode = 1;
    }
  } finally {
    server.kill();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
