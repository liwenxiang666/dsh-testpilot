import {build} from 'esbuild'
import {copyFile} from 'node:fs/promises'
await build({entryPoints:['src/desk.jsx'],outfile:'dist/site.js',bundle:true,jsx:'automatic',minify:true,define:{'process.env.NODE_ENV':'"production"'}})
await copyFile('index.html','dist/index.html')
import {execFileSync} from 'node:child_process';
for (const entry of ['p3-export', 'bundle-ci']) {
  execFileSync(process.execPath, ['tools/' + entry + '.mjs', '--build']);
}
