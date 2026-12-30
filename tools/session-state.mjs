// Only the registered origin can receive state. Keep form input and page contents out of logs.
import fs from 'node:fs';
const shell =
  '.avue-contail .avue-header:visible,.avue-layout .avue-left:visible,.avue-main:visible';
const fields =
  'input[type=password]:visible,input[placeholder*="验证码"]:visible';
const inactive = (p) => /(?:^|[/#])(?:login|lock)(?:[/?#]|$)/i.test(p.url());
// A few administrative APIs mutate state on GET. Reject action routes and
// query commands too, even when they are same-origin and use a read verb.
export function safeReadRequest(address, origin, method) {
  if (!['GET', 'HEAD'].includes(method)) return false;
  try {
    const url = new URL(address);
    if (url.origin !== origin || url.username || url.password) return false;
    const pathname = decodeURIComponent(url.pathname);
    const asset =
      /\.(?:css|js|mjs|woff2?|ttf|svg|png|jpe?g|webp|gif|ico)$/i.test(pathname);
    const unsafe =
      /(?:^|[_.:/-])(?:save|delete|del(?=$|[_.:/-])|remove|update|export|import|sync|confirm|create|insert|submit|approve|push|publish|send|logout|signout|reset|revoke|cancel|modify|upload|download|enable|disable|pay|refund|execute|保存|删除|修改|确认|导出|同步|提交|重置|登出)/i;
    return (
      (asset || !unsafe.test(pathname)) &&
      ![...url.searchParams].some(
        ([k, v]) =>
          unsafe.test(k) ||
          (/^(?:action|command|op|operation|method|cmd|do)$/i.test(k) &&
            unsafe.test(v)),
      )
    );
  } catch {
    return false;
  }
}
export function protect(ctx, origin, interactive = false) {
  if (ctx.routeWebSocket) ctx.routeWebSocket('**/*', (s) => s.close());
  return ctx.route('**/*', (route) => {
    const r = route.request(),
      u = new URL(r.url());
    const login =
      interactive &&
      r.method() === 'POST' &&
      /\/auth\/oauth\/token\/?$/.test(u.pathname);
    return u.origin === origin &&
      (safeReadRequest(r.url(), origin, r.method()) || login)
      ? route.continue()
      : route.abort();
  });
}
export async function readState(ctx, page, origin) {
  if (new URL(page.url()).origin !== origin) throw Error('站点发生变化');
  const state = await ctx.storageState();
  const site = state.origins.find((x) => x.origin === origin);
  const local =
    site?.localStorage.filter((x) =>
      /^(qushiyun-(switchTenantId(_local)?|access_token|expires_in|refresh_token)|access_token_Local|refresh_token_local|expires_in_Local|mall-token-environment|userId|keepLogin)$/i.test(
        x.name,
      ),
    ) || [];
  const session = await page.evaluate(() =>
    Object.entries(sessionStorage).filter(([key]) =>
      /^(qushiyun-(access_token|refresh_token|expires_in|switchTenantId)|shop_ids|type)$/i.test(
        key,
      ),
    ),
  );
  return {
    origin,
    session,
    state: {
      cookies: await ctx.cookies([origin]),
      origins: [{ origin, localStorage: local }],
    },
  };
}
export async function restored(browser, address, file) {
  const x =
    typeof file === 'string' ? JSON.parse(fs.readFileSync(file, 'utf8')) : file;
  const origin = new URL(address).origin;
  if (!x || x.origin !== origin)
    throw Error('登录状态与测试环境不符，请重新录制');
  const ctx = await browser.newContext({
    storageState: x.state,
    viewport: { width: 1440, height: 930 },
    serviceWorkers: 'block',
    acceptDownloads: false,
  });
  await protect(ctx, origin);
  const p = await ctx.newPage();
  // Seed this tab once before the site loads. Never restore overwritten state on logout.
  await p.addInitScript(
    ({ origin, session }) => {
      if (
        window.top !== window ||
        location.origin !== origin ||
        sessionStorage.getItem('__dsh_seeded')
      )
        return;
      for (const [k, v] of session) sessionStorage.setItem(k, v);
      sessionStorage.setItem('__dsh_seeded', '1');
    },
    { origin, session: x.session },
  );
  return { ctx, page: p };
}
export async function signedIn(page, marker = '') {
  if (
    inactive(page) ||
    (await page.locator(fields).count()) ||
    !(await page.locator(shell).count())
  )
    return false;
  return (
    !marker ||
    (await page
      .getByText(marker, { exact: true })
      .filter({ visible: true })
      .count()) > 0
  );
}
export async function verify(page, address, marker = '') {
  const identity = page
    .waitForResponse(
      (r) =>
        new URL(r.url()).origin === new URL(address).origin &&
        /\/upms\/user\/info\/?$/.test(new URL(r.url()).pathname),
      { timeout: 18000 },
    )
    .then(async (r) => r.ok() && !!(await r.json())?.data?.sysUser?.id)
    .catch(() => false);
  await page.goto(address, { waitUntil: 'domcontentloaded', timeout: 16000 });
  await page
    .locator(shell + ',' + fields)
    .first()
    .waitFor({ timeout: 16000 });
  if (await page.locator(fields).count())
    throw Error('已返回登录页，请重新录制');
  if (!(await identity)) throw Error('用户信息未通过校验');
  if (marker)
    await page
      .getByText(marker, { exact: true })
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: 7000 });
  await page.waitForTimeout(350);
  if (!(await signedIn(page, marker))) throw Error('无法确认登录状态');
}

export async function verifyFlow(page, steps, done = () => {}) {
  for (const [i, s] of steps.entries()) {
    const el =
      s.strategy === '测试 ID'
        ? page.getByTestId(s.target)
        : s.strategy === '文本'
          ? page.getByText(s.target, { exact: true })
          : page.locator(s.target);
    const x = el.first(),
      v = String(s.value ?? '');
    const test = {
      visible: () => x.isVisible(),
      hidden: () => x.isHidden(),
      enabled: () => x.isEnabled(),
      disabled: () => x.isDisabled(),
      text: async () => (await x.innerText()).trim() === v,
      contains: async () => (await x.innerText()).includes(v),
      count: async () => String(await el.count()) === v,
    };
    const until = Date.now() + Math.min(Number(s.timeout) || 3500, 8000);
    while (!(await test[s.action]())) {
      if (Date.now() > until) throw Error('flow');
      await page.waitForTimeout(100);
    }
    done('公共流程校验 ' + (i + 1));
  }
}
