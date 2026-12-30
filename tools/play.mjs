import { existsSync } from 'node:fs';
// One isolated context per case. Never carry storage between projects.
import { describePage } from './acceptance-browser-plan.mjs';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { perform, replay, maskedShot } from './p3-actions.mjs';
import { installPointer, localPhotographer } from './local-evidence.mjs';
import { prototype } from './prototype.mjs';
import { restored, verify, protect, verifyFlow } from './session-state.mjs';
import { performance } from 'node:perf_hooks';
const o = JSON.parse(fs.readFileSync(0, 'utf8')),
  dir = o.folder;
const start = performance.now(),
  local = !o.url.startsWith('http'),
  details = [],
  network = [],
  steps = [];
let browser,
  ctx,
  page,
  server,
  address = o.url,
  video,
  seq = 0,
  failed = false,
  observed = false;
const report = { details, network, steps, status: '无法执行' };
const stopped = () => fs.existsSync(path.join(dir, '../stop'));
const check = () => {
  if (stopped()) throw Error('已停止执行');
};
try {
  if (local) {
    ({ server, address } = await prototype(o.url));
  }
  const origin = new URL(address).origin;
  // Even an old caller passing visible:true must not open a desktop window.
  const interactive = o.op === 'capture' && o.visible === true;
  if (o.op === 'capture' && !interactive) throw Error('手动录制需要打开浏览器');
  const env = { ...process.env };
  if (!interactive) {
    delete env.DISPLAY;
    delete env.WAYLAND_DISPLAY;
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
    headless: !interactive,
    env,
  });
  if (o.storage) {
    ({ ctx, page } = await restored(browser, address, o.storage));
  } else {
    ctx = await browser.newContext({
      viewport: { width: 1680, height: 1000 },
      serviceWorkers: 'block',
      acceptDownloads: false,
      recordVideo:
        local && o.op !== 'survey' && o.op !== 'capture'
          ? { dir, size: { width: 1344, height: 800 } }
          : undefined,
    });
    await protect(ctx, origin);
  }
  if (local && o.op === 'run' && o.pointer !== false) {
    await installPointer(ctx);
  }
  if (o.op === 'capture') {
    if (!local) throw Error('手动操作录制仅用于本地原型');
    const { installCaseRecorder } = await import('./case-record.mjs');
    await installCaseRecorder(ctx, steps, () => {
      observed = true;
    });
  }
  page ??= await ctx.newPage();
  page.setDefaultTimeout(4500);

  const size = page.viewportSize();
  report.viewport = size.width + ' × ' + size.height;
  const redactedURL = () => {
    try {
      const u = new URL(page.url());
      return u.origin !== origin
        ? ''
        : local
          ? decodeURIComponent(u.pathname)
          : origin;
    } catch {
      return '';
    }
  };
  const requests = new Set();
  const timers = new WeakMap();
  const recordRequest = (req, status) => {
    if (network.length >= 150) return;
    const start = timers.get(req);
    const url = new URL(req.url());
    const route = local && url.origin === origin ? url.pathname : '后台请求';
    network.push([req.method(), route, status, start == null ? null : Math.round(performance.now() - start)]);
  };
  let apiFailure = '';
  const monitor = !local && o.op === 'run';
  page.on('request', (r) => {
    timers.set(r, performance.now());
    if (monitor && ['xhr', 'fetch', 'document'].includes(r.resourceType()))
      requests.add(r);
  });
  page.on('requestfailed', (r) => {
    recordRequest(r, 0);
    if (requests.delete(r)) apiFailure ||= '后台请求未完成或已被只读规则拦截';
  });
  page.on('response', async (r) => {
    const req = r.request();
    recordRequest(req, r.status());
    if (!requests.has(req)) return;
    try {
      if (r.status() >= 400) apiFailure = '测试接口 HTTP ' + r.status();
      else if (/json/i.test(r.headers()['content-type'] || '')) {
        if (Number(r.headers()['content-length']) > 2_000_000) throw Error();
        const data = await r.json();
        const code = String(data?.code ?? '');
        if (
          data?.success === false ||
          data?.ok === false ||
          data?.error === true ||
          (code && !/^(0+|200|ok|success)$/i.test(code))
        )
          apiFailure = '业务响应异常 ' + (/^\d{1,5}$/.test(code) ? code : '');
      }
    } catch {
      apiFailure ||= '后台响应需要人工复核';
    } finally {
      requests.delete(req);
    }
  });
  async function checkNetwork() {
    if (!monitor) return;
    await page.waitForTimeout(180);
    const until = Date.now() + 3500;
    while (requests.size && Date.now() < until) await page.waitForTimeout(75);
    if (requests.size) throw Error('后台请求尚未完成，无法核对结果');
    if (apiFailure) throw Error(apiFailure);
    if (await page.locator('input[type=password]:visible').count()) {
      report.sessionFailed = true;
      throw Error('页面返回登录入口，请重新录制登录状态');
    }
  }
  const photograph = local && !interactive && o.op !== 'survey'
    ? await localPhotographer(browser, page)
    : file => maskedShot(page, file, local);
  const shot = async () => {
    if (o.op === 'survey' || (!local && !monitor) || !redactedURL()) return '';
    const file = ++seq + '.jpg';
    return (await photograph(path.join(dir, file))) ? file : '';
  };
  async function execute(s, phase = 'setup') {
    check();
    const t = performance.now(),
      row = {
        step: s.label || s.action,
        action: s.action,
        phase,
        status: 'passed',
        beforeURL: redactedURL(),
      };
    details.push(row);
    try {
      if (s.action === 'goto' && phase === 'setup') {
        if (o.storage) {
          try {
            await verify(page, address, o.marker);
            await verifyFlow(page, o.loginChecks || []);
            row.message = '会话复用成功，用户信息和导航已验证';
          } catch {
            report.sessionFailed = true;
            throw Error('回放前登录检查未通过，请重新检查或录制');
          }
        } else {
          const response = await page.goto(address, {
            waitUntil: 'domcontentloaded',
            timeout: 15000,
          });
          if (!response?.ok())
            throw Error('入口不可用 HTTP ' + response?.status());
          if (!local) {
            await page.waitForTimeout(850);
            if (await page.locator('input[type=password]:visible').count())
              throw Error('测试站需要登录或登录已过期');
          }
        }
      } else {
        if (!redactedURL()) throw Error('页面离开指定环境');
        row.before = await shot();
        await perform(page, s, o.vars, row, local);
      }
      await checkNetwork();
    } catch (e) {
      if (row.mismatch) failed = true;
      row.status = 'failed';
      row.message = e.message.split('\n')[0];
      if (!local && /[A-Za-z]{6}/.test(row.message))
        row.message = '后台操作或定位失败，请检查页面和会话';
      throw Error(row.message);
    } finally {
      row.ms = Math.round(performance.now() - t);
      row.afterURL = redactedURL();
      row.after = await shot().catch(() => '');
    }
  }
  await execute({ action: 'goto', label: '打开测试页面' });
  if (o.op === 'survey') {
    report.snapshot = await describePage(page);
    report.snapshot.transitions = [];
    const targets = report.snapshot.controls.filter(
      (c) =>
        c.visible &&
        c.id &&
        c.text &&
        c.text.length < 20 &&
        (c.role === 'tab' || /tab/i.test(c.id)) &&
        o.goal.includes(c.text),
    );
    for (const c of targets.slice(0, 3)) {
      const target = page.locator('[id=' + JSON.stringify(c.id) + ']');
      try {
        await target.click({ timeout: 1000 });
        await page.waitForTimeout(180);
        const changed = await describePage(page);
        report.snapshot.transitions.push({
          clicked: c.id,
          controls: changed.controls
            .filter((a) => a.visible && a.id)
            .slice(0, 45),
          rows: await page
            .locator('tbody tr')
            .evaluateAll((ts) =>
              ts.slice(0, 5).map((t) => t.outerHTML.slice(0, 1300)),
            ),
        });
      } catch {}
    }
  }
  if (o.op !== 'capture') steps.push(...o.steps);
  await replay(o.steps, o.cleanup, o.flowCount || 0, execute);
  if (o.op === 'capture') {
    const until =
      Date.now() + Math.max(1, Math.min(8, Number(o.ttl) || 5)) * 60000;
    while (Date.now() < until && !observed) {
      check();
      if (page.isClosed()) throw Error('录制已取消');
      await page.waitForTimeout(350);
    }
    if (!observed) throw Error('录制超时');
    if (!steps.length) throw Error('没有录制到有效步骤');
  }
  report.status = o.op === 'capture' ? '已录制' : '通过';
} catch (e) {
  if (o.op === 'capture') steps.length = 0;
  report.status = failed ? '有问题' : '无法执行';
  report.note = e.message.split('\n')[0].slice(0, 250);
} finally {
  video = page?.video();
  await ctx?.close().catch(() => {});
  if (video)
    try {
      fs.renameSync(await video.path(), path.join(dir, 'record.webm'));
      report.video = 'record.webm';
    } catch {}
  await browser?.close().catch(() => {});
  server?.close();
  report.ms = Math.round(performance.now() - start);
  console.log(JSON.stringify(report));
}
