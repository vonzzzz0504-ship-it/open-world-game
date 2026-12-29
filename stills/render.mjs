// Renders the stills to stills/<name>.png. Usage: node stills/render.mjs [name ...] [--preview]. Needs Playwright with Chromium.
import { createRequire } from 'node:module';
import { join, normalize, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(import.meta.dirname, '..');
const args = process.argv.slice(2);
const preview = args.includes('--preview');
const named = args.filter((arg) => !arg.startsWith('--'));
const names = named.length ? named : ['kubara', 'taman-rakit', 'magicom'];
const size = preview ? { width: 432, height: 768 } : { width: 1080, height: 1920 };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const name of names) {
    const page = await browser.newPage({ viewport: size });
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (line) => { if (line.type() === 'error') problems.push(line.text()); });
    await page.route('http://stills.test/**', (route) => {
      const path = normalize(join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname)));
      return path.startsWith(ROOT + sep) ? route.fulfill({ path }) : route.abort();
    });
    await page.goto(`http://stills.test/stills/index.html?still=${name}&samples=${preview ? 12 : 160}`);
    const limit = Date.now() + (preview ? 100 : 1500) * 1000;
    while (!problems.length && !(await page.evaluate('window.stillReady === true'))) {
      if (Date.now() > limit) problems.push('took too long');
      await new Promise((done) => { setTimeout(done, 500); });
    }
    if (problems.length) throw new Error(`${name}: ${problems.join('; ')}`);
    const path = join(import.meta.dirname, `${preview ? 'preview-' : ''}${name}.png`);
    await page.screenshot({ path, timeout: 120000 });
    await page.close();
    console.log(path);
  }
} finally {
  await browser.close();
}
