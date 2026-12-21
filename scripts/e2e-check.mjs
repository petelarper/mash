// Headless browser check: builds must already exist in dist/ (run `npm run build` first).
// Serves dist/ with `vite preview`, loads the app at mobile + desktop viewports, paints on
// the canvas, loads every scene, and asserts: canvas renders non-empty pixels, sustained
// frame rate >= MIN_FPS, and zero console errors / page errors.
import { spawn } from 'node:child_process';
import { chromium, devices } from '@playwright/test';

const PORT = 4179;
const BASE = process.env.VITE_BASE ?? '/mash/';
const URL = `http://localhost:${PORT}${BASE}`;
const MIN_FPS = Number(process.env.MIN_FPS ?? 55);
const SCENES = ['volcano', 'acid-lab', 'bunker', 'zero-g-plasma'];

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
});
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(URL)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`preview server did not start at ${URL}`);
}

/** Count real rAF callbacks in-page over `ms` (independent of the app's own counter). */
const measureFps = (page, ms) =>
  page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        let frames = 0;
        const t0 = performance.now();
        const tick = (t) => {
          frames++;
          if (t - t0 < ms) requestAnimationFrame(tick);
          else resolve({ raf: (frames * 1000) / (t - t0), app: window.__mash?.fps?.() ?? 0 });
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );

async function check(browser, name, contextOpts) {
  const ctx = await browser.newContext(contextOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__mash?.engine && window.__mash.frames > 30, null, { timeout: 15000 });

  // Paint a stroke across the canvas.
  const box = await page.locator('canvas').first().boundingBox();
  const y = box.y + box.height * 0.35;
  await page.mouse.move(box.x + box.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, y, { steps: 8 });
  await page.mouse.up();

  const results = {};
  for (const id of SCENES) {
    await page.evaluate((id) => window.__mash.loadScene(id), id);
    await page.waitForTimeout(400);
    const fps = await measureFps(page, 2000);
    const lit = await page.evaluate(() => {
      const { engine } = window.__mash;
      let n = 0;
      for (let i = 0; i < engine.cells.length; i++) if (engine.cells[i] !== 0) n++;
      return n / engine.cells.length;
    });
    results[id] = { fps: Math.round(fps.raf), appFps: Math.round(fps.app), filled: +(lit * 100).toFixed(1) + '%' };
  }

  // Canvas actually has visible pixels.
  const painted = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let bright = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) bright++;
    return bright;
  });

  await ctx.close();
  const minFps = Math.min(...Object.values(results).map((r) => r.fps));
  const ok = errors.length === 0 && painted > 0 && minFps >= MIN_FPS;
  console.log(`\n[${name}] ${ok ? 'PASS' : 'FAIL'}  min fps=${minFps}  painted px=${painted}  console errors=${errors.length}`);
  console.table(results);
  errors.forEach((e) => console.log('  error:', e));
  return ok;
}

try {
  await waitForServer();
  const browser = await chromium.launch();
  const okMobile = await check(browser, 'mobile (iPhone 13)', { ...devices['iPhone 13'] });
  const okDesktop = await check(browser, 'desktop 1440x900', { viewport: { width: 1440, height: 900 } });
  await browser.close();
  stop();
  if (!okMobile || !okDesktop) process.exit(1);
  console.log('\nE2E check passed.');
  process.exit(0);
} catch (e) {
  console.error(e);
  stop();
  process.exit(1);
}
