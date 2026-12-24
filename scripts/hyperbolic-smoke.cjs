// Open every hyperbolic space through the real engine and look inside.
const { _electron: electron } = require('playwright'),
  fs = require('node:fs/promises'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'),
  version = require('../package.json').version;
async function main() {
  const folder = await fs.mkdtemp(path.join(root, 'artifacts', 'hyperbolic-')),
    profile = path.join(folder, 'profile');
  await fs.mkdir(profile);
  await fs.writeFile(path.join(profile, 'linked-libraries.json'), JSON.stringify({ version: 1, paths: [] }));
  const runtime = await require('./hidden-runtime.cjs').hiddenRuntime(),
    env = { ...process.env, POLYTOPE_TEST_USER_DATA: profile, POLYTOPE_TEST_MODE: 'hidden-no-focus' };
  delete env.ELECTRON_RUN_AS_NODE;
  if (runtime.packaged) env.POLYTOPE_PYTHON = path.join(folder, 'unavailable-python.exe');
  const errors = [],
    checks = [];
  let app, page;
  try {
    app = await electron.launch({
      executablePath: runtime.executablePath,
      args: runtime.packaged ? [] : [root],
      cwd: root,
      env,
      timeout: 30000,
    });
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 1 });
    });
    page = await app.firstWindow();
    page.setDefaultTimeout(30000);
    page.on('pageerror', (e) => errors.push(e.message));
    const idle = () => page.waitForFunction(() => document.getElementById('cancel').hidden);
    await page.waitForFunction(
      () =>
        document.getElementById('model-name').textContent === 'Tesseract' && document.getElementById('cancel').hidden
    );
    const keys = await page.evaluate(() =>
      [...document.querySelectorAll('[id^="hyperbolic-open-"]')].map((n) => n.id.slice('hyperbolic-open-'.length))
    );
    assert.equal(keys.length, 5);
    const names = new Set();
    for (const key of keys) {
      const before = await page.locator('#model-name').textContent();
      await page.evaluate((k) => document.getElementById('hyperbolic-open-' + k).click(), key);
      await page
        .waitForFunction((n) => document.getElementById('model-name').textContent !== n, before)
        .catch(async () => {
          throw Error(`${key} did not open: ${await page.locator('#status').textContent()}`);
        });
      await idle();
      await page.waitForFunction(() => document.querySelector('[data-prepared-cells]')?.dataset.ready === 'true');
      names.add(await page.locator('#model-name').textContent());
    }
    assert.equal(names.size, keys.length);
    checks.push('all five spaces open and draw: ' + [...names].join('; '));
    await page.evaluate(() => document.getElementById('hyperbolic-explore').click());
    await page.waitForFunction(() => /Klein/.test(document.getElementById('hyperbolic-navigation-help').textContent));
    checks.push('Explore inside enters the space');
    await page.keyboard.press('Escape');
    await page.screenshot({ path: path.join(folder, 'last-space.png') });
    assert.deepEqual(errors, []);
    const result = { passed: true, version, packaged: runtime.packaged, checks };
    await fs.writeFile(path.join(folder, 'result.json'), JSON.stringify(result, null, 2));
    console.log('Hyperbolic smoke PASS', JSON.stringify(result), folder);
  } catch (error) {
    if (page) await page.screenshot({ path: path.join(folder, 'failure.png') }).catch(() => {});
    throw error;
  } finally {
    await app?.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
