import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
await build({entryPoints:['src/client-auth.mjs'],bundle:true,minify:true,format:'iife',platform:'browser',target:['safari16','chrome109'],outfile:'public/cloud-auth.js'});
let html=await readFile('public/index.html','utf8');if(!html.includes('cloud-auth.js'))html=html.replace('</body>','<script src="cloud-auth.js"></script>\n</body>');await writeFile('public/index.html',html);
let sw=await readFile('public/sw.js','utf8');sw=sw.replaceAll('parallel-web-v7','parallel-web-v8');if(!sw.includes("'./cloud-auth.js'"))sw=sw.replace("'./life-ui.js'","'./life-ui.js','./cloud-auth.js'");await writeFile('public/sw.js',sw);

await writeFile('public/dialogue-text.js',await readFile('lib/dialogue-text.cjs'));
