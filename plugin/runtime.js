import { spawn, execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const pw = dirname(createRequire(import.meta.url).resolve('playwright-core/package.json'));
const bundled = chromium.executablePath();
const ffmpeg = JSON.parse(readFileSync(join(pw, 'browsers.json'))).browsers.find(b => b.name === 'ffmpeg');
const encoder = join(dirname(dirname(dirname(bundled))), 'ffmpeg-' + ffmpeg.revision, 'ffmpeg-linux');
function browser() {
  return [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', bundled].find(p => p && existsSync(p));
}

function send(res, status, obj) {
  res.writeHead(status, {'content-type':'application/json; charset=utf-8', 'cache-control':'no-store'});
  res.end(JSON.stringify(obj));
}

export async function installRuntime(ctx, model) {
  const dataDir = resolve(process.env.TESTPILOT_DATA_DIR ||
    join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'testpilot'));
  const key = randomBytes(32).toString('hex');
  const bin = join(root, 'bin', 'testpilot-service');
  const env = {
    ...process.env, ...model, TESTPILOT_ROOT:root, TESTPILOT_DATA_DIR:dataDir,
    TESTPILOT_KEY:key, TESTPILOT_SKILL_DIR:join(root,'skills','testpilot-qa'),
    CHROME_PATH:browser() || bundled, PATH:dirname(process.execPath) + ':' + process.env.PATH,
  };
  const child = spawn(existsSync(bin) ? bin : 'python3', existsSync(bin) ? [] : ['-B','qa_server.py'],
    {cwd:root, detached:true, env, stdio:['pipe','pipe','inherit']});
  let stopped = false, installer, problem = '';
  const stop = () => {
    if (stopped) return;
    stopped = true;
    installer?.kill();
    child.stdin.end();
    if (child.pid) try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    process.off('exit', stop);
  };
  process.once('exit', stop);
  ctx.effect(() => stop);
  const port = await new Promise((ok, fail) => {
    const timer = setTimeout(() => { stop(); fail(Error('TestPilot 启动超时')); }, 45000);
    child.once('error', e => { clearTimeout(timer); fail(e); });
    child.once('exit', () => { clearTimeout(timer); fail(Error('TestPilot 服务已退出，请检查数据目录是否被占用。')); });
    const lines = createInterface({input:child.stdout});
    lines.on('line', text => {
      if (!text.startsWith('{"port":')) return;
      const {port} = JSON.parse(text);
      clearTimeout(timer);
      ok(port);
      lines.close();
    });
  });
  const privateHeaders = {'x-testpilot-key':key};
  async function request(body, signal, session='') {
    const timeout = AbortSignal.timeout(30000);
    const r = await fetch('http://127.0.0.1:' + port + '/api/dsh', {
      method:'POST', redirect:'error', body:JSON.stringify(body),
      headers:{...privateHeaders, 'content-type':'application/json', 'x-testpilot-session':session},
      signal:signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    const result = await r.json();
    if (!r.ok || result?.error) throw Error(result?.error || 'TestPilot 请求失败');
    return result;
  }
  function status() {
    const app = browser();
    const ready = !!app && existsSync(encoder);
    const browserName = app?.includes('google-chrome') ? 'Chrome' : 'Chromium';
    return {browser: ready, browserName, installing: !!installer,
      detail: installer ? '正在准备浏览器和录像组件…' : ready ? '' :
        problem || (app ? '当前缺少录像组件，点击安装补齐。' : '请安装 Chromium 和录像组件。')};
  }
  function handler(req, res) {
    const secure = !!req.socket.encrypted;
    if (!ctx.connection.authorizeIndex(req, res, secure)) return;
    const path = req.url.slice('/testpilot'.length);
    if (!path.startsWith('/') || !['GET','POST'].includes(req.method))
      return send(res, 404, {error:'无效的 TestPilot 路径'});
    if (req.method === 'POST') {
      const origin = (secure ? 'https://' : 'http://') + req.headers.host;
      if (req.headers.origin !== origin || !/^application\/json\b/i.test(req.headers['content-type'] || ''))
        return send(res, 403, {error:'请从当前 DSH 工作台操作'});
    }
    if (path === '/api/runtime' && req.method === 'GET') return send(res, 200, status());
    if (path === '/api/runtime/install' && req.method === 'POST') {
      if (!installer && !status().browser) {
        problem = '';
        installer = execFile(process.execPath, [join(pw, 'cli.js'), 'install', browser() ? 'ffmpeg' : 'chromium'],
          {timeout:600000,maxBuffer:8*1024*1024}, err => {
            installer = undefined;
            if (err) problem = '下载失败，请检查网络、磁盘空间和 Playwright 系统依赖后重试。';
          });
      }
      return send(res, 202, status());
    }
    const headers = {...privateHeaders};
    for (const k of ['content-type','content-length','x-testpilot-session','x-testpilot-provider'])
      if (req.headers[k]) headers[k] = req.headers[k];
    const upstream = httpRequest({hostname:'127.0.0.1',port,path,method:req.method,headers}, incoming => {
      res.writeHead(incoming.statusCode, incoming.headers);
      incoming.on('error', () => res.destroy());
      incoming.pipe(res);
    });
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy();
      send(res, 503, {error:'TestPilot 服务连接中断，请重启插件。'});
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  }
  ctx.effect(() => ctx.webServer.register({kind:'prefix', path:'/testpilot', handler}));
  return {request, dataDir};
}
