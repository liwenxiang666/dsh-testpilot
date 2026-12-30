import fs from 'node:fs';
const template = 'dist/ci-template.mjs';
if (process.argv[2] !== '--build' && fs.existsSync(template)) {
  process.stdout.write(fs.readFileSync(template));
} else {
const {build} = await import('esbuild');
const result=await build({entryPoints:['tools/p4-ci-run.mjs'],bundle:true,format:'esm',
 platform:'node',target:'node20',charset:'utf8',external:['playwright-core'],write:false});
if (process.argv[2] === '--build') fs.writeFileSync(template, result.outputFiles[0].contents);
else process.stdout.write(result.outputFiles[0].contents);
}
