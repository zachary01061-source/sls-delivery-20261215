// 运行前请完整解压。默认只读，可选导入本地 Miniflare，永不连接远程存储。
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { readFile, realpath } from 'node:fs/promises';

const args = process.argv.slice(2);
const write = args.includes('--write-local');
const all = args.includes('--all');
const paths = args.filter(s => !s.startsWith('--'));
if (paths.length > 1 || args.some(s => s.startsWith('--') && !['--write-local','--all'].includes(s))) {
  console.error('用法  node media-local.mjs [解压根目录] [--all] [--write-local]');
  process.exit(2);
}
const root = resolve(paths[0] || '.');
const src = join(root, '01-工程源码');
const folder = '03-配套资源';
const sha = data => createHash('sha256').update(data).digest('hex');
const check = (value, message) => { if (!value) throw new Error(message); };

async function run() {
  const media = await realpath(join(root, folder));
  const expected = new Map();
  for (const name of ['media-manifest', 'listening-media-manifest', 'zhenjing-media']) {
    const manifest = JSON.parse(await readFile(join(src, 'private', name+'.json'), 'utf8'));
    for (const [key, info] of Object.entries(manifest)) {
      check(!expected.has(key) && ['classroom','class','wanglu-review'].includes(info.access), '清单有重复项或非教学条目 '+key);
      expected.set(key, info);
    }
  }
  // 2026-12-15 版映射共五列，所有行都不含带引号或嵌入换行的字段。
  const csv = await readFile(join(root, '05-核对与说明', '资源映射.csv'), 'utf8');
  const rows = csv.trimEnd().split(/\r?\n/).slice(1);
  const objects = [], seen = new Set();
  let checked = 0, bytes = 0;
  for (const line of rows) {
    const fields = line.split(',');
    const [url, local, size, hash, object] = fields;
    check(fields.length === 5 && local.startsWith(folder + '/') && !seen.has(local), '资源映射格式不符或路径重复 '+local);
    seen.add(local);
    const key = local.slice(folder.length+1);
    check(/^[A-Za-z0-9./-]+$/.test(key) && !key.split('/').some(x => !x || x === '.' || x === '..'), '异常路径 '+key);
    check(/^\d+$/.test(size) && /^[a-f0-9]{64}$/.test(hash), '校验字段异常 '+key);
    const info = expected.get(key);
    if (info) {
      check(url === '/api/media/'+key && object === 'classroom/v1/'+hash &&
        info.sha256 === hash && info.bytes === Number(size), '清单与映射不一致 '+key);
    } else {
      check(!object, '映射中有来源不明的对象 '+key);
      if (!all) continue;
    }
    const file = await realpath(join(media,key));
    check(file.startsWith(media + sep), '文件超出资源目录 '+key);
    const data = await readFile(file);
    check(data.length === Number(size) && sha(data) === hash, '文件长度或 SHA-256 错误 '+key);
    if (info) objects.push({key, file, object, info});
    checked++; bytes += data.length;
  }
  check(rows.length === 4857 && objects.length === 683 && expected.size === objects.length, '清单数量与 2026-12-15 版不一致');
  console.log('已核验 '+checked+' 个文件，合计 '+bytes+' 字节。对应本机 R2 的对象共 '+objects.length+' 个。');
  if (!write) return;
  // 只加载现有项目安装的 Miniflare。不会安装依赖、读取远端配置或执行项目业务代码。
  const require = createRequire(join(src, 'package.json'));
  const { Miniflare } = require('miniflare');
  const dir = join(src,'.wrangler','state','v3','r2');
  const mf = new Miniflare({
    modules: true, cf: false, host: '127.0.0.1', port: 0,
    script: 'export default { fetch() { return new Response(null,{status:404}) } }',
    r2Buckets: { BUCKET: 'site-creator-r2' }, r2Persist: dir
  });
  try {
    const bucket = await mf.getR2Bucket('BUCKET');
    let added = 0;
    for (const {file, object, info, key} of objects) {
      let saved = await bucket.get(object);
      if (!saved) {
        const data = await readFile(file);
        check(data.length === info.bytes && sha(data) === info.sha256, '源文件已改变 '+key);
        await bucket.put(object, data, {
          sha256: info.sha256,
          customMetadata: {sha256: info.sha256},
          httpMetadata: {contentType: info.mime}
        });
        added++;
        saved = await bucket.get(object);
      }
      check(saved && saved.size === info.bytes && saved.customMetadata?.sha256 === info.sha256 &&
        saved.httpMetadata?.contentType === info.mime && sha(Buffer.from(await saved.arrayBuffer())) === info.sha256,
        '本地对象内容或元数据不符，已停止，请使用干净的项目副本 '+key);
    }
    console.log('本地 R2 回读通过 '+objects.length+' 个对象，新增 '+added+' 个。');
  } finally {
    await mf.dispose();
  }
}
run().catch(e => { console.error('操作未完成。'+e.message); process.exitCode=1; });
