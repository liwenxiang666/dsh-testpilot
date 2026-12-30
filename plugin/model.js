// Private auxiliary channel. Runtime auth stays inside the DSH provider.
// The Python child receives only a one-process loopback capability.
import {randomBytes, timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

const skill = new URL('../skills/testpilot-qa/', import.meta.url);
const maxInput = 2 * 1024 * 1024;
const maxReply = 2 * 1024 * 1024;
const failures = new Set([
  'AUTH', 'MISSING_CREDENTIAL', 'QUOTA', 'RATE_LIMIT', 'NO_ADAPTER', 'INVALID_CREDENTIAL', 'ACCOUNT_QUOTA',
  'CONTEXT_WINDOW_EXCEEDED', 'TIMEOUT', 'SESSION_CLOSED', 'TRUNCATED', 'EMPTY',
]);
const fail = code => { throw Object.assign(new Error(code), {code}); };
const service = (ctx, key) => typeof ctx.get === 'function' ? ctx.get(key) : ctx[key];

function selection(ctx, id) {
  let chosen;
  if (id) {
    const session = service(ctx, 'agents')?.get(id)?.session || service(ctx, 'sessions')?.get(id);
    if (!session) fail('SESSION_CLOSED');
    const projection = service(ctx, 'sessionProjections')?.stateOf(session, 'modelSelection');
    const header = session.requestHeader?.();
    chosen = projection?.pending ?? header?.config ?? projection?.lastUsed;
    if (!projection?.pending && header?.adapterDefaults?.reasoningEffort)
      chosen = {...chosen, reasoningEffort:undefined};
  }
  chosen ??= service(ctx, 'agentDefaultModel')?.currentSelection();
  if (!chosen?.provider || !chosen?.model) fail('NO_ADAPTER');
  return {provider: chosen.provider, model: chosen.model,
    ...(chosen.reasoningEffort ? {reasoningEffort: chosen.reasoningEffort} : {})};
}

async function generate(ctx, body, signal) {
  const llm = service(ctx, 'llm');
  if (!llm) fail('NO_ADAPTER');
  const route = selection(ctx, body.session);
  const message = {role: 'user', content: [{type: 'text', text: body.input}]};
  // No tools or action dispatcher. Only a JSON candidate may go back.
  const stream = llm.stream({
    ...route, signal, system: body.system, messages: [message],
    ...(body.session ? {sessionId: body.session} : {}),
  });
  let finish, usage, size = 0;
  const chunks = [];
  for await (const chunk of stream) {
    signal.throwIfAborted();
    if (chunk.type === 'text-delta') {
      size += Buffer.byteLength(chunk.text);
      if (size > maxReply) fail('TRUNCATED');
      chunks.push(chunk.text);
    } else if (chunk.type === 'usage') usage = chunk.usage;
    else if (chunk.type === 'finish') finish = chunk.reason;
  }
  if (finish?.kind !== 'stop') {
    if (finish?.kind === 'max-tokens') fail('TRUNCATED');
    fail(finish?.failure?.code || 'INCOMPLETE');
  }
  const text = chunks.join('').trim();
  if (!text) fail('EMPTY');
  const counts = {};
  if (usage) {
    const cached = usage.cacheReadTokens || 0;
    counts.cached_input_tokens = cached;
    counts.input_tokens = (usage.inputTokens || 0) + cached + (usage.cacheWriteTokens || 0);
    counts.output_tokens = usage.outputTokens || 0;
  }
  return {text, provider: route.provider, model: route.model, usage: counts};
}

export async function installModel(ctx) {
  const file = new URL('SKILL.md', skill);
  const raw = readFileSync(file, 'utf8');
  const description = raw.match(/^description: (.+)$/m)?.[1];
  const definition = {
    name: 'testpilot-qa', source: 'bundled', description,
    content: raw.replace(/^---\r?\n[\s\S]*?\n---\r?\n/, '').trim(),
    path: fileURLToPath(file), resourceBase: {kind:'directory', path: fileURLToPath(skill)},
  };
  const registry = service(ctx, 'skills');
  const unregister = registry?.register(definition);
  const secret = randomBytes(32).toString('hex');
  const auth = Buffer.from('Bearer ' + secret);
  const controller = new AbortController();
  const server = createServer({requestTimeout: 12_000, headersTimeout: 8_000}, async (req,res) => {
    const send = (status, data) => {
      if (res.destroyed || res.writableEnded) return;
      res.writeHead(status, {'Content-Type':'application/json','Cache-Control':'no-store', Connection:'close'});
      res.end(JSON.stringify(data));
    };
    const header = Buffer.from(req.headers.authorization || '');
    if (req.method !== 'POST' || req.url !== '/analyze' || req.headers.origin ||
        header.length !== auth.length || !timingSafeEqual(auth, header))
      return send(403, {error:'DENIED'});
    const size = Number(req.headers['content-length']);
    if (!Number.isSafeInteger(size) || size < 1 || size > maxInput)
      return send(413, {error:'TOO_LARGE'});
    const abort = new AbortController();
    res.once('close', () => abort.abort());
    let body;
    try {
      const parts = [];
      for await (const piece of req) parts.push(piece);
      body = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (typeof body?.input !== 'string' || typeof body.system !== 'string' ||
          typeof body.session !== 'string' || body.session.length > 256)
        return send(400, {error:'INVALID'});
    } catch { return send(400,{error:'INVALID'}); }
    const deadline = AbortSignal.timeout(210_000);
    const signal = AbortSignal.any([abort.signal, controller.signal, deadline]);
    try { send(200, await generate(ctx, body, signal)); }
    catch (err) {
      const code = deadline.aborted ? 'TIMEOUT' : err?.code;
      send(503, {error: failures.has(code) ? code : 'UNAVAILABLE'});
    }
  });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    controller.abort();
    server.close();
    server.closeAllConnections();
    unregister?.();
  };
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    server.unref();
    ctx.effect(() => close);
    return {env:{TESTPILOT_MODEL_PORT: String(server.address().port), TESTPILOT_MODEL_SECRET: secret},close};
  } catch (e) {
    close();
    throw e;
  }
}
