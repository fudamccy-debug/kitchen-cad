// KitchenCAD 修复B自测：图库几何净化 + DXF 颜色解析（Node，无 VM/NAS/打印机）
// 运行：node test/gallery-color.test.js
'use strict';
const {dxfToGeom,aciToHex}=require('../dxfgeom.js');
let pass=0,total=0;const fails=[];
function ok(name,cond,extra){total++;if(cond)pass++;
 else fails.push(name+(extra!==undefined?' :: '+JSON.stringify(extra):''))}
function dxf(body,opts){
 opts=opts||{};
 let s='0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n'+(opts.units||4)+'\n0\nENDSEC\n';
 if(opts.layers){
  s+='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n'+opts.layers.length+'\n';
  for(const L of opts.layers)
   s+='0\nLAYER\n2\n'+L[0]+'\n70\n'+(L[3]||0)+'\n62\n'+L[1]+
     (L[2]!==undefined?'\n420\n'+L[2]:'')+'\n6\nContinuous\n';
  s+='0\nENDTAB\n0\nENDSEC\n'}
 if(opts.blocks)s+='0\nSECTION\n2\nBLOCKS\n'+opts.blocks+'0\nENDSEC\n';
 s+='0\nSECTION\n2\nENTITIES\n'+body+'0\nENDSEC\n0\nEOF\n';
 return s}
const line=(x1,y1,x2,y2,extra)=>'0\nLINE\n'+(extra||'')+
 '10\n'+x1+'\n20\n'+y1+'\n11\n'+x2+'\n21\n'+y2+'\n';
const rect=(x,y,w,h,extra)=>line(x,y,x+w,y,extra)+line(x+w,y,x+w,y+h,extra)+
 line(x+w,y+h,x,y+h,extra)+line(x,y+h,x,y,extra);

// 1 文字不撑 bbox（审计夹具1：1500x500 @10000 + 原点文字）
let g=dxfToGeom(dxf(rect(10000,10000,1500,500)+
 '0\nTEXT\n10\n0\n20\n0\n40\n200\n1\n原点文字\n'));
ok('textNoBbox',g&&g._bbox.w===1500&&g._bbox.h===500,g&&g._bbox);
ok('aspect',g&&Math.abs(g._aspect-3)<1e-9,g&&g._aspect);

// 2 HATCH 种子点远离主体不撑 bbox、不连星形线（batch-insert 实锤形态）
const hatch='0\nHATCH\n8\n0\n10\n0\n20\n0\n91\n1\n92\n1\n93\n4\n'+
 '72\n1\n10\n0\n20\n0\n11\n1500\n21\n0\n'+
 '72\n1\n10\n1500\n20\n0\n11\n1500\n21\n500\n'+
 '72\n1\n10\n1500\n20\n500\n11\n0\n21\n500\n'+
 '72\n1\n10\n0\n20\n500\n11\n0\n21\n0\n'+
 '97\n0\n75\n0\n76\n1\n98\n1\n10\n-205250\n20\n-99999\n';
g=dxfToGeom(dxf(rect(0,0,1500,500)+hatch));
ok('hatchSeedNoBbox',g&&g._bbox.w===1500&&g._bbox.h===500,g&&g._bbox);
ok('hatchRing',g&&g.some(s=>s.closed&&s.pts&&s.pts.length>=4)&&
 g.every(s=>!s.pts||s.pts.every(p=>p[0]>=-0.01&&p[0]<=1.01&&p[1]>=-0.01&&p[1]<=1.01)),
 g&&g.map(s=>s.pts&&s.pts.length));

// 3 HATCH 多段线边界 + 弧边
const hatchPl='0\nHATCH\n91\n1\n92\n3\n72\n0\n73\n1\n93\n4\n'+
 '10\n0\n20\n0\n10\n1000\n20\n0\n10\n1000\n20\n500\n10\n0\n20\n500\n97\n0\n98\n0\n';
g=dxfToGeom(dxf(hatchPl));
ok('hatchPolyline',g&&g.length===1&&g[0].closed&&g._bbox.w===1000&&g._bbox.h===500,
 g&&[g.length,g._bbox]);

// 4 bulge 半圆峰高 500
g=dxfToGeom(dxf('0\nLWPOLYLINE\n90\n2\n70\n0\n10\n0\n20\n0\n42\n1\n10\n1000\n20\n0\n'+
 line(0,0,0,500)));
const bulgeY=g?Math.max(...g[0].pts.map(p=>p[1])):null; // y翻转后弧顶在归一化最大值
ok('bulgeSemicircle',g&&g[0].pts.length>4&&Math.abs(bulgeY-1)<0.02&&g._bbox.h===1000,
 g&&[g[0].pts.length,bulgeY,g._bbox]);

// 5 闭合 SPLINE：B 样条求值（控制多边形外框 1000x500，曲线在内、闭合）
g=dxfToGeom(dxf('0\nSPLINE\n70\n11\n71\n3\n72\n8\n73\n4\n74\n0\n'+
 '40\n0\n40\n0\n40\n0\n40\n0\n40\n1\n40\n1\n40\n1\n40\n1\n'+
 '10\n0\n20\n0\n10\n0\n20\n500\n10\n1000\n20\n500\n10\n1000\n20\n0\n'+
 line(0,0,1000,0)));
ok('splineEval',g&&g[0].pts.length>16&&g[0].closed===true,g&&g[0].pts.length);

// 6 MINSERT 3 列 + 块名大小写不敏感
const blkShelf='0\nBLOCK\n8\n0\n2\nSHELF\n10\n0\n20\n0\n'+rect(0,0,500,400)+
 '0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n8\n0\n2\nshelf\n10\n0\n20\n0\n70\n3\n71\n1\n44\n600\n45\n0\n',
 {blocks:blkShelf}));
ok('minsertCase',g&&g._bbox.w===1700&&g._bbox.h===400&&g.length===12,
 g&&[g._bbox,g.length]);

// 7 ELLIPSE 1/4 弧 bbox 1000x500（非整椭圆）
g=dxfToGeom(dxf('0\nELLIPSE\n10\n0\n20\n0\n11\n1000\n21\n0\n40\n0.5\n41\n0\n42\n'+
 (Math.PI/2)+'\n'));
ok('ellipseArc',g&&g._bbox.w===1000&&g._bbox.h===500&&!g[0].closed,g&&g._bbox);

// 8 Defpoints/关闭层/冻结层/图纸空间过滤
g=dxfToGeom(dxf(rect(0,0,1000,500)+line(0,0,5000,5000,'8\nDefpoints\n')+
 line(0,0,4000,4000,'8\nOFFL\n')+line(0,0,3000,3000,'8\nFROZ\n')+
 line(0,0,2000,2000,'67\n1\n'),
 {layers:[['0',7],['Defpoints',7],['OFFL',-1],['FROZ',2,undefined,1]]}));
ok('layerFilter',g&&g._bbox.w===1000&&g._bbox.h===500&&g.length===4,
 g&&[g._bbox,g.length,g._dropped]);

// 9 非均匀缩放圆 -> 椭圆点列 400x200
const blkCirc='0\nBLOCK\n8\n0\n2\nC1\n10\n0\n20\n0\n0\nCIRCLE\n10\n0\n20\n0\n40\n100\n0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n2\nC1\n10\n0\n20\n0\n41\n2\n42\n1\n',{blocks:blkCirc}));
ok('circleNonUniform',g&&g._bbox.w===400&&g._bbox.h===200&&g[0].pts&&g[0].closed,
 g&&g._bbox);

// 10 几何仅在 *Model_Space 块内
const blkMS='0\nBLOCK\n8\n0\n2\n*Model_Space\n10\n0\n20\n0\n'+rect(0,0,800,600)+
 '0\nENDBLK\n';
g=dxfToGeom(dxf('',{blocks:blkMS}));
ok('modelSpaceBlock',g&&g._bbox.w===800&&g._bbox.h===600,g&&g._bbox);

// 11 颜色：图层红 ByLayer / 实体 62 绿 / 420 蓝 / 图层 420 真彩 / 负 62 关层色
g=dxfToGeom(dxf(
 line(0,0,100,0,'8\nREDL\n')+
 line(0,10,100,10,'8\nREDL\n62\n3\n')+
 line(0,20,100,20,'8\nREDL\n62\n1\n420\n255\n')+
 line(0,30,100,30,'8\nTRUEL\n')+
 line(0,40,100,40,'8\n0\n62\n256\n'),
 {layers:[['0',7],['REDL',1],['TRUEL',1,0x123456]]}));
ok('colorByLayer',g&&g[0].c==='#ff0000'&&g[0].cm==='bylayer'&&g[0].sl==='REDL',g&&g[0]);
ok('colorExplicit62',g&&g[1].c==='#00ff00'&&g[1].cm==='explicit',g&&g[1]);
ok('color420Wins',g&&g[2].c==='#0000ff',g&&g[2]);
ok('colorLayer420',g&&g[3].c==='#123456',g&&g[3]);
// 修复2：ACI 7 前景色设备语境映射 null 随设备层（原 #ffffff 白线）
ok('color256ByLayer',g&&g[4].c===null&&g[4].cm==='bylayer',g&&g[4]);

// 12 ByBlock 继承 INSERT 黄 + 块内 0 层继承 INSERT 图层紫
const blkBB='0\nBLOCK\n8\n0\n2\nBB\n10\n0\n20\n0\n'+
 line(0,0,500,0,'8\n0\n62\n0\n')+line(0,100,500,100,'8\n0\n')+
 '0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n8\nPURL\n62\n2\n2\nBB\n10\n0\n20\n0\n',
 {blocks:blkBB,layers:[['0',7],['PURL',6]]}));
ok('byBlockInherit',g&&g[0].c==='#ffff00'&&g[0].cm==='byblock',g&&g[0]);
ok('zeroLayerInherit',g&&g[1].c==='#ff00ff'&&g[1].sl==='PURL',g&&g[1]);

// 13 嵌套 INSERT ByBlock 递归
const blkInner='0\nBLOCK\n8\n0\n2\nIN1\n10\n0\n20\n0\n'+
 line(0,0,400,0,'8\n0\n62\n0\n')+'0\nENDBLK\n';
const blkOuter='0\nBLOCK\n8\n0\n2\nOUT1\n10\n0\n20\n0\n'+
 '0\nINSERT\n8\n0\n62\n0\n2\nIN1\n10\n0\n20\n0\n0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n8\n0\n62\n1\n2\nOUT1\n10\n0\n20\n0\n',
 {blocks:blkInner+blkOuter}));
ok('byBlockNested',g&&g.length===1&&g[0].c==='#ff0000',g&&g[0]);

// 14 离群残留线：修复2 不删形、只排除 bbox 并标 ob（主体 4 线 + 原点远线）
g=dxfToGeom(dxf(rect(10000,10000,1500,500)+line(0,0,10,10)));
ok('outlierDrop',g&&g._bbox.w===1500&&g.length===5&&
 g.filter(s=>s.ob).length===1,g&&[g._bbox,g.length,g._dropped]);

// 15 WIPEOUT 遮罩不画假框 + 计数；XLINE 丢弃计数（修复2）
g=dxfToGeom(dxf(rect(0,0,1000,500)+
 '0\nWIPEOUT\n10\n0\n20\n0\n11\n1000\n21\n0\n12\n1000\n22\n500\n'+
 '0\nXLINE\n10\n0\n20\n0\n11\n1\n21\n1\n'));
ok('unsupportedPlaceholder',g&&g.length===4&&
 Object.keys(g._dropped).some(k=>k.includes('WIPEOUT'))&&
 Object.keys(g._dropped).some(k=>k.includes('XLINE')),g&&g._dropped);

// 16 DIMENSION 不进设备几何
g=dxfToGeom(dxf(rect(0,0,1000,500)+
 '0\nDIMENSION\n10\n500\n20\n800\n13\n0\n23\n0\n14\n1000\n24\n0\n1\n<>\n'));
ok('dimensionExcluded',g&&g.length===4&&g._bbox.h===500,g&&[g.length,g._bbox]);

// 17 INSUNITS 读出（英寸=1）
g=dxfToGeom(dxf(rect(0,0,60,30),{units:1}));
ok('insunits',g&&g._units===1&&g._bbox.w===60,g&&[g._units,g._bbox]);

// 18 ACI 灰阶方向：250 深灰 -> 255 白；黑最近色为 250（非 255）
ok('aciGray',aciToHex(250)==='#333333'&&aciToHex(255)==='#ffffff'&&
 aciToHex(7)==='#ffffff'&&aciToHex(4)==='#00ffff',
 [aciToHex(250),aciToHex(255)]);

// 19 JSON 往返：每形颜色字段保留（_aspect 靠 equip 字段，见 v510 自测）
g=dxfToGeom(dxf(line(0,0,100,0,'8\nREDL\n62\n3\n'),
 {layers:[['0',7],['REDL',1]]}));
const rt=JSON.parse(JSON.stringify(g));
ok('jsonColorKept',rt[0].c==='#00ff00'&&rt[0].cm==='explicit'&&rt[0].sl==='REDL',rt[0]);

// 20 置物架形态：9 LINE+8 CIRCLE+1 HATCH(种子远) -> bbox 精确 1500x500
let shelf=rect(670,1000,1500,500)+line(670,1000,2170,1500)+
 line(670,1250,2170,1250)+line(1420,1000,1420,1500);
for(const[cx,cy]of[[695,1025],[2145,1025],[695,1475],[2145,1475],
 [695,1250],[2145,1250],[1420,1025],[1420,1475]])
 shelf+='0\nCIRCLE\n8\n设备\n10\n'+cx+'\n20\n'+cy+'\n40\n25\n';
shelf+='0\nHATCH\n91\n1\n92\n1\n93\n4\n'+
 '72\n1\n10\n670\n20\n1000\n11\n2170\n21\n1000\n'+
 '72\n1\n10\n2170\n20\n1000\n11\n2170\n21\n1500\n'+
 '72\n1\n10\n2170\n20\n1500\n11\n670\n21\n1500\n'+
 '72\n1\n10\n670\n20\n1500\n11\n670\n21\n1000\n'+
 '97\n0\n98\n1\n10\n-205250\n20\n-99999\n';
g=dxfToGeom(dxf(shelf,{layers:[['0',7],['设备',4]]}));
ok('shelfBbox',g&&Math.abs(g._bbox.w-1500)<=60&&g._bbox.h===500,g&&g._bbox);
const circ=g&&g.find(s=>s.t==='c');
ok('shelfCircleCyan',circ&&circ.c==='#00ffff'&&circ.sl==='设备',circ);

console.log('gallery-color 自测 '+pass+'/'+total);
if(fails.length){console.log('FAIL:\n'+fails.join('\n'));process.exit(1)}
