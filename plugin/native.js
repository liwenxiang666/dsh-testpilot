// Bind to the host's existing conversation runner or load one private copy.
// Delay the decision until the web client or a command needs the runner: the
// host may load this bundle before its own native test plugin.
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const navigate = 'mcp__playwright__browser_navigate';

async function browserPath() {
  const { chromium } = await import('playwright-core');
  return [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome',
    '/usr/bin/chromium', '/usr/bin/chromium-browser',
    chromium.executablePath(),
  ].find((file) => file && existsSync(file));
}

function configured(ctx, name, match = () => true) {
  return ctx.get('configEditor', false)?.entries().some(({ options }) =>
    options?.name === name && !options.disabled && match(options.config),
  );
}

async function ensureBrowser(ctx, dataDir) {
  const existing = () => ctx.tools.get(navigate) ||
    configured(ctx, '@deepseek-ai/dsh-mcp-client', (c) => c?.serverName === 'playwright');
  if (existing()) return true;
  const executable = await browserPath();
  if (!executable) return false; // The planning and API tools remain available.
  const mcp = await import('@deepseek-ai/dsh-mcp-client');
  const cli = join(dirname(require.resolve('@playwright/mcp/package.json')), 'cli.js');
  const cwd = join(dataDir, 'native-browser');
  await mkdir(cwd, { recursive: true, mode: 0o700 });
  if (existing()) return true;
  await ctx.plugin(mcp, {
    transport: 'stdio', serverName: 'playwright', command: process.execPath,
    args: [cli, '--headless', '--isolated', '--browser', 'chromium',
      '--executable-path', executable, '--output-dir', cwd],
    cwd, toolCallTimeoutMs: 60_000, failOnStartupError: true,
  });
  return true;
}

export function installNative(ctx, dataDir) {
  let owned = false;
  let opening;
  let browser;
  const current = () => ctx.get('nativeTests', false);
  async function resolveEngine() {
    if (!current()) {
      const engine = await import('./vendor/harness/lib/index.js');
      if (!current()) {
        if (configured(ctx, 'dsh-test-plugin'))
          throw new Error('已安装的原生测试服务尚未就绪，请在插件中检查启用状态。');
        engine.apply(ctx, { outputRoot: join(dataDir, 'native-runs') });
        owned = true;
      }
    }
    const instance = current();
    if (typeof instance?.start !== 'function' || typeof instance.presentation !== 'function')
      throw new Error('当前原生测试服务缺少执行或进度接口，请检查插件版本。');
    if (owned) {
      browser ??= ensureBrowser(ctx, dataDir).catch((err) => {
        console.warn('[TestPilot] 浏览器连接未就绪', err.message);
        return false;
      });
      if (!await browser) browser = undefined;
    }
    return instance;
  }
  function getNative() {
    return opening ??= resolveEngine().finally(() => { opening = undefined; });
  }

  // Keep progress, report and release controls in DSH's existing UI slots.
  // An external native service has its own client. Return no factory then.
  ctx.inject(['webServer', 'connection'], (web) => {
    web.effect(() => web.webServer.register({
      kind: 'exact', path: '/testpilot-native-ui.mjs',
      async handler(req, res) {
        if (!web.connection.authorizeIndex(req, res)) return;
        if (req.method !== 'GET') return res.writeHead(405).end();
        try {
          await getNative();
          const source = owned
            ? await readFile(new URL('./vendor/harness/lib/client.mjs', import.meta.url))
            : 'export default null;';
          res.writeHead(200, {
            'Content-Type': 'text/javascript; charset=utf-8',
            'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
          });
          res.end(source);
        } catch {
          res.writeHead(503, { 'Cache-Control': 'no-store' });
          res.end();
        }
      },
    }));
  });
  return getNative;
}
