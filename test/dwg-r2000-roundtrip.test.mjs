// DWG code64 清零回归：默认 R2000/AC1015 多实体写出 -> LibreDWG 回读。
// 背景：acad-ts vendor 写 AC1018+ 时 LibreDWG 回读报 code 64
// (DWG_ERR_VALUEOUTOFBOUNDS，实体不丢)；AC1015 干净。默认已降 R2000，
// 本测试锁住：源码默认 AC1015 + 多实体类型/计数/尺寸/图层颜色回读一致
// + console 无 code 64。并对照 AC1032 同图实体数相同（降版不丢实体）。
// 运行：node test/dwg-r2000-roundtrip.test.mjs
// vendor 路径可用环境变量覆盖：KCAD_ACAD_TS / KCAD_LIBREDWG_DIST / KCAD_LIBREDWG_WASM
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
function pick(env, cands) {
  if (process.env[env]) return process.env[env];
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('找不到 ' + env + '，候选: ' + cands.join(', '));
}
const acadPath = pick('KCAD_ACAD_TS', [
  path.join(root, 'vendor/acad-ts.js'),
  path.join(root, 'app/vendor/acad-ts.js'),
  path.join(root, '../kitchen-cad-v3/vendor/acad-ts.js'),
  path.join(root, '../kitchen-cad-electron/app/vendor/acad-ts.js'),
]);
const distPath = pick('KCAD_LIBREDWG_DIST', [
  path.join(root, 'vendor/dist/libredwg-web.js'),
  path.join(root, 'app/vendor/dist/libredwg-web.js'),
  path.join(root, '../kitchen-cad/vendor/dist/libredwg-web.js'),
]);
const wasmPath = pick('KCAD_LIBREDWG_WASM', [
  path.join(root, 'vendor/wasm'),
  path.join(root, 'app/vendor/wasm'),
  path.join(root, '../kitchen-cad/vendor/wasm'),
]);
const A = await import(pathToFileURL(acadPath).href);
const { LibreDwg, Dwg_File_Type } = await import(pathToFileURL(distPath).href);
const lib = await LibreDwg.create(wasmPath);

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
};
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

// ---- 源码默认版本断言（与 UI 文案/自测同步）----
const v510 = fs.readFileSync(path.join(root, 'v510.js'), 'utf8');
const v470 = fs.readFileSync(path.join(root, 'v470.js'), 'utf8');
const v480 = fs.readFileSync(path.join(root, 'v480.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
ok('src-default-AC1015', v510.includes("window.__dwgVer510='AC1015'") &&
  v510.includes("window.__dwgVerLabel510='R2000'"));
ok('src-fallback-AC1015', v470.includes('A.ACadVersion.AC1015') &&
  !v470.includes('A.ACadVersion.AC1032') &&
  index.includes('new A.CadDocument(A.ACadVersion.AC1015,true)'));
ok('src-dwgMagic-AC1015', v470.includes("ok('dwgMagic'") &&
  v470.includes("==='AC1015')") && !v470.includes("==='AC1032')"));
ok('src-dwg-font-simplex', v470.includes("st.filename='simplex.shx'") &&
  v470.includes("st.bigFontFilename='gbcbig.shx'") &&
  !v470.includes("st.filename='hztxt.shx'") &&
  index.includes('simplex.shx') && !index.includes('hztxt.shx'));
ok('src-ui-default-R2000', v510.includes('默认 R2000（AC1015）') &&
  v480.includes('默认 R2000') && !v480.includes('AC1032'));

// ---- 按 buildDWG 的实体映射造多实体图（y 已翻转后的 DWG 坐标）----
function buildDoc(ver) {
  const doc = new A.CadDocument(A.ACadVersion[ver], true);
  try { doc.header.codePage = 'ANSI_936'; } catch (e) {}
  // r6: hztxt 样式名 + simplex 主字体 + gbcbig 大字体（hztxt.shx
  // 在迷你里无 ASCII 字形，标注数字全隐，变体 DWG 实锤）
  const std = [...doc.textStyles][0];
  const hz = new std.constructor('hztxt');
  hz.filename = 'simplex.shx'; hz.bigFontFilename = 'gbcbig.shx';
  doc.textStyles.add(hz);
  const layers = {};
  for (const [name, aci] of [['墙', 8], ['设备-灶台', 4], ['标注', 1]]) {
    const la = new A.Layer(name);
    try { la.color = new la.color.constructor(aci); } catch (e) {}
    doc.layers.add(la); layers[name] = la;
  }
  const add = (e, layer) => { if (layer) e.layer = layers[layer]; doc.entities.add(e); };
  const line = (x1, y1, x2, y2, layer) => {
    const l = new A.Line();
    l.startPoint = new A.XYZ(x1, y1, 0); l.endPoint = new A.XYZ(x2, y2, 0);
    add(l, layer);
  };
  const poly = (pts, closed, bulges, layer) => {
    const p = new A.LwPolyline(); p.isClosed = !!closed;
    pts.forEach((q, i) => {
      const v = new A.LwPolylineVertex();
      v.location = new A.XY(q[0], q[1]);
      if (bulges && bulges[i]) v.bulge = bulges[i];
      p.vertices.push(v);
    });
    add(p, layer);
  };
  const text = (x, y, str, size, layer, center) => {
    const t = new A.TextEntity();
    t.value = str; t.insertPoint = new A.XYZ(x, y, 0); t.height = size;
    t.style = hz;
    if (center) { t.horizontalAlignment = 1;
      t.alignmentPoint = new A.XYZ(x, y, 0); }
    add(t, layer);
  };
  const arrow = (x, y, ang, layer) => poly(
    [[x, y], [x + 180 * Math.cos(ang + 0.42), y + 180 * Math.sin(ang + 0.42)],
     [x + 180 * Math.cos(ang - 0.42), y + 180 * Math.sin(ang - 0.42)]],
    true, null, layer);

  line(0, 0, 8000, 0, '墙');                                   // 线 长8000
  // 弧：r1000 扫角90°，两端点+bulge（与 v470 arcEnt 同式）
  poly([[1000, 2000], [0, 1000]], false, [-Math.tan(Math.PI / 8), 0], '设备-灶台');
  const c = new A.Circle();                                    // 圆 r500
  c.center = new A.XYZ(3000, -2000, 0); c.radius = 500; add(c, '设备-灶台');
  // 多段线 bulge：圆角矩形 4000x2000 r200（与 v470 rect 圆角同式）
  const b = -Math.tan(Math.PI / 8);
  poly([[200, 4000], [3800, 4000], [4000, 3800], [4000, 2200],
        [3800, 2000], [200, 2000], [0, 2200], [0, 3800]],
       true, [0, b, 0, b, 0, b, 0, b], '墙');
  text(500, 5000, '双眼炒灶 1800x1000', 180, '设备-灶台');     // 中文文字
  // 标注几何：延伸线x2+尺寸线+箭头x2+文字（8000）
  line(0, 0, 0, 600, '标注'); line(8000, 0, 8000, 600, '标注');
  line(0, 600, 8000, 600, '标注');
  arrow(0, 600, 0, '标注'); arrow(8000, 600, Math.PI, '标注');
  text(4000, 700, '8000.00', 260, '标注', true);
  // 引线几何：斜线+水平线+箭头+文字
  line(1000, 3000, 2000, 3500, '标注'); line(2000, 3500, 2600, 3500, '标注');
  arrow(1000, 3000, Math.atan2(-500, -1000), '标注');
  text(2650, 3500, '灶台', 170, '标注');
  return doc;
}
// 期望：LINE 1+3+2=6, LWPOLYLINE 弧1+圆角1+箭头3=5, CIRCLE 1, TEXT 3, 共15

function readback(bytes) {
  const warns = [];
  const ow = console.warn, oe = console.error;
  console.warn = (...a) => warns.push(a.join(' '));
  console.error = (...a) => warns.push(a.join(' '));
  try {
    const ptr = lib.dwg_read_data(bytes, Dwg_File_Type.DWG);
    const db = ptr ? lib.convert(ptr) : null;
    if (ptr) lib.dwg_free(ptr);
    return { db, warns };
  } finally { console.warn = ow; console.error = oe; }
}

for (const ver of ['AC1015', 'AC1032']) {
  const bytes = A.DwgWriter.writeToBuffer(buildDoc(ver));
  const magic = Buffer.from(bytes.slice(0, 6)).toString('latin1');
  const { db, warns } = readback(bytes);
  const ents = db?.entities || [];
  const types = {};
  for (const e of ents) types[e.type] = (types[e.type] || 0) + 1;
  console.log(ver, 'bytes=' + bytes.length, 'magic=' + magic,
    'ents=' + ents.length, JSON.stringify(types), 'warns=' + JSON.stringify(warns));
  ok(ver + '-magic', magic === ver);
  ok(ver + '-count15', ents.length === 15, 'got ' + ents.length);
  ok(ver + '-types', types.LINE === 6 && types.LWPOLYLINE === 5 &&
    types.CIRCLE === 1 && types.TEXT === 3, JSON.stringify(types));
  if (ver === 'AC1015') {
    ok('AC1015-no-code64', !warns.some(w => /error code|code 64/.test(w)),
      JSON.stringify(warns));
    const wall = ents.find(e => e.type === 'LINE' && e.layer === '墙');
    ok('line-len8000', !!wall && near(Math.hypot(
      wall.endPoint.x - wall.startPoint.x,
      wall.endPoint.y - wall.startPoint.y), 8000));
    const circ = ents.find(e => e.type === 'CIRCLE');
    ok('circle-r500', !!circ && near(circ.radius, 500) &&
      near(circ.center.x, 3000) && near(circ.center.y, -2000));
    const arc = ents.find(e => e.type === 'LWPOLYLINE' &&
      e.numberOfVertices === 2);
    ok('arc-bulge', !!arc && near(arc.vertices[0].bulge,
      -Math.tan(Math.PI / 8), 1e-9) && near(arc.vertices[0].x, 1000) &&
      near(arc.vertices[1].y, 1000), JSON.stringify(arc?.vertices));
    const rrect = ents.find(e => e.type === 'LWPOLYLINE' &&
      e.numberOfVertices === 8);
    ok('poly-bulge8', !!rrect &&
      rrect.vertices.filter(v => Math.abs(v.bulge) > 0.4).length === 4);
    const texts = ents.filter(e => e.type === 'TEXT').map(e => e.text);
    ok('texts-zh', texts.includes('双眼炒灶 1800x1000') &&
      texts.includes('8000.00') && texts.includes('灶台'),
      JSON.stringify(texts));
    const dimText = ents.find(e => e.type === 'TEXT' && e.text === '8000.00');
    ok('dim-text-h260-pos', !!dimText && near(dimText.textHeight, 260) &&
      dimText.layer === '标注' && near(dimText.startPoint.x, 4000) &&
      near(dimText.startPoint.y, 700) && dimText.halign === 1 &&
      near(dimText.endPoint.x, 4000) && near(dimText.endPoint.y, 700) &&
      dimText.styleName === 'hztxt', JSON.stringify(dimText));
    const styleEntries = db.tables?.STYLE?.entries || [];
    const hzEntry = styleEntries.find(e => e.name === 'hztxt');
    ok('style-font-simplex', !!hzEntry && hzEntry.font === 'simplex.shx' &&
      hzEntry.bigFont === 'gbcbig.shx', JSON.stringify(styleEntries));
    const layerEntries = db.tables?.LAYER?.entries || [];
    const byName = Object.fromEntries(
      layerEntries.map(e => [e.name, e.colorIndex]));
    ok('layer-colors', byName['墙'] === 8 && byName['设备-灶台'] === 4 &&
      byName['标注'] === 1, JSON.stringify(byName));
    ok('entity-layers', ents.every(e =>
      ['墙', '设备-灶台', '标注'].includes(e.layer)),
      JSON.stringify([...new Set(ents.map(e => e.layer))]));
  } else {
    // 对照：AC1032 同图实体不丢，但回读报 code 64（降版理由，未掩盖）
    ok('AC1032-code64-known', warns.some(w => /error code: 64/.test(w)),
      JSON.stringify(warns));
  }
}
console.log(`RESULT ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
