// KitchenCAD 修复3框位静态回归（Node，无 VM）：
// 外框与 geomFit 重合不发明满框 / 尺寸以 geom bbox 为准名称尺寸只标注 /
// 基点锚定 / LOD 外框同位同色。行为断言在 v510 __v510GalleryTest
// （frameAnchorFit/frameBbox/frameSnapSegs/frameDrawRect/frameDrawColor/
//  lodFrameRect/lodFrameColor/bboxDimsNameOnly/bboxDimsInch/anchorPlaceAt/
//  dxfFrameDims/explodeFrame），本文件防源码回退到发明满框写法。
// 运行：node test/frame-pos510.test.js
'use strict';
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','v510.js'),'utf8');
let pass=0,total=0;const fails=[];
function ok(name,cond){total++;if(cond)pass++;else fails.push(name)}

// 不发明满框：v510 内不得再有 strokeRect(0,0,e.L,e.W)
ok('noInventedFullFrame',!src.includes('strokeRect(0,0,e.L,e.W)'));
// 画布+LOD 外框都画 geomFit 矩形
ok('frameRectGeomFit',
 (src.match(/strokeRect\(f\.ox,f\.oy,f\.fw,f\.fh\)/g)||[]).length>=2);
// LOD 外框色与正常绘制一致（frameColor510，非层色直取）
ok('lodFrameColor',/LOD[\s\S]{0,600}frameColor510\(e\)/.test(src));
// 基点锚定：geomFit ox=oy=0，不再居中 letterbox
ok('anchorOxOy0',src.includes('return{fw,fh,ox:0,oy:0,aspect}'));
ok('noCenteredLetterbox',!src.includes('ox:(e.L-fw)/2'));
// 尺寸以 bbox 为准、名称尺寸只标注
ok('bboxDims',src.includes('function geomDims510')&&
 src.includes('applyGeomDims510(placing,nd)'));
ok('nameDimsLabelOnly',src.includes('eq.nameDims=')&&
 !src.includes('parseDims(it.n).found)return'));
// bbox/捕捉/导出/打散同框
ok('bboxFrame',src.includes('const _bbox510=bbox'));
ok('entSegsFrame',src.includes('const _entSegs510=entSegs'));
ok('exportFrameDims',src.includes('withFrameDims510(()=>_buildDXF510())')&&
 src.includes('withFrameDims510(()=>_buildDWG510())'));
ok('svgFrameRect',src.includes('const fr=frameRect510(e)')&&
 !src.includes("'<rect width=\"'+e.L+'\" height=\"'+e.W+'\""));
ok('explodeFrameRect',src.includes('added[0].pts=[tr(fr.x,fr.y)'));
// 自测断言在位（行为层，Electron/CDP 跑 __v510GalleryTest）
for(const k of ['frameAnchorFit','frameBbox','frameSnapSegs','frameDrawRect',
 'lodFrameRect','lodFrameColor','bboxDimsNameOnly','bboxDimsInch',
 'anchorPlaceAt','dxfFrameDims','explodeFrame'])
 ok('selftest:'+k,src.includes("'"+k+"'"));

console.log('frame-pos510 '+pass+'/'+total+
 (fails.length?' FAIL '+fails.join(','):''));
process.exit(fails.length?1:0);
