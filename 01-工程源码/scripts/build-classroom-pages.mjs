import {build} from 'esbuild';
import {readFile,readdir,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const site=fileURLToPath(new URL('../',import.meta.url));
const source=path.join(site,'public');
const output=path.join(site,'dist/client');
const compiledModules=new Set();
const modules=/<script\s+type="module"\s+src="([^"]+)"\s*><\/script>/g;
const styles=/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g;

async function bundle(page,urls,loader){
  const folder=path.dirname(page);
  const inputs=urls.map(url=>{
    const pathname=new URL(url,'https://class.invalid/'+page).pathname;
    return './'+path.relative(folder,path.posix.normalize(pathname).slice(1));
  });
  const imports=inputs.map(file=>loader==='css'?'@import '+JSON.stringify(file)+';':'import '+JSON.stringify(file)+';').join('\n');
  // Keep lazy chunks beside the page: the reading modules resolve their data and styles via import.meta.url.
  const result=await build({
    absWorkingDir:site, stdin:{contents:imports,resolveDir:path.join(source,folder),loader},
    bundle:true,format:'esm',splitting:loader==='js',minify:true,charset:'utf8',target:'es2022',
    outdir:path.join(output,folder),entryNames:'_page-[hash]',chunkNames:'_lazy-[hash]',metafile:true,
    plugins:[{name:'classroom-root',setup(api){
      api.onResolve({filter:/^\//},args=>({path:path.join(source,args.path)}));
    }}],
    legalComments:'eof',logLevel:'silent'
  });
  for (const input of Object.keys(result.metafile.inputs)) {
    const file=input.split('?')[0];
    if (/^public\/(reading|portal)\/[\w-]+\.(?:mjs|js)$/.test(file))
      compiledModules.add(file.slice('public/'.length));
  }
  const entry=Object.entries(result.metafile.outputs).find(([,asset])=>asset.entryPoint==='<stdin>');
  if(!entry)throw Error('未生成页面资源 '+page);
  return '/'+path.relative(output,path.resolve(site,entry[0])).split(path.sep).join('/');
}

async function prepare(page){
  let html=await readFile(path.join(source,page),'utf8');
  const scripts=[...html.matchAll(modules)],css=[...html.matchAll(styles)];
  if(scripts.length){
    const url=await bundle(page,scripts.map(m=>m[1]),'js');
    html=html.replace(modules,(tag,src)=>src===scripts.at(-1)[1]?'<script type="module" src="'+url+'"></script>':'');
  }
  if(css.length>1){
    const url=await bundle(page,css.map(m=>m[1]),'css');
    html=html.replace(styles,(tag,href)=>href===css[0][1]?'<link rel="stylesheet" href="'+url+'">':'');
  }
  await writeFile(path.join(output,page),html);
}
const pages=(await readdir(source,{recursive:true})).filter(file=>file.endsWith('.html'));
await Promise.all(pages.map(prepare));
// Vite copies the unbundled source to dist as well. All classroom entry points
// use hashed esbuild chunks. Keep separately fetched styles, assets and vendors.
const entries=await Promise.all(pages.map(page=>readFile(path.join(output,page),'utf8')));
for (const file of compiledModules) {
  if(entries.some(html=>html.includes(path.basename(file)))) continue;
  await unlink(path.join(output,file));
}
console.log('Bundled classroom modules:',compiledModules.size);
console.log('Prepared '+pages.length+' classroom pages.');
