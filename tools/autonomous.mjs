import { existsSync } from 'node:fs';
// One role, one browser. Only bounded observations and redacted evidence cross this pipe.
import { chromium } from 'playwright-core';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prototype } from './prototype.mjs';
import {
  restored,
  verify,
  verifyFlow,
  readState,
  protect,
} from './session-state.mjs';
import { evaluate } from './vendor/dsh-test-plugin/assertions.js';
import { checkPercentage } from './p3-actions.mjs';

let cfg,
  browser,
  ctx,
  page,
  server,
  address,
  origin,
  manual,
  mPage,
  state,
  session,
  frame = 0;
const known = new Map();
let monitor,
  account = '';
const assertActions = [
  'text',
  'contains',
  'value',
  'attribute',
  'visible',
  'hidden',
  'enabled',
  'disabled',
  'count',
];
const chrome = (headless) =>
  chromium.launch({ headless, executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined) });
const sensitiveText =
  /[\w.+-]+@[\w.-]+|(?:bearer\s+)?[\w-]{24,}|(?:\d[ \-]?){7,}\d|(?:password|token|secret|验证码|密码|密钥|口令|姓名|收件人|详细地址|身份证|手机号|联系人)\s*[:=：]?\s*\S+/gi;
function clean(x) {
  const text = String(x ?? '')
    .replace(sensitiveText, '***')
    .trim()
    .slice(0, 200);
  return cfg?.local ? text : text.replace(/\d{4,}/g, '***');
}
function route(value) {
  try {
    let u = new URL(value);
    if (u.origin !== origin) return '外部地址';
    const safe = (p) =>
      clean(decodeURIComponent(p))
        .split('/')
        .map((s) => (/^\d+$|[=@?#]|[^\x00-\x7F]/.test(s) ? '***' : s))
        .join('/');
    return (
      u.origin +
      (cfg.local ? clean(decodeURIComponent(u.pathname)) : safe(u.pathname)) +
      (u.hash.startsWith('#/') ? safe(u.hash.split('?')[0]) : '')
    );
  } catch {
    return '已隐藏';
  }
}
// Only retain the business envelope verdict, never response bodies or account identifiers.
async function envelope(response, entry) {
  if (
    cfg.local ||
    entry.status !== 200 ||
    !['xhr', 'fetch'].includes(response.request().resourceType())
  )
    return;
  const headers = response.headers();
  if (!/json/i.test(headers['content-type'] || '')) return;
  if (Number(headers['content-length']) > 2_000_000) {
    entry.business = '响应过大，业务状态待核对';
    return;
  }
  const data = await response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return;
  const code = Object.hasOwn(data, 'code') ? String(data.code) : '';
  if (code === '401' || code === '403') entry.denied = Number(code);
  if (
    data.success === false ||
    data.ok === false ||
    data.error === true ||
    (code && !/^(?:0+|200|ok|success)$/i.test(code))
  ) {
    entry.business =
      '业务响应异常' + (/^\d{1,5}$/.test(code) ? ' ' + code : '');
  }
}
// The request pool belongs to this browser context. Old callbacks cannot affect a new case.
function trace(c) {
  const pool = { pending: new Map(), traffic: [], denied: 0, error: '' };
  const active = (r) =>
    monitor === pool && ['document', 'xhr', 'fetch'].includes(r.resourceType());
  c.on('request', (r) => {
    if (active(r)) pool.pending.set(r, Date.now());
  });
  const complete = async (r, blocked) => {
    if (!active(r) || !pool.pending.has(r)) return;
    const start = pool.pending.get(r);
    const entry = {
      method: r.method(),
      url: route(r.url()),
      status: 0,
      blocked,
      ms: Date.now() - start,
      at: new Date().toISOString(),
    };
    try {
      if (!blocked) {
        const response = await r.response();
        entry.status = response.status();
        await envelope(response, entry);
      }
    } catch {
      entry.business = '无法验证业务响应';
    } finally {
      if (pool.pending.delete(r) && monitor === pool) {
        const code = entry.denied || entry.status;
        if (code === 401 || code === 403) pool.denied = code;
        if (entry.business || blocked || entry.status >= 400)
          pool.error ||= entry.business || '请求失败或被只读策略拦截';
        if (pool.traffic.length < 150) pool.traffic.push(entry);
        else pool.error = '请求记录达到上限，请缩小测试范围';
      }
    }
  };
  c.on('requestfinished', (r) => complete(r, false));
  c.on('requestfailed', (r) => complete(r, true));
  c.on('page', (p) => {
    if (p !== page) p.close().catch(() => {});
  });
  return pool;
}
async function networkError() {
  const stop = Date.now() + 3500;
  while (monitor.pending.size && Date.now() < stop)
    await new Promise((r) => setTimeout(r, 55));
  if (monitor.pending.size) {
    for (const [r, t] of monitor.pending) {
      if (monitor.traffic.length < 150)
        monitor.traffic.push({
          method: r.method(),
          url: route(r.url()),
          status: 0,
          blocked: false,
          ms: Date.now() - t,
          at: new Date().toISOString(),
        });
    }
    monitor.pending.clear();
    monitor.error = '关键请求未完成，无法核对执行结果';
  }
  return monitor.denied
    ? '接口返回 HTTP 或业务码 ' + monitor.denied + '，不能据此判断业务结果'
    : monitor.error;
}
function identity(saved) {
  const item = saved?.state?.origins
    ?.find((x) => x.origin === origin)
    ?.localStorage?.find((x) => x.name.toLowerCase() === 'userid');
  if (!item) return '';
  let raw = item.value;
  try {
    raw = JSON.parse(raw);
  } catch {}
  const id = typeof raw === 'object' ? (raw?.content ?? raw?.value) : raw;
  return ['string', 'number'].includes(typeof id) &&
    !/^(null|undefined|0)$/i.test(String(id))
    ? String(id).trim()
    : '';
}
function challenge(reason) {
  if (!state || (!cfg.marker && !account))
    return { error: '缺少可核对身份的登录状态，请先录制登录并设置身份标记' };
  return { challenge: reason };
}
const needsLogin = async () =>
  !cfg.local &&
  (/[/#](login|lock)([/?#]|$)/i.test(page.url()) ||
    (await page
      .locator(
        'input[type=password]:visible,input[placeholder*="验证码"]:visible,iframe[src*="captcha"]:visible',
      )
      .count()) > 0);
async function start() {
  monitor = null;
  known.clear();
  await ctx?.close();
  session = randomUUID();
  if (state) ({ ctx, page } = await restored(browser, address, state));
  else {
    ctx = await browser.newContext({
      serviceWorkers: 'block',
      acceptDownloads: false,
      viewport: { width: 1440, height: 930 },
    });
    await protect(ctx, origin);
    page = await ctx.newPage();
  }
  page.setDefaultTimeout(3400);
  page.setDefaultNavigationTimeout(13000);
  monitor = trace(ctx);
  if (state) {
    try {
      await verify(page, address, cfg.marker);
      await verifyFlow(page, cfg.loginChecks);
    } catch {
      return challenge('登录状态或公共校验未通过，请人工确认登录和角色');
    }
  } else {
    const r = await page.goto(address, { waitUntil: 'domcontentloaded' });
    if (!r?.ok()) return { error: '入口不可用 HTTP ' + (r?.status() || 0) };
  }
  await settle();
  return observe();
}
async function settle() {
  await page.waitForLoadState('domcontentloaded', { timeout: 5000 });
  await page.waitForTimeout(cfg.local ? 160 : 450);
  await page.waitForLoadState('networkidle', { timeout: 1250 }).catch(() => {});
}
const privateInputs =
  'input[type=password],input[type=file],input[type=hidden],input[autocomplete*="password"],input[autocomplete="one-time-code"],[name*="secret" i],[name*="token" i],[name*="password" i],[placeholder*="验证码"],[placeholder*="密码"]';
const personal =
  '.avue-header,.el-dropdown-menu,.user-info,.avatar,[class*=user-name],[class*=user-info],[class*=address-info],td,[role=cell],[role=gridcell],.el-table__body,.el-select-dropdown__item';
const protectedNodes = () => privateInputs + (!cfg.local ? ',' + personal : '');
async function shot() {
  if (
    !page ||
    page.isClosed() ||
    (await needsLogin()) ||
    new URL(page.url()).origin !== origin
  )
    return '';
  const file = String(++frame) + '.jpg';
  // Mask sensitive fields and text even if nested inside a table or toast.
  const marker = 'data-dsh-' + randomUUID().slice(0, 8);
  await page.evaluate(
    ({ marker, remote, privateSelector }) => {
      for (const el of document.querySelectorAll('body *')) {
        if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
        let s = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.nodeValue)
          .join(' ');
        if (
          /[\w.+-]+@[\w.-]+|[\w-]{24,}|(?:\d[ \-]?){7,}\d|口令|验证码|密码|密钥|token|身份证|姓名|收件人|详细地址|联系人|手机号/i.test(
            s,
          ) ||
          el.matches(privateSelector) ||
          (remote &&
            (/\d{4,}/.test(s) ||
              el.matches(
                'select,.el-form-item__error,.el-message__content,.el-tooltip__popper',
              )))
        )
          el.setAttribute(marker, '');
        // Independent nodes can form a single phone number or verification code.
        if (
          el.childElementCount > 0 &&
          el.childElementCount < 8 &&
          el.textContent.length <= 96 &&
          /[\w.+-]+@[\w.-]+|(?:\d[ \-]?){7,}\d|验证码|密码|口令|身份证|手机号/.test(
            el.textContent,
          )
        )
          el.setAttribute(marker, '');
      }
    },
    { marker, remote: !cfg.local, privateSelector: protectedNodes() },
  );
  try {
    await page.screenshot({
      type: 'jpeg',
      quality: 78,
      path: join(cfg.folder, file),
      animations: 'disabled',
      timeout: 7000,
      mask: [
        page.locator(
          '[' +
            marker +
            ']:visible,input:visible,textarea:visible,[contenteditable=true]:visible,iframe:visible,canvas:visible,video:visible,img:visible',
        ),
      ],
      maskColor: '#d1d7e1',
    });
  } finally {
    await page
      .evaluate(
        (m) =>
          document
            .querySelectorAll('[' + m + ']')
            .forEach((el) => el.removeAttribute(m)),
        marker,
      )
      .catch(() => {});
  }
  return cfg.base + file;
}
async function observe() {
  const failure = await networkError();
  if ((await needsLogin()) || monitor.denied === 401)
    return challenge('站点要求重新登录或验证');
  if (failure) return { error: failure };
  if (new URL(page.url()).origin !== origin)
    return { error: '页面已离开指定环境' };
  const data = await page.evaluate(
    ({ sensitive, local }) => {
      const visible = (n) =>
        n.getClientRects().length > 0 &&
        getComputedStyle(n).visibility !== 'hidden';
      const selector = (el) => {
        const trail = [];
        for (let p = el; p && p !== document.body; p = p.parentElement) {
          // A long id would be redacted on return. Use the nearest safe parent
          // and a structural path instead of silently discarding the control.
          const stable =
            /^[A-Za-z][A-Za-z0-9_-]{0,22}$/.test(p.id) &&
            !/\d{4,}/.test(p.id);
          if (
            p.id &&
            stable &&
            document.querySelectorAll('#' + CSS.escape(p.id)).length === 1
          ) {
            trail.unshift('#' + CSS.escape(p.id));
            break;
          }
          const peers = Array.from(p.parentElement?.children || []).filter(
            (s) => s.tagName === p.tagName,
          );
          trail.unshift(
            p.localName +
              (peers.length > 1
                ? ':nth-of-type(' + (peers.indexOf(p) + 1) + ')'
                : ''),
          );
        }
        return trail.join(' > ') || 'body';
      };
      const out = [];
      const candidates = document.querySelectorAll(
        'button, input, select, textarea, a, label, th, h1,h2,h3, [role], [tabindex], [data-rate], [onclick], .el-menu-item,.el-submenu__title, [data-testid], output, td [class$="-value"], [id], span, strong, p, td' +
          (local ? ', td div:not(:has(*))' : ''),
      );
      // Floating editors are often after hundreds of table rows in DOM order.
      // Reserve their controls before either of the observation limits applies.
      const overlays = 'dialog, [role=dialog], [role=alertdialog], [aria-modal=true], [popover], [role=listbox]';
      const foreground = new Set();
      for (const panel of document.querySelectorAll(overlays)) {
        if (visible(panel)) foreground.add(panel);
      }
      const inside = new Set();
      if (foreground.size) {
        for (const node of candidates) {
          if (foreground.has(node.closest(overlays)) && visible(node)) inside.add(node);
        }
      }
      const nodes = inside.size ? new Set([...inside, ...candidates]) : candidates;
      for (const n of nodes) {
        const span =
          n.matches('td[rowspan]') &&
          /^\d{1,3}$/.test(n.getAttribute('rowspan'))
            ? n.getAttribute('rowspan')
            : '';
        const restricted =
          n.closest('script,style,svg,option,' + sensitive) ||
          n.querySelector(sensitive);
        if (!span && restricted) continue;
        // Real sites expose only table geometry. On an isolated prototype a
        // non-sensitive merged cell also has ordinary text and identity checks.
        let position = '';
        if (span) {
          const header = n
            .closest('table')
            ?.tHead?.rows?.[0]?.cells?.[n.cellIndex]?.innerText?.trim();
          const section = n.parentElement.sectionRowIndex + 1;
          const col = n.cellIndex + 1;
          position = '第' + section + '行第' + col + '列 ' +
            (local && header?.length <= 28 ? header : '合并单元格');
          if (!local || restricted) {
            if (visible(n))
              out.push({
                tag: 'td',
                show: true,
                span,
                hint: position,
                selector: selector(n),
                interactive: false,
                onlySpan: true,
              });
            if (out.length >= 420) break;
            continue;
          }
        }
        const tag = n.localName,
          show = visible(n);
        if (!show && !n.id) continue;
        const interactive =
          n.matches(
            'button,input,select,a,textarea,[role],[onclick],[tabindex],.el-menu-item,.el-submenu__title',
          ) || getComputedStyle(n).cursor === 'pointer';
        if (
          !local &&
          !n.matches(
            'button,input,select,textarea,a,label,th,h1,h2,h3,[role=button],[role=tab],[role=menuitem],.el-menu-item,.el-submenu__title,.el-tabs__item',
          )
        )
          continue;
        const text = (
          (local && n.getAttribute('aria-label')) ||
          n.placeholder ||
          n.getAttribute('aria-label') ||
          (tag === 'select' && !local ? '' : n.innerText) ||
          n.title ||
          ''
        )
          .trim()
          .replace(/\s+/g, ' ');
        if (
          (!span && !interactive && (!text || text.length > 72) && !n.id) ||
          (!local &&
            ((!interactive && text.length > 60) ||
              n.querySelector('td, input[type=password]')))
        )
          continue;
        const hint =
          text.slice(0, 72) ||
          n.getAttribute('data-testid') ||
          n.getAttribute('data-rate') ||
          n.id ||
          n.name ||
          (span ? '合并单元格' : '');
        if ((!hint && !interactive) || (!local && (!hint || text.length > 60)))
          continue;
        out.push({
          tag,
          show,
          foreground: inside.has(n),
          field: local && tag === 'input'
            ? n.type === 'range'
              ? '滑块（非输入框）' + (n.max ? ' 上限 ' + n.max : '')
              : n.type === 'text' || n.type === 'number'
                ? '输入框 ' + n.type
                : n.type
            : '',
          interactive,
          hint,
          position,
          span,
          role: n.getAttribute('role'),
          type: n.type,
          name: n.getAttribute('name'),
          text,
          selector: selector(n),
          disabled: !!n.disabled,
          state:
            n.getAttribute('aria-selected') !== null
              ? 'aria-selected=' + n.getAttribute('aria-selected')
              : interactive && /(active|selected|checked)/i.test(n.className)
                ? 'class=' + String(n.className).slice(0, 66)
                : '',
          options:
            local && tag === 'select'
              ? [...n.options].slice(0, 12).map((o) => o.text + '=' + o.value)
              : undefined,
        });
        if (out.length >= 420) break;
      }
      return out;
    },
    { sensitive: protectedNodes(), local: cfg.local },
  );
  known.clear();
  const controls = [];
  const times = new Map();
  for (const [i, x] of data.entries()) {
    const hint = x.position
        ? [clean(x.position), clean(x.hint)].filter(v => v && !v.includes('***')).join(' ') || x.tag
        : clean(x.hint) || x.tag,
      k = x.tag + hint + (x.span || '');
    times.set(k, (times.get(k) || 0) + 1);
    if (
      times.get(k) > 3 ||
      hint.includes('***') ||
      clean(x.selector) !== x.selector
    )
      continue;
    known.set(String(i + 1), x);
    controls.push(
      [
        String(i + 1),
        x.tag +
          (x.interactive ? ' 可操作' : '') +
          (x.foreground ? ' 浮层内' : '') +
          (x.field ? ' ' + clean(x.field) : '') +
          (!x.show ? ' 已隐藏' : '') +
          (x.disabled ? ' 禁用' : ''),
        hint,
        x.span ? '合并单元格 rowspan=' + x.span + (x.onlySpan ? ' 仅可检查行数' : '') : '',
        clean(x.state),
        x.options?.map(clean).filter((v) => !v.includes('***')),
      ].filter(Boolean),
    );
    if (controls.length >= 170) break;
  }
  const screenshot = await shot();
  const late = await networkError();
  if (!screenshot || late)
    return { error: late || '观察期间页面已变化，无法保存证据' };
  return { controls, url: route(page.url()), screenshot };
}
function checkValue(action, actual, expected, evidence) {
  const id = randomUUID(),
    binding = { case_run_id: session, step_id: id, phase: 'test' };
  const result = evaluate(
    {
      step_id: 'check',
      assertion: {
        observation_ref: id + '.read',
        literal: expected,
        operator: action === 'contains' ? 'contains' : 'eq',
      },
    },
    {
      case_run_id: session,
      session_id: session,
      applied_revisions: [1],
      steps: [
        {
          step_id: id,
          phase: 'test',
          observations: [
            {
              output_name: 'read',
              context_id: session,
              binding,
              value: actual,
              observation_id: id,
              evidence_refs: evidence ? [evidence] : [],
            },
          ],
        },
      ],
    },
  );
  return checkPercentage(result, actual, expected, action);
}
function matches(el, { control, sensitive, local, flow }) {
  if (!el.isConnected) return false;
  if (!flow && control.onlySpan)
    return (
      el.matches('td[rowspan]') && el.getAttribute('rowspan') === control.span
    );
  if (el.closest(sensitive) || el.querySelector(sensitive)) return false;
  if (flow) return true;
  if (control.span && el.getAttribute('rowspan') !== control.span) return false;
  const text = (
    (local && el.getAttribute('aria-label')) ||
    el.placeholder ||
    el.getAttribute('aria-label') ||
    (el.localName === 'select' && !local ? '' : el.innerText) ||
    el.title ||
    ''
  )
    .trim()
    .replace(/\s+/g, ' ');
  return (
    control.tag === el.localName &&
    control.role === el.getAttribute('role') &&
    control.type === el.type &&
    control.name === el.getAttribute('name') &&
    control.text === text &&
    control.disabled === !!el.disabled &&
    control.show ===
      (el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility !== 'hidden')
  );
}
async function step(cmd) {
  const start = Date.now(),
    s = cmd.step,
    a = s.action,
    v = String(s.value ?? ''),
    control = known.get(String(s.target));
  const row = {
    action: a,
    label: clean(s.label || a),
    at: new Date().toISOString(),
    beforeUrl: route(page.url()),
    status: '无法执行',
  };
  const block = (note) => ({
    step: {
      ...row,
      status: '无法执行',
      note,
      actual: note,
      ms: Date.now() - start,
    },
    error: note,
  });
  if (await needsLogin()) return challenge('需要人工登录');
  const initialError = await networkError();
  if (initialError) return block(initialError);
  if (!cmd.flow && !control) return block('页面控件编号已变化');
  if (
    !cmd.flow &&
    control.onlySpan &&
    !(a === 'attribute' && s.attribute === 'rowspan')
  )
    return block('站点单元格仅可核对合并行数');
  const target = cmd.flow ? s.target : control.selector;
  if (
    !target ||
    target.length > 420 ||
    clean(target) !== target ||
    (clean(v) !== v && v.trim() !== '') ||
    (!cfg.local && cmd.flow && !assertActions.includes(a))
  )
    return block('该步骤超出本次只读范围');
  const l =
    cmd.flow && s.strategy === '文本'
      ? page.getByText(target, { exact: true })
      : cmd.flow && s.strategy === '测试 ID'
        ? page.getByTestId(target)
        : page.locator('css=' + target);
  row.target = cmd.flow ? clean(target) : clean(control.hint) || clean(target);
  row.before = await shot();
  if (!row.before) return block('缺少操作前证据，请检查页面状态');
  try {
    const n = await l.count();
    if (n !== 1 && a !== 'count' && !(a === 'hidden' && cmd.flow))
      return block(n ? '目标不唯一，需重新定位' : '目标已离开页面');
    const element = n === 1 ? await l.elementHandle() : null;
    if (
      element &&
      !(await element.evaluate(matches, {
        control,
        sensitive: protectedNodes(),
        local: cfg.local,
        flow: !!cmd.flow,
      }))
    )
      return block('控件已变化或包含敏感信息，请重新观察页面');
    if (
      !cfg.local &&
      (a === 'value' ||
        (element &&
          ['text', 'contains'].includes(a) &&
          (await element.evaluate((e) =>
            e.matches('select,textarea,[contenteditable=true]'),
          ))))
    )
      return block('站点输入内容不作为可外送的断言证据');
    if (assertActions.includes(a)) {
      if (
        a === 'attribute' &&
        !/^(?:aria-(selected|expanded|checked|disabled)|class|title|maxlength|placeholder|disabled|hidden|rowspan)$/.test(
          s.attribute || '',
        )
      )
        return block('未开放该属性读取');
      if (
        (a === 'contains' && !v.trim()) ||
        (a === 'count' && !/^\d+$/.test(v))
      )
        return block('断言缺少有效的预期值');
      const read = {
        text: () => l.innerText(),
        contains: () => l.innerText(),
        value: () => l.inputValue(),
        count: () => l.count(),
        visible: () => l.isVisible(),
        hidden: () => l.isHidden(),
        enabled: () => l.isEnabled(),
        disabled: () => l.isDisabled(),
        attribute: () => l.getAttribute(s.attribute),
      };
      const expected = ['visible', 'hidden', 'enabled', 'disabled'].includes(a)
        ? true
        : a === 'count'
          ? Number(v)
          : v;
      let actual, verdict;
      do {
        actual = await read[a]();
        if (typeof actual === 'string') actual = actual.trim();
        verdict = checkValue(a, actual, expected, row.before);
        if (verdict.status !== 'FAIL' || Date.now() - start > 2400) break;
        await page.waitForTimeout(170);
      } while (true);
      row.after = await shot();
      const confirmed = await read[a]();
      if (
        (typeof confirmed === 'string' ? confirmed.trim() : confirmed) !==
        actual
      )
        return block('截图时断言结果已变化，请复验');
      verdict = checkValue(a, actual, expected, row.after);
      const words = {
        visible: '可见',
        hidden: '隐藏',
        enabled: '可用',
        disabled: '禁用',
      };
      row.expected = words[a] || clean(expected);
      row.actual = words[a]
        ? actual
          ? words[a]
          : {
              visible: '隐藏',
              hidden: '可见',
              enabled: '禁用',
              disabled: '可用',
            }[a]
        : clean(actual);
      if (row.actual.includes('***'))
        return block('本次校验涉及敏感信息，仅可人工复核');
      row.status =
        { PASS: '通过', FAIL: '有问题' }[verdict.status] || '无法执行';
      row.assertion = true;
      row.note = verdict.reason;
      row.engine = 'dsh-test-plugin 0.17.0';
    } else {
      if (
        !['click', 'fill', 'select', 'press', 'reload'].includes(a) ||
        (!cfg.local &&
          (!['click', 'fill', 'select'].includes(a) ||
            /保存|确认|提交|新增|编辑|修改|删除|同步|覆盖|提现|充值|导出|发送|退款|登录|退出|清理|启用|停用|发布|审核|授权/.test(
              row.target,
            )))
      )
        return block('只读测试已拦截可能改变业务数据的操作');
      if (
        !cfg.local &&
        a === 'click' &&
        !/查询|搜索|重置|筛选|列表|商品|查看|明细|详情|切换|关闭|取消|返回|展开|收起|下一页|上一页|财务/.test(
          row.target,
        )
      )
        return block('未确认该站点操作为只读');
      if (!cmd.flow && (!control.show || !control.interactive))
        return block('请先定位可见且可交互的控件');
      if (a === 'reload') await page.reload();
      if (a === 'click') await element.click({ timeout: 3000 });
      if (a === 'fill') {
        const slider = await element.evaluate((el) => el.matches('input[type=range]'));
        await element.fill(v, { timeout: 3000 });
        if (slider && Number(await element.inputValue()) !== Number(v))
          return block('滑块未接受目标值，请核对输入框和滑块范围');
      }
      if (a === 'select') await element.selectOption(v, { timeout: 3000 });
      if (a === 'press') {
        if (!['Enter', 'Escape', 'Tab'].includes(v))
          return block('不支持该快捷键');
        await l.press(v);
      }
      await settle();
      known.clear();
      row.actual = '已完成操作';
      row.status = '通过';
    }
    if ((await needsLogin()) || monitor.denied === 401)
      return {
        ...challenge('页面要求人工登录'),
        step: { ...row, status: '无法执行', note: '需要人工确认' },
      };
    if (!row.assertion) row.after = await shot();
    row.url = route(page.url());
    row.ms = Date.now() - start;
    if (!row.after) return block('缺少操作后证据，请检查页面状态');
    const failure = await networkError();
    if (failure) return block(failure);
    const replay = {
      action: a,
      label: row.label,
      target,
      value: v,
      attribute: a === 'attribute' ? s.attribute : '',
      strategy: cmd.flow ? s.strategy || 'CSS' : 'CSS',
    };
    return { step: row, replay };
  } catch {
    return block('定位失败或操作超时，请核对目标与环境');
  }
}
async function command(c) {
  if (c.op === 'start') {
    cfg = c;
    address = c.url;
    state = c.storage ? JSON.parse(await readFile(c.storage, 'utf8')) : null;
    if (c.local) ({ server, address } = await prototype(c.url));
    origin = new URL(address).origin;
    account = identity(state);
    browser = await chrome(true);
    return start();
  }
  if (c.op === 'reset') return start();
  if (c.op === 'observe') return observe();
  if (c.op === 'step') return step(c);
  if (
    c.op === 'open' &&
    !cfg.local &&
    !cfg.scheduled &&
    state &&
    (cfg.marker || account)
  ) {
    if (!manual?.isConnected()) {
      manual = await chrome(false);
      const mc = await manual.newContext({
        serviceWorkers: 'block',
        acceptDownloads: false,
      });
      await protect(mc, origin, true);
      mPage = await mc.newPage();
      await mPage.goto(address, {
        waitUntil: 'domcontentloaded',
        timeout: 15000,
      });
    }
    return { opened: true };
  }
  if (c.op === 'resume' && manual?.isConnected() && !mPage.isClosed()) {
    const replacement = await readState(mPage.context(), mPage, origin);
    if (account && account !== identity(replacement))
      return { challenge: '登录身份与本轮身份不一致，请切换到指定账号' };
    state = replacement;
    await manual.close();
    return start();
  }
  return { challenge: '请先打开接管窗口，完成登录后再继续' };
}
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
try {
  for await (const line of input) {
    const c = JSON.parse(line);
    if (c.op === 'close') break;
    let r;
    try {
      r = await command(c);
    } catch {
      r = { error: '浏览器操作未完成，请检查环境或重新录制登录状态' };
    }
    process.stdout.write(
      JSON.stringify({ ...r, network: monitor?.traffic.splice(0) || [] }) +
        '\n',
    );
  }
} finally {
  await Promise.allSettled([ctx?.close(), manual?.close(), browser?.close()]);
  server?.close();
}
