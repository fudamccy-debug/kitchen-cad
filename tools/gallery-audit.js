// 图库全量程序化审计（只读）：DXF 几何/颜色/比例/离群/溢出 + 缩略图
// 尺寸/新旧/像素抽样。用法：
//   node tools/gallery-audit.js [dxfDir] [--out=audit.json]
//     [--sample-per-cat=N] [--thumb-sample-per-cat=N] [--yield-ms=M]
// dxfDir 缺省 ~/Desktop/dxf-out（VM）或 ./dxf-out。只读，不写图库。
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const geomPath = [process.env.KCAD_DXFGEOM,
  path.join(__dirname, '..', 'app', 'dxfgeom.js'),
  path.join(__dirname, '..', 'dxfgeom.js'),
  path.join(process.env.USERPROFILE || process.env.HOME || '', 'kcad-build', 'app', 'dxfgeom.js'),
  path.join(process.env.USERPROFILE || process.env.HOME || '', 'kcad-build', 'dxfgeom.js'),
].filter(Boolean).find(p => fs.existsSync(p));
const { dxfToGeom, decodeDxfText } = require(geomPath);

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const opt = n => { const a = process.argv.find(x => x.startsWith('--' + n + '='));
  return a ? a.slice(n.length + 3) : null; };
const dxfDir = args[0] || [path.join(process.env.USERPROFILE || process.env.HOME || '', 'Desktop', 'dxf-out'),
  path.join(process.cwd(), 'dxf-out')].find(p => fs.existsSync(p));
if (!dxfDir) { console.error('dxfDir not found'); process.exit(2); }
const outPath = opt('out');
const samplePerCat = parseInt(opt('sample-per-cat') || '0') || 0;
const thumbSamplePerCat = parseInt(opt('thumb-sample-per-cat') || '20') || 0;
const yieldMs = parseInt(opt('yield-ms') || '0') || 0;
const thumbDir = path.join(dxfDir, 'thumbs');

function scan(dir, base, ext, out) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'thumbs' || base === thumbDir) scan(full, base, ext, out); }
    else if (ext.test(e.name)) out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}
const cat1 = rel => rel.split('/')[0] || '(root)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function parseDims(name) {
  const m = name.match(/(\d{3,5})\s*[x×*]\s*(\d{3,5})/i);
  if (!m) return null;
  let L = +m[1], W = +m[2];
  if (L <= 300 && W <= 300) { L *= 10; W *= 10; }
  return { L, W };
}
const hexRGB = c => c && /^#[0-9a-f]{6}$/i.test(c)
  ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : null;

// PNG 像素解码（8bit 非隔行，colorType 0/2/3/4/6），失败返回 null
function pngPixels(buf) {
  try {
    if (buf.length < 33 || buf.readUInt32BE(0) !== 0x89504e47) return null;
    let off = 8, w = 0, h = 0, depth = 0, ct = -1, inter = 0, pal = null;
    const idat = [];
    while (off + 8 <= buf.length) {
      const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
      const data = buf.subarray(off + 8, off + 8 + len);
      if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4);
        depth = data[8]; ct = data[9]; inter = data[12]; }
      else if (type === 'PLTE') pal = data;
      else if (type === 'IDAT') idat.push(data);
      else if (type === 'IEND') break;
      off += 12 + len;
    }
    if (!w || !h || depth !== 8 || inter !== 0) return { w, h, unsupported: true };
    const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
    if (!ch) return { w, h, unsupported: true };
    const raw = zlib.inflateSync(Buffer.concat(idat));
    const stride = w * ch, px = Buffer.alloc(h * stride);
    for (let y = 0; y < h; y++) {
      const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
      const prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
      const cur = px.subarray(y * stride, (y + 1) * stride);
      for (let i = 0; i < stride; i++) {
        const a = i >= ch ? cur[i - ch] : 0, b = prev ? prev[i] : 0,
          c = (i >= ch && prev) ? prev[i - ch] : 0;
        let v = row[i];
        if (f === 1) v = (v + a) & 255; else if (f === 2) v = (v + b) & 255;
        else if (f === 3) v = (v + ((a + b) >> 1)) & 255;
        else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a),
          pb = Math.abs(p - b), pc = Math.abs(p - c);
          v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; }
        cur[i] = v;
      }
    }
    let cyan = 0, white = 0, grey = 0, nonblack = 0;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    let cx0 = 1e9, cy0 = 1e9, cx1 = -1, cy1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * ch;
      let r, g, b;
      if (ct === 3) { const p = px[i] * 3; if (!pal || p + 2 >= pal.length) continue;
        r = pal[p]; g = pal[p + 1]; b = pal[p + 2]; }
      else if (ct === 0 || ct === 4) { r = g = b = px[i]; }
      else { r = px[i]; g = px[i + 1]; b = px[i + 2]; }
      if (r < 24 && g < 24 && b < 24) continue;
      nonblack++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (g > 180 && b > 180 && r < 90) { cyan++;
        if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y; }
      else if (r > 200 && g > 200 && b > 200) white++;
      else if (Math.abs(r - g) < 16 && Math.abs(g - b) < 16) grey++;
    }
    return { w, h, cyan, white, grey, nonblack,
      touchEdge: x1 >= 0 && (x0 <= 2 || y0 <= 2 || x1 >= w - 3 || y1 >= h - 3),
      contentBox: x1 >= 0 ? [x0, y0, x1, y1] : null,
      cyanBox: cx1 >= 0 ? [cx0, cy0, cx1, cy1] : null };
  } catch { return null; }
}

async function main() {
  const t0 = Date.now();
  const allDxf = scan(dxfDir, dxfDir, /\.dxf$/i, []).sort();
  const allThumb = fs.existsSync(thumbDir) ? scan(thumbDir, thumbDir, /\.png$/i, []).sort() : [];
  const thumbSet = new Set(allThumb.map(s => s.toLowerCase()));
  const dxfSet = new Set(allDxf.map(s => s.replace(/\.dxf$/i, '.png').toLowerCase()));

  // 抽样：逐一级分类等距抽（全量时 samplePerCat=0）
  let todo = allDxf;
  if (samplePerCat > 0) {
    const byCat = new Map();
    for (const r of allDxf) { if (!byCat.has(cat1(r))) byCat.set(cat1(r), []); byCat.get(cat1(r)).push(r); }
    todo = [];
    for (const list of byCat.values()) {
      if (list.length <= samplePerCat) todo.push(...list);
      else for (let i = 0; i < samplePerCat; i++) todo.push(list[Math.floor(i * list.length / samplePerCat)]);
    }
    todo.sort();
  }

  const G = { dxfTotal: allDxf.length, thumbTotal: allThumb.length, audited: 0,
    parseErr: 0, geomNull: 0, shapesTotal: 0, ptsTotal: 0, bytesTotal: 0,
    obItems: 0, obShapes: 0, overflowItems: 0, overflowShapes: 0, maxExcursion: 0,
    textOutsideItems: 0, circleOverflowItems: 0, edgeTouchItems: 0,
    fullFrameRectItems: 0, multiFrameRectItems: 0, nanItems: 0, zeroSegItems: 0,
    sparse2: 0, sparse5: 0, dense5k: 0, dense20k: 0,
    aspectGt3: 0, aspectGt10: 0, aspectGt20: 0, aspectLtThird: 0, aspectLtTenth: 0,
    bboxTiny: 0, bboxHuge30k: 0, bboxHuge100k: 0,
    units: {}, dimsClass: { unitsKnown: 0, mmAssumed: 0, scaled1800: 0 },
    nameDims: 0, nameAspectDiff20: 0, nameAspectDiff50: 0,
    colorShapes: { null: 0, cyan: 0, white: 0, nearWhite: 0, grey: 0, black: 0, dark: 0, other: 0 },
    cmShapes: {}, allWhiteItems: 0, majorityWhiteItems: 0, anyBlackItems: 0,
    allNullItems: 0, greyWhiteMixItems: 0, droppedItems: 0, dropped: {},
    gbkDeclared: 0, missingThumb: 0, staleThumb: 0, parseMsTotal: 0 };
  console.log('AUDIT START dxfTotal=' + allDxf.length + ' todo=' + todo.length +
    ' thumbs=' + allThumb.length + ' samplePerCat=' + samplePerCat);
  const cats = new Map();
  const worst = { overflow: [], aspect: [], shapes: [], parseMs: [], bytes: [],
    nameAspect: [], ob: [], sparse: [], white: [], dropped: [] };
  const pushWorst = (k, v, rel, extra) => { worst[k].push({ v, rel, extra });
    worst[k].sort((a, b) => b.v - a.v); if (worst[k].length > 30) worst[k].length = 30; };
  const catOf = rel => { const c = cat1(rel);
    if (!cats.has(c)) cats.set(c, { cat: c, n: 0, geomNull: 0, ob: 0, overflow: 0,
      white: 0, black: 0, sparse5: 0, aspectExtreme: 0, dropped: 0,
      missingThumb: 0, staleThumb: 0, shapes: 0, nameAspectDiff50: 0 });
    return cats.get(c); };

  for (let idx = 0; idx < todo.length; idx++) {
    const rel = todo[idx], C = catOf(rel);
    C.n++; G.audited++;
    const full = path.join(dxfDir, rel);
    let st; try { st = fs.statSync(full); } catch { G.parseErr++; continue; }
    G.bytesTotal += st.size;
    pushWorst('bytes', st.size, rel);
    const thumbRel = rel.replace(/\.dxf$/i, '.png');
    if (!thumbSet.has(thumbRel.toLowerCase())) { G.missingThumb++; C.missingThumb++; }
    else {
      try { const ts = fs.statSync(path.join(thumbDir, thumbRel));
        if (ts.mtimeMs < st.mtimeMs - 1000) { G.staleThumb++; C.staleThumb++; } } catch {}
    }
    let geom = null, txt = '';
    const pt0 = Date.now();
    try {
      const buf = fs.readFileSync(full);
      if (/ANSI_936|GBK|GB2312|CP936/i.test(buf.subarray(0, 8192).toString('latin1'))) G.gbkDeclared++;
      txt = decodeDxfText(buf);
      geom = dxfToGeom(txt);
    } catch (e) { G.parseErr++; }
    const pms = Date.now() - pt0;
    G.parseMsTotal += pms; pushWorst('parseMs', pms, rel, st.size);
    if (!geom || !geom.length) { G.geomNull++; C.geomNull++;
      if (worst.sparse.length < 30) pushWorst('sparse', 1e9 - idx, rel, 'geomNull');
      continue; }
    const aspect = geom._aspect || 1, bb = geom._bbox || { w: 0, h: 0 };
    G.shapesTotal += geom.length; C.shapes += geom.length;
    pushWorst('shapes', geom.length, rel, bb.w + 'x' + bb.h);
    pushWorst('aspect', Math.max(aspect, 1 / aspect), rel, aspect.toFixed(3) + ' ' + bb.w + 'x' + bb.h);
    if (geom.length <= 2) G.sparse2++;
    if (geom.length <= 5) { G.sparse5++; C.sparse5++; }
    if (geom.length > 5000) G.dense5k++;
    if (geom.length > 20000) G.dense20k++;
    if (aspect > 3) G.aspectGt3++;
    if (aspect > 10) G.aspectGt10++;
    if (aspect > 20) G.aspectGt20++;
    if (aspect < 1 / 3) G.aspectLtThird++;
    if (aspect < 0.1) G.aspectLtTenth++;
    if (aspect > 10 || aspect < 0.1) C.aspectExtreme++;
    if (Math.max(bb.w, bb.h) < 10) G.bboxTiny++;
    if (Math.max(bb.w, bb.h) > 30000) G.bboxHuge30k++;
    if (Math.max(bb.w, bb.h) > 100000) G.bboxHuge100k++;
    G.units[geom._units || 0] = (G.units[geom._units || 0] || 0) + 1;
    const unitF = { 1: 25.4, 2: 304.8, 3: 1609344, 4: 1, 5: 10, 6: 1000, 10: 914.4 }[geom._units];
    if (unitF) G.dimsClass.unitsKnown++;
    else if (bb.w >= 100 && bb.w <= 30000 && bb.h >= 50 && bb.h <= 30000) G.dimsClass.mmAssumed++;
    else G.dimsClass.scaled1800++;
    const nd = parseDims(path.basename(rel));
    if (nd) { G.nameDims++;
      const ratio = Math.max((nd.L / nd.W) / aspect, aspect / (nd.L / nd.W));
      if (ratio > 1.2) G.nameAspectDiff20++;
      if (ratio > 1.5) { G.nameAspectDiff50++; C.nameAspectDiff50++;
        pushWorst('nameAspect', ratio, rel, 'name ' + nd.L + 'x' + nd.W + ' bbox ' + bb.w + 'x' + bb.h); } }
    const dropped = geom._dropped || {};
    const dropN = Object.values(dropped).reduce((a, b) => a + b, 0);
    if (dropN) { G.droppedItems++; C.dropped++;
      pushWorst('dropped', dropN, rel, JSON.stringify(dropped).slice(0, 160)); }
    for (const [k, v] of Object.entries(dropped)) G.dropped[k] = (G.dropped[k] || 0) + v;

    let ob = 0, overflow = 0, maxEx = 0, textOut = 0, circOver = 0,
      edgeTouch = 0, frameRects = 0, nan = 0, zeroSeg = 0;
    let solidN = 0, whiteN = 0, greyN = 0, blackN = 0, nullN = 0;
    for (const g of geom) {
      G.cmShapes[g.cm || '?'] = (G.cmShapes[g.cm || '?'] || 0) + 1;
      const rgb = hexRGB(g.c);
      if (!g.c) { G.colorShapes.null++; nullN++; }
      else if (g.c.toLowerCase() === '#00ffff') G.colorShapes.cyan++;
      else if (rgb && rgb[0] > 200 && rgb[1] > 200 && rgb[2] > 200) {
        if (g.c.toLowerCase() === '#ffffff') G.colorShapes.white++; else G.colorShapes.nearWhite++;
        whiteN++; }
      else if (rgb && rgb[0] < 24 && rgb[1] < 24 && rgb[2] < 24) { G.colorShapes.black++; blackN++; }
      else if (rgb && Math.max(...rgb) - Math.min(...rgb) < 16) { G.colorShapes.grey++; greyN++; }
      else if (rgb && (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11) < 40) G.colorShapes.dark++;
      else G.colorShapes.other++;
      if (g.ob) { ob++; continue; }
      if (g.t === 'text') {
        if (!(g.x >= -0.01 && g.x <= 1.01 && g.y >= -0.05 && g.y <= 1.05)) textOut++;
        continue;
      }
      solidN++;
      if (g.t === 'c') {
        const rx = g.r * Math.max(1, 1 / aspect), ry = g.r * Math.max(1, aspect);
        const ex = Math.max(-(g.x - rx), (g.x + rx) - 1, -(g.y - ry), (g.y + ry) - 1);
        if (ex > 0.002) { circOver++; overflow++; if (ex > maxEx) maxEx = ex; }
        if (Math.abs(g.x - rx) < 0.002 || Math.abs(g.x + rx - 1) < 0.002 ||
            Math.abs(g.y - ry) < 0.002 || Math.abs(g.y + ry - 1) < 0.002) edgeTouch++;
        if (!isFinite(g.x + g.y + g.r)) nan++;
        continue;
      }
      const pts = g.pts || [];
      G.ptsTotal += pts.length;
      let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9, shapeOver = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        if (!isFinite(x) || !isFinite(y)) { nan++; continue; }
        if (x < mnx) mnx = x; if (x > mxx) mxx = x;
        if (y < mny) mny = y; if (y > mxy) mxy = y;
        const ex = Math.max(-x, x - 1, -y, y - 1);
        if (ex > 0.002) { shapeOver = 1; if (ex > maxEx) maxEx = ex; }
        if (i && Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]) < 1e-9) zeroSeg++;
      }
      if (shapeOver) overflow++;
      if (mnx < 0.002 || mxx > 0.998 || mny < 0.002 || mxy > 0.998) edgeTouch++;
      if (g.closed && pts.length >= 4 && mnx < 0.002 && mny < 0.002 &&
          mxx > 0.998 && mxy > 0.998 && (mxx - mnx) * (mxy - mny) > 0.98) frameRects++;
    }
    if (ob) { G.obItems++; G.obShapes += ob; C.ob++;
      pushWorst('ob', ob, rel, 'shapes=' + geom.length); }
    if (overflow) { G.overflowItems++; G.overflowShapes += overflow; C.overflow++;
      if (maxEx > G.maxExcursion) G.maxExcursion = maxEx;
      pushWorst('overflow', maxEx, rel, 'shapesOver=' + overflow + '/' + geom.length); }
    if (textOut) G.textOutsideItems++;
    if (circOver) G.circleOverflowItems++;
    if (edgeTouch) G.edgeTouchItems++;
    if (frameRects) G.fullFrameRectItems++;
    if (frameRects > 1) G.multiFrameRectItems++;
    if (nan) G.nanItems++;
    if (zeroSeg) G.zeroSegItems++;
    if (solidN && whiteN >= solidN) { G.allWhiteItems++; C.white++;
      pushWorst('white', whiteN, rel, 'solid=' + solidN); }
    else if (solidN && whiteN > solidN / 2) G.majorityWhiteItems++;
    if (blackN) { G.anyBlackItems++; C.black++; }
    if (solidN && nullN >= geom.length - 0 && whiteN === 0 && greyN === 0) G.allNullItems++;
    if (whiteN && greyN) G.greyWhiteMixItems++;
    if (yieldMs && idx % 50 === 49) await sleep(yieldMs);
    if (idx % 500 === 499) console.log('AUDIT progress ' + (idx + 1) + '/' + todo.length +
      ' elapsed_s=' + Math.round((Date.now() - t0) / 1000));
  }

  console.log('AUDIT dxfPhaseDone elapsed_s=' + Math.round((Date.now() - t0) / 1000));
  // 缩略图全量元数据 + 逐类像素抽样
  const T = { total: allThumb.length, orphan: 0, not512x300: 0, tiny200: 0,
    dims: {}, sizeBuckets: { lt2k: 0, k2_10: 0, k10_30: 0, gt30k: 0 },
    mtimeByMonth: {}, sampled: 0, sampleUnsupported: 0, sampleCyanFrame: 0,
    sampleWhiteOld: 0, sampleTouchEdge: 0, sampleBlank: 0, sampleCyanPx: 0,
    sampleWhitePx: 0, sampleGreyPx: 0, sampleNonblackPx: 0 };
  const thumbByCat = new Map();
  for (const rel of allThumb) {
    if (!dxfSet.has(rel.toLowerCase())) T.orphan++;
    if (!thumbByCat.has(cat1(rel))) thumbByCat.set(cat1(rel), []);
    thumbByCat.get(cat1(rel)).push(rel);
    try {
      const full = path.join(thumbDir, rel), st = fs.statSync(full);
      if (st.size < 200) T.tiny200++;
      if (st.size < 2048) T.sizeBuckets.lt2k++;
      else if (st.size < 10240) T.sizeBuckets.k2_10++;
      else if (st.size < 30720) T.sizeBuckets.k10_30++;
      else T.sizeBuckets.gt30k++;
      const d = new Date(st.mtimeMs);
      const mk = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      T.mtimeByMonth[mk] = (T.mtimeByMonth[mk] || 0) + 1;
      const fd = fs.openSync(full, 'r'), head = Buffer.alloc(33);
      fs.readSync(fd, head, 0, 33, 0); fs.closeSync(fd);
      if (head.readUInt32BE(0) === 0x89504e47) {
        const key = head.readUInt32BE(16) + 'x' + head.readUInt32BE(20);
        T.dims[key] = (T.dims[key] || 0) + 1;
        if (key !== '512x300') T.not512x300++;
      } else T.dims['notPNG'] = (T.dims['notPNG'] || 0) + 1;
    } catch {}
  }
  const thumbCatSample = {};
  if (thumbSamplePerCat > 0) {
    for (const [cat, list] of thumbByCat) {
      const picks = list.length <= thumbSamplePerCat ? list
        : Array.from({ length: thumbSamplePerCat },
            (_, i) => list[Math.floor(i * list.length / thumbSamplePerCat)]);
      const cs = { sampled: 0, cyanFrame: 0, whiteOld: 0, touchEdge: 0, blank: 0 };
      for (const rel of picks) {
        let px = null;
        try { px = pngPixels(fs.readFileSync(path.join(thumbDir, rel))); } catch {}
        T.sampled++; cs.sampled++;
        if (!px || px.unsupported) { T.sampleUnsupported++; continue; }
        T.sampleCyanPx += px.cyan; T.sampleWhitePx += px.white;
        T.sampleGreyPx += px.grey; T.sampleNonblackPx += px.nonblack;
        const framed = px.cyan > 200 && px.cyanBox &&
          px.cyanBox[0] >= 4 && px.cyanBox[1] >= 4 &&
          px.cyanBox[2] <= px.w - 5 && px.cyanBox[3] <= px.h - 5;
        if (framed) { T.sampleCyanFrame++; cs.cyanFrame++; }
        if (px.white > 200 && px.cyan < 50) { T.sampleWhiteOld++; cs.whiteOld++; }
        if (px.touchEdge) { T.sampleTouchEdge++; cs.touchEdge++; }
        if (px.nonblack < 20) { T.sampleBlank++; cs.blank++; }
      }
      thumbCatSample[cat] = cs;
      if (yieldMs) await sleep(yieldMs);
    }
  }

  const result = { at: new Date().toISOString(), dxfDir, samplePerCat,
    elapsed_s: Math.round((Date.now() - t0) / 1000), G, T,
    cats: [...cats.values()].sort((a, b) => b.n - a.n), thumbCatSample, worst };
  const json = JSON.stringify(result, null, 1);
  if (outPath) fs.writeFileSync(outPath, json);
  console.log('AUDIT DONE audited=' + G.audited + '/' + G.dxfTotal +
    ' geomNull=' + G.geomNull + ' obItems=' + G.obItems +
    ' overflowItems=' + G.overflowItems + ' allWhite=' + G.allWhiteItems +
    ' missingThumb=' + G.missingThumb + ' staleThumb=' + G.staleThumb +
    ' thumbSampled=' + T.sampled + ' cyanFrame=' + T.sampleCyanFrame +
    ' whiteOld=' + T.sampleWhiteOld + ' elapsed_s=' + result.elapsed_s +
    (outPath ? ' out=' + outPath : ''));
  if (!outPath) console.log(json);
}
main().catch(e => { console.error(e && e.stack || e); process.exit(1); });
