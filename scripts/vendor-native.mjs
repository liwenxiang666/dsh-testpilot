// Explicit maintainer step. End users never run this script.
// node scripts/vendor-native.mjs dsh-test-plugin-0.17.0.tgz /path/to/its/node_modules
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { realpathSync, symlinkSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { build,transform } = require(process.env.TESTPILOT_ESBUILD || 'esbuild');
const root = fileURLToPath(new URL('../plugin/vendor/harness/', import.meta.url));
const sha = '8dfa53db361b1521848819a727af4c700ddded2cf58b46216ed8d7767c3f4263';
const [archive, modules] = process.argv.slice(2).map(s => resolve(s));
assert(archive && modules, 'Provide a pinned archive and the npm dependency tree');
assert.equal(createHash('sha256').update(readFileSync(archive)).digest('hex'), sha);
const tmp = mkdtempSync(join(tmpdir(),'testpilot-native-'));
try {
  execFileSync('tar',['-xf',archive,'-C',tmp]);
  const source=join(tmp,'package');
  const load = path => readFileSync(path,'utf8');
  const pkg=JSON.parse(load(join(source,'package.json')));
  assert.equal(pkg.name, 'dsh-test-plugin');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.version, '0.17.0');
  for (const [name,version] of Object.entries(pkg.dependencies)) {
    assert.equal(JSON.parse(load(join(modules,name,'package.json'))).version,version);
  }
  const out=join(root,'lib');
  mkdirSync(out,{recursive:true});
  for (const name of ['LICENSE','THIRD_PARTY_NOTICES.md'])
    copyFileSync(join(source,name),join(root,name));
  copyFileSync(join(source,'dist','cdp-publisher.cjs'),join(out,'cdp-publisher.cjs'));
  writeFileSync(join(root,'package.json'),JSON.stringify({name:pkg.name,version:pkg.version,type:'module',license:pkg.license,private:true},null,2)+'\n');
  // The npm build is pinned. Share DSH's identity-bearing runtime types with the host.
  // Keep host-specific absolute paths out of esbuild's CommonJS module IDs.
  symlinkSync(modules, join(source, 'node_modules'), 'dir');
  const main = await build({
    preserveSymlinks:true,
    absWorkingDir: source,
    entryPoints:['dist/index.js'],outfile:join(out,'index.js'),nodePaths:[modules],
    format:'esm',target:'node22',platform:'node',bundle:true,metafile:true,
    external:['@deepseek-ai/*'],minifyWhitespace:true,legalComments:'inline',
    banner:{js:'// Pegasus-Yang / DSH Test Plugin 0.17.0 · MIT. See ../LICENSE, ../THIRD_PARTY_NOTICES.md and ../DEPENDENCIES.md.\nimport {createRequire as __tpRequire} from "node:module";const require=__tpRequire(import.meta.url);'},
  });
  // Export the existing UI as a factory for TestPilot's authenticated, opt-in
  // client registration. Include the TestPilot command in progress tracking.
  const client = load(join(source,'dist','client.js'));
  const start=client.indexOf('factory:(require)=>{'),end=client.lastIndexOf('});\n//# sourceMappingURL=');
  assert(start>=0 && end>start);
  const factory=client.slice(start+'factory:'.length,end).replace('new Set(["test",','new Set(["qa-plan","test",');
  const js=await transform('export default '+factory+';',{format:'esm',minifyWhitespace:true,target:'es2020'});
  writeFileSync(join(out,'client.mjs'),'// Pegasus-Yang / DSH Test Plugin 0.17.0 · MIT. See ../LICENSE.\n'+js.code);
  assert(!load(join(out,'index.js')).includes(modules));
  const deps = new Map();
  for (const src of Object.keys(main.metafile.inputs)) {
    const file=realpathSync(resolve(source,src));
    if (file.startsWith(source+'/')) continue;
    let folder=dirname(file);
    while (folder!=='/' && (!existsSync(join(folder,'package.json')) || !JSON.parse(load(join(folder,'package.json'))).name))
      folder=dirname(folder);
    assert.notEqual(folder,'/');
    const p=JSON.parse(load(join(folder,'package.json')));
    const key=p.name+'@'+p.version;
    if (deps.has(key)) continue;
    const licenses=readdirSync(folder).filter(x=>/^(license|licence|notice|copying)(\.\w+)?$/i.test(x));
    assert(licenses.length,'Missing notice for '+key);
    deps.set(key, licenses.map(x=>load(join(folder,x))).join('\n\n'));
  }
  const notes=['# Native engine dependencies','DSH Test Plugin 0.17.0, MIT. [Upstream](https://github.com/Pegasus-Yang/DSH-Test-Plugin/tree/v0.17.0).',
    'Pinned source archive '+basename(archive)+' · SHA-256 '+sha+'. Only executable runtime and legal notices are vendored. The web wrapper exports its factory and observes qa-plan. No host core, examples, runtime configuration or local project assets are included.',
    'The server bundles its npm runtime dependencies. Their upstream notices follow.'];
  for (const [name,notice] of [...deps.entries()].sort(([a],[b])=>a.localeCompare(b))) notes.push('## '+name,'```text\n'+notice.trim()+'\n```');
  writeFileSync(join(root,'DEPENDENCIES.md'),notes.join('\n\n')+'\n');
  console.log('Vendored '+pkg.name+' '+pkg.version+' with '+deps.size+' upstream dependency notices.');
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
