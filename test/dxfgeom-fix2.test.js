// 修复2几何解析回归：离群/嵌套INSERT矩阵/ATTDEF/WIPEOUT/ACI7/render-thumbs GBK+去截断
// 运行：node test/dxfgeom-fix2.test.js
'use strict';
const fs=require('fs'),path=require('path');
const {dxfToGeom,decodeDxfText}=require('../dxfgeom.js');
let pass=0,total=0;const fails=[];
function ok(name,cond,extra){total++;if(cond)pass++;
 else fails.push(name+(extra!==undefined?' :: '+JSON.stringify(extra):''))}
function dxf(body,opts){
 opts=opts||{};
 let s='0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n';
 if(opts.layers){
  s+='0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n'+opts.layers.length+'\n';
  for(const L of opts.layers)
   s+='0\nLAYER\n2\n'+L[0]+'\n70\n0\n62\n'+L[1]+
     (L[2]!==undefined?'\n420\n'+L[2]:'')+'\n6\nContinuous\n';
  s+='0\nENDTAB\n0\nENDSEC\n'}
 if(opts.blocks)s+='0\nSECTION\n2\nBLOCKS\n'+opts.blocks+'0\nENDSEC\n';
 s+='0\nSECTION\n2\nENTITIES\n'+body+'0\nENDSEC\n0\nEOF\n';
 return s}
const line=(x1,y1,x2,y2,extra)=>'0\nLINE\n'+(extra||'')+
 '10\n'+x1+'\n20\n'+y1+'\n11\n'+x2+'\n21\n'+y2+'\n';
const rect=(x,y,w,h,extra)=>line(x,y,x+w,y,extra)+line(x+w,y,x+w,y+h,extra)+
 line(x+w,y+h,x,y+h,extra)+line(x,y+h,x,y,extra);
const near=(a,b,t)=>Math.abs(a-b)<=(t||1e-6);

// 1 离群：不删形，只排除 bbox + ob 标记
let g=dxfToGeom(dxf(rect(10000,10000,1500,500)+line(0,0,10,10)));
ok('outlierKept',g&&g.length===5,g&&g.length);
ok('outlierBbox',g&&g._bbox.w===1500&&g._bbox.h===500,g&&g._bbox);
ok('outlierFlag',g&&g.filter(s=>s.ob).length===1&&
 g.slice(0,4).every(s=>!s.ob),g&&g.map(s=>s.ob||0));
ok('outlierCounted',g&&Object.entries(g._dropped)
 .some(([k,v])=>k.includes('离群')&&v===1),g&&g._dropped);

// 2a 嵌套 INSERT 镜像+旋转：内块 L 形 (0,0)-(100,0),(0,0)-(0,50)
// 中间 INSERT 在外块内 sx=-1 rot=90 @(0,0)；顶层 INSERT 外块 rot=30 @(1000,1000)
// 期望点 = T(1000,1000)·R30·R90·S(-1,1)·p，独立矩阵算
const blkL='0\nBLOCK\n8\n0\n2\nINNER\n10\n0\n20\n0\n'+
 line(0,0,100,0)+line(0,0,0,50)+'0\nENDBLK\n';
const blkMid='0\nBLOCK\n8\n0\n2\nMID\n10\n0\n20\n0\n'+
 '0\nINSERT\n2\nINNER\n10\n0\n20\n0\n41\n-1\n42\n1\n50\n90\n0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n2\nMID\n10\n1000\n20\n1000\n50\n30\n',
 {blocks:blkL+blkMid}));
(function(){
 const R=d=>{const a=d*Math.PI/180;return[Math.cos(a),-Math.sin(a),Math.sin(a),Math.cos(a)]};
 const mul=(m,n)=>[m[0]*n[0]+m[1]*n[2],m[0]*n[1]+m[1]*n[3],
                   m[2]*n[0]+m[3]*n[2],m[2]*n[1]+m[3]*n[3]];
 const M=mul(R(30),mul(R(90),[-1,0,0,1]));
 const exp=[[0,0],[100,0],[0,0],[0,50]].map(p=>
  [1000+M[0]*p[0]+M[1]*p[1],1000+M[2]*p[0]+M[3]*p[1]]);
 const xs=exp.map(p=>p[0]),ys=exp.map(p=>p[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const norm=exp.map(p=>[(p[0]-x0)/(x1-x0),1-(p[1]-y0)/(y1-y0)]);
 const got=g?g.flatMap(s=>s.pts):[];
 ok('nestedMirrorRotBbox',g&&near(g._bbox.w,Math.round(x1-x0),1)&&
  near(g._bbox.h,Math.round(y1-y0),1),g&&[g._bbox,x1-x0,y1-y0]);
 ok('nestedMirrorRotPts',g&&got.length===4&&
  got.every((p,i)=>near(p[0],norm[i][0],1e-9)&&near(p[1],norm[i][1],1e-9)),
  [got,norm]);
})();

// 2b 嵌套非均匀+旋转圆 -> 椭圆：M=S(1,2)·R45·S(2,1)，r=100
const blkC='0\nBLOCK\n8\n0\n2\nC1\n10\n0\n20\n0\n'+
 '0\nCIRCLE\n10\n0\n20\n0\n40\n100\n0\nENDBLK\n';
const blkM2='0\nBLOCK\n8\n0\n2\nMID2\n10\n0\n20\n0\n'+
 '0\nINSERT\n2\nC1\n10\n0\n20\n0\n41\n2\n42\n1\n50\n45\n0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n2\nMID2\n10\n0\n20\n0\n41\n1\n42\n2\n',
 {blocks:blkC+blkM2}));
(function(){
 const c=Math.SQRT1_2;
 // M = [[1,0],[0,2]]·[[c,-c],[c,c]]·[[2,0],[0,1]] = [[2c,-c],[4c,2c]]
 const M=[[2*c,-c],[4*c,2*c]];
 const hx=100*Math.hypot(M[0][0],M[0][1]),hy=100*Math.hypot(M[1][0],M[1][1]);
 ok('nestedNonUniformCircle',g&&g[0].pts&&g[0].closed&&
  near(g._bbox.w,Math.round(2*hx),2)&&near(g._bbox.h,Math.round(2*hy),2),
  g&&[g._bbox,2*hx,2*hy]);
})();

// 2c 嵌套镜像文字：方向可读（归一到 -90..90），位置经矩阵
const blkT='0\nBLOCK\n8\n0\n2\nTB\n10\n0\n20\n0\n'+
 '0\nTEXT\n10\n100\n20\n0\n40\n50\n1\n灶台\n0\nENDBLK\n';
const blkMT='0\nBLOCK\n8\n0\n2\nMIDT\n10\n0\n20\n0\n'+
 '0\nINSERT\n2\nTB\n10\n0\n20\n0\n41\n-1\n42\n1\n50\n30\n0\nENDBLK\n';
g=dxfToGeom(dxf(rect(0,0,1000,500)+
 '0\nINSERT\n2\nMIDT\n10\n500\n20\n250\n',{blocks:blkT+blkMT}));
(function(){
 const t=g&&g.find(s=>s.t==='text');
 // 位置: (500,250)+R30·S(-1,1)·(100,0) = (500-100cos30, 250-100sin30)
 const ex=(500-100*Math.cos(Math.PI/6))/1000;
 const ey=1-(250-50)/500;
 ok('nestedMirrorText',t&&near(t.x,ex,1e-9)&&near(t.y,ey,1e-9)&&
  Math.abs(t.rot)<=Math.PI/2+1e-9,t);
})();

// 2d 嵌套 MINSERT 间距经父变换：内 rect100x100，中 INSERT 2列 colSp200 rot90，
// 顶层 sx=2 sy=1。中间格点偏移 (200,0) 经 R90 -> (0,200)，再顶层 S(2,1) -> (0,200)
// 单格 rect 经 R90+S(2,1): 宽 200(原高100*2) 高 100；总 bbox 200 x (200+100)=300
const blkR='0\nBLOCK\n8\n0\n2\nRB\n10\n0\n20\n0\n'+rect(0,0,100,100)+'0\nENDBLK\n';
const blkMR='0\nBLOCK\n8\n0\n2\nMIDR\n10\n0\n20\n0\n'+
 '0\nINSERT\n2\nRB\n10\n0\n20\n0\n70\n2\n71\n1\n44\n200\n45\n0\n50\n90\n0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n2\nMIDR\n10\n0\n20\n0\n41\n2\n42\n1\n',
 {blocks:blkR+blkMR}));
ok('nestedMinsertSpacing',g&&g.length===8&&g._bbox.w===200&&g._bbox.h===300,
 g&&[g.length,g._bbox]);

// 3 ATTDEF 不双份
const blkA='0\nBLOCK\n8\n0\n2\nEQ\n10\n0\n20\n0\n'+rect(0,0,1000,500)+
 '0\nATTDEF\n8\n0\n10\n0\n20\n600\n40\n80\n1\n默认名\n3\n名称:\n2\nNAME\n70\n0\n'+
 '0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n2\nEQ\n10\n0\n20\n0\n66\n1\n'+
 '0\nATTRIB\n8\n0\n10\n0\n20\n600\n40\n80\n1\n置物架\n2\nNAME\n70\n0\n'+
 '0\nSEQEND\n',{blocks:blkA}));
let texts=g?g.filter(s=>s.t==='text').map(s=>s.str):[];
ok('attdefNotDoubled',texts.length===1&&texts[0]==='置物架',texts);
g=dxfToGeom(dxf('0\nINSERT\n2\nEQ\n10\n0\n20\n0\n',{blocks:blkA}));
texts=g?g.filter(s=>s.t==='text').map(s=>s.str):[];
ok('attdefDefaultKept',texts.length===1&&texts[0]==='默认名',texts);
g=dxfToGeom(dxf(
 '0\nINSERT\n2\nEQ\n10\n0\n20\n0\n66\n1\n'+
 '0\nATTRIB\n10\n0\n20\n600\n40\n80\n1\n甲\n2\nNAME\n0\nSEQEND\n'+
 '0\nINSERT\n2\nEQ\n10\n2000\n20\n0\n66\n1\n'+
 '0\nATTRIB\n10\n2000\n20\n600\n40\n80\n1\n乙\n2\nNAME\n0\nSEQEND\n',
 {blocks:blkA}));
texts=g?g.filter(s=>s.t==='text').map(s=>s.str):[];
ok('attribPerInsert',texts.join(',')==='甲,乙',texts);
g=dxfToGeom(dxf(rect(0,0,1000,500)+
 '0\nATTDEF\n10\n0\n20\n600\n40\n80\n1\n游离定义\n2\nNAME\n'));
texts=g?g.filter(s=>s.t==='text'):[];
ok('attdefDirectDropped',g&&texts.length===0&&g.length===4,
 g&&[g.length,g._dropped]);

// 4 WIPEOUT 不画假框
g=dxfToGeom(dxf(rect(0,0,1000,500)+
 '0\nWIPEOUT\n10\n0\n20\n0\n11\n1000\n21\n0\n12\n0\n22\n500\n'+
 '13\n1000\n23\n500\n90\n0\n70\n7\n280\n1\n281\n50\n282\n50\n283\n0\n'+
 '91\n2\n92\n1\n14\n0\n24\n0\n14\n1000\n24\n500\n'));
ok('wipeoutNoFakeFrame',g&&g.length===4&&g._bbox.w===1000&&g._bbox.h===500&&
 Object.keys(g._dropped).some(k=>k.includes('WIPEOUT')),
 g&&[g.length,g._bbox,g._dropped]);
g=dxfToGeom(dxf('0\nWIPEOUT\n10\n0\n20\n0\n11\n1000\n21\n0\n12\n0\n22\n500\n'));
ok('wipeoutOnlyNull',g===null,g);

// 5 ACI 7 设备语境映射：显式/ByLayer/ByBlock -> null 随设备层；真彩白/ACI255 保留
g=dxfToGeom(dxf(
 line(0,0,100,0,'8\n0\n62\n7\n')+
 line(0,10,100,10,'8\nWHITEL\n')+
 line(0,20,100,20,'8\n0\n62\n7\n420\n16777215\n')+
 line(0,30,100,30,'8\n0\n62\n255\n')+
 line(0,40,100,40,'8\nTRUEW\n')+
 line(0,50,100,50,'8\n0\n62\n1\n'),
 {layers:[['0',7],['WHITEL',7],['TRUEW',7,0xffffff]]}));
ok('aci7ExplicitNull',g&&g[0].c===null&&g[0].cm==='explicit',g&&g[0]);
ok('aci7ByLayerNull',g&&g[1].c===null&&g[1].cm==='bylayer',g&&g[1]);
ok('trueWhiteKept',g&&g[2].c==='#ffffff',g&&g[2]);
ok('aci255Kept',g&&g[3].c==='#ffffff',g&&g[3]);
ok('layerTrueWhiteKept',g&&g[4].c==='#ffffff',g&&g[4]);
ok('aciRedKept',g&&g[5].c==='#ff0000',g&&g[5]);
const blkBB='0\nBLOCK\n8\n0\n2\nBB7\n10\n0\n20\n0\n'+
 line(0,0,500,0,'8\n0\n62\n0\n')+'0\nENDBLK\n';
g=dxfToGeom(dxf('0\nINSERT\n8\n0\n62\n7\n2\nBB7\n10\n0\n20\n0\n',
 {blocks:blkBB,layers:[['0',7]]}));
ok('aci7ByBlockNull',g&&g[0].c===null&&g[0].cm==='byblock',g&&g[0]);

// 6 GBK 解码 + render-thumbs 去 6000 截断
ok('decodeExported',typeof decodeDxfText==='function');
const gbkBuf=fs.readFileSync(path.join(__dirname,'..','samples','gbk-sample.dxf'));
const gbkTxt=typeof decodeDxfText==='function'?decodeDxfText(gbkBuf):'';
ok('decodeGbkSample',gbkTxt.includes('双眼炒灶')&&gbkTxt.includes('ANSI_936'),
 gbkTxt.slice(0,80));
ok('decodeUtf8Kept',typeof decodeDxfText==='function'&&
 decodeDxfText(Buffer.from('0\nTEXT\n1\n置物架\n','utf8')).includes('置物架'));
ok('decodeStringPassthrough',typeof decodeDxfText==='function'&&
 decodeDxfText('abc')==='abc');
// GBK 字节的 DXF 经解码后图层/文字正确（设备层青 + 中文文字）
(function(){
 const body=dxf(rect(0,0,1000,500,'8\n设备\n')+
  '0\nTEXT\n10\n0\n20\n600\n40\n80\n1\n置物架\n',
  {layers:[['0',7],['设备',4]]});
 // 用 TextDecoder('gbk') 反查表编码（与 v500 同法）
 const dec=new TextDecoder('gbk'),m=new Map(),buf=new Uint8Array(2);
 for(let hi=0x81;hi<=0xfe;hi++)for(let lo=0x40;lo<=0xfe;lo++){
  if(lo===0x7f)continue;buf[0]=hi;buf[1]=lo;
  const s=dec.decode(buf);if(s.length===1&&s!=='\ufffd'&&!m.has(s))m.set(s,[hi,lo])}
 const bytes=[];
 for(const ch of body){
  if(ch.charCodeAt(0)<128)bytes.push(ch.charCodeAt(0));
  else bytes.push(...m.get(ch))}
 const gg=typeof decodeDxfText==='function'?
  dxfToGeom(decodeDxfText(new Uint8Array(bytes))):null;
 const t=gg&&gg.find(s=>s.t==='text');
 ok('gbkGeomLayerText',gg&&gg[0].c==='#00ffff'&&gg[0].sl==='设备'&&
  t&&t.str==='置物架',gg&&[gg[0],t]);
})();
// >6000 形不截断（geom 层）+ render-thumbs 源码无 slice 截断、用 GBK 解码、跳 ob/裁剪
(function(){
 let body='';
 for(let i=0;i<7000;i++)body+=line(i%1000,Math.floor(i/1000)*10,(i%1000)+5,Math.floor(i/1000)*10);
 const gg=dxfToGeom(dxf(body));
 ok('geomOver6000Kept',gg&&gg.length===7000,gg&&gg.length);
 const src=fs.readFileSync(path.join(__dirname,'..','tools','render-thumbs.js'),'utf8');
 ok('thumbsNo6000Slice',!/slice\(0,\s*6000\)|>\s*6000/.test(src),
  src.match(/.{0,40}6000.{0,40}/g));
 ok('thumbsUsesGbkDecode',src.includes('decodeDxfText'));
 ok('thumbsSkipsOutlier',src.includes('g.ob')||src.includes('.ob'));
})();

// 7 边缘：POLYLINE/VERTEX/SEQEND 不受 ATTRIB 序列改动影响
g=dxfToGeom(dxf('0\nPOLYLINE\n70\n1\n'+
 '0\nVERTEX\n10\n0\n20\n0\n0\nVERTEX\n10\n1000\n20\n0\n'+
 '0\nVERTEX\n10\n1000\n20\n500\n0\nVERTEX\n10\n0\n20\n500\n0\nSEQEND\n'));
ok('polylineSeqend',g&&g.length===1&&g[0].closed&&g._bbox.w===1000&&
 g._bbox.h===500,g&&[g.length,g._bbox]);
// 嵌套 INSERT 的 ATTRIB（在外块坐标系）+ 内块 ATTDEF 不双份
(function(){
 const inner='0\nBLOCK\n8\n0\n2\nINQ\n10\n0\n20\n0\n'+rect(0,0,500,400)+
  '0\nATTDEF\n10\n0\n20\n450\n40\n60\n1\n默认\n2\nNAME\n0\nENDBLK\n';
 const outer='0\nBLOCK\n8\n0\n2\nOUTQ\n10\n0\n20\n0\n'+
  '0\nINSERT\n2\nINQ\n10\n100\n20\n100\n66\n1\n'+
  '0\nATTRIB\n10\n100\n20\n550\n40\n60\n1\n内属性\n2\nNAME\n0\nSEQEND\n'+
  '0\nENDBLK\n';
 const gg=dxfToGeom(dxf('0\nINSERT\n2\nOUTQ\n10\n0\n20\n0\n41\n2\n42\n2\n',
  {blocks:inner+outer}));
 const ts=gg?gg.filter(s=>s.t==='text'):[];
 // bbox=(200,200)..(1200,1000)；ATTRIB 外块坐标(100,550)x2=(200,1100)
 ok('nestedAttrib',ts.length===1&&ts[0].str==='内属性'&&
  near(ts[0].x,0,1e-9)&&near(ts[0].y,-0.125,1e-9),ts);
})();
// 块基点非零 + 嵌套旋转等比圆仍为圆
(function(){
 const blk='0\nBLOCK\n8\n0\n2\nBP\n10\n100\n20\n100\n'+
  '0\nCIRCLE\n10\n100\n20\n100\n40\n50\n0\nENDBLK\n';
 const mid='0\nBLOCK\n8\n0\n2\nMIDB\n10\n0\n20\n0\n'+
  '0\nINSERT\n2\nBP\n10\n0\n20\n0\n50\n45\n0\nENDBLK\n';
 const gg=dxfToGeom(dxf('0\nINSERT\n2\nMIDB\n10\n500\n20\n500\n41\n2\n42\n2\n50\n30\n',
  {blocks:blk+mid}));
 ok('nestedBasePointCircle',gg&&gg[0].t==='c'&&gg._bbox.w===200&&
  gg._bbox.h===200,gg&&[gg[0],gg._bbox]);
})();
// render-thumbs 的 renderBatch 实跑（stub canvas）：>6000 形全画、ob 跳过
(function(){
 const src=fs.readFileSync(path.join(__dirname,'..','tools','render-thumbs.js'),'utf8');
 const m=src.match(/window\.renderBatch=function\(items\)\{[\s\S]*?\n\};/);
 let strokes=0;
 const ctx={fillRect(){},strokeRect(){},save(){},restore(){},beginPath(){},
  rect(){},clip(){},arc(){},moveTo(){},lineTo(){},closePath(){},
  stroke(){strokes++},translate(){},rotate(){},fillText(){}};
 const document={getElementById:()=>({getContext:()=>ctx,
  toDataURL:()=>'data:image/png;base64,AA=='})};
 const window={};
 new Function('window','document',m[0])(window,document);
 const geom=[];
 for(let i=0;i<7000;i++)geom.push({pts:[[0,0],[0.5,0.5]],closed:false,c:null});
 geom.push({pts:[[5,5],[6,6]],closed:false,c:'#ff0000',ob:1});
 const res=window.renderBatch([{id:'x.dxf',geom,aspect:2}]);
 ok('thumbsRenderAllShapes',res.length===1&&strokes===7000,strokes);
})();


// 8 2026-12-29 校准：UTF-8 声明 ANSI_936 / HATCH 图案线 / MTEXT 72,73
(function(){
 const cab=fs.readFileSync(path.join(__dirname,'..',
  'reports-20261229-calib','储物柜-吊柜1000x400x600.dxf'));
 const txt=decodeDxfText(cab);
 ok('utf8DeclaredAnsi936',txt.includes('吊柜')&&!txt.includes('鍚婃煖'),
  txt.slice(0,120));
 const gg=dxfToGeom(txt);
 const t=gg&&gg.find(q=>q.t==='text');
 ok('cabinetTextGeom',!!t&&t.str==='吊柜'&&Math.abs(t.h-0.258273)<1e-5,t);
 const shelf=fs.readFileSync(path.join(__dirname,'..',
  'reports-20261229-calib','置物架-4层1000x500x1550.dxf'));
 const sg=dxfToGeom(decodeDxfText(shelf));
 const pat=sg?sg.filter(q=>q.hatch===2):[];
 const xs=[...new Set(pat.map(q=>Math.round(q.pts[0][0]*10000)/10000))]
  .sort((a,b)=>a-b);
 const gaps=xs.slice(1).map((v,i)=>v-xs[i]).filter(v=>v>0.01);
 ok('shelfHatchPattern',pat.length>=15&&gaps.length>=10&&
  gaps.every(v=>Math.abs(v-0.04724)<0.003),
  {n:pat.length,xs,gaps});
 const mg=dxfToGeom(dxf(rect(0,0,1000,400)+
  '0\nMTEXT\n10\n60\n20\n148\n40\n103.309\n71\n7\n72\n1\n73\n2\n1\n吊柜\n'));
 const mt=mg&&mg.find(q=>q.t==='text');
 // app 版带 attach/ha/va；根目录旧版不带 ha/va 时至少不得把72/73误作对齐
 ok('mtext72_73NotAlign',!!mt&&mt.str==='吊柜'&&
  (mt.attach===undefined||mt.attach===7)&&
  (mt.ha===undefined||mt.ha===0)&&(mt.va===undefined||mt.va===0),mt);
})();

console.log('dxfgeom-fix2 自测 '+pass+'/'+total);
if(fails.length){console.log('FAIL:\n'+fails.join('\n'));process.exit(1)}
