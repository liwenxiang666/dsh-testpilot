import { existsSync } from 'node:fs';
// Record only verified, visible menu and heading labels on the registered site.
// No inputs, screenshots, page bodies, cookies, or arbitrary selectors enter the flow.
import { chromium } from 'playwright-core';
import { restored, verify, verifyFlow } from './session-state.mjs';
import fs from 'node:fs';
import path from 'node:path';

const options = JSON.parse(fs.readFileSync(0, 'utf8'));
const manual = options.op === 'capture';
const stopFile = path.join(options.folder, '../stop');
const check = () => {
  if (fs.existsSync(stopFile)) throw Error('stopped');
};
const allowed = (label) =>
  typeof label === 'string' &&
  /^[\p{Script=Han}\w /·（）()—-]{1,32}$/u.test(label) &&
  !/\d{4}|密码|验证码|令牌|token|secret|password/i.test(label);
const out = { status: '无法执行', details: [], steps: [] };
let browser;
const start = Date.now();
try {
  check();
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
    headless: !manual,
  });
  const { ctx, page } = await restored(browser, options.url, options.storage);
  try {
    await verify(page, options.url, options.marker);
    await verifyFlow(page, options.loginChecks || []);
  } catch {
    out.sessionFailed = true;
    throw Error('session');
  }
  check();
  const labels = new Set();
  if (manual) {
    const deadline =
      Date.now() + Math.min(8, Math.max(1, Number(options.ttl) || 5)) * 60000;
    let finished = false;
    await page.exposeBinding('__markFlow', ({ frame }, label) => {
      if (frame !== page.mainFrame() || finished) return labels.size;
      if (label === null) finished = true;
      else if (allowed(label) && labels.size < 12) labels.add(label);
      return labels.size;
    });
    await page.evaluate(() => {
      const box = document.createElement('div');
      box.style.cssText =
        'position:fixed;inset:10px 14px auto auto;padding:14px;border:1px solid #d8dfec;border-radius:6px;background:white;color:#171e2a;z-index:2147483647;font:14px sans-serif;box-shadow:0 3px 12px #1112';
      const hint = document.createElement('span');
      hint.innerText = '依次点击固定菜单或标题，选取可见性断言。';
      const end = document.createElement('button');
      end.innerText = '完成录制';
      end.style.cssText =
        'padding:10px 15px;margin-left:12px;background:#1543c7;color:white;border:0;border-radius:4px;cursor:pointer';
      end.onclick = () => window.__markFlow(null);
      box.append(hint, end);
      document.body.append(box);
      for (const event of [
        'pointerdown',
        'mousedown',
        'submit',
        'click',
        'keydown',
        'beforeinput',
      ]) {
        window.addEventListener(
          event,
          async (e) => {
            if (box.contains(e.target)) return;
            e.stopImmediatePropagation();
            e.preventDefault();
            if (event !== 'click' || !e.isTrusted) return;
            const target = e.target.closest(
              'nav, [role=menuitem], [role=tab], [role=heading], .el-menu-item, .el-submenu__title, .el-tabs__item, h1,h2,h3,h4,th',
            );
            if (!target) {
              hint.innerText = '请选择固定菜单、表头或标题';
              return;
            }
            const n = await window.__markFlow(
              e.target.innerText?.trim() || target.innerText?.trim() || '',
            );
            hint.innerText = '已选 ' + n + ' 项（最多 12 项，自动去重）';
          },
          true,
        );
      }
    });
    while (!finished) {
      check();
      if (page.isClosed() || Date.now() >= deadline) throw Error('cancelled');
      await page.waitForTimeout(200);
    }
  } else {
    for (const name of options.labels || []) {
      if (!allowed(name)) throw Error('invalid');
      labels.add(name);
    }
  }
  if (!labels.size || labels.size > 12) throw Error('empty');
  const steps = Array.from(labels, (name) => ({
    action: 'visible',
    target: name,
    strategy: '文本',
    label: '可见 · ' + name,
  }));
  for (const step of steps) {
    check();
    const row = {
      step: step.label,
      action: 'visible',
      status: 'failed',
      expected: '可见',
    };
    out.details.push(row);
    await verifyFlow(page, [step]);
    row.status = 'passed';
  }
  check();
  out.steps = steps;
  out.status = '已录制';
  await ctx.close();
} catch (e) {
  out.note =
    {
      session: '登录状态或校验流程未通过，请重新检查',
      stopped: '录制已停止',
      invalid: '仅支持固定菜单或标题文字',
      empty: '未选中可复用的可见性检查',
      cancelled: '录制已取消或超时',
      flow: '未找到预期的菜单或标题，未保存流程',
    }[e.message] || '未能完成录制，请检查环境与登录状态';
} finally {
  await browser?.close().catch(() => {});
  out.ms = Date.now() - start;
  process.stdout.write(JSON.stringify(out));
}
