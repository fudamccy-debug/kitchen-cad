// 厨房画图「图库数据包」：索引 + DXF + 缩略图的 zip 导出/导入，纯 Node、无第三方依赖。
// 目的：安装包不含图库数据、换机不依赖桌面目录。导入落 userData/gallery-pack/，
// 桌面图库（图库下载/dxf-out）只作旧机导出源与回退，不再是运行必需。
//
// 包格式 v1（标准 zip，UTF-8 文件名，deflate；PNG 用 store；支持 ZIP64）：
//   manifest.json       格式版本/计数/每文件 sha256+crc32+字节数（导入全量校验依据）
//   index.json          图块索引（与 /api/index 同形：n,c,lv2,lv3,p,s,d,t,a,x；路径为 / 分隔）
//   gallery_info.txt    可选，四层归属原文
//   dxf/<相对路径>.dxf  已转换几何（不含加密 DWG 原件）
//   thumbs/<相对路径>.png 真预览缩略图
// 增量：导出可带 sinceManifest 只打新增/变化文件（索引仍全量）；导入按 sha256
// 跳过未变化文件、只替换变化/新增，索引取并集（删除不传播，防误删整库）。
// 安全：导入先全量校验（CRC+sha256+清单对账+路径白名单）到 staging 目录，
// 全部通过才合并进 live；任一失败 live 原样不动。索引最后原子替换。
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');
const { Transform } = require('stream');

const FORMAT = 'kcad-gallery-pack';
const FORMAT_VERSION = 1;
const MIN_FILE_BYTES = 1000; // 与 main.js scanExt 一致：<=1000 视为转换失败残留，不入包/不计数

// ---------- 基础工具 ----------
const toPosix = p => String(p).split(path.sep).join('/').replace(/\\/g, '/');
const normKey = p => toPosix(p).toLowerCase();
const isCadblockExcluded = name => /^外-/.test(name) && !/^外-caddillo-/.test(name); // 与 main.js 索引层同一规则：cadblock 禁再发布

const CRC_T = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32Update(crc, buf) {
  let c = crc ^ 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const crc32 = buf => crc32Update(0, buf);

async function hashFile(file) {
  const sha = crypto.createHash('sha256');
  let crc = 0, bytes = 0;
  for await (const chunk of fs.createReadStream(file)) {
    sha.update(chunk); crc = crc32Update(crc, chunk); bytes += chunk.length;
  }
  return { sha256: sha.digest('hex'), crc32: crc, bytes };
}
function checkAbort(signal) {
  if (signal && signal.aborted) { const e = new Error('已取消'); e.code = 'KCAD_PACK_CANCELED'; throw e; }
}
async function walkFiles(dir, ext) {
  // 返回 Map: 相对路径(小写,/分隔,含扩展) -> {rel, full, size, mtimeMs}
  const map = new Map();
  if (!dir || !fs.existsSync(dir)) return map;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let entries = [];
    try { entries = await fs.promises.readdir(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'thumbs') stack.push(full); }
      else if (e.name.toLowerCase().endsWith(ext)) {
        try {
          const st = fs.statSync(full);
          const rel = toPosix(path.relative(dir, full));
          map.set(rel.toLowerCase(), { rel, full, size: st.size, mtimeMs: st.mtimeMs });
        } catch {}
      }
    }
  }
  return map;
}

// gallery_info.txt 四层归属解析（与 main.js parseGalleryInfo 同语义；
// 本模块需可独立 CLI 运行故保留一份，改规则时两处同步）
const unesc = s => String(s).replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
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

// ---------- 索引条目清洗/合并 ----------
const capStr = (v, n = 512) => String(v ?? '').slice(0, n);
function safeRelPath(p, extRe) {
  if (typeof p !== 'string' || !p) return null;
  const s = toPosix(p);
  if (s.startsWith('/') || /^[a-zA-Z]:/.test(s) || s.includes('\0')) return null;
  const segs = s.split('/');
  if (segs.some(x => !x || x === '.' || x === '..')) return null;
  if (extRe && !extRe.test(s)) return null;
  return s;
}
function sanitizeItem(it) {
  if (!it || typeof it !== 'object') return null;
  const p = safeRelPath(it.p, /\.dwg$/i);
  const n = capStr(it.n, 256);
  if (!p || !n) return null;
  const parts = p.split('/');
  const lv2 = capStr(it.lv2 || parts[0] || '', 128);
  const lv3 = capStr(it.lv3 || parts[1] || '', 128);
  let a = [];
  if (Array.isArray(it.a)) {
    for (const row of it.a.slice(0, 20)) {
      if (Array.isArray(row) && row.length >= 4)
        a.push([capStr(row[0], 64), capStr(row[1], 64), capStr(row[2], 128), capStr(row[3], 128)]);
    }
  }
  if (!a.length) a = [['行业', '工装', lv2, lv3]];
  const out = {
    n, c: capStr(it.c || lv2, 128), lv2, lv3, p,
    s: Number.isFinite(it.s) && it.s > 0 ? Math.floor(it.s) : 0,
    d: safeRelPath(it.d, /\.dxf$/i),
    t: safeRelPath(it.t, /\.png$/i),
    a, x: it.x ? 1 : 0,
  };
  if (it.L > 0 && it.W > 0) { out.L = +it.L; out.W = +it.W; }
  return out;
}
// 并集并：incoming 优先，但 d/t 为空时保留 existing 的（增量包/未转换扫描不降级已有几何），a 取并集
function mergeItems(existing, incoming) {
  const map = new Map();
  for (const raw of existing || []) {
    const it = sanitizeItem(raw);
    if (it) map.set(normKey(it.p), it);
  }
  for (const raw of incoming || []) {
    const it = sanitizeItem(raw);
    if (!it) continue;
    const k = normKey(it.p);
    const old = map.get(k);
    if (!old) { map.set(k, it); continue; }
    const aSeen = new Set(it.a.map(r => r.join('/')));
    for (const row of old.a) if (!aSeen.has(row.join('/'))) it.a.push(row);
    if (!it.d && old.d) it.d = old.d;
    if (!it.t && old.t) it.t = old.t;
    if (!it.s && old.s) it.s = old.s;
    map.set(k, it);
  }
  const items = [...map.values()];
  items.sort((p, q) => (p.lv2 + p.lv3 + p.n).localeCompare(q.lv2 + q.lv3 + q.n, 'zh'));
  return items;
}
function readPackIndex(packDir) {
  if (!packDir) return [];
  try {
    const f = path.join(packDir, 'index.json');
    if (!fs.existsSync(f)) return [];
    const arr = JSON.parse(fs.readFileSync(f, 'utf8'));
    return Array.isArray(arr) ? arr.map(sanitizeItem).filter(Boolean) : [];
  } catch { return []; }
}
function readPackManifest(packDir) {
  if (!packDir) return null;
  try {
    const f = path.join(packDir, 'manifest.json');
    if (!fs.existsSync(f)) return null;
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch { return null; }
}
function packStatus(packDir) {
  const manifest = readPackManifest(packDir);
  const items = readPackIndex(packDir);
  return {
    dir: packDir || null,
    installed: !!manifest && items.length > 0,
    packId: manifest ? manifest.packId || null : null,
    createdAt: manifest ? manifest.createdAt || null : null,
    importedAt: manifest ? manifest.importedAt || null : null,
    history: manifest && Array.isArray(manifest.history) ? manifest.history.length : 0,
    items: items.length,
    withDxf: items.filter(i => i.d).length,
    withThumb: items.filter(i => i.t).length,
  };
}

// ---------- ZIP 写（流式，data descriptor + ZIP64） ----------
function dosTime(ms) {
  const d = new Date(Math.max(ms || Date.now(), Date.UTC(1980, 0, 1)));
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((Math.min(d.getFullYear(), 2107) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}
const U32MAX = 0xFFFFFFFF;
function zip64Extra(values) { // values: BigInt 数组，按规范顺序（未压缩,压缩,偏移）
  const b = Buffer.alloc(4 + values.length * 8);
  b.writeUInt16LE(0x0001, 0); b.writeUInt16LE(values.length * 8, 2);
  values.forEach((v, i) => b.writeBigUInt64LE(BigInt(v), 4 + i * 8));
  return b;
}
// entries: [{name, size, crc32, mtimeMs, method(0|8), open():Readable}]
async function writeZip(outFile, entries, opts = {}) {
  const tmp = outFile + '.tmp-' + crypto.randomBytes(4).toString('hex');
  const ws = fs.createWriteStream(tmp);
  let offset = 0, wsError = null;
  ws.once('error', e => { wsError = e; });
  const write = buf => new Promise((res, rej) => {
    if (wsError) return rej(wsError);
    offset += buf.length;
    if (ws.write(buf)) res();
    else { ws.once('drain', () => wsError ? rej(wsError) : res()); }
  });
  const central = [];
  try {
    for (const e of entries) {
      checkAbort(opts.signal);
      const nameBuf = Buffer.from(e.name, 'utf8');
      const localOffset = offset;
      const need64 = opts.forceZip64 || e.size >= U32MAX || localOffset >= U32MAX;
      const { time, date } = dosTime(e.mtimeMs);
      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0);
      lh.writeUInt16LE(need64 ? 45 : 20, 4);
      lh.writeUInt16LE(0x0808, 6); // UTF-8 + data descriptor
      lh.writeUInt16LE(e.method, 8);
      lh.writeUInt16LE(time, 10); lh.writeUInt16LE(date, 12);
      // crc/尺寸在 descriptor 与中央目录（流式压缩前不知道压缩后尺寸）
      lh.writeUInt16LE(nameBuf.length, 26);
      const extra = need64 ? zip64Extra([BigInt(e.size), 0n]) : Buffer.alloc(0);
      lh.writeUInt16LE(extra.length, 28);
      if (need64) { lh.writeUInt32LE(U32MAX, 18); lh.writeUInt32LE(U32MAX, 22); }
      await write(lh); await write(nameBuf); if (extra.length) await write(extra);

      let compBytes = 0, rawBytes = 0, crc = 0;
      const counter = new Transform({
        transform(chunk, enc, cb) { compBytes += chunk.length; cb(null, chunk); },
      });
      const src = e.open();
      const meter = new Transform({
        transform(chunk, enc, cb) { rawBytes += chunk.length; crc = crc32Update(crc, chunk); cb(null, chunk); },
      });
      const sink = new Transform({
        transform(chunk, enc, cb) { write(chunk).then(() => cb(), cb); },
      });
      if (e.method === 8)
        await pipeline(src, meter, zlib.createDeflateRaw({ level: 6 }), counter, sink);
      else
        await pipeline(src, meter, counter, sink);
      if (rawBytes !== e.size) throw new Error('文件在打包期间发生变化: ' + e.name);
      if (e.crc32 != null && crc !== e.crc32) throw new Error('文件在打包期间发生变化(crc): ' + e.name);

      const dd = Buffer.alloc(need64 ? 24 : 16);
      dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(crc, 4);
      if (need64) { dd.writeBigUInt64LE(BigInt(compBytes), 8); dd.writeBigUInt64LE(BigInt(rawBytes), 16); }
      else { dd.writeUInt32LE(compBytes, 8); dd.writeUInt32LE(rawBytes, 12); }
      await write(dd);
      central.push({ e, nameBuf, crc, compBytes, rawBytes, localOffset, need64, time, date });
      if (opts.onEntry) opts.onEntry(e, central.length, entries.length);
    }
    const cdOffset = offset;
    for (const c of central) {
      const vals = [];
      if (c.need64 || c.rawBytes >= U32MAX) vals.push(BigInt(c.rawBytes));
      if (c.need64 || c.compBytes >= U32MAX) vals.push(BigInt(c.compBytes));
      if (c.localOffset >= U32MAX) vals.push(BigInt(c.localOffset));
      const extra = vals.length ? zip64Extra(vals) : Buffer.alloc(0);
      const ch = Buffer.alloc(46);
      ch.writeUInt32LE(0x02014b50, 0);
      ch.writeUInt16LE(45, 4); // version made by
      ch.writeUInt16LE(c.need64 ? 45 : 20, 6);
      ch.writeUInt16LE(0x0808, 8);
      ch.writeUInt16LE(c.e.method, 10);
      ch.writeUInt16LE(c.time, 12); ch.writeUInt16LE(c.date, 14);
      ch.writeUInt32LE(c.crc, 16);
      ch.writeUInt32LE(c.compBytes >= U32MAX || c.need64 ? U32MAX : c.compBytes, 20);
      ch.writeUInt32LE(c.rawBytes >= U32MAX || c.need64 ? U32MAX : c.rawBytes, 24);
      ch.writeUInt16LE(c.nameBuf.length, 28);
      ch.writeUInt16LE(extra.length, 30);
      ch.writeUInt32LE(c.localOffset >= U32MAX ? U32MAX : c.localOffset, 42);
      await write(ch); await write(c.nameBuf); if (extra.length) await write(extra);
    }
    const cdSize = offset - cdOffset;
    const need64Eocd = opts.forceZip64 || central.length >= 0xFFFF || cdOffset >= U32MAX || cdSize >= U32MAX;
    if (need64Eocd) {
      const z64Offset = offset;
      const z = Buffer.alloc(56);
      z.writeUInt32LE(0x06064b50, 0);
      z.writeBigUInt64LE(44n, 4);
      z.writeUInt16LE(45, 12); z.writeUInt16LE(45, 14);
      z.writeBigUInt64LE(BigInt(central.length), 24);
      z.writeBigUInt64LE(BigInt(central.length), 32);
      z.writeBigUInt64LE(BigInt(cdSize), 40);
      z.writeBigUInt64LE(BigInt(cdOffset), 48);
      await write(z);
      const loc = Buffer.alloc(20);
      loc.writeUInt32LE(0x07064b50, 0);
      loc.writeBigUInt64LE(BigInt(z64Offset), 8);
      loc.writeUInt32LE(1, 16);
      await write(loc);
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(Math.min(central.length, 0xFFFF), 8);
    end.writeUInt16LE(Math.min(central.length, 0xFFFF), 10);
    end.writeUInt32LE(cdSize >= U32MAX ? U32MAX : cdSize, 12);
    end.writeUInt32LE(cdOffset >= U32MAX ? U32MAX : cdOffset, 16);
    await write(end);
    await new Promise((res, rej) => ws.end(err => err ? rej(err) : res()));
    fs.renameSync(tmp, outFile);
    return { bytes: offset, entries: central.length };
  } catch (err) {
    try { ws.destroy(); } catch {}
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

// ---------- ZIP 读（中央目录） ----------
function parseZip64Extra(extra, fields) {
  // fields: {size, compSize, offset} 中为 U32MAX 的按序从 extra 取 8 字节
  let i = 0;
  while (i + 4 <= extra.length) {
    const id = extra.readUInt16LE(i), len = extra.readUInt16LE(i + 2);
    if (id === 0x0001) {
      let p = i + 4;
      for (const k of ['size', 'compSize', 'offset']) {
        if (fields[k] === U32MAX) { fields[k] = Number(extra.readBigUInt64LE(p)); p += 8; }
      }
      return fields;
    }
    i += 4 + len;
  }
  return fields;
}
async function readCentral(zipFile) {
  const st = fs.statSync(zipFile);
  if (st.size < 22) throw new Error('不是有效的 zip 数据包（文件太小）');
  const fh = await fs.promises.open(zipFile, 'r');
  try {
    const tailLen = Math.min(st.size, 22 + 65536 + 20 + 56);
    const tail = Buffer.alloc(tailLen);
    await fh.read(tail, 0, tailLen, st.size - tailLen);
    let eocd = -1;
    for (let i = tailLen - 22; i >= 0; i--) {
      if (tail.readUInt32LE(i) === 0x06054b50 &&
          i + 22 + tail.readUInt16LE(i + 20) === tailLen) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 zip 数据包（无中央目录，可能已损坏或未下载完整）');
    let count = tail.readUInt16LE(eocd + 10);
    let cdSize = tail.readUInt32LE(eocd + 12);
    let cdOffset = tail.readUInt32LE(eocd + 16);
    if (count === 0xFFFF || cdSize === U32MAX || cdOffset === U32MAX) {
      const locPos = eocd - 20;
      if (locPos < 0 || tail.readUInt32LE(locPos) !== 0x07064b50)
        throw new Error('zip64 定位记录缺失，数据包损坏');
      const z64Off = Number(tail.readBigUInt64LE(locPos + 8));
      const z = Buffer.alloc(56);
      await fh.read(z, 0, 56, z64Off);
      if (z.readUInt32LE(0) !== 0x06064b50) throw new Error('zip64 记录损坏');
      count = Number(z.readBigUInt64LE(32));
      cdSize = Number(z.readBigUInt64LE(40));
      cdOffset = Number(z.readBigUInt64LE(48));
    }
    if (cdSize > 256 * 1024 * 1024) throw new Error('数据包中央目录异常过大，拒绝导入');
    if (cdOffset + cdSize > st.size) throw new Error('数据包中央目录越界，文件损坏');
    const cd = Buffer.alloc(cdSize);
    await fh.read(cd, 0, cdSize, cdOffset);
    const entries = [];
    let p = 0;
    while (p + 46 <= cd.length && cd.readUInt32LE(p) === 0x02014b50) {
      const method = cd.readUInt16LE(p + 10);
      const crc = cd.readUInt32LE(p + 16);
      const fields = {
        compSize: cd.readUInt32LE(p + 20),
        size: cd.readUInt32LE(p + 24),
        offset: cd.readUInt32LE(p + 42),
      };
      const nlen = cd.readUInt16LE(p + 28), elen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32);
      const extAttr = cd.readUInt32LE(p + 38);
      const name = cd.toString('utf8', p + 46, p + 46 + nlen);
      parseZip64Extra(cd.subarray(p + 46 + nlen, p + 46 + nlen + elen), fields);
      entries.push({ name, method, crc32: crc, ...fields, extAttr });
      p += 46 + nlen + elen + clen;
    }
    if (entries.length !== count)
      throw new Error(`数据包中央目录不完整（声明 ${count} 条，读到 ${entries.length} 条）`);
    return { entries, fileBytes: st.size };
  } finally { await fh.close(); }
}
async function entryDataStart(zipFile, entry) {
  const fh = await fs.promises.open(zipFile, 'r');
  try {
    const h = Buffer.alloc(30);
    await fh.read(h, 0, 30, entry.offset);
    if (h.readUInt32LE(0) !== 0x04034b50) throw new Error('数据包条目头损坏: ' + entry.name);
    return entry.offset + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
  } finally { await fh.close(); }
}
// 流式读条目：校验 crc/尺寸，回调 onChunk（可写盘或丢弃），返回 sha256
async function streamEntry(zipFile, entry, onChunk, signal) {
  checkAbort(signal);
  if (entry.method !== 0 && entry.method !== 8)
    throw new Error('不支持的 zip 压缩方式 ' + entry.method + ': ' + entry.name);
  const start = await entryDataStart(zipFile, entry);
  const sha = crypto.createHash('sha256');
  let crc = 0, bytes = 0;
  const meter = new Transform({
    transform(chunk, enc, cb) {
      sha.update(chunk); crc = crc32Update(crc, chunk); bytes += chunk.length;
      if (bytes > entry.size) return cb(new Error('条目解压尺寸超限: ' + entry.name));
      cb(null, chunk);
    },
  });
  const src = entry.compSize === 0
    ? require('stream').Readable.from([])
    : fs.createReadStream(zipFile, { start, end: start + entry.compSize - 1 });
  const sink = new Transform({
    transform(chunk, enc, cb) {
      Promise.resolve(onChunk ? onChunk(chunk) : null).then(() => cb(), cb);
    },
  });
  if (entry.method === 8) await pipeline(src, zlib.createInflateRaw(), meter, sink);
  else await pipeline(src, meter, sink);
  if (bytes !== entry.size) throw new Error(`条目尺寸不符 ${entry.name}（${bytes} != ${entry.size}）`);
  if (crc !== entry.crc32) throw new Error('条目 CRC 校验失败（数据包损坏）: ' + entry.name);
  return { sha256: sha.digest('hex'), bytes, crc32: crc };
}
async function readEntryBuffer(zipFile, entry, maxBytes, signal) {
  if (entry.size > maxBytes) throw new Error('条目过大: ' + entry.name);
  const chunks = [];
  const r = await streamEntry(zipFile, entry, c => chunks.push(c), signal);
  return { buf: Buffer.concat(chunks), ...r };
}

// ---------- 包内路径白名单 ----------
function classifyEntry(name) {
  const s = toPosix(name);
  if (s === 'manifest.json') return { kind: 'manifest', rel: s };
  if (s === 'index.json') return { kind: 'index', rel: s };
  if (s === 'gallery_info.txt') return { kind: 'info', rel: s };
  let m = s.match(/^dxf\/(.+\.dxf)$/i);
  if (m && safeRelPath(m[1], /\.dxf$/i)) return { kind: 'dxf', rel: m[1] };
  m = s.match(/^thumbs\/(.+\.png)$/i);
  if (m && safeRelPath(m[1], /\.png$/i)) return { kind: 'thumb', rel: m[1] };
  return null;
}
const LIMITS = {
  maxEntries: 200000,
  maxTotalBytes: 64 * 1024 * 1024 * 1024,
  // dxf 上限须覆盖真实图库最大件（2026-12-28 首包实测 67.5MB 两件，旧 64MB 致导出成功却导入被拒）
  perKind: { dxf: 256 * 1024 * 1024, thumb: 16 * 1024 * 1024, index: 128 * 1024 * 1024, manifest: 64 * 1024 * 1024, info: 64 * 1024 * 1024 },
  maxRatio: 1000,
};
function validateEntries(entries, limits = LIMITS) {
  if (entries.length > limits.maxEntries) throw new Error('数据包条目过多: ' + entries.length);
  const seen = new Set();
  let total = 0;
  const bad = [];
  for (const e of entries) {
    const name = toPosix(e.name);
    if (name.endsWith('/')) continue; // 目录条目忽略（不落盘）
    if ((e.extAttr >>> 16) & 0o170000 && ((e.extAttr >>> 16) & 0o170000) === 0o120000)
      throw new Error('数据包含符号链接条目，拒绝导入: ' + e.name);
    const c = classifyEntry(name);
    if (!c) { bad.push(e.name); continue; }
    e.kind = c.kind; e.rel = c.rel; e.name = name;
    const k = name.toLowerCase();
    if (seen.has(k)) throw new Error('数据包含重复条目: ' + name);
    seen.add(k);
    if (e.size > limits.perKind[c.kind]) throw new Error('条目过大: ' + name);
    if (e.compSize > 0 && e.size / e.compSize > limits.maxRatio)
      throw new Error('条目压缩比异常（疑似 zip 炸弹）: ' + name);
    total += e.size;
    if (total > limits.maxTotalBytes) throw new Error('数据包解压后过大，拒绝导入');
  }
  if (bad.length)
    throw new Error('数据包含不允许的文件（只接受图库数据包格式）: ' + bad.slice(0, 5).join('、') +
      (bad.length > 5 ? ` 等 ${bad.length} 个` : ''));
  return entries.filter(e => e.kind);
}
async function loadManifestAndIndex(zipFile, entries, signal) {
  const manE = entries.find(e => e.kind === 'manifest');
  const idxE = entries.find(e => e.kind === 'index');
  if (!manE || !idxE) throw new Error('不是图库数据包（缺 manifest.json / index.json）');
  const man = JSON.parse((await readEntryBuffer(zipFile, manE, LIMITS.perKind.manifest, signal)).buf.toString('utf8'));
  if (man.format !== FORMAT) throw new Error('不是图库数据包（格式标识不符）');
  if (man.formatVersion > FORMAT_VERSION)
    throw new Error('数据包格式版本 ' + man.formatVersion + ' 高于本软件支持的 ' + FORMAT_VERSION + '，请先升级厨房画图');
  if (!Array.isArray(man.files)) throw new Error('数据包清单损坏（files 缺失）');
  const idxRead = await readEntryBuffer(zipFile, idxE, LIMITS.perKind.index, signal);
  if (man.index && man.index.sha256 && man.index.sha256 !== idxRead.sha256)
    throw new Error('索引 sha256 与清单不符，数据包损坏');
  const rawItems = JSON.parse(idxRead.buf.toString('utf8'));
  if (!Array.isArray(rawItems)) throw new Error('数据包索引损坏（不是数组）');
  const items = [];
  const seenP = new Set();
  let skippedExcluded = 0;
  for (const raw of rawItems) {
    const it = sanitizeItem(raw);
    if (!it) throw new Error('数据包索引含非法条目: ' + JSON.stringify(raw).slice(0, 120));
    if (isCadblockExcluded(path.posix.basename(it.p))) { skippedExcluded++; continue; }
    const k = normKey(it.p);
    if (seenP.has(k)) throw new Error('数据包索引含重复图块: ' + it.p);
    seenP.add(k);
    items.push(it);
  }
  // 清单与 zip 条目对账：dxf/thumb 必须一一对应，防清单外塞文件/清单造假
  const fileEntries = entries.filter(e => e.kind === 'dxf' || e.kind === 'thumb');
  const manMap = new Map();
  for (const f of man.files) {
    const c = f && classifyEntry(f.path || '');
    if (!c || (c.kind !== 'dxf' && c.kind !== 'thumb'))
      throw new Error('数据包清单含非法路径: ' + (f && f.path));
    manMap.set(toPosix(f.path).toLowerCase(), f);
  }
  if (manMap.size !== fileEntries.length)
    throw new Error(`数据包清单与实际文件数不符（清单 ${manMap.size}，包内 ${fileEntries.length}）`);
  for (const e of fileEntries) {
    const f = manMap.get(e.name.toLowerCase());
    if (!f) throw new Error('包内文件不在清单中: ' + e.name);
    if (f.bytes !== e.size || (f.crc32 >>> 0) !== e.crc32)
      throw new Error('清单与包内文件不符: ' + e.name);
    e.sha256 = f.sha256;
  }
  return { manifest: man, items, skippedExcluded };
}

// ---------- 导出 ----------
async function collectExportSources(opts) {
  const onProgress = opts.onProgress || (() => {});
  // 1) 已导入包的索引作底（换机再导出不依赖桌面）
  let items = readPackIndex(opts.packDir);
  // 2) 桌面图库扫描覆盖（新鲜尺寸/归属）
  const assign = parseGalleryInfo(opts.galleryInfoFile);
  if (opts.galleryDir && fs.existsSync(opts.galleryDir)) {
    const dwgMap = await walkFiles(opts.galleryDir, '.dwg');
    const scanned = [];
    for (const { rel, size } of dwgMap.values()) {
      const base = path.posix.basename(rel);
      if (isCadblockExcluded(base)) continue;
      const parts = rel.split('/');
      const lv2 = parts[0] || '', lv3 = parts[1] || '';
      const n = base.replace(/\.dwg$/i, '');
      let a = assign.get((lv2 + '/' + lv3 + '/' + n).toLowerCase());
      let x = 0;
      if (!a || !a.length) { a = [['行业', '工装', lv2, lv3]]; x = 1; }
      scanned.push({ n, c: lv2, lv2, lv3, p: rel, s: size, d: null, t: null, a, x });
    }
    items = mergeItems(items, scanned);
    onProgress({ phase: 'scan', done: scanned.length, total: scanned.length, message: '扫描图库 ' + scanned.length + ' 个图块' });
  }
  if (!items.length)
    throw new Error('没有可导出的图库：未找到桌面图库目录，也没有已导入的图库数据包');
  // 3) DXF/缩略图来源：桌面 dxf-out 与已导入包合并，同名取较新
  const pickNewer = (a, b) => {
    const out = new Map(a);
    for (const [k, v] of b) {
      const old = out.get(k);
      if (!old || v.mtimeMs > old.mtimeMs) out.set(k, v);
    }
    return out;
  };
  const dxfMap = pickNewer(
    await walkFiles(opts.packDir ? path.join(opts.packDir, 'dxf') : null, '.dxf'),
    await walkFiles(opts.dxfDir, '.dxf'));
  const thumbMap = pickNewer(
    await walkFiles(opts.packDir ? path.join(opts.packDir, 'thumbs') : null, '.png'),
    await walkFiles(opts.dxfDir ? path.join(opts.dxfDir, 'thumbs') : null, '.png'));
  // 4) 给条目挂 d/t；无条目的 DXF 建合成条目（转换了但 DWG 已不在的图块不丢）
  const byKey = new Map(items.map(it => [normKey(it.p.replace(/\.dwg$/i, '')), it]));
  let orphanDxf = 0;
  for (const [k, f] of dxfMap) {
    if (f.size <= MIN_FILE_BYTES) continue;
    const key = k.replace(/\.dxf$/i, '');
    let it = byKey.get(key);
    if (!it) {
      const parts = f.rel.split('/');
      const base = path.posix.basename(f.rel);
      if (isCadblockExcluded(base.replace(/\.dxf$/i, '.dwg'))) continue;
      const lv2 = parts[0] || '', lv3 = parts[1] || '';
      const n = base.replace(/\.dxf$/i, '');
      it = { n, c: lv2, lv2, lv3, p: f.rel.replace(/\.dxf$/i, '.dwg'), s: 0, d: null, t: null, a: [['行业', '工装', lv2, lv3]], x: 1 };
      items.push(it); byKey.set(key, it); orphanDxf++;
    }
    it.d = f.rel;
  }
  for (const it of items) {
    if (!it.d) {
      const f = dxfMap.get(normKey(it.p.replace(/\.dwg$/i, '.dxf')));
      if (f && f.size > MIN_FILE_BYTES) it.d = f.rel;
    }
    const tf = thumbMap.get(normKey(it.p.replace(/\.dwg$/i, '.png')));
    it.t = tf && tf.size > MIN_FILE_BYTES ? tf.rel : (it.t && thumbMap.has(normKey(it.t)) ? it.t : null);
    if (it.d && !dxfMap.has(normKey(it.d))) it.d = null;
  }
  items = mergeItems([], items); // 排序+清洗
  return { items, dxfMap, thumbMap, orphanDxf };
}

async function exportPack(opts) {
  const onProgress = opts.onProgress || (() => {});
  checkAbort(opts.signal);
  const { items, dxfMap, thumbMap, orphanDxf } = await collectExportSources(opts);
  // 只打被索引引用的文件
  const wanted = new Map(); // zipPath -> {full,size,mtimeMs,kind}
  for (const it of items) {
    if (it.d) { const f = dxfMap.get(normKey(it.d)); if (f) wanted.set('dxf/' + f.rel, { ...f, kind: 'dxf' }); }
    if (it.t) { const f = thumbMap.get(normKey(it.t)); if (f) wanted.set('thumbs/' + f.rel, { ...f, kind: 'thumb' }); }
  }
  // 导出端同限校验：不产出导入端会拒的包（条目过大在导出时就报）
  for (const [zipPath, f] of wanted)
    if (f.size > LIMITS.perKind[f.kind])
      throw new Error('文件过大无法入包（超过导入上限 ' + Math.round(LIMITS.perKind[f.kind] / 1048576) + 'MB）: ' + zipPath);
  const since = new Map();
  if (opts.sinceManifest && Array.isArray(opts.sinceManifest.files))
    for (const f of opts.sinceManifest.files) since.set(toPosix(f.path).toLowerCase(), f.sha256);
  // 哈希（sha256 入清单，crc 入 zip 头校验）
  const files = [];
  let hashed = 0;
  const totalBytes = [...wanted.values()].reduce((a, f) => a + f.size, 0);
  let hashedBytes = 0;
  for (const [zipPath, f] of [...wanted.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    checkAbort(opts.signal);
    const h = await hashFile(f.full);
    files.push({ path: zipPath, kind: f.kind, bytes: h.bytes, sha256: h.sha256, crc32: h.crc32, full: f.full, mtimeMs: f.mtimeMs });
    hashed++; hashedBytes += h.bytes;
    if (hashed % 100 === 0 || hashed === wanted.size)
      onProgress({ phase: 'hash', done: hashed, total: wanted.size, bytes: hashedBytes, totalBytes, message: `校验文件 ${hashed}/${wanted.size}` });
  }
  const toPack = since.size ? files.filter(f => since.get(f.path.toLowerCase()) !== f.sha256) : files;
  const indexBuf = Buffer.from(JSON.stringify(items), 'utf8');
  const manifest = {
    format: FORMAT, formatVersion: FORMAT_VERSION,
    packId: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex'),
    createdAt: new Date().toISOString(),
    appVersion: opts.appVersion || null,
    incremental: since.size > 0,
    basePackId: opts.sinceManifest ? opts.sinceManifest.packId || null : null,
    counts: {
      items: items.length,
      withDxf: items.filter(i => i.d).length,
      withThumb: items.filter(i => i.t).length,
      files: toPack.length, filesTotal: files.length,
      orphanDxf,
    },
    index: { path: 'index.json', bytes: indexBuf.length, sha256: crypto.createHash('sha256').update(indexBuf).digest('hex') },
    files: toPack.map(({ path: p, kind, bytes, sha256, crc32 }) => ({ path: p, kind, bytes, sha256, crc32 })),
  };
  const manifestBuf = Buffer.from(JSON.stringify(manifest, null, 1), 'utf8');
  const entries = [
    { name: 'manifest.json', size: manifestBuf.length, crc32: crc32(manifestBuf), method: 8, open: () => require('stream').Readable.from([manifestBuf]) },
    { name: 'index.json', size: indexBuf.length, crc32: crc32(indexBuf), method: 8, open: () => require('stream').Readable.from([indexBuf]) },
  ];
  if (opts.galleryInfoFile && fs.existsSync(opts.galleryInfoFile)) {
    const st = fs.statSync(opts.galleryInfoFile);
    const h = await hashFile(opts.galleryInfoFile);
    entries.push({ name: 'gallery_info.txt', size: st.size, crc32: h.crc32, mtimeMs: st.mtimeMs, method: 8, open: () => fs.createReadStream(opts.galleryInfoFile) });
  } else if (opts.packDir && fs.existsSync(path.join(opts.packDir, 'gallery_info.txt'))) {
    const f = path.join(opts.packDir, 'gallery_info.txt');
    const st = fs.statSync(f); const h = await hashFile(f);
    entries.push({ name: 'gallery_info.txt', size: st.size, crc32: h.crc32, mtimeMs: st.mtimeMs, method: 8, open: () => fs.createReadStream(f) });
  }
  for (const f of toPack)
    entries.push({
      name: f.path, size: f.bytes, crc32: f.crc32, mtimeMs: f.mtimeMs,
      method: f.kind === 'thumb' ? 0 : 8,
      open: () => fs.createReadStream(f.full),
    });
  let written = 0;
  const r = await writeZip(opts.outFile, entries, {
    signal: opts.signal, forceZip64: !!opts.forceZip64,
    onEntry: (e, done, total) => {
      written++;
      if (written % 100 === 0 || done === total)
        onProgress({ phase: 'write', done, total, message: `打包 ${done}/${total}` });
    },
  });
  onProgress({ phase: 'done', done: entries.length, total: entries.length, message: '导出完成' });
  return { outFile: opts.outFile, bytes: r.bytes, manifest, counts: manifest.counts };
}

// ---------- 校验 / 导入 ----------
async function verifyPack(zipFile, opts = {}) {
  const onProgress = opts.onProgress || (() => {});
  const { entries, fileBytes } = await readCentral(zipFile);
  const valid = validateEntries(entries, opts.limits);
  const { manifest, items, skippedExcluded } = await loadManifestAndIndex(zipFile, valid, opts.signal);
  let done = 0;
  for (const e of valid) {
    if (e.kind === 'manifest' || e.kind === 'index') { done++; continue; }
    const r = await streamEntry(zipFile, e, null, opts.signal);
    if (e.sha256 && r.sha256 !== e.sha256)
      throw new Error('文件 sha256 与清单不符（数据包损坏）: ' + e.name);
    done++;
    if (done % 200 === 0 || done === valid.length)
      onProgress({ phase: 'verify', done, total: valid.length, message: `校验 ${done}/${valid.length}` });
  }
  return { fileBytes, manifest, items: items.length, files: valid.length, skippedExcluded,
    withDxf: items.filter(i => i.d).length, withThumb: items.filter(i => i.t).length };
}

async function importPack(zipFile, destDir, opts = {}) {
  const onProgress = opts.onProgress || (() => {});
  checkAbort(opts.signal);
  const { entries } = await readCentral(zipFile);
  const valid = validateEntries(entries, opts.limits);
  const { manifest, items, skippedExcluded } = await loadManifestAndIndex(zipFile, valid, opts.signal);
  const totalBytes = valid.reduce((a, e) => a + e.size, 0);
  // 磁盘空间预检（staging 全量落盘再合并）
  try {
    const parent = path.dirname(path.resolve(destDir));
    fs.mkdirSync(parent, { recursive: true });
    const s = fs.statfsSync(parent);
    const free = Number(s.bavail) * Number(s.bsize);
    if (free > 0 && free < totalBytes + 256 * 1024 * 1024)
      throw new Error(`磁盘空间不足：数据包解压需约 ${(totalBytes / 1048576).toFixed(0)}MB，可用 ${(free / 1048576).toFixed(0)}MB`);
  } catch (e) { if (/磁盘空间不足/.test(e.message)) throw e; }
  const staging = destDir + '.staging-' + crypto.randomBytes(4).toString('hex');
  const stats = { added: 0, updated: 0, skipped: 0, itemsBefore: 0, itemsAfter: 0, missingDxf: 0, skippedExcluded };
  try {
    fs.mkdirSync(path.join(staging, 'dxf'), { recursive: true });
    fs.mkdirSync(path.join(staging, 'thumbs'), { recursive: true });
    // live 现有文件哈希表：优先信 live 清单（其导入时已全量校验），尺寸不符再实算
    const liveManifest = readPackManifest(destDir);
    const liveSha = new Map();
    if (liveManifest && Array.isArray(liveManifest.files))
      for (const f of liveManifest.files) liveSha.set(toPosix(f.path).toLowerCase(), f);
    const staged = []; // {entry, stagedFile|null(未变化跳过落盘), unchanged}
    let done = 0;
    for (const e of valid) {
      checkAbort(opts.signal);
      done++;
      if (e.kind === 'manifest' || e.kind === 'index') continue;
      if (e.kind === 'info') {
        const target = path.join(staging, 'gallery_info.txt');
        const ws = fs.createWriteStream(target);
        await streamEntry(zipFile, e, c => new Promise((res, rej) => ws.write(c) ? res() : ws.once('drain', res)), opts.signal)
          .finally(() => ws.end());
        staged.push({ entry: e, stagedFile: target, liveRel: 'gallery_info.txt' });
        continue;
      }
      const liveRel = e.name; // dxf/... 或 thumbs/...
      const liveFile = path.join(destDir, ...liveRel.split('/'));
      let unchanged = false;
      if (fs.existsSync(liveFile) && fs.statSync(liveFile).size === e.size) {
        const rec = liveSha.get(liveRel.toLowerCase());
        if (rec && rec.sha256 === e.sha256 && rec.bytes === e.size) unchanged = true;
        else {
          const h = await hashFile(liveFile);
          unchanged = h.sha256 === e.sha256;
        }
      }
      if (unchanged) {
        // 仍全量解压校验包内字节，只是不落盘
        const r = await streamEntry(zipFile, e, null, opts.signal);
        if (r.sha256 !== e.sha256) throw new Error('文件 sha256 与清单不符（数据包损坏）: ' + e.name);
        stats.skipped++;
        staged.push({ entry: e, stagedFile: null, liveRel });
      } else {
        const target = path.join(staging, ...liveRel.split('/'));
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const ws = fs.createWriteStream(target);
        let r;
        try {
          r = await streamEntry(zipFile, e,
            c => new Promise((res, rej) => { if (ws.write(c)) res(); else { ws.once('drain', res); ws.once('error', rej); } }),
            opts.signal);
        } finally { ws.end(); }
        if (r.sha256 !== e.sha256) throw new Error('文件 sha256 与清单不符（数据包损坏）: ' + e.name);
        staged.push({ entry: e, stagedFile: target, liveRel, existed: fs.existsSync(liveFile) });
      }
      if (done % 100 === 0 || done === valid.length)
        onProgress({ phase: 'extract', done, total: valid.length, message: `校验并解包 ${done}/${valid.length}` });
    }
    // 全部校验通过才动 live：文件先行（同盘 rename 原子替换），索引最后
    fs.mkdirSync(path.join(destDir, 'dxf'), { recursive: true });
    fs.mkdirSync(path.join(destDir, 'thumbs'), { recursive: true });
    let merged = 0;
    for (const s of staged) {
      checkAbort(opts.signal);
      if (!s.stagedFile) continue;
      const liveFile = path.join(destDir, ...s.liveRel.split('/'));
      fs.mkdirSync(path.dirname(liveFile), { recursive: true });
      fs.renameSync(s.stagedFile, liveFile);
      if (s.liveRel !== 'gallery_info.txt') { if (s.existed) stats.updated++; else stats.added++; }
      merged++;
      if (merged % 500 === 0)
        onProgress({ phase: 'merge', done: merged, total: staged.length, message: `合并文件 ${merged}/${staged.length}` });
    }
    const before = readPackIndex(destDir);
    stats.itemsBefore = before.length;
    let after = mergeItems(before, items);
    // 索引引用的 d/t 在 live 不存在则置空（增量包打到空机时如实降级，不挂假链接）
    for (const it of after) {
      if (it.d && !fs.existsSync(path.join(destDir, 'dxf', ...it.d.split('/')))) { it.d = null; stats.missingDxf++; }
      if (it.t && !fs.existsSync(path.join(destDir, 'thumbs', ...it.t.split('/')))) it.t = null;
    }
    stats.itemsAfter = after.length;
    stats.withDxf = after.filter(i => i.d).length;
    stats.withThumb = after.filter(i => i.t).length;
    const indexFile = path.join(destDir, 'index.json');
    if (fs.existsSync(indexFile)) {
      try { fs.copyFileSync(indexFile, path.join(destDir, 'index.prev.json')); } catch {}
    }
    const idxTmp = indexFile + '.tmp-' + crypto.randomBytes(4).toString('hex');
    fs.writeFileSync(idxTmp, JSON.stringify(after));
    fs.renameSync(idxTmp, indexFile);
    // live 清单：文件表取并集（供下次增量跳过判断），历史留痕
    const unionFiles = new Map();
    if (liveManifest && Array.isArray(liveManifest.files))
      for (const f of liveManifest.files) unionFiles.set(toPosix(f.path).toLowerCase(), f);
    for (const f of manifest.files) unionFiles.set(toPosix(f.path).toLowerCase(), f);
    const history = (liveManifest && Array.isArray(liveManifest.history) ? liveManifest.history : [])
      .concat(liveManifest && liveManifest.packId ? [{ packId: liveManifest.packId, importedAt: liveManifest.importedAt || null }] : [])
      .slice(-20);
    const liveOut = {
      ...manifest,
      importedAt: new Date().toISOString(),
      history,
      files: [...unionFiles.values()],
      counts: { ...manifest.counts, items: after.length, withDxf: stats.withDxf, withThumb: stats.withThumb, filesTotal: unionFiles.size },
    };
    const manTmp = path.join(destDir, 'manifest.json.tmp-' + crypto.randomBytes(4).toString('hex'));
    fs.writeFileSync(manTmp, JSON.stringify(liveOut, null, 1));
    fs.renameSync(manTmp, path.join(destDir, 'manifest.json'));
    onProgress({ phase: 'done', done: valid.length, total: valid.length, message: '导入完成' });
    return { ...stats, packId: manifest.packId, incremental: !!manifest.incremental, destDir };
  } finally {
    try { fs.rmSync(staging, { recursive: true, force: true }); } catch {}
  }
}

module.exports = {
  FORMAT, FORMAT_VERSION, MIN_FILE_BYTES, LIMITS,
  exportPack, importPack, verifyPack, packStatus,
  readPackIndex, readPackManifest, mergeItems, sanitizeItem,
  parseGalleryInfo, classifyEntry, crc32,
  _writeZip: writeZip, _readCentral: readCentral,
};

// ---------- CLI（主线在 VM103 生成首包/校验用，不依赖 Electron） ----------
// node gallery-pack.js export --gallery <图块目录> --dxf <dxf-out> --info <gallery_info.txt> --out <包.zip> [--pack <已导入目录>] [--since <旧包.zip>]
// node gallery-pack.js import <包.zip> --dest <userData/gallery-pack>
// node gallery-pack.js verify <包.zip>
// node gallery-pack.js status --dest <userData/gallery-pack>
if (require.main === module) {
  (async () => {
    const argv = process.argv.slice(2);
    const cmd = argv[0];
    const opt = {};
    const pos = [];
    for (let i = 1; i < argv.length; i++) {
      if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
      else pos.push(argv[i]);
    }
    const progress = p => { if (p.phase !== 'done') process.stderr.write('\r' + p.message + '   '); };
    try {
      if (cmd === 'export') {
        let sinceManifest = null;
        if (opt.since) {
          const { entries } = await readCentral(opt.since);
          const valid = validateEntries(entries);
          sinceManifest = (await loadManifestAndIndex(opt.since, valid)).manifest;
        }
        const r = await exportPack({
          galleryDir: opt.gallery, dxfDir: opt.dxf, galleryInfoFile: opt.info,
          packDir: opt.pack, outFile: opt.out, sinceManifest, onProgress: progress,
        });
        console.log(JSON.stringify({ ok: true, outFile: r.outFile, bytes: r.bytes, counts: r.counts }, null, 1));
      } else if (cmd === 'import') {
        if (!pos[0] || !opt.dest) throw new Error('用法: import <包.zip> --dest <目录>');
        const r = await importPack(pos[0], opt.dest, { onProgress: progress });
        console.log(JSON.stringify({ ok: true, ...r }, null, 1));
      } else if (cmd === 'verify') {
        const r = await verifyPack(pos[0], { onProgress: progress });
        console.log(JSON.stringify({ ok: true, fileBytes: r.fileBytes, items: r.items, withDxf: r.withDxf, withThumb: r.withThumb, packId: r.manifest.packId }, null, 1));
      } else if (cmd === 'status') {
        console.log(JSON.stringify(packStatus(opt.dest), null, 1));
      } else {
        console.error('用法: export|import|verify|status，见文件头注释');
        process.exit(2);
      }
    } catch (e) {
      console.error('\n失败: ' + (e && e.message || e));
      process.exit(1);
    }
  })();
}
