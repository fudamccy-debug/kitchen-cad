// 厨房画图 Electron 主进程：内嵌本地服务器，只绑 127.0.0.1，离线可用。
// 静态文件 + /api/index（四层分类索引）+ /api/file + /api/dxf + /api/thumb2（预渲染缩略图）
// 图库数据来源优先级：已导入数据包 userData/gallery-pack（换机不依赖桌面）> 桌面图库/dxf-out（旧机回退与导出源）
const { app, BrowserWindow, dialog, ipcMain, shell, screen } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const galleryPack = require('./gallery-pack');

function packDir() {
  if (process.env.KITCHEN_CAD_PACK) return process.env.KITCHEN_CAD_PACK;
  try { return path.join(app.getPath('userData'), 'gallery-pack'); }
  catch { return null; }
}


const ROOT = path.join(__dirname, 'app');
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https: http:";
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

function findGallery() {
  if (process.env.KITCHEN_CAD_GALLERY && fs.existsSync(process.env.KITCHEN_CAD_GALLERY)) return process.env.KITCHEN_CAD_GALLERY;
  const desktop = app.getPath('desktop');
  const known = path.join(desktop, 'CAD画图-开源复刻调研备份', '图库下载', '图块');
  if (fs.existsSync(known)) return known;
  const queue = [[desktop, 0]];
  let scanned = 0;
  while (queue.length && scanned < 300) { // 上限防桌面大目录扫描卡死启动
    const [dir, depth] = queue.shift();
    scanned++;
    let subs = [];
    try { subs = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()); } catch { continue; }
    if (dir !== desktop && subs.length > 100) return dir;
    if (depth < 3) for (const s of subs) {
      if (/^(dxf-out|CADDraw|node_modules|KitchenCAD)/i.test(s.name)) continue;
      queue.push([path.join(dir, s.name), depth + 1]);
    }
  }
  return null;
}
function findDxfDir() {
  if (process.env.KITCHEN_CAD_DXF && fs.existsSync(process.env.KITCHEN_CAD_DXF)) return process.env.KITCHEN_CAD_DXF;
  const d = path.join(app.getPath('desktop'), 'dxf-out');
  return fs.existsSync(d) ? d : null;
}
function findGalleryInfo() {
  if (process.env.KITCHEN_CAD_GALLERY_INFO && fs.existsSync(process.env.KITCHEN_CAD_GALLERY_INFO)) return process.env.KITCHEN_CAD_GALLERY_INFO;
  const cands = [];
  if (gallery) cands.push(path.join(path.dirname(gallery), 'gallery_info.txt'));
  cands.push(path.join(app.getPath('desktop'), 'CAD画图-开源复刻调研备份', '图库下载', 'gallery_info.txt'));
  if (packDir()) cands.push(path.join(packDir(), 'gallery_info.txt'));
  for (const c of cands) if (fs.existsSync(c)) return c;
  return null;
}
function safeJoin(base, rel) {
  if (!base || !rel) return null;
  if (/(^|[\\/])\.\.([\\/]|$)/.test(rel) || /^[a-zA-Z]:/.test(rel) || rel.startsWith('\\\\') || rel.startsWith('/')) return null;
  const full = path.resolve(base, rel.split(/[\\/]/).join(path.sep));
  const b = path.resolve(base);
  if (full !== b && !full.startsWith(b + path.sep)) return null;
  return full;
}
const unesc = s => String(s).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// 官方四层归属：gallery_info.txt 每条 <it name><p cl lv1 lv2 lv3/></it>
// 返回 Map: "lv2/lv3/name(小写,无扩展)" -> [[cl,lv1,lv2,lv3],...]（复合 lv1 拆分）
function parseGalleryInfo(file) {
  const map = new Map();
  if (!file) return map;
  let txt = '';
  try { txt = fs.readFileSync(file, 'utf8'); } catch { return map; }
  const itRe = /<it\s+name="([^"]*)"[^>]*>([\s\S]*?)<\/it>/g;
  const pRe = /<p\s+cl="([^"]*)"\s+lv1="([^"]*)"\s+lv2="([^"]*)"\s+lv3="([^"]*)"/g;
  let m;
  while ((m = itRe.exec(txt))) {
    const name = unesc(m[1]).replace(/\.dwg$/i, '');
    let pm;
    while ((pm = pRe.exec(m[2]))) {
      const cl = unesc(pm[1]), lv2 = unesc(pm[3]), lv3 = unesc(pm[4]);
      for (const lv1 of unesc(pm[2]).split(',').map(s => s.trim()).filter(Boolean)) {
        const key = (lv2 + '/' + lv3 + '/' + name).toLowerCase();
        if (!map.has(key)) map.set(key, []);
        const arr = map.get(key);
        if (!arr.some(a => a[0] === cl && a[1] === lv1 && a[2] === lv2 && a[3] === lv3))
          arr.push([cl, lv1, lv2, lv3]);
      }
    }
  }
  return map;
}


function bundledItems(){
  try{
    const f=path.join(ROOT,'data','graphics','index.json');
    if(!fs.existsSync(f))return[];
    return JSON.parse(fs.readFileSync(f,'utf8'));
  }catch{return[]}
}

const shared = { index: null, indexGz: null, indexEtag: null, thumbs: new Map(), indexAt: 0, dxfCount: 0, thumbCount: 0, stats: null, items: null, builtAt: 0, fromCache: false };

// ---- F11 图库索引：磁盘缓存 + 分页/meta（首屏不等全量扫描） ----
function indexCacheFile() {
  try { return path.join(app.getPath('userData'), 'kcad-index-cache.json'); }
  catch { return null; }
}
async function setIndex(items, dxfCount, thumbCount, fromCache) {
  const clCount = {}, lv1Count = {}, lv2Count = {};
  for (const it of items) {
    const seenCl = new Set(), seenLv1 = new Set(), seenLv2 = new Set();
    for (const [cl, lv1, lv2] of it.a) {
      if (!seenCl.has(cl)) { clCount[cl] = (clCount[cl] || 0) + 1; seenCl.add(cl); }
      const k = cl + '/' + lv1;
      if (!seenLv1.has(k)) { lv1Count[k] = (lv1Count[k] || 0) + 1; seenLv1.add(k); }
      const k2 = cl + '/' + lv1 + '/' + lv2;
      if (!seenLv2.has(k2)) { lv2Count[k2] = (lv2Count[k2] || 0) + 1; seenLv2.add(k2); }
    }
  }
  shared.items = items;
  shared.dxfCount = dxfCount; shared.thumbCount = thumbCount;
  shared.stats = { total: items.length, bundled: items.filter(i => i.b).length,
    dxf: dxfCount, thumbs: thumbCount,
    external: items.filter(i => i.x === 1).length,
    cl: clCount, lv1: lv1Count, lv2: lv2Count,
    pack: galleryPack.packStatus(packDir()),
    builtAt: shared.builtAt || Date.now(), fromCache: !!fromCache };
  shared.index = Buffer.from(JSON.stringify(items), 'utf8');
  shared.indexGz = await new Promise((res, rej) =>
    zlib.gzip(shared.index, (e, b) => e ? rej(e) : res(b)));
  shared.indexEtag = '"idx-' + shared.index.length + '-' + dxfCount + '-' + thumbCount + '"';
  shared.indexAt = Date.now();
  shared.fromCache = !!fromCache;
}
let cacheLoadTried = false;
async function loadIndexCache() {
  if (cacheLoadTried || shared.items) return !!shared.items;
  cacheLoadTried = true;
  const f = indexCacheFile();
  if (!f || !fs.existsSync(f)) return false;
  try {
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!d || !Array.isArray(d.items) || !d.items.length) return false;
    shared.builtAt = d.builtAt || 0;
    await setIndex(d.items, d.dxfCount || 0, d.thumbCount || 0, true);
    // 缓存索引立即服务，后台重建刷新（转换进度）
    buildIndexAsync().catch(() => {});
    return true;
  } catch { return false; }
}
function saveIndexCache(items) {
  const f = indexCacheFile();
  if (!f) return;
  try {
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ builtAt: Date.now(),
      dxfCount: shared.dxfCount, thumbCount: shared.thumbCount, items }));
    fs.renameSync(tmp, f);
  } catch {}
}
function itemInMain(it, cl, lv1, lv2, lv3) {
  return it.a.some(a => a[0] === cl && (!lv1 || a[1] === lv1) &&
    (!lv2 || a[2] === lv2) && (!lv3 || a[3] === lv3));
}

let gallery = null;
let dxfDir = null;

function scanExt(dir, ext) {
  const map = new Map();
  if (!dir || !fs.existsSync(dir)) return map;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'thumbs') stack.push(full); }
      else if (e.name.toLowerCase().endsWith(ext)) {
        try {
          if (fs.statSync(full).size > 1000)
            map.set(path.relative(dir, full).slice(0, -ext.length).toLowerCase(), path.relative(dir, full));
        } catch {}
      }
    }
  }
  return map;
}

const tick = () => new Promise(r => setImmediate(r));
async function scanExtAsync(dir, ext) {
  const map = new Map();
  if (!dir || !fs.existsSync(dir)) return map;
  const stack = [dir]; let n = 0;
  while (stack.length) {
    const d = stack.pop();
    let entries = [];
    try { entries = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'thumbs') stack.push(full); }
      else if (e.name.toLowerCase().endsWith(ext)) {
        try {
          if (fs.statSync(full).size > 1000)
            map.set(path.relative(dir, full).slice(0, -ext.length).toLowerCase(), path.relative(dir, full));
        } catch {}
      }
      if (++n % 400 === 0) await tick();
    }
  }
  return map;
}
// 已导入数据包与桌面扫描合并：桌面条目优先（新鲜），包内 d/t 补桌面缺失，
// 桌面不存在时纯包索引服务（换机场景）。返回合并后条目与 dxf/缩略图并集计数。
async function mergePackItems(desktopItems, dxfMap, thumbMap) {
  const pd = packDir();
  const packItems = galleryPack.readPackIndex(pd);
  if (!packItems.length && !pd) return { items: desktopItems, dxfCount: dxfMap.size, thumbCount: thumbMap.size };
  const norm = s => String(s).replace(/\\/g, '/').toLowerCase();
  const normMap = m => new Map([...m].map(([k, v]) => [norm(k), String(v).replace(/\\/g, '/')]));
  const packDxf = normMap(await scanExtAsync(pd ? path.join(pd, 'dxf') : null, '.dxf'));
  const packThumb = normMap(await scanExtAsync(pd ? path.join(pd, 'thumbs') : null, '.png'));
  for (const it of desktopItems) {
    const key = norm(it.p).replace(/\.dwg$/i, '');
    if (!it.d && packDxf.has(key)) it.d = packDxf.get(key);
    if (!it.t && packThumb.has(key)) it.t = packThumb.get(key);
  }
  const items = packItems.length ? galleryPack.mergeItems(packItems, desktopItems) : desktopItems;
  const dxfKeys = new Set([...[...dxfMap.keys()].map(norm), ...packDxf.keys()]);
  const thumbKeys = new Set([...[...thumbMap.keys()].map(norm), ...packThumb.keys()]);
  return { items, dxfCount: dxfKeys.size, thumbCount: thumbKeys.size };
}
let indexBuilding = null;
function buildIndexAsync() {
  if (indexBuilding) return indexBuilding;
  indexBuilding = (async () => {
    await ensureDirs();
    if (!dxfDir) dxfDir = findDxfDir();
    const dxfMap = await scanExtAsync(dxfDir, '.dxf');
    const thumbDir = dxfDir ? path.join(dxfDir, 'thumbs') : null;
    const thumbMap = await scanExtAsync(thumbDir, '.png');
    shared.dxfCount = dxfMap.size;
    shared.thumbCount = thumbMap.size;
    const assign = parseGalleryInfo(findGalleryInfo());
    const items = [];
    if (gallery && fs.existsSync(gallery)) {
      const stack = [gallery]; let n = 0;
      while (stack.length) {
        const dir = stack.pop();
        let entries = [];
        try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { continue; }
        for (const e of entries) {
          const full = path.join(dir, e.name);
          if (e.isDirectory()) stack.push(full);
          else if (/\.dwg$/i.test(e.name) && !(/^外-/.test(e.name) && !/^外-caddillo-/.test(e.name))) { // cadblock禁再发布为图库，索引层排除；caddillo CC0保留
            const rel = path.relative(gallery, full);
            const parts = rel.split(path.sep);
            const lv2 = parts[0] || '', lv3 = parts[1] || '';
            const name = path.basename(e.name, path.extname(e.name));
            let size = 0; try { size = fs.statSync(full).size; } catch {}
            const keyNoExt = rel.replace(/\.dwg$/i, '').toLowerCase();
            const d = dxfMap.get(keyNoExt) || null;
            const t = thumbMap.get(keyNoExt) || null;
            let a = assign.get((lv2 + '/' + lv3 + '/' + name).toLowerCase());
            let x = 0;
            if (!a || !a.length) { a = [['行业', '工装', lv2, lv3]]; x = 1; }
            items.push({ n: name, c: lv2, lv2, lv3, p: rel, s: size, d, t, a, x });
          }
          if (++n % 400 === 0) await tick();
        }
      }
    }
    const merged = await mergePackItems(items, dxfMap, thumbMap);
    const allItems = merged.items;
    shared.dxfCount = merged.dxfCount; shared.thumbCount = merged.thumbCount;
    allItems.push(...bundledItems());
    allItems.sort((p, q) => (p.lv2 + p.lv3 + p.n).localeCompare(q.lv2 + q.lv3 + q.n, 'zh'));
    shared.builtAt = Date.now();
    await setIndex(allItems, shared.dxfCount, shared.thumbCount, false);
    saveIndexCache(allItems);
    return allItems.length;
  })().finally(() => { indexBuilding = null; });
  return indexBuilding;
}
let dirsReady = null;
function ensureDirs() {
  if (!dirsReady) dirsReady = (async () => {
    await tick(); // 让窗口先画出来，再扫桌面找图库
    if (!gallery) gallery = findGallery();
    if (!dxfDir) dxfDir = findDxfDir();
  })();
  return dirsReady;
}
function buildIndex() {
  if (!dxfDir) dxfDir = findDxfDir();
  const dxfMap = scanExt(dxfDir, '.dxf');
  const thumbDir = dxfDir ? path.join(dxfDir, 'thumbs') : null;
  const thumbMap = scanExt(thumbDir, '.png');
  shared.dxfCount = dxfMap.size;
  shared.thumbCount = thumbMap.size;
  const assign = parseGalleryInfo(findGalleryInfo());
  const items = [];
  if (gallery && fs.existsSync(gallery)) {
    const stack = [gallery];
    while (stack.length) {
      const dir = stack.pop();
      let entries = [];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) stack.push(full);
        else if (/\.dwg$/i.test(e.name) && !(/^外-/.test(e.name) && !/^外-caddillo-/.test(e.name))) { // cadblock禁再发布为图库，索引层排除；caddillo CC0保留
          const rel = path.relative(gallery, full);
          const parts = rel.split(path.sep);
          const lv2 = parts[0] || '', lv3 = parts[1] || '';
          const n = path.basename(e.name, path.extname(e.name));
          let size = 0; try { size = fs.statSync(full).size; } catch {}
          const keyNoExt = rel.replace(/\.dwg$/i, '').toLowerCase();
          const d = dxfMap.get(keyNoExt) || null;
          const t = thumbMap.get(keyNoExt) || null;
          let a = assign.get((lv2 + '/' + lv3 + '/' + n).toLowerCase());
          let x = 0;
          if (!a || !a.length) { // 外部图块：并入商用厨房对应 lv3，标外部
            a = [['行业', '工装', lv2, lv3]];
            x = 1;
          }
          items.push({ n, c: lv2, lv2, lv3, p: rel, s: size, d, t, a, x });
        }
      }
    }
  }
  items.push(...bundledItems());
  items.sort((p, q) => (p.lv2 + p.lv3 + p.n).localeCompare(q.lv2 + q.lv3 + q.n, 'zh'));
  const clCount = {}, lv1Count = {};
  for (const it of items) {
    const seenCl = new Set(), seenLv1 = new Set();
    for (const [cl, lv1] of it.a) {
      if (!seenCl.has(cl)) { clCount[cl] = (clCount[cl] || 0) + 1; seenCl.add(cl); }
      const k = cl + '/' + lv1;
      if (!seenLv1.has(k)) { lv1Count[k] = (lv1Count[k] || 0) + 1; seenLv1.add(k); }
    }
  }
  shared.stats = { total: items.length, bundled: items.filter(i=>i.b).length, dxf: shared.dxfCount, thumbs: shared.thumbCount,
    external: items.filter(i => i.x===1).length, cl: clCount, lv1: lv1Count };
  shared.index = Buffer.from(JSON.stringify(items), 'utf8');
  shared.indexGz = zlib.gzipSync(shared.index);
  shared.indexEtag = '"idx-' + shared.index.length + '-' + shared.dxfCount + '-' + shared.thumbCount + '"';
  shared.indexAt = Date.now();
  return items.length;
}

function send(res, bytes, type, code = 200, cache = null, etag = null, gzip = false) {
  res.statusCode = code;
  res.setHeader('Content-Type', type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', CSP);
  if (cache) res.setHeader('Cache-Control', cache);
  if (etag) res.setHeader('ETag', etag);
  if (gzip) res.setHeader('Content-Encoding', 'gzip');
  if (code === 304) { res.setHeader('Content-Length', 0); res.end(); return; }
  res.setHeader('Content-Length', bytes.length);
  res.end(bytes);
}
const etagOf = st => '"' + st.size + '-' + Math.round(st.mtimeMs * 10000) + '"';

async function handle(req, res) {
  try {
    if (req.method !== 'GET') return send(res, Buffer.from('method'), 'text/plain', 405);
    const u = new URL(req.url, 'http://127.0.0.1');
    const p = decodeURIComponent(u.pathname);
    const inm = req.headers['if-none-match'];

    if (p === '/api/index' || p === '/api/stats' ||
        p === '/api/index/meta' || p === '/api/index/page') {
      // 有缓存/已有索引立即服务，后台刷新（stale-while-revalidate）
      if (!shared.index) {
        const hit = await loadIndexCache();
        if (!hit) await buildIndexAsync();
      } else if (Date.now() - shared.indexAt > 30000) {
        buildIndexAsync().catch(() => {});
      }
      if (p === '/api/stats' || p === '/api/index/meta')
        return send(res, Buffer.from(JSON.stringify(shared.stats)), 'application/json; charset=utf-8', 200, 'no-cache');
      if (p === '/api/index/page') {
        const q = (u.searchParams.get('q') || '').trim().toLowerCase();
        const cl = u.searchParams.get('cl') || '';
        const lv1 = u.searchParams.get('lv1') || '';
        const lv2 = u.searchParams.get('lv2') || '';
        const lv3 = u.searchParams.get('lv3') || '';
        const filter = u.searchParams.get('filter') || 'all';
        const offset = Math.max(0, parseInt(u.searchParams.get('offset') || '0', 10) || 0);
        const limit = Math.min(500, Math.max(1, parseInt(u.searchParams.get('limit') || '48', 10) || 48));
        let list = shared.items || [];
        if (q) {
          list = list.filter(it => it.n.toLowerCase().includes(q));
          // 已转换/有预览优先（常用词先出可插入件），同级稳定
          const rank = it => it.t ? 0 : (it.d ? 1 : 2);
          list = list.map((it, i) => [rank(it), i, it])
            .sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
        } else if (cl) {
          list = list.filter(it => itemInMain(it, cl, lv1, lv2, lv3));
        }
        if (filter === 'ready') list = list.filter(it => it.t || it.d);
        else if (filter === 'pending') list = list.filter(it => !it.d);
        const total = list.length;
        const items = list.slice(offset, offset + limit);
        return send(res, Buffer.from(JSON.stringify(
          { total, offset, limit, items })), 'application/json; charset=utf-8', 200, 'no-cache');
      }
      if (inm === shared.indexEtag) return send(res, Buffer.alloc(0), 'application/json', 304, 'no-cache', shared.indexEtag);
      if (/gzip/.test(req.headers['accept-encoding'] || ''))
        return send(res, shared.indexGz, 'application/json; charset=utf-8', 200, 'no-cache', shared.indexEtag, true);
      return send(res, shared.index, 'application/json; charset=utf-8', 200, 'no-cache', shared.indexEtag);
    }

    if (p === '/api/bundled' || p === '/api/bundled-thumb') {
      const rel = u.searchParams.get('p') || '';
      const isThumb = p === '/api/bundled-thumb';
      if (isThumb ? !/\.png$/i.test(rel) : !/\.dxf$/i.test(rel))
        return send(res, Buffer.from('bad ext'), 'text/plain', 403);
      const base = path.join(ROOT, 'data', 'graphics', isThumb ? 'thumbs' : '');
      const full = safeJoin(base, rel);
      if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile())
        return send(res, Buffer.from('not found'), 'text/plain', 404);
      const st = fs.statSync(full);
      const etag = etagOf(st);
      if (inm === etag) return send(res, Buffer.alloc(0), 'text/plain', 304, 'public, max-age=0, must-revalidate', etag);
      return send(res, fs.readFileSync(full),
        isThumb ? 'image/png' : 'text/plain' /* DXF 多为 GBK，不声明 charset 防 r.text() 乱码 */, 200, 'public, max-age=0, must-revalidate', etag);
    }
    if (p === '/api/dxf' || p === '/api/thumb2') {
      await ensureDirs(); if (!dxfDir) dxfDir = findDxfDir();
      const rel = u.searchParams.get('p') || '';
      const isThumb = p === '/api/thumb2';
      if (isThumb ? !/\.png$/i.test(rel) : !/\.dxf$/i.test(rel))
        return send(res, Buffer.from('bad ext'), 'text/plain', 403);
      // 已导入数据包优先，桌面 dxf-out 回退（旧机未导入时照常可用）
      const pd = packDir();
      const bases = [
        pd ? path.join(pd, isThumb ? 'thumbs' : 'dxf') : null,
        isThumb && dxfDir ? path.join(dxfDir, 'thumbs') : dxfDir,
      ];
      let full = null;
      for (const base of bases) {
        const cand = safeJoin(base, rel);
        if (cand && fs.existsSync(cand) && fs.statSync(cand).isFile()) { full = cand; break; }
      }
      if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile())
        return send(res, Buffer.from('not found'), 'text/plain', 404);
      const st = fs.statSync(full);
      if (st.size > 50 * 1024 * 1024) return send(res, Buffer.from('too large'), 'text/plain', 413);
      const etag = etagOf(st);
      if (inm === etag) return send(res, Buffer.alloc(0), 'text/plain', 304, 'public, max-age=0, must-revalidate', etag);
      return send(res, fs.readFileSync(full),
        isThumb ? 'image/png' : 'text/plain' /* DXF 多为 GBK，不声明 charset 防 r.text() 乱码 */, 200, 'public, max-age=0, must-revalidate', etag);
    }

    if (p === '/api/file' || p === '/api/thumb') {
      await ensureDirs();
      const rel = u.searchParams.get('p') || '';
      const full = safeJoin(gallery, rel);
      if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile())
        return send(res, Buffer.from('not found'), 'text/plain', 404);
      const st = fs.statSync(full);
      if (st.size > 50 * 1024 * 1024) return send(res, Buffer.from('too large'), 'text/plain', 413);
      const etag = etagOf(st);
      if (inm === etag) return send(res, Buffer.alloc(0), 'application/octet-stream', 304, 'public, max-age=0, must-revalidate', etag);
      if (p === '/api/thumb') {
        const key = full + '|' + st.mtimeMs;
        let found = shared.thumbs.get(key);
        if (found === undefined) {
          const bytes = fs.readFileSync(full);
          const limit = Math.min(bytes.length, 65536);
          found = null;
          for (let i = bytes.indexOf('BM'); i >= 0 && i < limit - 8; i = bytes.indexOf('BM', i + 2)) {
            const sz = bytes.readInt32LE(i + 2);
            if (sz > 100 && i + sz <= bytes.length) { found = bytes.subarray(i, i + sz); break; }
          }
          if (!found) {
            const i = bytes.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
            if (i >= 0 && i < limit) {
              const end = bytes.indexOf('IEND', i);
              if (end > 0 && end + 8 <= bytes.length) found = bytes.subarray(i, end + 8);
            }
          }
          if (shared.thumbs.size > 4000) shared.thumbs.clear();
          shared.thumbs.set(key, found || false);
        }
        if (found) return send(res, found, 'image/bmp', 200, 'public, max-age=0, must-revalidate', etag);
        return send(res, Buffer.from('no thumb'), 'text/plain', 404, 'public, max-age=3600');
      }
      return send(res, fs.readFileSync(full), 'application/octet-stream', 200, 'public, max-age=0, must-revalidate', etag);
    }

    const rel = (p === '/' ? '/index.html' : p).replace(/^\//, '');
    const full = safeJoin(ROOT, rel);
    if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile())
      return send(res, Buffer.from('not found'), 'text/plain', 404);
    const ext = path.extname(full).toLowerCase();
    const type = TYPES[ext];
    if (!type) return send(res, Buffer.from('forbidden'), 'text/plain', 403);
    const st = fs.statSync(full);
    const etag = etagOf(st);
    const cache = ['.html','.js','.css'].includes(ext) ? 'no-cache' : 'public, max-age=86400'; // 代码文件必须 ETag 重验，防覆盖升级跑旧 JS 缓存
    if (inm === etag) return send(res, Buffer.alloc(0), type, 304, cache, etag);
    return send(res, fs.readFileSync(full), type, 200, cache, etag);
  } catch {
    try { send(res, Buffer.from('error'), 'text/plain', 500); } catch {}
  }
}

ipcMain.handle('kcad:save', async (e, name, text, b64) => {
  try {
    const safe = String(name || '未命名').replace(/[\\/:*?"<>|]/g, '_');
    const ext = path.extname(safe).slice(1);
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    const r = await dialog.showSaveDialog(win, {
      title: '保存', defaultPath: path.join(app.getPath('desktop'), safe),
      filters: ext ? [{ name: ext.toUpperCase() + ' 文件', extensions: [ext] },
                      { name: '所有文件', extensions: ['*'] }]
                   : [{ name: '所有文件', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    await fs.promises.writeFile(r.filePath,
      b64 ? Buffer.from(b64, 'base64') : Buffer.from(String(text ?? ''), 'utf8'));
    return { ok: true, path: r.filePath };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
});
ipcMain.handle('kcad:listdir', async (e, kind) => {
  try {
    const dirs = { desktop: app.getPath('desktop'),
      documents: app.getPath('documents'),
      backup: app.getPath('userData') };
    const dir = dirs[kind]; if (!dir) return { ok: false, error: 'bad kind' };
    const files = fs.readdirSync(dir, { withFileTypes: true })
      .filter(x => x.isFile() && /\.(dwg|dxf|json|pdf)$/i.test(x.name))
      .map(x => { const p = path.join(dir, x.name);
        let size = 0, mtime = 0;
        try { const st = fs.statSync(p); size = st.size; mtime = st.mtimeMs; } catch {}
        return { name: x.name, path: p, size, mtime }; })
      .sort((a, b) => b.mtime - a.mtime).slice(0, 60);
    return { ok: true, dir, files };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
});
ipcMain.handle('kcad:readfile', async (e, p) => {
  try {
    const full = path.resolve(String(p || ''));
    if (!/\.(dwg|dxf|json|pdf)$/i.test(full)) return { ok: false, error: '只允许图纸文件' };
    const roots = [app.getPath('desktop'), app.getPath('documents'), app.getPath('userData')];
    if (!roots.some(r => full === r || full.startsWith(path.resolve(r) + path.sep)))
      return { ok: false, error: '路径不在桌面/文档/备份目录' };
    const buf = await fs.promises.readFile(full);
    if (buf.length > 60 * 1024 * 1024) return { ok: false, error: '文件超过60MB' };
    return { ok: true, b64: buf.toString('base64'), bytes: buf.length };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
});
ipcMain.handle('kcad:pdf', async (e, name, html) => {
  let pdfWin = null;
  try {
    const safe = String(name || '厨房布局.pdf').replace(/[\\/:*?"<>|]/g, '_');
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    const r = await dialog.showSaveDialog(win, {
      title: '导出 PDF', defaultPath: path.join(app.getPath('desktop'), safe),
      filters: [{ name: 'PDF 文件', extensions: ['pdf'] },
                { name: '所有文件', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    pdfWin = new BrowserWindow({ show: false, width: 1200, height: 850,
      webPreferences: { contextIsolation: true, nodeIntegration: false } });
    await pdfWin.loadURL('data:text/html;charset=utf-8;base64,'
      + Buffer.from(String(html || ''), 'utf8').toString('base64'));
    await new Promise(res => setTimeout(res, 350));
    const pdf = await pdfWin.webContents.printToPDF({
      landscape: true, pageSize: 'A4', printBackground: true,
      margins: { marginType: 'none' } });
    await fs.promises.writeFile(r.filePath, pdf);
    return { ok: true, path: r.filePath, bytes: pdf.length };
  } catch (err) { return { ok: false, error: String(err && err.message || err) }; }
  finally { if (pdfWin && !pdfWin.isDestroyed()) pdfWin.destroy(); }
});
ipcMain.handle('kcad:winctl', async (e, act) => {
  if (!win || win.isDestroyed()) return { ok: false };
  if (act === 'min') win.minimize();
  else if (act === 'max') { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
  else if (act === 'close') win.close();
  else return { ok: false, error: 'bad act' };
  return { ok: true };
});
ipcMain.handle('kcad:openbackup', async () => {
  const dir = app.getPath('userData');
  const err = await shell.openPath(dir);
  return err ? { ok: false, error: err, path: dir } : { ok: true, path: dir };
});
// ---- 图库数据包 IPC：导出/导入/状态/取消，进度经 kcad:pack-progress 推送 ----
let packAbort = null;
function packProgressSender(e) {
  let last = 0;
  return p => {
    const now = Date.now();
    if (p.phase !== 'done' && now - last < 200) return;
    last = now;
    try { e.sender.send('kcad:pack-progress', p); } catch {}
  };
}
ipcMain.handle('kcad:pack-status', async () => {
  await ensureDirs();
  return { ok: true, pack: galleryPack.packStatus(packDir()),
    hasDesktopGallery: !!gallery, hasDesktopDxf: !!dxfDir, busy: !!packAbort };
});
ipcMain.handle('kcad:pack-cancel', async () => {
  if (packAbort) packAbort.abort();
  return { ok: true };
});
ipcMain.handle('kcad:pack-export', async e => {
  if (packAbort) return { ok: false, error: '已有图库数据包任务在运行' };
  try {
    await ensureDirs();
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const r = await dialog.showSaveDialog(win, {
      title: '导出图库数据包（索引+DXF+缩略图，换机导入用）',
      defaultPath: path.join(app.getPath('desktop'), `厨房画图-图库数据包-${stamp}.zip`),
      filters: [{ name: '图库数据包 zip', extensions: ['zip'] }, { name: '所有文件', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    packAbort = new AbortController();
    const out = await galleryPack.exportPack({
      galleryDir: gallery, dxfDir, galleryInfoFile: findGalleryInfo(),
      packDir: packDir(), outFile: r.filePath, appVersion: app.getVersion(),
      signal: packAbort.signal, onProgress: packProgressSender(e),
    });
    return { ok: true, path: r.filePath, bytes: out.bytes, counts: out.counts };
  } catch (err) {
    return { ok: false, canceled: err && err.code === 'KCAD_PACK_CANCELED',
      error: String(err && err.message || err) };
  } finally { packAbort = null; }
});
ipcMain.handle('kcad:pack-import', async e => {
  if (packAbort) return { ok: false, error: '已有图库数据包任务在运行' };
  try {
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    const r = await dialog.showOpenDialog(win, {
      title: '导入图库数据包（增量合并，不覆盖已有图块）',
      properties: ['openFile'],
      filters: [{ name: '图库数据包 zip', extensions: ['zip'] }, { name: '所有文件', extensions: ['*'] }],
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    packAbort = new AbortController();
    const out = await galleryPack.importPack(r.filePaths[0], packDir(), {
      signal: packAbort.signal, onProgress: packProgressSender(e),
    });
    // 索引失效重建：清内存与磁盘缓存，下一次 /api/index 拿合并后全量
    shared.items = null; shared.index = null; shared.indexGz = null; shared.indexAt = 0;
    cacheLoadTried = true; // 不再读旧缓存
    try { const f = indexCacheFile(); if (f && fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    out.indexTotal = await buildIndexAsync();
    return { ok: true, path: r.filePaths[0], ...out };
  } catch (err) {
    return { ok: false, canceled: err && err.code === 'KCAD_PACK_CANCELED',
      error: String(err && err.message || err) };
  } finally { packAbort = null; }
});
let win = null;
function startServer() {
  return new Promise(resolve => {
    const server = http.createServer(handle);
    // 随机端口：固定 18770 会被旧网页服务(server.ps1,http.sys)抢答，
    // 且 Node 重复绑定不报错(exclusive 也挡不住 http.sys)，exe 会加载旧版页面
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    const port = await startServer();
    // 5.2：默认窗口不超出屏幕工作区（小屏/高缩放下 1500×920 会溢出，
    // 右侧/底部被裁）；按主屏 workArea 钳制并居中，取不到回退原尺寸。
    let winW = 1500, winH = 920, winX, winY;
    try {
      const wa = screen.getPrimaryDisplay().workArea;
      winW = Math.min(winW, wa.width); winH = Math.min(winH, wa.height);
      winX = wa.x + Math.round((wa.width - winW) / 2);
      winY = wa.y + Math.round((wa.height - winH) / 2);
    } catch { /* 无 screen（测试桩）回退 1500×920 */ }
    win = new BrowserWindow({
      width: winW, height: winH, x: winX, y: winY,
      minWidth: Math.min(900, winW), minHeight: Math.min(600, winH),
      title: '厨房画图', autoHideMenuBar: true,
      frame: false, // B01 无边框单标题栏（蓝栏自带窗口控制）
      backgroundColor: '#f2f2f2', show: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false,
        preload: path.join(__dirname, 'preload.js') },
    });
    win.once('ready-to-show', () => { win.show(); win.focus(); });
    setTimeout(() => { if (win && !win.isVisible()) win.show(); }, 3000);
    const shotArg = process.argv.find(a => a.startsWith('--shot='));
    const shot = shotArg ? shotArg.slice(7) : null;
    const consoleErrors = [];
    win.webContents.on('console-message', (e, level, message) => { if (level >= 2) consoleErrors.push(message); });
    win.loadURL(`http://127.0.0.1:${port}/` + (shot && shot !== 'canvas' ? '?ui=' + encodeURIComponent(shot) : ''));
    ensureDirs(); // 窗口出 UI 后再后台找图库/建索引，不阻塞冷启动
    if (process.argv.includes('--selftest') || shot) {
      const out = { port, gallery, dxfDir, version: app.getVersion() };
      try {
        await new Promise(r => win.webContents.once('did-finish-load', r));
        await new Promise(r => setTimeout(r, shot ? 6500 : 4000));
        out.title = await win.webContents.executeJavaScript('document.title');
        out.bodyTextHead = await win.webContents.executeJavaScript('document.body.innerText.slice(0,200)');
        if (!shot) {
        out.stats = await win.webContents.executeJavaScript("fetch('api/stats').then(r=>r.json()).catch(e=>({error:String(e)}))");
        out.indexCount = await win.webContents.executeJavaScript("fetch('api/index').then(r=>r.json()).then(a=>a.length).catch(e=>-1)");
        out.dxfTest = await win.webContents.executeJavaScript("(async()=>{try{const a=await fetch('api/index').then(r=>r.json());const withD=a.filter(i=>i.d);const it=withD.find(i=>i.t)||withD[0];if(!it)return{withD:0};await insertBlock(it);await new Promise(r=>setTimeout(r,800));return{withD:withD.length,withT:a.filter(i=>i.t).length,name:it.n,geom:placing&&placing.geom?placing.geom.length:0,L:placing&&placing.L,W:placing&&placing.W,note:placing&&placing.note||''}}catch(e){return{error:String(e)}}})()");
        }
        out.uitest = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__uiTest?await window.__uiTest():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.metrics = await win.webContents.executeJavaScript("window.__uiMetrics?window.__uiMetrics():null");
        out.engine = shot ? null : await win.webContents.executeJavaScript("window.__engineTest?window.__engineTest():null");
        out.v460 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v460Test?await window.__v460Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v470 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v470Test?await window.__v470Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v480 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v480Test?await window.__v480Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v490 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v490Test?await window.__v490Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v500 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v500Test?await window.__v500Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v510 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v510Test?await window.__v510Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        out.v520 = shot ? null : await win.webContents.executeJavaScript("(async()=>{try{return window.__v520Test?await window.__v520Test():null}catch(e){return{error:String(e),stack:e.stack}}})()");
        await win.webContents.executeJavaScript("document.querySelectorAll('div').forEach(d=>{if(d.textContent.startsWith('发现上次自动保存'))d.remove()})");
        await new Promise(r => setTimeout(r, 800));
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(app.getPath('userData'), shot ? 'shot-' + shot + '.png' : 'selftest.png'), img.toPNG());
        out.consoleErrors = consoleErrors; out.ok = true;
      } catch (e) { out.ok = false; out.error = String(e); }
      fs.writeFileSync(path.join(app.getPath('userData'), 'selftest.json'), JSON.stringify(out, null, 2));
      app.quit();
    }
  });
  app.on('window-all-closed', () => app.quit());
}
