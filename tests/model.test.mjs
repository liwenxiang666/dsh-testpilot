// Use the actual installed DSH service stack with TESTPILOT_DSH_SDK set to
// the directory containing its @deepseek-ai packages. No account or key needed.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {installModel} from '../plugin/model.js';

const invoke = promisify(execFile);
const sdk = process.env.TESTPILOT_DSH_SDK;
const provider = 'synthetic';
const services = {
  agentDefaultModel: {currentSelection: () => ({provider, model:'default'})},
  agents: {get: id => ['active','existing'].includes(id) ? {session:{
    id, requestHeader: () => ({config:{provider, model:'previous'}}),
  }} : undefined},
  sessionProjections: {stateOf: session => session.id === 'active' ?
    {pending:{provider, model:'selected'}} : {pending:null}},
};

async function harness(stream) {
  if (sdk) {
    const load = lib => import(pathToFileURL(sdk + '/' + lib + '/lib/index.js'));
    const {Context} = await load('cordis');
    const {SkillRegistry} = await load('dsh-skill');
    const {LlmRuntime, LlmAdapter} = await load('dsh-llm');
    const ctx = new Context();
    new SkillRegistry(ctx);
    const llm = new LlmRuntime(ctx);
    const adapter = new LlmAdapter();
    adapter.stream = stream;
    const dispose = llm.registerAdapter([provider], adapter);
    for (const [key,val] of Object.entries(services)) ctx.provide(key,val);
    return {ctx, dispose};
  }
  const skills = new Map();
  skills.register = def => {skills.set(def.name, def); return () => skills.delete(def.name);};
  const ctx = {...services, skills, llm:{stream}, effect:f => f(), get:k => ctx[k]};
  return {ctx, dispose: () => {}};
}

function answer(input) {
  if (input.cases) {
    return {cases:[{index:3, blocked:'', steps:[
      {action:'click', target:'#query', value:'', label:'查询', attribute:''},
      {action:'text', target:'#result', value:'完成', label:'检查结果', attribute:''},
    ]}]};
  }
  if (input.source) {
    const row = {name:'提交', text:'重复提交比例超过 100% 时状态不变', module:'例', state:'已明确'};
    if (input.existing) Object.assign(row, {scenario:'超出', priority:'P0',
      precondition:'输入比例', intent:'点击提交', platform:'Web', expect:'禁用提交',
      basis:input.source.text, state:'可验证'});
    return {rows:[row]};
  }
  return {rows:[input.example === 'invalid' ? {risk:42} : {risk:'待确认'}]};
}

test('DSH → testpilot-qa → Python analysis, review, browser steps and errors', async t => {
  const sent = [];
  let aborted = 0;
  const {ctx,dispose} = await harness(async function* (opts) {
    const input = JSON.parse(opts.messages[0].content[0].text);
    sent.push({opts, input});
    if (input.example === 'hang') {
      await new Promise(resolve => opts.signal.addEventListener('abort', resolve, {once:true}));
      aborted += 1;
      return;
    }
    if (input.example === 'quota') {
      yield {type:'finish',reason:{kind:'error',failure:{code:'QUOTA', message:'sensitive'}}};
      return;
    }
    const text = input.example === 'blank' ? '' : JSON.stringify(answer(input));
    yield {type:'text-delta', text:text.slice(0,4)};
    yield {type:'text-delta', text:text.slice(4)};
    yield {type:'usage', usage:{inputTokens:10,cacheReadTokens:2,cacheWriteTokens:3,outputTokens:6}};
    yield {type:'finish', reason:{kind:input.example === 'truncated' ? 'max-tokens':'stop'}};
  });
  const instance = await installModel(ctx);
  t.after(() => {instance.close(); dispose();});
  const def = await ctx.get('skills').get('testpilot-qa');
  assert.match(def.content, /qa_project_context/);
  const url = 'http://127.0.0.1:' + instance.env.TESTPILOT_MODEL_PORT + '/analyze';
  const denial = await fetch(url, {method:'POST', body:'{}'});
  assert.equal(denial.status, 403);
  assert.equal(sent.length, 0);
  await invoke('python3', ['-B','tests/model_bridge.py'], {
    cwd:new URL('../', import.meta.url), timeout:15_000,
    env:{...process.env, ...instance.env},
  });
  assert.equal(aborted, 2, 'disconnect and user stop both cancel adapter calls');
  assert.ok(sent.length >= 9);
  for (const {opts,input} of sent) {
    assert.match(opts.system, /testpilot-qa/);
    assert.equal(opts.provider, provider);
    assert.equal(opts.tools, undefined);
    if (input.source) {
      assert.equal(opts.model,'selected');
      assert.match(opts.system, /金额与比例/);
    } else if (input.cases) {
      assert.equal(opts.model,'previous');
      assert.doesNotMatch(opts.system,/金额与比例/);
    } else assert.equal(opts.model,'default');
  }
  instance.close();
  assert.equal(await ctx.get('skills').get('testpilot-qa'), undefined);
  await assert.rejects(fetch(url, {method:'POST',body:'{}'}));
});

test('missing provider does not block skill registration and never invokes a CLI', async t => {
  const {ctx, dispose} = await harness(() => assert.fail('no selection'));
  const host = {effect:f => f(), get:k => k === 'skills' ? ctx.get('skills') : undefined};
  const instance = await installModel(host);
  t.after(() => {instance.close(); dispose();});
  const res = await fetch('http://127.0.0.1:' + instance.env.TESTPILOT_MODEL_PORT + '/analyze', {
    method:'POST', headers:{Authorization:'Bearer ' + instance.env.TESTPILOT_MODEL_SECRET},
    body:JSON.stringify({session:'',system:'sample',input:'{}'}),
  });
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), {error:'NO_ADAPTER'});
});
