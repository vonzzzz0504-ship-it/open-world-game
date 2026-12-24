// Renders screenshots/ from the running game: each scene of game/src/shots.js, stepped by the game's own
// loop and captured from the page as the browser drew it. Needs Playwright with Chromium.
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { serveGame } from './serve.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const FOLDER = join(import.meta.dirname, '..', 'screenshots');
const LIMIT = 256 * 1024;
const SIZE = { width: 1280, height: 800 };
// The first by name is the cover.
const SHOTS = { '1-haul-the-moon.jpg': 'haul', '2-sail-the-flood.jpg': 'sail', '3-choose-a-route.jpg': 'chart', '4-kite-to-the-mooring.jpg': 'kite' };

const server = await serveGame(0);
const { port } = server.address();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** One scene to one file, at the best quality that stays under the limit. */
async function capture(name, scene) {
  const page = await browser.newPage({ viewport: SIZE });
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/?shot=${scene}`);
  await page.waitForFunction('window.moontowReady === true', null, { timeout: 90000 });
  if (problems.length) throw new Error(`${scene}: ${problems.join('; ')}`);
  const path = join(FOLDER, name);
  let quality = 95;
  do {
    quality -= 3;
    await page.screenshot({ path, type: 'jpeg', quality });
  } while (statSync(path).size > LIMIT && quality > 60);
  await page.close();
  console.log(`${name}: ${statSync(path).size} bytes at quality ${quality}`);
}

try {
  mkdirSync(FOLDER, { recursive: true });
  await Promise.all(Object.entries(SHOTS).map(([name, scene]) => capture(name, scene)));
} finally {
  await browser.close();
  server.close();
}
