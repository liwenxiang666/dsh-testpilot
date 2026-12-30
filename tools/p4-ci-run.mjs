// Bundled by p4_ci.py for an offline test run. Imports are shared with the P3 player.
import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { prototype } from './prototype.mjs';
import { protect } from './session-state.mjs';
import { perform, maskedShot, replay } from './p3-actions.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright-core', {
  paths: [process.cwd(), process.env.TESTPILOT_ROOT].filter(Boolean),
}));
process.umask(0o077);
const archive = 'dsh-results.zip';
fs.rmSync(archive, { force: true });
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const bytes = fs.readFileSync('cases.json');
const project = JSON.parse(bytes);
const input = process.argv[2] || 'fixture/index.html';
if (!/\.html?$/i.test(input) || !fs.existsSync(input))
  throw Error('请提供本地 HTML 入口，例如 node run.mjs fixture/index.html');
if (hash(fs.readFileSync(input)) !== project.entry)
  throw Error('入口与导出时的版本不同，请核对文件或重新导出');
const report = {
  format: 'dsh-ci-1',
  project: project.id,
  target: project.entry,
  manifest: hash(bytes),
  run: randomUUID(),
  date: new Date().toISOString(),
  results: [],
};
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-ci-'));
const { server, address } = await prototype(input);
let browser;
try {
  const local = '/usr/bin/google-chrome';
  const executablePath = process.env.CHROME_PATH || (fs.existsSync(local) ? local : undefined);
  browser = await chromium.launch({ headless: true, executablePath });
  for (const [n, spec] of project.rows.entries()) {
    const prepared = performance.now();
    const context = await browser.newContext({
      viewport: { width: 1680, height: 1000 },
      serviceWorkers: 'block',
      acceptDownloads: false,
    });
    const details = [];
    const result = { id: spec.id, date: new Date().toISOString(), details, status: '无法执行' };
    let shot, size = 0;
    try {
      await protect(context, new URL(address).origin);
      const page = await context.newPage();
      const check = async (step, phase) => {
        const row = { phase, action: step.action, status: 'failed' };
        if (shot) row.before = shot;
        const started = performance.now();
        details.push(row);
        try {
          if (phase === 'open') {
            if (!(await page.goto(address, { waitUntil: 'domcontentloaded' }))?.ok())
              throw Error('原型入口不可用');
          } else {
            await perform(page, step, spec.vars, row);
          }
          row.status = 'passed';
        } catch (error) {
          row.message = row.mismatch ? '断言不符' :
            /[Tt]imeout/.test(error.message) ? '元素定位或执行超时' :
              phase === 'open' ? '原型入口不可用' : '操作中断，请检查定位与参数';
          throw error;
        } finally {
          row.ms = Math.round(performance.now() - started);
          shot = (n + 1) + '-' + details.length + '.jpg';
          const file = path.join(folder, shot);
          await maskedShot(page, file, true);
          row.after = shot;
          row.imageHash = hash(fs.readFileSync(file));
          size += fs.statSync(file).size;
        }
      };
      await check({ action: 'goto' }, 'open');
      await replay(spec.steps, spec.cleanup, spec.flowCount, check);
      result.status = '通过';
    } catch (error) {
      if (details.some((s) => !s.after) || !details.some((s) => s.status === 'failed'))
        throw Error('未取得完整的步骤证据，本次不生成回传包');
      result.status = details.some((s) => s.mismatch) ? '有问题' : '无法执行';
      process.exitCode = 1;
    } finally {
      await context.close();
    }
    result.ms = Math.round(performance.now() - prepared);
    report.results.push(result);
    console.log(n + 1, spec.name, result.status, size, 'bytes');
  }
  fs.writeFileSync(path.join(folder, 'report.json'), JSON.stringify(report));
  execFileSync(process.env.PYTHON || 'python3', ['pack.py', folder, archive], {
    stdio: 'inherit',
  });
  console.log(archive);
} finally {
  await browser?.close();
  server.close();
  fs.rmSync(folder, { recursive: true, force: true });
}
