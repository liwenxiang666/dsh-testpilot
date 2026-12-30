import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  protect,
  readState,
  restored,
  signedIn,
  verify,
  verifyFlow,
} from './session-state.mjs';
const o = JSON.parse(fs.readFileSync(0, 'utf8'));
const origin = new URL(o.url).origin,
  begin = Date.now(),
  details = [];
let browser,
  probe,
  detector,
  success = false,
  marker = o.marker || '',
  note = '浏览器无法启动',
  stop = false;
function stopCheck() {
  if (fs.existsSync(path.join(o.folder, 'stop'))) {
    stop = true;
    throw Error('stop');
  }
}
const done = (step) => details.push({ step, status: 'passed' });
async function capture() {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
    headless: false,
    args: ['--window-size=1280,860'],
  });
  const ctx = await browser.newContext({
    serviceWorkers: 'block',
    acceptDownloads: false,
    viewport: null,
  });
  await protect(ctx, origin, true);
  const page = await ctx.newPage();
  let finished = false,
    started = false,
    attempted = false,
    sawForm = false;
  await page.exposeBinding('dshRecord', ({ frame }, event, value) => {
    if (frame !== page.mainFrame() || new URL(frame.url()).origin !== origin)
      return;
    if (event === 'start') started = true;
    if (event === 'finish' && started) finished = true;
    if (
      event === 'mark' &&
      typeof value === 'string' &&
      value.length <= 32 &&
      !/\d{4}|@|密码|验证码/.test(value)
    )
      marker = value;
  });
  await page.addInitScript(
    ({ factors, marker, assist }) => {
      if (window.top !== window) return;
      addEventListener('DOMContentLoaded', () => {
        const host = document.createElement('div');
        host.id = 'dsh-login-guide';
        host.style.cssText =
          'position:fixed;top:12px;right:16px;z-index:2147483647;max-width:408px';
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML =
          '<style>div{padding:13px 16px;border-radius:9px;background:white;border:1px solid #ccd5ef;box-shadow:0 4px 22px #1b38681a;color:#202c45;font:13px/1.7 system-ui}button{font:600 13px system-ui;border:1px solid #c6d0ee;color:#1a43cc;background:white;border-radius:5px;padding:8px;margin:8px 6px 0 0;cursor:pointer}button:last-child{color:white;background:#1d42de}small{display:block;color:#4e607e;font-size:12px}</style><div><b>登录状态录制</b><small></small><small></small><button>开始录制</button></div>';
        const [hint, help] = shadow.querySelectorAll('small');
        const start = shadow.querySelector('button');
        hint.textContent = factors.length
          ? '请在测试站完成 ' + factors.join('、')
          : '请在测试站完成登录';
        help.textContent = '仅保存登录会话，不录制输入内容、截图或视频。';
        const begin = () => {
          window.dshRecord('start');
          shadow.querySelector('b').textContent = '录制中';
          start.textContent = '完成录制';
          const mark = document.createElement('button');
          mark.textContent = '选择校验点';
          start.before(mark);
          const summary = () => {
            help.textContent = marker
              ? '校验文字　' + marker
              : '登录后可选固定菜单文字作为校验点，默认检查后台导航。';
          };
          summary();
          if (assist)
            hint.textContent += '。识别成功后自动验证，也可手动完成。';
          let selecting = false;
          mark.onclick = () => {
            selecting = !selecting;
            mark.textContent = selecting ? '取消选择' : '选择校验点';
            if (selecting)
              help.textContent =
                '请点击后台已展开的菜单文字，避免选择个人信息。';
            else summary();
          };
          document.addEventListener(
            'click',
            (e) => {
              if (!selecting || e.composedPath().includes(host)) return;
              e.preventDefault();
              e.stopImmediatePropagation();
              const t = e.target;
              const v =
                t.closest('.avue-left,.avue-header,nav,[role=menu]') &&
                !t.closest('form,input,textarea')
                  ? t.innerText?.trim()
                  : '';
              if (!v || v.length > 32 || /\d{4}|@|密码|验证码|\n/.test(v)) {
                help.textContent = '请选择简短的固定菜单文字';
                return;
              }
              marker = v;
              window.dshRecord('mark', v);
              selecting = false;
              mark.textContent = '选择校验点';
              summary();
            },
            true,
          );
          start.onclick = () => {
            if (
              document.querySelector('input[type=password]')?.getClientRects()
                .length ||
              !document.querySelector('.avue-header,.avue-main,.avue-left')
            ) {
              help.textContent = '请先登录，看到后台导航后再完成录制。';
              return;
            }
            help.textContent = '正在用独立浏览器验证会话…';
            window.dshRecord('finish');
          };
        };
        start.onclick = begin;
        document.body.append(host);
        if (assist) begin();
      });
    },
    { factors: o.factors, marker, assist: o.assist },
  );
  note = '测试站无法打开，请检查网络';
  await page.goto(o.url, { waitUntil: 'domcontentloaded', timeout: 18000 });
  done('打开指定测试站');
  note = '录制已取消或超时';
  const until = Date.now() + o.ttl * 60000;
  while (Date.now() < until && !page.isClosed()) {
    stopCheck();
    sawForm ||= !!(await page.locator('input[type=password]:visible').count());
    if (started && (await signedIn(page, marker))) {
      if (finished) break;
      if (o.assist && sawForm && !attempted) {
        attempted = true;
        detector = execFile(
          'python3',
          ['tools/login_check.py'],
          { timeout: 36000 },
          (err, out) => {
            if (!err && out.trim() === 'true') finished = true;
          },
        );
        const saved = await readState(ctx, page, origin);
        detector.stdin.end(
          JSON.stringify({
            sawLoginForm: true,
            passwordVisible: false,
            hasSession: !!(
              saved.state.cookies.length ||
              saved.session.length ||
              saved.state.origins[0].localStorage.length
            ),
            navigationVisible: true,
            pageChanged: !page.url().includes('/login'),
            signOutVisible: !!(await page
              .getByText(/退出登录|退出系统/)
              .filter({ visible: true })
              .count()),
          }),
        );
      }
    }
    if (finished) {
      note = '登录尚未完成或校验文字不可见，请重新录制';
      throw Error('marker');
    }
    await page.waitForTimeout(400);
  }
  if (!finished || !started || !sawForm || page.isClosed())
    throw Error('cancel');
  done('确认登录表单消失且后台导航可见');
  return await readState(ctx, page, origin);
}
try {
  const state = o.record ? await capture() : o.storage;
  stopCheck();
  note = '不能恢复会话，请检查环境或重新录制';
  probe = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
    headless: true,
  });
  const { ctx, page } = await restored(probe, o.url, state);
  note = '会话核验未通过，请确认登录、网络及校验文字';
  try {
    await verify(page, o.url, marker);
  } catch (error) {
    if (
      [
        '已返回登录页，请重新录制',
        '用户信息未通过校验',
        '无法确认登录状态',
      ].includes(error.message)
    )
      note = error.message;
    throw error;
  }
  done('新窗口读取后台用户信息成功');
  done(marker ? '校验指定菜单文字' : '校验后台导航可见且未返回登录页');
  note = '登录后的公共流程校验未通过';
  await verifyFlow(page, o.checks, done);
  stopCheck();
  const fresh = await readState(ctx, page, origin);
  fs.writeFileSync(o.saveState, JSON.stringify(fresh), {
    mode: 0o600,
    flag: 'wx',
  });
  success = true;
  note = '独立浏览器复用成功，用户信息与后台导航均已验证';
} catch {
  if (stop) note = '已取消';
  details.push({ step: note, status: 'failed' });
} finally {
  detector?.kill();
  await probe?.close().catch(() => {});
  await browser?.close().catch(() => {});
  console.log(
    JSON.stringify({
      ok: success,
      note,
      details,
      marker,
      ms: Date.now() - begin,
    }),
  );
}
