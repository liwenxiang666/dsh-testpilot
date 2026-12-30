// Linux, isolated DSH only. Set DSH_HOME=$(mktemp -d /tmp/testpilot-smoke-XXXXXXXX)
// before installing and starting a clean host. Capture its log in $DSH_HOME/run.log.
// env -u DISPLAY -u WAYLAND_DISPLAY node tests/smoke-ui.mjs
import { chromium } from 'playwright-core';
import {
  readdirSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from 'node:fs';
import { strict as assert } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';

const home = process.env.DSH_HOME;
if (
  process.env.DISPLAY ||
  process.env.WAYLAND_DISPLAY ||
  process.env.DEBUG ||
  process.env.PWDEBUG
)
  throw Error('请在无显示、无调试日志的独立环境中运行');
if (
  !/^\/tmp\/testpilot-smoke-[a-zA-Z0-9]{8}$/.test(home || '') ||
  realpathSync(home) !== home ||
  lstatSync(home).uid !== process.getuid() ||
  lstatSync(home).mode & 0o077
)
  throw Error(
    '只允许以 mktemp -d /tmp/testpilot-smoke-XXXXXXXX 创建的私有临时 DSH_HOME',
  );
const root = home + '/testpilot';
const source = home + '/run.log';
const out = home + '/evidence';
const database = root + '/qa.db';
function privateFile(file) {
  assert.ok(
    realpathSync(file) === file &&
      lstatSync(file).isFile() &&
      lstatSync(file).nlink === 1 &&
      lstatSync(file).uid === process.getuid(),
  );
}
function blankId() {
  privateFile(database);
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    const spaces = db.prepare('select id, name from dsh_spaces').all();
    if (
      spaces.length !== 1 ||
      spaces[0].name !== '默认工作区' ||
      db.prepare('select 1 from dsh_assets limit 1').get() ||
      db.prepare('select 1 from dsh_roots limit 1').get() ||
      existsSync(root + '/demo') ||
      existsSync(out)
    )
      throw Error('需要全新测试工作区');
    return spaces[0].id;
  } finally {
    db.close();
  }
}
let browser, frame, page, restore;
const errors = [],
  summary = [];
let step = '启动';
function record(name, result = true) {
  summary.push({ name, result });
  step = name;
  console.log(name, result);
  writeFileSync(
    out + '/summary.json',
    JSON.stringify({ summary, errors }, null, 2),
  );
}
const load = () =>
  frame.evaluate(async () => {
    const ws = new URLSearchParams(location.hash.split('?')[1]).get('ws') || '';
    const data = await fetch(
      '/testpilot/api/dsh?ws=' + encodeURIComponent(ws),
    ).then((r) => r.json());
    return {
      active: !!data.active,
      ws: data.ws,
      records: data.rows.map((x) => ({
        kind: x.kind,
        name: x.name,
        url: x.url,
        id: x.id,
        script: x.script,
        version: x.version,
        env: x.env,
        status: x.status,
        checks: x.checks,
        token: x.token,
      })),
    };
  });
const button = (name, loc = frame) =>
  loc.getByRole('button', { name, exact: true });
const snap = async (n) => {
  await frame.locator('body').screenshot({ path: out + '/' + n + '.png' });
};
const check = async (command) => {
  step = command;
  await button(command).first().click();
};
const visit = async (name) => {
  step = '转至 ' + name;
  const elem = button(name, frame.locator('aside'));
  await elem.click();
  await frame.waitForFunction(
    (name) =>
      document
        .querySelector('aside [aria-current=true]')
        ?.getAttribute('aria-label') === name,
    name,
  );
  await frame.waitForTimeout(100);
  const info = await frame.locator('article').innerText();
  assert.ok(info.trim().length > 1);
  record('子页面 ' + name, '已加载');
};
const menu = async (name) => {
  step = '宿主 ' + name;
  await page.getByText(name, { exact: true }).first().click();
  await page
    .locator('iframe[title="' + name + '"]')
    .waitFor({ timeout: 18000 });
  const handle = await page
    .locator('iframe[title="' + name + '"]')
    .first()
    .elementHandle();
  frame = await handle.contentFrame();
  await frame.getByText('正在读取工作区…').waitFor({ state: 'hidden' });
  await frame.locator('aside').waitFor();
  record('DSH 菜单 ' + name);
};
const chooseDemo = async () => {
  if (await frame.locator('.pick-project').count()) await check('打开商城演示');
  else if (await frame.locator('.tp-start').count())
    await check('打开商城演示');
  else if (!(await frame.locator('.tp-guide').count()))
    await frame
      .getByLabel('切换工作区')
      .selectOption({ label: '云朵商城 · 演示' });
  await frame.locator('.tp-guide').waitFor();
};
async function runBatch(expected, label) {
  step = label;

  const submit = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      new URL(r.url()).pathname === '/testpilot/api/dsh' &&
      r.request().postDataJSON().op === 'run',
  );
  await check('开始回放');
  const response = await submit,
    body = await response.json();
  assert.equal(response.status(), 200);
  const request = response.request().postDataJSON();
  assert.equal(request.visible, false);
  const token = body.token;
  assert.ok(token);
  const submitted = request.ids;
  assert.equal(submitted.length, expected.length);
  let runs = [];
  for (let i = 0; i < 160; i++) {
    await page.waitForTimeout(350);
    let data = await load();
    runs = data.records.filter((r) => r.kind === 'run' && r.token === token);
    if (!data.active && runs.length >= expected.length) break;
  }
  assert.deepEqual(
    runs.map((r) => r.status),
    expected,
  );
  assert.ok(runs.every((r) => r.checks >= 1));
  const count = await frame.locator('article .notice').count();
  if (count)
    await frame
      .locator('article .notice')
      .first()
      .waitFor({ state: 'hidden', timeout: 11000 });
  await page.waitForTimeout(350);
  await snap(label);
  record(
    label,
    runs.map((r) => [r.name, r.status, r.checks]),
  );
  return runs;
}
async function detail(name, label) {
  step = label;
  const row = frame.locator('article tr').filter({ hasText: name }).first();
  await button('查看报告', row).click();
  await frame.locator('.p3-report').waitFor();
  const imgs = frame.locator('article figure img');
  await imgs.first().waitFor();
  const list = await imgs.evaluateAll(async (list) =>
    Promise.all(
      list.map(async (img) => {
        await img.decode();
        return [
          img.getAttribute('src').startsWith('/testpilot/api/dsh-file/'),
          img.naturalWidth,
          img.naturalHeight,
        ];
      }),
    ),
  );
  assert.ok(
    list.length >= 1 && list.every(([yes, w, h]) => yes && w > 300 && h > 100),
  );
  await snap(label);
  await button('查看原图').first().click();
  await frame.locator('dialog img').waitFor();
  await frame.locator('dialog img').evaluate((img) => img.decode());
  await snap(label + '-evidence');
  await button('关闭窗口').click();
  record(label + ' 截图', list);
}
try {
  if (existsSync(home + '/sessions') && readdirSync(home + '/sessions').length)
    throw Error('已有对话');
  const workspace = blankId();
  privateFile(source);
  const raw = readFileSync(source, 'utf8').replace(/\x1b\[[0-9;]*m/g, '');
  const urls =
    raw.match(/http:\/\/(?:127\.0\.0\.1|localhost):\d+[^\s"'<>]*/g) || [];
  const base = urls.find((v) => /token/i.test(v));
  const address = new URL(base);
  assert.ok(
    ['127.0.0.1', 'localhost'].includes(address.hostname) &&
      address.port &&
      !address.username &&
      !address.password,
  );
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      (existsSync('/usr/bin/google-chrome')
        ? '/usr/bin/google-chrome'
        : undefined),
  });
  page = await browser.newPage({ viewport: { width: 1640, height: 990 } });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push({ page: e.name, step }));
  page.on('response', (r) => {
    if (
      r.status() >= 400 &&
      new URL(r.url()).pathname.startsWith('/testpilot/')
    )
      errors.push({ step, code: r.status() });
  });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.getByText('项目测试管理', { exact: true }).first().waitFor();
  const next = page.getByRole('button', { name: /^(继续|Continue)$/ });
  await next.waitFor({ timeout: 3500 }).catch(() => {});
  if (await next.isVisible()) await next.click();
  // The host creates its optional sign-in dialog asynchronously after onboarding.
  const welcome = page.getByText(/^(开始使用|Get started)$/i).first();
  await welcome.waitFor({ state: 'visible', timeout: 8500 }).catch(() => {});
  if (await welcome.isVisible()) {
    await page.getByRole('button', { name: /^(关闭|Close)$/i }).click();
    await welcome.waitFor({ state: 'hidden' });
  }
  // Check the exact local database identity before opening a panel or sending any POST.
  const origin = new URL(base).origin;
  assert.ok(new URL(page.url()).origin === origin);
  const current = await page.evaluate(async () =>
    fetch('/testpilot/api/dsh').then((r) => r.json()),
  );
  assert.ok(
    current.spaces.length === 1 &&
      current.ws === workspace &&
      current.spaces[0].id === workspace &&
      !current.active &&
      !current.rows.length &&
      !current.versions.length &&
      !current.tasks.length,
  );
  assert.ok(blankId() === workspace);
  mkdirSync(out, { mode: 0o700 });
  step = '内置原生测试组件';
  const nativeLoaded = await page.evaluate(async () => {
    const r = await fetch('/testpilot-native-ui.mjs');
    if (!r.ok || !r.headers.get('content-type')?.includes('javascript')) return false;
    const js = await r.text();
    return js.length > 1000 && js.trim() !== 'export default null;';
  });
  assert.ok(nativeLoaded);
  record(step);
  await menu('项目测试管理');
  assert.ok(new URL(frame.url()).origin === origin);
  await frame.locator('aside').waitFor();
  await frame.locator('.tp-start').waitFor();
  {
    const ready = frame.getByText('已就绪', { exact: true });
    const install = button('安装浏览器');
    await ready.or(install).first().waitFor();
    if (await install.isVisible()) {
      await install.click();
      await ready.waitFor({ timeout: 630000 });
      record('首次安装浏览器或录像组件');
    } else await ready.waitFor();
    await snap('welcome');
    await frame.getByLabel('AI 模型').selectOption('codex');
    record('新装引导与浏览器就绪');
  }
  await chooseDemo();
  await snap('demo');
  await button('检查环境').click();
  await frame.getByLabel('AI 模型').selectOption('dsh');
  await button('完成').click();
  record('演示工作区与模型切换');
  for (const p of [
    '项目文档',
    '项目知识库',
    '源码管理',
    '需求分析',
    '版本分析',
    '回归清单',
    '模块需求',
    '测试点',
    '需求审批',
    '测试点审批',
    '变更复核',
    '项目概览',
  ])
    await visit(p);
  await menu('Web 自动化测试');
  assert.ok(new URL(frame.url()).origin === origin);
  await chooseDemo();
  for (const p of [
    '测试概览',
    '环境配置',
    '登录状态',
    '公共流程',
    '自主测试',
    '自动化用例',
    '逐步调试',
    '测试报告',
    '覆盖率分析',
    '测试套件',
  ])
    await visit(p);
  await check('执行套件');
  await runBatch(['通过', '通过', '通过'], '01-suite');
  await visit('测试报告');
  await frame
    .locator('article tr')
    .filter({ hasText: '限购两件并计算合计' })
    .first()
    .waitFor();
  await snap('02-reports');
  await detail('限购两件并计算合计', '03-case');
  await visit('自动化用例');
  const bug = '故障演练 · 识别购物车少计金额';
  const tr = frame.locator('article tr').filter({ hasText: bug }).first();
  await button('执行', tr).click();
  const failed = await runBatch(['有问题'], '04-failed');
  await detail(bug, '05-failure');
  let text = await frame.locator('.p3-report').innerText();
  assert.ok(text.includes('129.00') && text.includes('258.00'));
  record('金额错误被识别', '预期 ¥258.00，实际 ¥129.00');
  const file = realpathSync(
    (await load()).records.find(
      (x) => x.kind === 'env' && x.name === '云朵商城 · 本地原型',
    ).url,
  );
  assert.ok(file === root + '/demo/shop.html');
  privateFile(file);
  const baseline = readFileSync(file, 'utf8');
  assert.ok(
    baseline ===
      readFileSync(new URL('../demo/shop.html', import.meta.url), 'utf8'),
  );
  const patched = baseline.replace(
    "el('simulate').checked ? Math.min(1, qty) : qty",
    'qty',
  );
  assert.notEqual(baseline, patched);
  restore = () => {
    if (readFileSync(file, 'utf8') === patched) writeFileSync(file, baseline);
  };
  writeFileSync(file, patched);
  await check('重新执行');
  const retested = await runBatch(['通过'], '06-retest');
  assert.equal(retested[0].script, failed[0].script);
  assert.equal(retested[0].version, failed[0].version);
  await detail(bug, '07-repaired');
  await check('更多操作');
  await check('复测对比');
  await frame.locator('dialog img').first().waitFor();
  await snap('08-compare');
  await check('标出像素差异');
  await frame.locator('.i-diff canvas').waitFor();
  await snap('09-diff');
  record(
    '原用例同版本定向复测与像素对比',
    await frame.locator('.i-diff p').innerText(),
  );
  restore();
  restore = null;
  await button('关闭窗口').click();
  await visit('覆盖率分析');
  await snap('10-coverage');

  assert.deepEqual(errors, []);
  record('完成');
} catch (error) {
  // Never print an exception or a browser URL. The first navigation contains a private token.
  console.error(error.name, error.stack?.split("\n").filter(line=>line.includes("smoke-ui.mjs:")).map(line=>line.match(/mjs:\d+/)?.[0]));
  if (page && existsSync(out)) await page.screenshot({path: out + "/diagnostic.png"}).catch(()=>{});
  console.error('TestPilot 验证中止，请检查全新临时工作区和当前步骤', step);
  process.exitCode = 1;
} finally {
  try {
    restore?.();
  } finally {
    await browser?.close();
  }
}
