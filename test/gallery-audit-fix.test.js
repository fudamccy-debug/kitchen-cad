// 图库审计修复回归（2026-12-29）：GBK 解码/ob 旁路/镜像文字/裁剪半线宽/
// 缩略图 contain/根目录副本同步。运行：node test/gallery-audit-fix.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let pass = 0, total = 0; const fails = [];
function ok(name, cond, extra) { total++; if (cond) pass++;
  else fails.push(name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); }

const idx = read('app/index.html'), v470 = read('app/v470.js'),
  v480 = read('app/v480.js'), v510 = read('app/v510.js'),
  main = read('main.js'), thumbs = read('tools/render-thumbs.js');

// 1 缩略图 contain：app + 根目录副本均无 cover（根副本曾滞后 cover）
for (const [n, s] of [['index', idx], ['v470', v470], ['v510', v510],
    ['rootIndex', read('index.html')], ['rootV470', read('v470.js')]])
  ok('noCover_' + n, !s.includes('object-fit:cover'));
ok('rootIndexSynced', read('index.html') === idx);
ok('rootV470Synced', read('v470.js') === v470);
ok('rootV480Synced', read('v480.js') === v480);
ok('rootV510Synced', read('v510.js') === v510);

// 2 GBK：图库 DXF 拉取/文件导入/参照/私人图块全走 decodeDxfText(arrayBuffer)
ok('gbkFetchBlock', idx.includes('dxfToGeom(decodeDxfText(new Uint8Array(await r.arrayBuffer())))'));
ok('gbkFileIn', idx.includes("fileMode==='dxf'?f.arrayBuffer().then(b=>decodeDxfText"));
ok('gbkOpen480', (v480.match(/parseDXF\(decodeDxfText\(new Uint8Array\(await f\.arrayBuffer\(\)\)\)\)/g) || []).length === 2);
ok('gbkPrivate480', v480.includes('dxfToGeom(decodeDxfText(new Uint8Array(await f.arrayBuffer())))'));
ok('mainNoCharsetDxf', !main.includes("isThumb ? 'image/png' : 'text/plain; charset=utf-8'"));

// 3 ob 离群形旁路：打散/DXF 导出/DWG 导出(index+v470)/SVG/保色序全跳 ob
ok('obExplode', idx.includes('if(g.ob)return; // 离群形不打散出框外乱线'));
ok('obDxfExport', idx.includes('if(g.ob)return; // 离群形不导出（同画布口径）'));
ok('obDwgExportIndex', /buildDWG[\s\S]*?e\.geom\.forEach\(g=>\{if\(g\.ob\)return;/.test(idx));
ok('obDwgExport470', v470.includes('e.geom.forEach(g=>{if(g.ob)return;'));
ok('obSvg510', v510.includes('if(g.ob)continue; // 离群形不进 SVG'));
ok('obColorsOrder510', (v510.match(/e\.geom\.filter\(g=>!g\.ob\)\.map\(g=>resolveColor510/g) || []).length === 2);
ok('obStretchSwapKeep', v470.includes('...(g.ob?{ob:1}:{})'));

// 4 镜像文字形不崩 + rot 取反（mirrorEnt/mirrorSel 两处）
ok('mirrorText', (idx.match(/g\.t==='text'\?\{\.\.\.g,x:1-g\.x,rot:-\(g\.rot\|\|0\)\}/g) || []).length === 2);

// 5 裁剪外扩半线宽：画布三处 + 缩略图 1px，角落线不切半
ok('clipExpand510', v510.includes('c.rect(f.ox-_cp,f.oy-_cp,f.fw+2*_cp,f.fh+2*_cp)'));
ok('clipExpandIndex', idx.includes('c.rect(f.ox-_cp,f.oy-_cp,f.fw+2*_cp,f.fh+2*_cp)'));
ok('clipExpand470', v470.includes('c.rect(f.ox-_cp,f.oy-_cp,f.fw+2*_cp,f.fh+2*_cp)'));
ok('clipExpandThumbs', thumbs.includes('c.rect(ox-1,oy-1,fw+2,fh+2)'));

// 6 dxfgeom 行为：远文字/远点标 ob（不撑 bbox、不打散出框外），近文字保留
const { dxfToGeom } = require('../dxfgeom.js');
const dxf = body => '0\nSECTION\n2\nENTITIES\n' + body + '0\nENDSEC\n0\nEOF\n';
const line = (x1, y1, x2, y2) => '0\nLINE\n10\n' + x1 + '\n20\n' + y1 +
  '\n11\n' + x2 + '\n21\n' + y2 + '\n';
const rect = line(0, 0, 1500, 0) + line(1500, 0, 1500, 500) +
  line(1500, 500, 0, 500) + line(0, 500, 0, 0);
let g = dxfToGeom(dxf(rect +
  '0\nTEXT\n10\n100\n20\n100\n40\n50\n1\n近字\n' +
  '0\nTEXT\n10\n-205250\n20\n-99999\n40\n50\n1\n远字\n' +
  '0\nPOINT\n10\n99999\n20\n99999\n'));
ok('farTextOb', g && g._bbox.w === 1500 && g._bbox.h === 500 &&
  g.filter(s => s.t === 'text' && s.ob).length === 1 &&
  g.filter(s => s.t === 'text' && !s.ob).length === 1, g && g.map(s => [s.t, s.ob || 0]));
ok('farPointOb', g && g.filter(s => s.t === 'c' && s.ob).length === 1,
  g && g.filter(s => s.t === 'c'));

// 7 旧预览：api 缩略图/DXF ETag 重验（重渲后不吃 24h 旧缓存）；
// render-thumbs --stale 按 DXF/dxfgeom mtime 重渲旧白线版
ok('apiCacheRevalidate', (main.match(/must-revalidate/g) || []).length === 7);
ok('thumbsStaleOpt', thumbs.includes("process.argv.includes('--stale')") &&
  thumbs.includes('tm < geomMtime'));

// 8 退化维：竖线符号 bbox 0x7390 不再 aspect 天文数字
g = dxfToGeom(dxf(line(0, 0, 0, 7390) + line(0, 0, 0.0000001, 7390)));
ok('degenerateAspect', g && Math.abs(g._aspect - 1) < 0.01 && g._bbox.w === 7390,
  g && [g._aspect, g._bbox]);
// 9 真彩纯黑 -> null 随设备青；近黑保留
g = dxfToGeom(dxf('0\nLINE\n420\n0\n10\n0\n20\n0\n11\n100\n21\n0\n' +
  '0\nLINE\n420\n657930\n10\n0\n20\n10\n11\n100\n21\n10\n'));
ok('blackToNull', g && g[0].c === null && g[1].c === '#0a0a0a',
  g && g.map(s => s.c));
// 10 多视图成簇撤销 ob：主簇 100 形 + 远处第二视图 30 形全保留进 bbox；
// 零星 1 条远线仍 ob（gallery-color outlierDrop 已覆盖）
let multi = '';
for (let i = 0; i < 50; i++) multi += line(i * 20, 0, i * 20, 500) +
  line(0, i * 10, 1000, i * 10);
for (let i = 0; i < 15; i++) multi += line(20000 + i * 60, 0, 20000 + i * 60, 500) +
  line(20000, i * 30, 21000, i * 30);
g = dxfToGeom(dxf(multi));
ok('multiViewKeep', g && g.filter(s => s.ob).length === 0 &&
  g._bbox.w === 21000 && g._dropped['多视图成簇撤销ob'] > 0,
  g && [g._bbox, g.filter(s => s.ob).length, g._dropped]);

console.log('gallery-audit-fix 自测 ' + pass + '/' + total);
if (fails.length) { console.log('FAIL:\n' + fails.join('\n')); process.exit(1); }
