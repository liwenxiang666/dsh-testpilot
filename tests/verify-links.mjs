// Exercise the public fragment routes against the disposable database created
// by test_p5_bridge.py. Emulate the private host mount without a DSH login.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';

const {links, key} = JSON.parse(readFileSync(0, 'utf8'));
const origin = 'http://127.0.0.1:' + Number(process.argv[2]);
const browser = await chromium.launch({
  headless:true, executablePath:process.env.CHROME_PATH ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
});
try {
  const page = await browser.newPage({serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin || !url.pathname.startsWith('/testpilot/')) return route.abort();
    if (url.pathname === '/testpilot/api/runtime') return route.fulfill({json:{browser:true}});
    url.pathname = url.pathname.slice('/testpilot'.length);
    return route.continue({url:url.href, headers:{...req.headers(), 'x-testpilot-key':key}});
  });
  const checks = ['.p3-batch', '.p4-dashboard', '.p3-report', '.wo-coverage'];
  assert.equal(links.length, checks.length);
  for (const [i,path] of links.entries()) {
    assert.ok(path.startsWith('/testpilot/?space=web#/acceptance?'));
    await page.goto(new URL(path,origin).href);
    await page.locator(checks[i]).waitFor({timeout:6500});
    assert.deepEqual(errors, []);
  }
} finally { await browser.close(); }
