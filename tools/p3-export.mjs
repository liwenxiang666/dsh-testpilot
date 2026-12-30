// Produce a single reusable .mjs. Bundle our runtime, never login state or browser binaries.

import fs from 'node:fs';

const template = 'dist/replay-template.mjs';
const spec = process.argv[2] === '--build' ? '__TESTPILOT_DATA__' : fs.readFileSync(0, 'utf8');
if (process.argv[2] !== '--build') {
  JSON.parse(spec);
  if (fs.existsSync(template)) {
    const compiled = fs.readFileSync(template, 'utf8');
    process.stdout.write(compiled.replace(/["']__TESTPILOT_DATA__["']/, () => JSON.stringify(spec)));
    process.exitCode = 0;
  } else await compile();
} else await compile();

async function compile() {
const { build } = await import('esbuild');
const license = fs.readFileSync('tools/vendor/dsh-test-plugin/LICENSE', 'utf8');
const core = await build({
  stdin: {
    contents: `
  import {createRequire} from 'node:module'
  import {join, resolve} from 'node:path'
  import {homedir} from 'node:os'
  import fs from 'node:fs'
  import {prototype} from './tools/prototype.mjs'
  import {protect} from './tools/session-state.mjs'
  import {perform,replay,maskedShot} from './tools/p3-actions.mjs'
  const req=createRequire(import.meta.url)
  const modulePaths=()=>[process.env.TESTPILOT_ROOT].filter(Boolean)
  const packageName=req.resolve('playwright-core',{paths:[process.cwd(),...modulePaths()]})
  const {chromium}=req(packageName)
  const spec=JSON.parse(${JSON.stringify(spec)})
  const html=resolve(process.argv[2] || spec.url)
  if(!/\\.html?$/i.test(html)||!fs.statSync(html).isFile())throw Error('请指定本地 HTML 文件')
  const {server,address}=await prototype(html)
  let browser
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined)})
    const output=fs.mkdtempSync(resolve('playwright-results-'))
    const results=[]
    for(const [i,run] of spec.runs.entries()){
      const context=await browser.newContext({viewport:{width:1680,height:1000},serviceWorkers:'block',acceptDownloads:false})
      const result={name:run.name,details:[],status:'无法执行'}
      try{
        await protect(context,new URL(address).origin)
        const page=await context.newPage()
        if(!(await page.goto(address,{waitUntil:'domcontentloaded'}))?.ok())throw Error('入口不可用')
        await replay(spec.steps,spec.cleanup,spec.flowCount,async(step,phase)=>{
          const row={phase,step:step.label,action:step.action,status:'passed'}
          result.details.push(row)
          try{await perform(page,step,run.vars,row)}
          catch(e){row.status='failed';row.message=e.message.split('\\n')[0];throw e}
          finally{
            row.after=(i+1)+'-'+result.details.length+'.jpg'
            await maskedShot(page,join(output,row.after),true)
          }
        })
        result.status='通过'
      }catch(e){
        result.status=result.details.some(d=>d.mismatch)?'有问题':'无法执行'
        result.note=e.message.split('\\n')[0]
        process.exitCode=1
      }finally{await context.close()}
      console.log(run.name,result.status)
      results.push(result)
    }
    fs.writeFileSync(join(output,'report.json'),JSON.stringify({name:spec.name,version:spec.version,results},null,2))
    console.log(output)
  }finally{await browser?.close();server.close()}
 `,
    resolveDir: process.cwd(),
    sourcefile: 'playwright-regression.mjs',
  },
  banner: {
    js:
      '// node 用例文件.mjs [本地HTML路径]  需安装 Node.js、playwright-core 和 Chrome\n/*\n' +
      license +
      '\n*/',
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  charset: 'utf8',
});
if (process.argv[2] === '--build') fs.writeFileSync(template, core.outputFiles[0].text);
else process.stdout.write(core.outputFiles[0].text);
}
