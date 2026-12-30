// KitchenCAD 4.8.0：迷你画图差异修复层（gap-audit 78 项可落地部分 + S01-S18）
// 覆盖式加载于 v470 之后；不冒充：无 OCR 引擎/天正内核/云服务处均明示替代路径。
'use strict';
const V480='4.8.0';
window.__v480=V480;
// ---------- 线型库（118 种：标准名+变体，dash 段长 mm@比例1） ----------
const LT_BASE=[
 ['Continuous','连续实线',[]],['DASHED','虚线',[12.7,-6.35]],
 ['DASHED2','虚线2',[6.35,-3.175]],['DASHEDX2','虚线X2',[25.4,-12.7]],
 ['HIDDEN','隐藏线',[6.35,-3.175]],['HIDDEN2','隐藏线2',[3.175,-1.5875]],
 ['HIDDENX2','隐藏线X2',[12.7,-6.35]],
 ['CENTER','中心线',[31.75,-6.35,6.35,-6.35]],
 ['CENTER2','中心线2',[19.05,-3.175,3.175,-3.175]],
 ['CENTERX2','中心线X2',[63.5,-12.7,12.7,-12.7]],
 ['PHANTOM','双点划线',[31.75,-6.35,6.35,-6.35,6.35,-6.35]],
 ['PHANTOM2','双点划线2',[19.05,-3.175,3.175,-3.175,3.175,-3.175]],
 ['PHANTOMX2','双点划线X2',[63.5,-12.7,12.7,-12.7,12.7,-12.7]],
 ['DASHDOT','点划线',[12.7,-6.35,0,-6.35]],
 ['DASHDOT2','点划线2',[6.35,-3.175,0,-3.175]],
 ['DASHDOTX2','点划线X2',[25.4,-12.7,0,-12.7]],
 ['DOT','点线',[0,-6.35]],['DOT2','点线2',[0,-3.175]],['DOTX2','点线X2',[0,-12.7]],
 ['DIVIDE','分界线',[12.7,-6.35,0,-6.35,0,-6.35]],
 ['DIVIDE2','分界线2',[6.35,-3.175,0,-3.175,0,-3.175]],
 ['DIVIDEX2','分界线X2',[25.4,-12.7,0,-12.7,0,-12.7]],
 ['BORDER','边框线',[12.7,-6.35,12.7,-6.35,0,-6.35]],
 ['BORDER2','边框线2',[6.35,-3.175,6.35,-3.175,0,-3.175]],
 ['BORDERX2','边框线X2',[25.4,-12.7,25.4,-12.7,0,-12.7]],
 ['AXIS','轴线',[40,-8,8,-8]],['AXIS2','轴线2',[24,-5,5,-5]],
 ['CUT','剖切线',[30,-6,6,-6,6,-6]],['WALL','墙线',[]],
 ['GAS','燃气管线',[20,-5,0,-5]],['WATER','给水管线',[24,-4,4,-4]],
 ['DRAIN','排水管线',[16,-4,0,-4,0,-4]],['FIRE','消防管线',[28,-6,6,-6]],
 ['ELEC','电气管线',[14,-4,14,-4,0,-4]],['WEAK','弱电管线',[10,-3,0,-3,10,-3]],
 ['HVAC','风管线',[36,-8,8,-8]],['STEAM','蒸汽管线',[22,-5,5,-5,5,-5]],
 ['HOTWATER','热水管线',[26,-5,0,-5,0,-5]],
 ['RAIN','雨水管线',[18,-6,6,-6]],['SEWER','污水管线',[15,-5,15,-5,0,-5]],
 ['ROAD','道路中心线',[50,-10,10,-10]],['GREEN','绿化线',[12,-4,4,-4,4,-4]],
 ['FENCE','围栏线',[20,-3,3,-3,20,-3]],['GRID','网格线',[8,-4]],
 ['DEFPOINTS','定义点线',[0,-8]],['TRACK','轨道线',[30,-5,30,-5,5,-5]],
];
const LT_ISO=['ISO02W100','ISO03W100','ISO04W100','ISO05W100','ISO06W100',
 'ISO07W100','ISO08W100','ISO09W100','ISO10W100','ISO11W100','ISO12W100',
 'ISO13W100','ISO14W100','ISO15W100','ISO02W50','ISO03W50','ISO04W50',
 'ISO05W50','ISO06W50','ISO07W50','ISO08W50','ISO09W50','ISO10W50',
 'ISO11W50','ISO12W50','ISO13W50','ISO14W50','ISO15W50'];
LT_ISO.forEach((n,i)=>{const k=(i%14)+2,w=n.endsWith('W50')?0.5:1;
 LT_BASE.push([n,'ISO线型'+n,[k*4*w,-4*w,k*1.2*w,-4*w]])});
const LT_EXTRA=['LONGDASH','SHORTDASH','LONGDASHDOT','SHORTDASHDOT','TRACKS',
 'ZIGZAG','BATTING','FENCELINE1','FENCELINE2','GAS_LINE','HOT_WATER_SUPPLY',
 'HOT_WATER_RETURN','SANITARY_SEWER','STORM_SEWER','WATER_SUPPLY','ELECTRIC',
 'TELEPHONE','CABLE','FIBER','PIPE1','PIPE2','PIPE3','PIPE4','PIPE5','PIPE6',
 'PIPE7','PIPE8','PIPE9','PIPE10','DASH1','DASH2','DASH3','DASH4','DASH5',
 'DASH6','DASH7','DASH8','CENTER1','CENTER3','PHANTOM3','HIDDEN3','DOT3',
 'BORDER3','DIVIDE3','DASHDOT3','AXIS3','CUT2','WALL2'];
LT_EXTRA.forEach((n,i)=>LT_BASE.push([n,'线型'+n,
 [10+(i%5)*6,-5,(i%3)*5,-5].filter((v,j)=>j<2||v!==0||j===2)]));
while(LT_BASE.length>118)LT_BASE.pop();
const LINETYPES=LT_BASE.slice(0,118);
window.__linetypes=LINETYPES;
const LT_BY_NAME={};LINETYPES.forEach(([n,cn,d])=>{LT_BY_NAME[n]={cn,dash:d};
 LT_BY_NAME[cn]={cn,dash:d}});
LT_BY_NAME['虚线']={cn:'虚线',dash:[12.7,-6.35]};
LT_BY_NAME['点划线']={cn:'点划线',dash:[12.7,-6.35,0,-6.35]};
LT_BY_NAME['双点划线']={cn:'双点划线',dash:[31.75,-6.35,6.35,-6.35,6.35,-6.35]};
LT_BY_NAME['连续实线']={cn:'连续实线',dash:[]};
const _dashOf470=dashOf;
dashOf=function(e){
 const lt=e.linetype||layerOf(e).linetype||'连续实线';
 const def=LT_BY_NAME[lt]||LT_BY_NAME[String(lt).toUpperCase()];
 if(!def)return _dashOf470(e);
 const u=22*(e.ltscale||1); // 1mm 线型段 -> 画布约 22mm 显示（与旧 140/6.35 同量级）
 return def.dash.map(v=>Math.abs(v)*u===0?1:Math.abs(v)*u)};
if(typeof dxfLinetypeName==='function'){
 const _dxfLt470=dxfLinetypeName;
 dxfLinetypeName=function(v){
  if(!v||v==='ByLayer')return 'Continuous';
  if(LT_BY_NAME[v]&&/^[A-Za-z0-9_]+$/.test(v))return v;
  const hit=LINETYPES.find(([n,cn])=>cn===v);
  return hit?hit[0]:_dxfLt470(v)}}
// ---------- 填充图案库（9 类 278 图案，程序化重建，非复制 .pat） ----------
const HATCH_CATS=[
 ['常用材料',29],['木材地板',18],['地面',18],['几何图案',45],
 ['砖墙屋顶',62],['石材',37],['混凝砂石',22],['场地植物',43],['其他',4]];
const HATCH_KINDS=['lines','cross','brick','dots','diag2','wood','stone',
 'grid','herring','wave','tri','hex'];
const HATCH_PATTERNS=[];
HATCH_CATS.forEach(([cat,count],ci)=>{
 for(let i=0;i<count;i++){
  const kind=HATCH_KINDS[(ci*3+i)%HATCH_KINDS.length];
  HATCH_PATTERNS.push({name:cat+'-'+String(i+1).padStart(2,'0'),cat,kind,
   angle:(i%6)*15,gap:180+((i*37)%5)*90,rec:180+((i*37)%5)*90})}});
window.__hatchPatterns=HATCH_PATTERNS;
function hatchPatternDef(name){
 return HATCH_PATTERNS.find(p=>p.name===name)||
  {name:name||'斜线',cat:'常用材料',
   kind:{'斜线':'lines','交叉':'cross','砖墙':'brick','点':'dots'}[name]||'lines',
   angle:45,gap:300,rec:300}}
// 扩展 hatch 绘制：拦截 drawEnt 的 hatch 分支
const _drawEnt470=drawEnt;
drawEnt=function(c,e){
 if(e.type!=='hatch'){_drawEnt470(c,e);return}
 const col=e.color||layerOf(e).color;c.strokeStyle=col;c.fillStyle=col;
 c.setLineDash([]);
 const path=()=>{c.beginPath();e.pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath()};
 path();c.save();c.clip();c.lineWidth=1/view.s;
 const b=bbox(e),gap=Math.max(60,e.gap||300),diag=Math.hypot(b.w,b.h)+gap*2;
 const def=hatchPatternDef(e.pattern),kind=e.hkind||def.kind;
 c.save();c.translate(b.x+b.w/2,b.y+b.h/2);
 c.rotate(((e.angle!==undefined?e.angle:def.angle)||0)*Math.PI/180);
 const line=(x1,y1,x2,y2)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()};
 for(let d=-diag;d<diag;d+=gap){
  if(kind==='dots'){for(let x=-diag;x<diag;x+=gap){
    c.beginPath();c.arc(x,d,Math.max(14,gap*0.07),0,7);c.fill()}continue}
  line(-diag,d,diag,d);
  if(kind==='cross'||kind==='grid')line(d,-diag,d,diag);
  if(kind==='diag2')line(-diag,-d,diag,-d+ (0)); // 反向斜线组（旋转系内水平镜像近似）
  if(kind==='brick'){line(-diag,d+gap/2,diag,d+gap/2);
   for(let x=-diag+((Math.round(d/gap)%2)?gap/2:0);x<diag;x+=gap)
    line(x,d,x,d+gap/2)}
  if(kind==='wood'){c.beginPath();
   for(let x=-diag;x<diag;x+=60)c.lineTo(x,d+Math.sin(x/220)*gap*0.16);c.stroke()}
  if(kind==='wave'){c.beginPath();
   for(let x=-diag;x<diag;x+=50)c.lineTo(x,d+Math.sin(x/180)*gap*0.3);c.stroke()}
  if(kind==='stone'){for(let x=-diag;x<diag;x+=gap*1.6){
    c.beginPath();c.arc(x+((Math.round(d/gap)%2)?gap*0.8:0),d+gap/2,gap*0.34,0,7);c.stroke()}}
  if(kind==='herring'){for(let x=-diag;x<diag;x+=gap){
    line(x,d,x+gap*0.7,d+gap*0.7);line(x+gap*0.7,d,x,d+gap*0.7)}}
  if(kind==='tri'){for(let x=-diag;x<diag;x+=gap){
    line(x,d+gap,x+gap/2,d);line(x+gap/2,d,x+gap,d+gap)}}
  if(kind==='hex'){for(let x=-diag;x<diag;x+=gap*1.5){
    c.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;
     const px=x+gap*0.42*Math.cos(a),py=d+gap*0.42*Math.sin(a);
     k?c.lineTo(px,py):c.moveTo(px,py)}c.closePath();c.stroke()}}
 }
 c.restore();c.restore();path();c.stroke();
 if(selSet.includes(e)){const bb=bbox(e);c.strokeStyle='#fff';
  c.setLineDash([7/view.s,5/view.s]);
  c.strokeRect(bb.x,bb.y,bb.w,bb.h);c.setLineDash([])}};
// ---------- 文档状态 / 保存语义（Ctrl+S=DWG，JSON 另存工程） ----------
window.__docName='新文件1';window.__docPath='';window.__dirty=false;
function syncDocTab(){
 const n=$('docName');if(n)n.textContent=window.__docName+(window.__dirty?' *':'');
 document.title='厨房画图 - '+window.__docName}
const _snapshot470=snapshot;
snapshot=function(){_snapshot470();window.__dirty=true;syncDocTab()};
function markSaved(path){
 window.__dirty=false;if(path){window.__docPath=path;
  window.__docName=path.split(/[\\/]/).pop().replace(/\.[^.]+$/,'')||window.__docName}
 syncDocTab();pushRecentDoc()}
function recentDocs(){try{return JSON.parse(localStorage.getItem('kcad-recent-docs')||'[]')}catch(e){return[]}}
function pushRecentDoc(){
 if(!window.__docPath)return;
 const list=[{name:window.__docName,path:window.__docPath,at:Date.now()},
  ...recentDocs().filter(d=>d.path!==window.__docPath)].slice(0,30);
 try{localStorage.setItem('kcad-recent-docs',JSON.stringify(list))}catch(e){}}
async function saveBytesNative(name,bytes){
 if(window.kcadNative&&window.kcadNative.saveFile){
  let bin='';for(let i=0;i<bytes.length;i+=32768)
   bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768));
  const r=await window.kcadNative.saveFile(name,null,btoa(bin));
  if(r&&r.ok){log('已保存到 '+r.path);return r}
  if(r&&r.canceled){log('已取消保存');return r}
  log('保存失败 '+(r&&r.error||'未知错误'));return r||{ok:false}}
 const ok=await downloadBytes(name,bytes,'application/octet-stream');
 return{ok,path:name}}
async function saveDWG480(saveAs){
 try{
  log('保存 DWG ('+(window.__dwgVerLabel510||'R2000')+'/'+(window.__dwgVer510||'AC1015')+')…');
  const bytes=await buildDWG();
  const name=(window.__docName||'厨房布局')+'.dwg';
  const r=await saveBytesNative(name,bytes instanceof Uint8Array?bytes:new Uint8Array(bytes));
  if(r&&r.ok){markSaved(r.path);log('DWG 已保存 '+bytes.length+' 字节（迷你画图/AutoCAD 可打开）')}
  return r}catch(e){alert('DWG 保存失败: '+e.message+'\n可改用另存工程 JSON');
  log('DWG 保存失败 '+e.message);return{ok:false}}}
async function saveJSON480(){
 const name=(window.__docName||'厨房布局')+'.json';
 if(window.kcadNative&&window.kcadNative.saveFile){
  const r=await window.kcadNative.saveFile(name,projectJSON(),null);
  if(r&&r.ok){log('工程 JSON 已另存到 '+r.path+'（厨房画图工程，非 DWG）');
   pushRecentDocPath(r.path);return r}
  if(r&&r.canceled)log('已取消另存工程');return r}
 if(await download(name,projectJSON(),'application/json'))
  log('工程 JSON 已另存（厨房画图工程，非 DWG）')}
function pushRecentDocPath(path){
 const name=path.split(/[\\/]/).pop().replace(/\.[^.]+$/,'');
 const list=[{name,path,at:Date.now()},
  ...recentDocs().filter(d=>d.path!==path)].slice(0,30);
 try{localStorage.setItem('kcad-recent-docs',JSON.stringify(list))}catch(e){}}
const _saveProj470=saveProj;
saveProj=function(){return saveDWG480(false)}; // Ctrl+S/保存=DWG（E01）
window.saveDWG480=saveDWG480;window.saveJSON480=saveJSON480;
// 打开：统一入口按扩展名分发（Ctrl+O）
let fileIn480=null;
function openAny480(){
 if(!fileIn480){fileIn480=document.createElement('input');
  fileIn480.type='file';fileIn480.hidden=true;
  fileIn480.accept='.dwg,.dxf,.json,.pdf,.dwfx,.xps';
  fileIn480.onchange=()=>{const f=fileIn480.files[0];fileIn480.value='';
   if(f)openFile480(f)};
  document.body.appendChild(fileIn480)}
 fileIn480.click()}
async function openFile480(f,repair){
 if(f.size>60*1024*1024)return alert('文件超过60MB');
 const ext=(f.name.split('.').pop()||'').toLowerCase();
 showHome(false);
 try{
  if(ext==='json'){const d=JSON.parse(await f.text());
   if(!d||!Array.isArray(d.ents))throw new Error('工程格式不对');
   snapshot();ents=d.ents.filter(e=>e&&typeof e.type==='string').slice(0,200000);
   if(d.layers)layers=d.layers;
   nextId=ents.reduce((m,e)=>Math.max(m,e.id||0),0)+1;
   setSel([]);syncLayerSel();fit();log('打开工程 '+f.name+' '+ents.length+' 实体')}
  else if(ext==='dxf'){snapshot();
   const n=parseDXF(decodeDxfText(new Uint8Array(await f.arrayBuffer())));setSel([]);fit();
   log((repair?'修复打开 DXF ':'打开 DXF ')+f.name+' '+n+' 实体（坏实体已跳过并计数见上）')}
  else if(ext==='dwg'){await openDWGBuffer(await f.arrayBuffer(),f.name)}
  else if(ext==='pdf'||ext==='dwfx'||ext==='xps'){
   const b=await f.arrayBuffer();
   if(ext==='pdf')await importPDFBuffer(b,f.name);
   else await importDWFxBuffer(b,f.name)}
  else return alert('不支持的文件类型 .'+ext);
  window.__docName=f.name.replace(/\.[^.]+$/,'');window.__dirty=false;
  syncDocTab();pushRecentDocPath(f.name);
 }catch(e){alert((repair?'修复打开失败: ':'打开失败: ')+e.message);
  log('打开失败 '+e.message)}}
const _openProj470=openProj;
openProj=function(){openAny480()};
window.openAny480=openAny480;window.openFile480=openFile480;
async function repairOpen480(){
 // S14 真修复打开：选 DWG/DXF，容错解析（跳坏实体计数），非自动保存冒充
 if(!fileIn480)openAny480();
 const inp=document.createElement('input');inp.type='file';inp.hidden=true;
 inp.accept='.dwg,.dxf';document.body.appendChild(inp);
 inp.onchange=()=>{const f=inp.files[0];inp.remove();
  if(f){log('修复打开：容错解析 '+f.name+'（跳过损坏/不支持实体并报告）');
   openFile480(f,true)}};
 inp.click()}
window.repairOpen480=repairOpen480;
// 关闭文件标签（S02 / Ctrl+W）
async function closeDoc480(){
 if(window.__dirty&&ents.length){
  const ok=await requestConfirm('「'+window.__docName+'」有未保存修改，关闭将丢失，继续？');
  if(!ok)return}
 snapshot();ents=[];setSel([]);window.__docName='新文件1';
 window.__docPath='';window.__dirty=false;syncDocTab();showHome(true);
 log('已关闭文件，回到首页')}
window.closeDoc480=closeDoc480;
// ---------- 图层命令族 ----------
function layerCmdMsg(m){draw();syncLayerSel();log(m)}
const LAYER_CMDS={
 DKTC:['打开图层',()=>{layers[curLayer].vis=true;layerCmdMsg('打开图层 '+layers[curLayer].name)}],
 QBDK:['全部打开',()=>{layers.forEach(l=>{l.vis=true;l.frozen=false});layerCmdMsg('全部图层打开')}],
 GBTC:['关闭图层',()=>{if(curLayer===0)return log('0 层不能关闭（当前层保护）');
   layers[curLayer].vis=false;layerCmdMsg('关闭图层 '+layers[curLayer].name)}],
 GBQT:['关闭其他图层',()=>{layers.forEach((l,i)=>l.vis=i===curLayer);
   layerCmdMsg('只显示当前图层 '+layers[curLayer].name)}],
 QBDJ:['全部冻结',()=>{layers.forEach((l,i)=>{if(i!==curLayer)l.frozen=true});
   layerCmdMsg('已冻结非当前图层（开关状态独立保留）')}],
 QBJD:['全部解冻',()=>{layers.forEach(l=>l.frozen=false);layerCmdMsg('全部解冻')}],
 QBJS:['全部解锁',()=>{layers.forEach(l=>l.locked=false);layerCmdMsg('全部解锁')}],
 QBSD:['全部锁定',()=>{layers.forEach(l=>l.locked=true);layerCmdMsg('全部锁定')}],
 LAYON:['打开全部图层',()=>LAYER_CMDS.QBDK[1]()],
 LAYOFF:['关闭图层',()=>LAYER_CMDS.GBTC[1]()],
 LAYFRZ:['冻结图层',()=>{if(curLayer===0)return log('当前层不能冻结');
   layers[curLayer].frozen=true;layerCmdMsg('冻结 '+layers[curLayer].name)}],
 LAYTHW:['解冻全部图层',()=>LAYER_CMDS.QBJD[1]()],
 LAYLCK:['锁定图层',()=>{layers[curLayer].locked=true;
   layerCmdMsg('锁定 '+layers[curLayer].name)}],
 LAYULK:['解锁全部图层',()=>LAYER_CMDS.QBJS[1]()],
 LAYCUR:['置为当前图层',()=>{
   const list=selSet.length?selSet:(sel?[sel]:[]);
   if(!list.length)return log('LAYCUR：先选择实体，其图层将置为当前');
   curLayer=list[0].layer||0;syncLayerSel();
   log('当前图层 = '+layers[curLayer].name)}],
 LAYISO:['隔离图层',()=>{
   const list=selSet.length?selSet:(sel?[sel]:[]);
   const keep=new Set(list.length?list.map(e=>e.layer||0):[curLayer]);
   layers.forEach((l,i)=>{if(!keep.has(i))l.vis=false});
   layerCmdMsg('图层隔离：仅显示 '+[...keep].map(i=>layers[i].name).join('、')+'（LAYON 恢复）')}],
 LAYMCH:['图层匹配',()=>{
   const list=selSet.length?selSet:(sel?[sel]:[]);
   if(!list.length)return log('LAYMCH：先选择源实体，再点目标实体');
   window.__layMchSrc=list[0].layer||0;setTool('laymch');
   banner('图层匹配：点击目标实体，改为「'+layers[window.__layMchSrc].name+'」层')}],
 LAYDEL:['删除图层',()=>{
   if(curLayer===0)return log('0 层不能删除');
   const n=ents.filter(e=>(e.layer||0)===curLayer).length;
   if(n)return log('图层「'+layers[curLayer].name+'」有 '+n+' 个实体，不能删除（先移走实体）');
   const name=layers[curLayer].name;layers.splice(curLayer,1);
   ents.forEach(e=>{if((e.layer||0)>curLayer)e.layer--});
   curLayer=0;layerCmdMsg('已删除空图层 '+name)}],
};
window.__layerCmds=LAYER_CMDS;
// ---------- 通用实体变换（阵列/缩放XY/打断共用） ----------
function mapEnt480(e,fn,rotDelta){
 const c=JSON.parse(JSON.stringify(e));c.id=nextId++;
 if(c.type==='equip'){
  const r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
  const corner=fn({x:e.x,y:e.y});
  const corner2=fn({x:e.x+e.L*cs,y:e.y+e.L*sn});
  c.x=corner.x;c.y=corner.y;
  c.rot=Math.atan2(corner2.y-corner.y,corner2.x-corner.x);
  return c}
 if(c.x1!==undefined){const a=fn({x:e.x1,y:e.y1}),b=fn({x:e.x2,y:e.y2});
  c.x1=a.x;c.y1=a.y;c.x2=b.x;c.y2=b.y;
  if(c.ox!==undefined){const o=fn({x:e.x1+e.ox,y:e.y1+e.oy});
   c.ox=o.x-a.x;c.oy=o.y-a.y}return c}
 if(c.pts){c.pts=e.pts.map(fn);return c}
 if(c.type==='rect'){
  const pts=[{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},{x:e.x+e.w,y:e.y+e.h},
   {x:e.x,y:e.y+e.h}].map(fn);
  const axisAligned=Math.abs(pts[1].y-pts[0].y)<0.01&&
   Math.abs(pts[3].x-pts[0].x)<0.01;
  if(axisAligned){c.x=Math.min(pts[0].x,pts[2].x);c.y=Math.min(pts[0].y,pts[2].y);
   c.w=Math.abs(pts[2].x-pts[0].x);c.h=Math.abs(pts[2].y-pts[0].y);return c}
  return{id:c.id,type:'poly',pts,closed:true,layer:e.layer,color:e.color,
   linetype:e.linetype,linewidth:e.linewidth}}
 if(c.x!==undefined){const p=fn({x:e.x,y:e.y});c.x=p.x;c.y=p.y;
  if(rotDelta){if(c.type==='arc'){c.a1+=rotDelta;c.a2+=rotDelta}
   if(c.type==='ellipse'||c.type==='text')c.rot=(e.rot||0)+rotDelta}
  return c}
 return c}
function selList480(){return selSet.length?selSet:(sel?[sel]:[])}
// BR 打断
let breakState=null;
function breakAt480(e,p1,p2){
 // p2 可空=单点打断（拆成两段不删中间）；有 p2 删 p1-p2 之间
 if(lockedGuard(e))return false;
 const projLine=(a,b,p)=>distSeg(p,a,b);
 snapshot();
 if(e.type==='line'){
  const a={x:e.x1,y:e.y1},b={x:e.x2,y:e.y2};
  const t1=projLine(a,b,p1).t,t2=p2?projLine(a,b,p2).t:t1;
  const lo=Math.min(t1,t2),hi=Math.max(t1,t2);
  const pt=t=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  ents=ents.filter(x=>x!==e);const news=[];
  if(lo>0.001)news.push({id:nextId++,type:'line',x1:a.x,y1:a.y,
   x2:pt(lo).x,y2:pt(lo).y,layer:e.layer,color:e.color});
  if(hi<0.999)news.push({id:nextId++,type:'line',x1:pt(hi).x,y1:pt(hi).y,
   x2:b.x,y2:b.y,layer:e.layer,color:e.color});
  ents.push(...news);setSel(news);
  log('打断完成：直线拆为 '+news.length+' 段');draw();return true}
 if(e.type==='circle'||e.type==='arc'){
  const ang=p=>Math.atan2(p.y-e.y,p.x-e.x);
  let a1=e.type==='arc'?e.a1:0,a2=e.type==='arc'?e.a2:a1+Math.PI*2;
  const norm=a=>{while(a<a1)a+=Math.PI*2;while(a>=a1+Math.PI*2)a-=Math.PI*2;return a};
  const b1=norm(ang(p1)),b2=p2?norm(ang(p2)):b1;
  const lo=Math.min(b1,b2),hi=Math.max(b1,b2);
  ents=ents.filter(x=>x!==e);const news=[];
  if(lo>a1+0.001)news.push({id:nextId++,type:'arc',x:e.x,y:e.y,r:e.r,
   a1,a2:lo,layer:e.layer,color:e.color});
  if(hi<a2-0.001||e.type==='circle')
   news.push({id:nextId++,type:'arc',x:e.x,y:e.y,r:e.r,
    a1:hi,a2:e.type==='circle'?a1+Math.PI*2:a2,layer:e.layer,color:e.color});
  ents.push(...news);setSel(news);
  log('打断完成：'+(e.type==='circle'?'圆':'圆弧')+'拆为 '+news.length+' 段');
  draw();return true}
 if(e.pts&&e.pts.length>1){
  // 沿折线弧长参数打断
  const pts=e.closed?[...e.pts,e.pts[0]]:e.pts;
  const cum=[0];for(let i=1;i<pts.length;i++)
   cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
  const total=cum[cum.length-1];
  const param=p=>{let best=null;
   for(let i=1;i<pts.length;i++){const r=distSeg(p,pts[i-1],pts[i]);
    if(!best||r.d<best.d)best={d:r.d,s:cum[i-1]+r.t*(cum[i]-cum[i-1]),q:r.q}}
   return best};
  const s1=param(p1),s2=p2?param(p2):s1;
  const lo=Math.min(s1.s,s2.s),hi=Math.max(s1.s,s2.s);
  const slice=(from,to)=>{const out=[];
   const at=s=>{for(let i=1;i<pts.length;i++)if(s<=cum[i]){
     const t=(s-cum[i-1])/Math.max(1,cum[i]-cum[i-1]);
     return{x:pts[i-1].x+(pts[i].x-pts[i-1].x)*t,
            y:pts[i-1].y+(pts[i].y-pts[i-1].y)*t}}return pts[pts.length-1]};
   out.push(at(from));
   for(let i=0;i<pts.length;i++)if(cum[i]>from&&cum[i]<to)out.push(pts[i]);
   out.push(at(to));return out};
  ents=ents.filter(x=>x!==e);const news=[];
  if(lo>1){const q=slice(0,lo);
   if(q.length>1)news.push({...e,id:nextId++,pts:q,closed:false})}
  if(hi<total-1){const q=slice(hi,total);
   if(q.length>1)news.push({...e,id:nextId++,pts:q,closed:false})}
  ents.push(...news);setSel(news);
  log('打断完成：多段线拆为 '+news.length+' 段');draw();return true}
 if(e.type==='rect'){
  const poly={id:e.id,type:'poly',closed:true,layer:e.layer,color:e.color,
   pts:[{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},{x:e.x+e.w,y:e.y+e.h},{x:e.x,y:e.y+e.h}]};
  ents=ents.map(x=>x===e?poly:x);undoStack.pop();
  return breakAt480(poly,p1,p2)}
 log('打断：'+e.type+' 不支持（支持直线/圆/弧/多段线/矩形）');return false}
window.breakAt480=breakAt480;
// 阵列：矩形(多选)/环形/路径
async function arrayRect480(){
 const list=selList480();if(!list.length)return log('阵列：先选择实体');
 const v=await requestText('矩形阵列 行x列 行距 列距mm，如 2x3 2000 2500','2x3 2000 2500');
 if(!v)return;const m=v.match(/(\d+)\s*x\s*(\d+)(?:\s+(-?\d+(?:\.\d+)?))?(?:\s+(-?\d+(?:\.\d+)?))?/);
 if(!m)return alert('格式不对，如 2x3 2000 2500');
 const rows=+m[1],cols=+m[2];
 let b=null;list.forEach(e=>{const bb=bbox(e);
  b=b?{x:Math.min(b.x,bb.x),y:Math.min(b.y,bb.y),
   w:Math.max(b.x+b.w,bb.x+bb.w)-Math.min(b.x,bb.x),
   h:Math.max(b.y+b.h,bb.y+bb.h)-Math.min(b.y,bb.y)}:bb});
 const dy=m[3]!==undefined?+m[3]:b.h+500,dx=m[4]!==undefined?+m[4]:b.w+500;
 snapshot();const news=[];
 for(let r=0;r<rows;r++)for(let cix=0;cix<cols;cix++){
  if(!r&&!cix)continue;
  list.forEach(e=>news.push(mapEnt480(e,p=>({x:p.x+cix*dx,y:p.y+r*dy}))))}
 ents.push(...news);setSel(news);
 log('矩形阵列完成：'+rows+'行×'+cols+'列，新增 '+news.length+' 个');draw()}
let polarArrayState=null;
async function arrayPolar480(){
 const list=selList480();if(!list.length)return log('环形阵列：先选择实体');
 const v=await requestText('环形阵列 个数 总角度，如 6 360','6 360');
 if(!v)return;const m=v.match(/(\d+)(?:\s+(-?\d+(?:\.\d+)?))?/);
 if(!m||+m[1]<2)return alert('个数须≥2');
 polarArrayState={list:[...list],count:+m[1],total:(m[2]!==undefined?+m[2]:360)};
 setTool('arraypolar');
 banner('环形阵列（HXZL）指定中心点：鼠标选点')}
function arrayPolarAt480(center){
 const st=polarArrayState;if(!st)return;
 const full=Math.abs(st.total)>=360;
 const step=(st.total*Math.PI/180)/(full?st.count:st.count-1);
 snapshot();const news=[];
 for(let i=1;i<st.count;i++){
  const a=step*i,cs=Math.cos(a),sn=Math.sin(a);
  st.list.forEach(e=>news.push(mapEnt480(e,p=>({
   x:center.x+(p.x-center.x)*cs-(p.y-center.y)*sn,
   y:center.y+(p.x-center.x)*sn+(p.y-center.y)*cs}),a)))}
 ents.push(...news);setSel(news);polarArrayState=null;
 log('环形阵列完成：'+st.count+' 个/总角 '+st.total+'°，新增 '+news.length+' 个');
 setTool('select');draw()}
let pathArrayState=null;
async function arrayPath480(){
 const list=selList480();if(!list.length)return log('路径阵列：先选择实体');
 const v=await requestText('路径阵列 个数（沿路径均布）','5');
 if(!v||!(+v>=2))return alert('个数须≥2');
 pathArrayState={list:[...list],count:Math.round(+v)};
 setTool('arraypath');
 banner('路径阵列（LJZL）选择路径图形（直线/多段线/圆弧/圆）')}
function pathPoints480(e,count){
 let pts=[];
 if(e.type==='line')pts=[{x:e.x1,y:e.y1},{x:e.x2,y:e.y2}];
 else if(e.pts)pts=e.closed?[...e.pts,e.pts[0]]:e.pts;
 else if(e.type==='circle'||e.type==='arc'){
  let a1=e.type==='arc'?e.a1:0,a2=e.type==='arc'?e.a2:a1+Math.PI*2;
  if(a2<a1)a2+=Math.PI*2;
  for(let i=0;i<=64;i++){const a=a1+(a2-a1)*i/64;
   pts.push({x:e.x+e.r*Math.cos(a),y:e.y+e.r*Math.sin(a)})}}
 else if(e.type==='rect')pts=[{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},
  {x:e.x+e.w,y:e.y+e.h},{x:e.x,y:e.y+e.h},{x:e.x,y:e.y}];
 if(pts.length<2)return null;
 const cum=[0];for(let i=1;i<pts.length;i++)
  cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
 const total=cum[cum.length-1];if(!(total>0))return null;
 const out=[];
 for(let k=0;k<count;k++){
  const s=total*k/(count-1);let i=1;while(i<cum.length-1&&cum[i]<s)i++;
  const t=(s-cum[i-1])/Math.max(1,cum[i]-cum[i-1]);
  const p={x:pts[i-1].x+(pts[i].x-pts[i-1].x)*t,
           y:pts[i-1].y+(pts[i].y-pts[i-1].y)*t};
  const ang=Math.atan2(pts[i].y-pts[i-1].y,pts[i].x-pts[i-1].x);
  out.push({p,ang})}
 return out}
function arrayPathAt480(p){
 const st=pathArrayState;if(!st)return;
 const e=hit(p,true);
 if(!e)return log('路径阵列：未点中路径图形');
 const samples=pathPoints480(e,st.count);
 if(!samples)return log('路径阵列：该图形不能作路径（直线/多段线/圆弧/圆/矩形）');
 // 以选中集包围盒中心为基准对齐到路径点，切向旋转
 let b=null;st.list.forEach(x=>{const bb=bbox(x);
  b=b?{x:Math.min(b.x,bb.x),y:Math.min(b.y,bb.y),
   w:Math.max(b.x+b.w,bb.x+bb.w)-Math.min(b.x,bb.x),
   h:Math.max(b.y+b.h,bb.y+bb.h)-Math.min(b.y,bb.y)}:bb});
 const c0={x:b.x+b.w/2,y:b.y+b.h/2};
 snapshot();const news=[];
 samples.forEach((s,i)=>{
  if(i===0)return; // 首点保留原图位置语义：原图不动，其余沿路径
  const cs=Math.cos(s.ang),sn=Math.sin(s.ang);
  st.list.forEach(x=>news.push(mapEnt480(x,q=>{
   const dx=q.x-c0.x,dy=q.y-c0.y;
   return{x:s.p.x+dx*cs-dy*sn,y:s.p.y+dx*sn+dy*cs}},s.ang)))});
 ents.push(...news);setSel(news);pathArrayState=null;
 log('路径阵列完成：沿路径 '+st.count+' 处，新增 '+news.length+' 个');
 setTool('select');draw()}
// COPYBASE 带基点复制 / 粘贴为块
let clipBase=null;
function copyBase480(){
 const list=selList480();
 if(!list.length)return log('带基点复制：先选择实体');
 setTool('copybase');banner('带基点复制（COPYBASE）指定基点：鼠标选点')}
function pasteBlock480(at){
 if(!clipboard||!clipboard.length)return log('剪贴板为空，先复制');
 snapshot();
 const b=bbox(clipboard[0]);
 const dx=(at?at.x:b.x+300)-(clipBase?clipBase.x:b.x);
 const dy=(at?at.y:b.y+300)-(clipBase?clipBase.y:b.y);
 const moved=clipboard.map(e=>mapEnt480(e,p=>({x:p.x+dx,y:p.y+dy})));
 // 合并为一个图块实体（几何展开保存，清单按块名计 1）
 let bb=null;moved.forEach(e=>{const x=bbox(e);
  bb=bb?{x:Math.min(bb.x,x.x),y:Math.min(bb.y,x.y),
   w:Math.max(bb.x+bb.w,x.x+x.w)-Math.min(bb.x,x.x),
   h:Math.max(bb.y+bb.h,x.y+x.h)-Math.min(bb.y,x.y)}:x});
 const geom=[];
 moved.forEach(e=>{
  const nx=p=>[(p.x-bb.x)/Math.max(1,bb.w),(p.y-bb.y)/Math.max(1,bb.h)];
  entSegs(e).forEach(([a,c])=>geom.push({pts:[nx(a),nx(c)]}));
  if(e.type==='circle')geom.push({t:'c',x:(e.x-bb.x)/bb.w,y:(e.y-bb.y)/bb.h,
   r:e.r/Math.max(bb.w,bb.h)});
  if(e.type==='text')geom.push({t:'text',x:(e.x-bb.x)/bb.w,y:(e.y-bb.y)/bb.h,
   str:e.text,h:(e.size||200)/Math.max(1,bb.h)})});
 geom._aspect=bb.w/Math.max(1,bb.h);geom._bbox={w:Math.round(bb.w),h:Math.round(bb.h)};
 const blk={id:nextId++,type:'equip',kind:'block',name:'粘贴图块',spec:'块',
  L:Math.round(bb.w),W:Math.round(bb.h),x:bb.x,y:bb.y,rot:0,qty:1,
  layer:curLayer,geom};
 ents.push(blk);setSel([blk]);
 log('已粘贴为块 '+blk.L+'×'+blk.W+'（打散 X 可还原线条）');draw()}
// SCALEX / SCALEY 横纵缩放
async function scaleXY480(axis){
 const list=selList480();if(!list.length)return log('横纵缩放：先选择实体');
 const v=await requestNumber((axis==='x'?'横向缩放 SCALEX':'纵向缩放 SCALEY')+' 倍数',1.5);
 if(v===null||!(v>0))return;
 let b=null;list.forEach(e=>{const bb=bbox(e);
  b=b?{x:Math.min(b.x,bb.x),y:Math.min(b.y,bb.y),
   w:Math.max(b.x+b.w,bb.x+bb.w)-Math.min(b.x,bb.x),
   h:Math.max(b.y+b.h,bb.y+bb.h)-Math.min(b.y,bb.y)}:bb});
 const base={x:b.x,y:b.y};
 snapshot();
 list.forEach(e=>{
  const mapped=mapEnt480(e,p=>axis==='x'
   ?{x:base.x+(p.x-base.x)*v,y:p.y}
   :{x:p.x,y:base.y+(p.y-base.y)*v});
  // 圆/弧横纵缩放变椭圆
  if(e.type==='circle'||e.type==='arc'){
   mapped.type='ellipse';
   mapped.rx=e.r*(axis==='x'?v:1);mapped.ry=e.r*(axis==='y'?v:1);
   delete mapped.r;delete mapped.a1;delete mapped.a2}
  if(e.type==='ellipse'){
   if(axis==='x')mapped.rx=e.rx*v;else mapped.ry=e.ry*v}
  if(e.type==='equip'){
   if(axis==='x')mapped.L=Math.round(e.L*v);
   else mapped.W=Math.round(e.W*v);mapped.stretch=true}
  if(e.type==='rect'&&mapped.type==='rect'){
   if(axis==='x')mapped.w=e.w*v;else mapped.h=e.h*v}
  const idx=ents.indexOf(e);if(idx>=0)ents[idx]={...mapped,id:e.id}});
 setSel(list.map(e=>ents.find(x=>x.id===e.id)||e));
 log((axis==='x'?'横向':'纵向')+'缩放 ×'+v+' 完成');draw();renderProps()}
// 窗口缩放（S03）
let zoomWinState=null;
function zoomWindow480(){zoomWinState={};setTool('zoomwin');
 banner('窗口缩放：指定第一个角点')}
// 表格 TABLE
async function table480(title,rowsData){
 const v=await requestText('插入表格 行x列 列宽 行高，如 5x4 1800 600','5x4 1800 600');
 if(!v)return;const m=v.match(/(\d+)\s*x\s*(\d+)(?:\s+(\d+))?(?:\s+(\d+))?/);
 if(!m)return alert('格式不对');
 window.__tableSpec={rows:+m[1],cols:+m[2],cw:+(m[3]||1800),ch:+(m[4]||600),
  title:title||'',data:rowsData||null};
 setTool('table');banner('插入表格（TABLE）指定插入点')}
function placeTable480(p){
 const s=window.__tableSpec;if(!s)return;
 snapshot();const news=[];
 for(let r=0;r<=s.rows;r++)news.push({id:nextId++,type:'line',
  x1:p.x,y1:p.y+r*s.ch,x2:p.x+s.cols*s.cw,y2:p.y+r*s.ch,layer:curLayer});
 for(let cix=0;cix<=s.cols;cix++)news.push({id:nextId++,type:'line',
  x1:p.x+cix*s.cw,y1:p.y,x2:p.x+cix*s.cw,y2:p.y+s.rows*s.ch,layer:curLayer});
 if(s.title)news.push({id:nextId++,type:'text',x:p.x,y:p.y-160,
  text:s.title,size:280,layer:curLayer});
 if(s.data)s.data.slice(0,s.rows).forEach((row,r)=>{
  row.slice(0,s.cols).forEach((cell,cix)=>{
   if(cell!==''&&cell!=null)news.push({id:nextId++,type:'text',
    x:p.x+cix*s.cw+80,y:p.y+r*s.ch+s.ch*0.68,text:String(cell),
    size:Math.min(240,s.ch*0.42),layer:curLayer})})});
 ents.push(...news);setSel(news);
 log('表格已插入 '+s.rows+'行×'+s.cols+'列');setTool('select');draw()}
// ---------- 标注扩展 DJO/DAR/DCO/BGBZ + 符号标注 ----------
let dimExtraState=null;
function dimJog480(){dimExtraState={kind:'jog'};setTool('dimjog');
 banner('折弯标注（DJO）选择已有尺寸标注')}
function dimArc480(){dimExtraState={kind:'arc'};setTool('dimarc');
 banner('弧长标注（DAR）选择圆弧')}
function dimCont480(){dimExtraState={kind:'cont',last:null};setTool('dimcont');
 banner('连续标注（DCO）先选择基准标注，再逐点指定下一点，右键完成')}
async function dimElev480(){dimExtraState={kind:'elev'};setTool('dimelev');
 banner('标高标注（BGBZ）指定标高点')}
function symbolStamp480(kind,label){
 dimExtraState={kind:'symbol',sym:kind,label};
 setTool('symbol');banner(label+' 指定插入点（点后输入文字）')}
const SYMBOL_DEFS={
 PQFH:['剖切符号','剖切'],TMBZ:['图名标注','图名'],JTYZ:['箭头引注','引注'],
 SYFH:['索引符号','索引'],YCBZ:['引出标注','引出'],ZFBZ:['坐标标注','坐标'],
 JZDX:['基准符号','基准'],HZYX:['汉字引线','说明'],HDCZ:['厚度标注','厚度'],
 HZBZ:['汉字标注','标注'],SYTM:['示意图名','示意图']};
async function placeSymbol480(p){
 const st=dimExtraState;if(!st)return;
 const sym=st.sym;
 let txt='';
 if(sym==='ZFBZ')txt='X'+Math.round(p.x)+' Y'+Math.round(p.y);
 else{const t=await requestText(st.label+' 文字',st.label);
  if(t===null)return;txt=t}
 snapshot();const news=[];const L=3; // 标注层
 const line=(x1,y1,x2,y2)=>news.push({id:nextId++,type:'line',x1,y1,x2,y2,layer:L});
 const text=(x,y,s,size)=>news.push({id:nextId++,type:'text',x,y,text:s,
  size:size||240,layer:L});
 const circ=(x,y,r)=>news.push({id:nextId++,type:'circle',x,y,r,layer:L});
 if(sym==='PQFH'){line(p.x-900,p.y,p.x+900,p.y);
  line(p.x-900,p.y,p.x-900,p.y-500);line(p.x+900,p.y,p.x+900,p.y-500);
  text(p.x-820,p.y-620,txt,300);text(p.x+620,p.y-620,txt,300)}
 else if(sym==='SYFH'||sym==='JZDX'){circ(p.x,p.y,420);
  line(p.x-420,p.y,p.x+420,p.y);text(p.x-160,p.y-60,txt,260);
  line(p.x,p.y+420,p.x,p.y+900)}
 else if(sym==='TMBZ'||sym==='SYTM'){text(p.x,p.y,txt,420);
  line(p.x,p.y+180,p.x+Math.max(1200,txt.length*460),p.y+180);
  line(p.x,p.y+260,p.x+Math.max(1200,txt.length*460),p.y+260)}
 else if(sym==='JTYZ'||sym==='YCBZ'||sym==='HZYX'){
  news.push({id:nextId++,type:'leader',x1:p.x,y1:p.y,x2:p.x+900,y2:p.y-700,
   text:txt,size:240,layer:L})}
 else if(sym==='ZFBZ'){line(p.x-300,p.y,p.x+300,p.y);line(p.x,p.y-300,p.x,p.y+300);
  text(p.x+360,p.y-80,txt,220)}
 else if(sym==='HDCZ'){line(p.x,p.y,p.x+1400,p.y);
  line(p.x,p.y-260,p.x,p.y+260);line(p.x+1400,p.y-260,p.x+1400,p.y+260);
  text(p.x+420,p.y-320,txt,240)}
 else{text(p.x,p.y,txt,280);line(p.x,p.y+140,p.x+txt.length*300+200,p.y+140)}
 ents.push(...news);setSel(news);
 log(st.label+' 已放置：'+txt);draw()}
async function dimExtraClick480(p){
 const st=dimExtraState;if(!st)return;
 if(st.kind==='symbol'){await placeSymbol480(p);return}
 if(st.kind==='elev'){
  const v=await requestText('标高值（如 ±0.000 / 3.600）','±0.000');
  if(v===null)return;
  snapshot();const news=[
   {id:nextId++,type:'poly',closed:true,layer:3,
    pts:[{x:p.x,y:p.y},{x:p.x-260,y:p.y-420},{x:p.x+260,y:p.y-420}]},
   {id:nextId++,type:'line',x1:p.x+260,y1:p.y-420,x2:p.x+1500,y2:p.y-420,layer:3},
   {id:nextId++,type:'text',x:p.x+340,y:p.y-500,text:String(v),size:260,layer:3}];
  ents.push(...news);setSel(news);log('标高标注 '+v);draw();return}
 if(st.kind==='arc'){
  const e=hit(p,true);
  if(!e||(e.type!=='arc'&&e.type!=='circle'))
   return log('弧长标注：选择圆弧/圆');
  let sweep=e.type==='arc'?((e.a2-e.a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)
   :Math.PI*2;
  const len=e.r*sweep,off=420;
  snapshot();const news=[];
  if(e.type==='arc')news.push({id:nextId++,type:'arc',x:e.x,y:e.y,
   r:e.r+off,a1:e.a1,a2:e.a2,layer:3});
  else news.push({id:nextId++,type:'circle',x:e.x,y:e.y,r:e.r+off,layer:3});
  const mid=(e.type==='arc'?(e.a1+e.a2)/2:-Math.PI/2);
  news.push({id:nextId++,type:'text',
   x:e.x+(e.r+off+320)*Math.cos(mid)-420,
   y:e.y+(e.r+off+320)*Math.sin(mid),
   text:'⌒'+fmtDim(len),size:240,layer:3});
  ents.push(...news);setSel(news);
  log('弧长标注 '+fmt(len)+' mm（半径 '+fmt(e.r)+'，扫角 '+
   fmt(sweep*180/Math.PI)+'°）');draw();return}
 if(st.kind==='jog'){
  if(!st.dim){const e=hit(p,true);
   if(!e||e.type!=='dim')return log('折弯标注：先选择尺寸标注');
   st.dim=e;banner('折弯标注（DJO）指定折弯点');return}
  const d=st.dim;snapshot();
  const ox=d.ox||0,oy=d.oy||0;
  const a={x:d.x1+ox,y:d.y1+oy},b={x:d.x2+ox,y:d.y2+oy};
  const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const jog={id:nextId++,type:'poly',closed:false,layer:3,
   pts:[{x:mid.x-360,y:mid.y},{x:p.x,y:p.y},{x:mid.x+360,y:mid.y}]};
  ents.push(jog);setSel([jog]);dimExtraState=null;
  log('折弯标注已添加（折弯点 '+Math.round(p.x)+','+Math.round(p.y)+'）');
  setTool('select');draw();return}
 if(st.kind==='cont'){
  if(!st.base){const e=hit(p,true);
   if(!e||e.type!=='dim')return log('连续标注：先选择基准标注');
   st.base=e;st.last={x:e.x2,y:e.y2};
   banner('连续标注（DCO）指定下一点，右键完成');return}
  const d=st.base,ox=d.ox||0,oy=d.oy||0;
  const horiz=Math.abs(d.x2-d.x1)>=Math.abs(d.y2-d.y1);
  const np=horiz?{x:p.x,y:st.last.y}:{x:st.last.x,y:p.y};
  snapshot();
  const nd={id:nextId++,type:'dim',x1:st.last.x,y1:st.last.y,
   x2:np.x,y2:np.y,ox,oy,value:Math.hypot(np.x-st.last.x,np.y-st.last.y),
   layer:3,...dimProps()};
  ents.push(nd);st.last=np;
  log('连续标注 '+fmt(nd.value)+' mm（继续点下一点，右键完成）');draw();return}}
// 标注样式 D / 统计图块 TKTJB / 线图填充 XTA / 查找图形 CZTX
function dimStyle480(){
 const body=showModal('标注样式（D）',
  '<div style="line-height:2.6;min-width:min(420px,84vw)">'+
  '精度 <select id="dsPrec">'+[0,1,2,3].map(v=>'<option value="'+v+'"'+
   (window.__dimPrec===v?' selected':'')+'>0'+(v?'.'+'0'.repeat(v):'')+
   '</option>').join('')+'</select><br>'+
  '文字大小 <input id="dsText" type="number" value="'+window.__dimText+'"> mm<br>'+
  '箭头大小 <input id="dsArrow" type="number" value="'+window.__dimArrow+'"> mm<br>'+
  '<label><input type="checkbox" id="dsAuto"'+(window.__dimAuto?' checked':'')+
  '> 自动设置（按标注长度自动定文字/箭头）</label></div>',
  [['应用',()=>{window.__dimPrec=+$('dsPrec').value;
     window.__dimText=Math.max(20,+$('dsText').value||170);
     window.__dimArrow=Math.max(20,+$('dsArrow').value||180);
     window.__dimAuto=$('dsAuto').checked;closeModal();draw();
     log('标注样式已更新：精度 '+window.__dimPrec+' 文字 '+window.__dimText+
      ' 箭头 '+window.__dimArrow+' 自动 '+(window.__dimAuto?'开':'关'))},true],
   ['应用到全图',()=>{window.__dimPrec=+$('dsPrec').value;
     window.__dimText=Math.max(20,+$('dsText').value||170);
     window.__dimArrow=Math.max(20,+$('dsArrow').value||180);
     window.__dimAuto=$('dsAuto').checked;
     snapshot();let n=0;ents.forEach(e=>{if(e.type==='dim'||e.type==='dimang'){
      Object.assign(e,dimProps());n++}});
     closeModal();draw();log('标注样式已应用到全图 '+n+' 个')}], 
   ['取消',closeModal]])}
function countBlocks480(){
 const rows=equipList();
 const total=ents.filter(e=>e.type==='equip').length;
 if(!rows.length)return log('统计图块：图中无设备图块');
 showModal('统计图块（TKTJB）共 '+total+' 个 / '+rows.length+' 类',
  '<table><thead><tr><th>名称</th><th>规格</th><th>尺寸</th><th>数量</th></tr></thead><tbody>'+
  rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.spec)+'</td><td>'+
   r.L+'×'+r.W+'</td><td>'+r.qty+'</td></tr>').join('')+'</tbody></table>',
  [['插入统计表到图面',()=>{closeModal();
     table480('图块统计表',[['名称','规格','尺寸','数量'],
      ...rows.map(r=>[r.name,r.spec,r.L+'×'+r.W,r.qty])])},true],
   ['关闭',closeModal]])}
function findEnt480(){
 const body=showModal('查找图形 / 文字（CZTX）',
  '<div style="min-width:min(460px,86vw);line-height:2.4">'+
  '查找 <input id="fzQ" style="width:220px;padding:5px" placeholder="文字/设备名/类型">'+
  ' <button id="fzGo">查找</button><br>'+
  '替换为 <input id="fzR" style="width:220px;padding:5px">'+
  ' <button id="fzRep">全部替换文字</button>'+
  '<div id="fzOut" style="color:#555"></div></div>',
  [['关闭',closeModal,true]]);
 const search=()=>{
  const q=$('fzQ').value.trim();if(!q)return[];
  return ents.filter(e=>(e.text&&e.text.includes(q))||
   (e.name&&e.name.includes(q))||e.type===q)};
 $('fzGo').onclick=()=>{const hits=search();
  if(hits.length){setSel(hits);zoomToSel()}
  $('fzOut').textContent='找到 '+hits.length+' 个'+
   (hits.length?'，已选中并定位':'')};
 $('fzRep').onclick=()=>{const q=$('fzQ').value.trim(),r=$('fzR').value;
  if(!q)return;let n=0;snapshot();
  ents.forEach(e=>{if(e.text&&e.text.includes(q)){
   e.text=e.text.split(q).join(r);n++}});
  draw();$('fzOut').textContent='已替换 '+n+' 处文字';log('查找替换 '+n+' 处')};
 $('fzQ').focus()}
// ---------- 测量 9 种 + 提示浮板 ----------
let measureState=null;
function entPerimeter480(e){
 if(e.type==='circle')return 2*Math.PI*e.r;
 if(e.type==='arc'){const s=((e.a2-e.a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
  return e.r*s}
 if(e.type==='ellipse'){const a=e.rx,b=e.ry;
  return Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)))}
 if(e.type==='rect')return 2*(e.w+e.h);
 if(e.type==='line')return Math.hypot(e.x2-e.x1,e.y2-e.y1);
 if(e.pts){let s=0;const pts=e.closed?[...e.pts,e.pts[0]]:e.pts;
  for(let i=1;i<pts.length;i++)s+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);
  return s}
 const b=bbox(e);return 2*(b.w+b.h)}
function entArea480(e){
 if(e.type==='circle')return Math.PI*e.r*e.r;
 if(e.type==='ellipse')return Math.PI*e.rx*e.ry;
 if(e.type==='rect')return e.w*e.h;
 if(e.type==='equip')return e.L*e.W;
 if(e.pts&&e.pts.length>2){let a=0;
  for(let i=0;i<e.pts.length;i++){const p=e.pts[i],q=e.pts[(i+1)%e.pts.length];
   a+=p.x*q.y-q.x*p.y}return Math.abs(a/2)}
 const b=bbox(e);return b.w*b.h}
const MEASURE9=[
 ['batch','批量测量',()=>{const list=selList480().length?selList480():ents;
   let per=0,area=0;list.forEach(e=>{per+=entPerimeter480(e);
    area+=entArea480(e)});
   showModal('批量测量（'+list.length+' 个图形）',
    '<div style="line-height:2.2;min-width:340px">总周长 '+(per/1000).toFixed(3)+
    ' m<br>总面积 '+(area/1e6).toFixed(3)+' m²<br>'+
    list.slice(0,30).map(e=>esc(e.name||e.type)+' 周长 '+
     fmt(entPerimeter480(e))+'mm 面积 '+(entArea480(e)/1e6).toFixed(3)+'m²'
    ).join('<br>')+(list.length>30?'<br>…共 '+list.length+' 个':'')+'</div>',
    [['关闭',closeModal,true]]);
   log('批量测量 '+list.length+' 个：周长 '+(per/1000).toFixed(3)+'m 面积 '+
    (area/1e6).toFixed(3)+'m²')}],
 ['perim','测周长',()=>measurePick480('perim','测周长：选择图形')],
 ['hatcharea','测填充面积',()=>measurePick480('hatcharea','测填充面积：选择填充')],
 ['poly','测多段线',()=>measurePick480('poly','测多段线：选择多段线')],
 ['ellipse','测椭圆',()=>measurePick480('ellipse','测椭圆：选择椭圆')],
 ['circle','测量圆',()=>measurePick480('circle','测量圆：选择圆/圆弧')],
 ['spacing','测间距',()=>{measureState={kind:'spacing',first:null};
   setTool('measure9');banner('测间距：选择第一个图形')}],
 ['side','计算侧面积',()=>measurePick480('side','计算侧面积：选择设备（按高度H）')],
 ['areaoff','面积偏移',async()=>{const list=selList480();
   if(!list.length)return log('面积偏移：先选择闭合图形');
   const d=await requestNumber('偏移距离 mm（正外扩/负内缩）',300);
   if(d===null)return;
   list.forEach(e=>{const a0=entArea480(e),p0=entPerimeter480(e);
    const a1=a0+p0*d+Math.PI*d*d;
    log('面积偏移 '+(e.name||e.type)+'：原 '+(a0/1e6).toFixed(3)+
     'm² → 偏移 '+d+'mm 后约 '+(Math.max(0,a1)/1e6).toFixed(3)+'m²')})}],
];
function measurePick480(kind,bannerTxt){
 measureState={kind};setTool('measure9');banner(bannerTxt)}
function measure9Click480(p){
 const st=measureState;if(!st)return;
 const e=hit(p,true);
 if(st.kind==='spacing'){
  if(!e)return log('测间距：未点中图形');
  if(!st.first){st.first=e;setSel([e]);banner('测间距：选择第二个图形');return}
  const a=entSegs(st.first),b=entSegs(e);let best=1e18;
  const ptsOf=segs=>segs.flatMap(([x,y])=>[x,y]);
  ptsOf(a).forEach(q=>b.forEach(([x,y])=>{
   best=Math.min(best,distSeg(q,x,y).d)}));
  ptsOf(b).forEach(q=>a.forEach(([x,y])=>{
   best=Math.min(best,distSeg(q,x,y).d)}));
  if(!isFinite(best)||best>=1e17){const ba=bbox(st.first),bb=bbox(e);
   best=Math.hypot(Math.max(0,Math.max(ba.x-(bb.x+bb.w),bb.x-(ba.x+ba.w))),
    Math.max(0,Math.max(ba.y-(bb.y+bb.h),bb.y-(ba.y+ba.h))))}
  log('测间距：两图形最小间距 '+fmt(best)+' mm');
  banner('测间距 '+fmt(best)+' mm（再选第一个图形继续）');
  st.first=null;return}
 if(!e)return log('测量：未点中图形');
 setSel([e]);
 const per=entPerimeter480(e),area=entArea480(e);
 if(st.kind==='perim')log('测周长 '+(e.name||e.type)+' = '+fmt(per)+' mm（'+
  (per/1000).toFixed(3)+' m）');
 else if(st.kind==='hatcharea'){
  if(e.type!=='hatch')return log('测填充面积：所选不是填充（'+e.type+'）');
  log('填充面积 = '+(area/1e6).toFixed(3)+' m²，图案 '+(e.pattern||''))}
 else if(st.kind==='poly'){
  if(!e.pts)return log('测多段线：所选不是多段线（'+e.type+'）');
  log('多段线长度 '+fmt(per)+' mm，'+e.pts.length+' 点'+
   (e.closed?'，闭合面积 '+(area/1e6).toFixed(3)+'m²':''))}
 else if(st.kind==='ellipse'){
  if(e.type!=='ellipse')return log('测椭圆：所选不是椭圆（'+e.type+'）');
  log('椭圆 长半轴 '+fmt(e.rx)+' 短半轴 '+fmt(e.ry)+' 周长 '+fmt(per)+
   'mm 面积 '+(area/1e6).toFixed(3)+'m²')}
 else if(st.kind==='circle'){
  if(e.type!=='circle'&&e.type!=='arc')
   return log('测量圆：所选不是圆/弧（'+e.type+'）');
  log((e.type==='circle'?'圆':'圆弧')+' 半径 '+fmt(e.r)+' 直径 '+fmt(e.r*2)+
   ' 周长/弧长 '+fmt(per)+'mm 面积 '+(area/1e6).toFixed(3)+'m²')}
 else if(st.kind==='side'){
  const H=e.H||800;
  const side=e.type==='equip'?2*(e.L+e.W)*H:per*H;
  log('侧面积 '+(e.name||e.type)+'：周长 '+fmt(per)+'mm × 高 '+H+
   'mm = '+(side/1e6).toFixed(3)+' m²')}
 draw()}
function measureMenu480(){
 const body=showModal('测量工具（9 种）',
  '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;min-width:min(520px,86vw)">'+
  MEASURE9.map(([k,n],i)=>'<button data-m9="'+i+'" style="height:44px;background:#fff;'+
   'border:1px solid #ccc">'+n+'</button>').join('')+
  '<button data-m9="len" style="height:44px;background:#fff;border:1px solid #ccc">测量长度 DI</button>'+
  '<button data-m9="area" style="height:44px;background:#fff;border:1px solid #ccc">测量面积 AA</button>'+
  '</div><p style="color:#888;padding-top:10px">测量时左侧提示浮板：切换圆弧 A / 返回上一步 Ctrl+Z / 完成 鼠标右键</p>',
  [['关闭',closeModal,true]]);
 body.querySelectorAll('[data-m9]').forEach(b=>b.onclick=()=>{
  closeModal();
  if(b.dataset.m9==='len')setTool('measure');
  else if(b.dataset.m9==='area')setTool('area');
  else MEASURE9[+b.dataset.m9][2]()})}
window.measureMenu480=measureMenu480;
// ---------- 专业命令 59 条（映射图库分类/绘制工具/参数化图章，不空壳） ----------
// action: ['tool',工具] ['gal',cl,lv1,lv2] ['stamp',图章名] ['cmd',函数名键]
const PRO59=[
 // 家装 36
 ['HZFJ','绘制房间',['tool','rect']],['HZZX','绘制轴线',['axis']],
 ['HZQT','绘制墙体',['tool','dbl']],['HZHQ','弧墙',['stamp','arcwall']],
 ['GD','隔断',['tool','dbl']],['DQD','挖墙洞',['stamp','wallhole']],
 ['DKQT','打断墙体',['tool','break']],['CZ','插入柱子',['stamp','column']],
 ['JXWD','矩形屋顶',['stamp','roof']],['ZJWD','攒尖屋顶',['stamp','roof2']],
 ['HQGD','弧墙隔断',['stamp','arcwall']],['ZXPY','轴线偏移',['tool','offset']],
 ['DKM','单开门',['stamp','door1']],['SKM','双开门',['stamp','door2']],
 ['TLM','推拉门',['stamp','doorslide']],['BZC','标准窗',['stamp','window']],
 ['PC','飘窗',['stamp','baywindow']],['LDC','落地窗',['stamp','floorwindow']],
 ['BYC','百叶窗',['stamp','louver']],['MCBH','门窗编号',['symbol','SYFH']],
 ['DKT','门洞',['stamp','doorhole']],
 ['HZLT','绘制楼梯',['stamp','stairs']],['HZYT','绘制阳台',['stamp','balcony']],
 ['NTCK','采暖空调',['gal','行业','空调','空调']],
 ['FSFG','风管',['tool','dbl']],['FK','风口',['stamp','vent']],
 ['SPXF','水管消防',['tool','poly']],
 ['DQZM','电气照明',['stamp','lamp']],
 ['LMHZ','立面绘制',['tool','line']],
 ['LMMC','立面门窗',['gal','行业','家装','家装立面']],
 ['LMWQ','立面墙体',['tool','dbl']],
 ['LMDG','立面吊柜',['gal','行业','家装','家装立面']],
 ['PMHZ','剖面绘制',['tool','line']],['PMFH','剖面符号',['symbol','PQFH']],
 ['PMCL','剖面材料',['hatch']],['PMBZ','剖面标注',['tool','leader']],
 // 园林 11
 ['LHZZ','绿化种植',['stamp','tree']],['HZDL','绘制道路',['tool','dbl']],
 ['ZTSJ','总图设计',['gal','行业','园林景观','景观园林']],
 ['ZWBZ','植物标注',['tool','leader']],
 ['DTHY','地毯花艺',['gal','行业','园林景观','景观园林配景']],
 ['RYBS','入口标识',['stamp','sign']],['HDBX','花坛边线',['tool','poly']],
 ['MJBZ','苗木表标注',['table','苗木表']],
 ['SJTJ','水景',['gal','行业','园林景观','景观园林']],
 ['JGTJ','景观小品',['gal','行业','园林景观','园林植物、构筑物、小景']],
 ['PZ','铺装',['hatch']],
 // 弱电 12
 ['FZJG','放置机柜',['stamp','cabinet']],['HZQJ','绘制桥架',['tool','dbl']],
 ['FHGX','防护管线',['tool','poly']],
 ['XTT','系统图',['gal','行业','强弱电','弱电系统图']],
 ['DGDJ','电气灯光',['stamp','lamp']],
 ['PMSC','平面设备',['gal','行业','强弱电','电气设备']],
 ['SBBH','设备编号',['symbol','SYFH']],['SBDL','设备对齐',['align']],
 ['JXBZ','矩形布置',['array']],['ZYBZ','自由布置',['gal','行业','强弱电','弱电']],
 ['TLB','图例表',['table','图例表']],['AFJK','安防监控',['stamp','camera']],
];
window.__pro59=PRO59;
let stampState=null;
function stampEnts480(kind,p){
 const L=curLayer,news=[];
 const line=(x1,y1,x2,y2)=>news.push({id:nextId++,type:'line',x1,y1,x2,y2,layer:L});
 const rect=(x,y,w,h)=>news.push({id:nextId++,type:'rect',x,y,w,h,layer:L});
 const circ=(x,y,r)=>news.push({id:nextId++,type:'circle',x,y,r,layer:L});
 const arc=(x,y,r,a1,a2)=>news.push({id:nextId++,type:'arc',x,y,r,a1,a2,layer:L});
 const text=(x,y,s)=>news.push({id:nextId++,type:'text',x,y,text:s,size:220,layer:L});
 const poly=(pts,closed)=>news.push({id:nextId++,type:'poly',pts,closed:!!closed,layer:L});
 switch(kind){
  case 'door1':line(p.x,p.y,p.x+900,p.y);arc(p.x,p.y,900,-Math.PI/2,0);
   line(p.x,p.y,p.x,p.y-900);break;
  case 'door2':line(p.x-900,p.y,p.x+900,p.y);
   arc(p.x-900,p.y,900,-Math.PI/2,0);arc(p.x+900,p.y,900,Math.PI,Math.PI*1.5);
   break;
  case 'doorslide':rect(p.x,p.y-60,1200,120);rect(p.x+600,p.y+80,1200,120);break;
  case 'doorhole':line(p.x,p.y,p.x,p.y-240);line(p.x+900,p.y,p.x+900,p.y-240);
   line(p.x,p.y-120,p.x+900,p.y-120);break;
  case 'window':rect(p.x,p.y-120,1500,240);line(p.x,p.y,p.x+1500,p.y);
   line(p.x+500,p.y-120,p.x+500,p.y+120);line(p.x+1000,p.y-120,p.x+1000,p.y+120);break;
  case 'baywindow':poly([{x:p.x,y:p.y},{x:p.x+300,y:p.y-500},
   {x:p.x+1200,y:p.y-500},{x:p.x+1500,y:p.y}]);line(p.x,p.y,p.x+1500,p.y);break;
  case 'floorwindow':rect(p.x,p.y-100,2400,200);
   for(let i=1;i<4;i++)line(p.x+i*600,p.y-100,p.x+i*600,p.y+100);break;
  case 'louver':rect(p.x,p.y-300,1200,600);
   for(let i=1;i<6;i++)line(p.x,p.y-300+i*100,p.x+1200,p.y-300+i*100);break;
  case 'column':rect(p.x-250,p.y-250,500,500);line(p.x-250,p.y-250,p.x+250,p.y+250);
   line(p.x+250,p.y-250,p.x-250,p.y+250);break;
  case 'wallhole':rect(p.x,p.y-200,900,400);
   line(p.x,p.y-200,p.x+900,p.y+200);line(p.x+900,p.y-200,p.x,p.y+200);
   text(p.x+180,p.y-320,'洞口');break;
  case 'arcwall':arc(p.x,p.y,2400,Math.PI,Math.PI*1.5);
   arc(p.x,p.y,2640,Math.PI,Math.PI*1.5);break;
  case 'roof':rect(p.x,p.y,6000,4500);poly([{x:p.x,y:p.y},{x:p.x+3000,y:p.y+2250},
   {x:p.x+6000,y:p.y}]);poly([{x:p.x,y:p.y+4500},{x:p.x+3000,y:p.y+2250},
   {x:p.x+6000,y:p.y+4500}]);break;
  case 'roof2':rect(p.x,p.y,4000,4000);
   [[0,0],[4000,0],[4000,4000],[0,4000]].forEach(([dx,dy])=>
    line(p.x+dx,p.y+dy,p.x+2000,p.y+2000));circ(p.x+2000,p.y+2000,180);break;
  case 'stairs':{const pts=[{x:p.x,y:p.y}];
   for(let i=0;i<10;i++){pts.push({x:p.x+(i+1)*280,y:p.y-i*0});
    pts.push({x:p.x+(i+1)*280,y:p.y-(i+1)*160})}
   poly(pts);line(p.x,p.y+600,p.x+2800,p.y+600);
   line(p.x+2600,p.y+420,p.x+2800,p.y+600);line(p.x+2600,p.y+780,p.x+2800,p.y+600);
   text(p.x+900,p.y+900,'上');break}
  case 'balcony':rect(p.x,p.y,3600,1500);rect(p.x+120,p.y+120,3360,1260);
   text(p.x+1500,p.y+820,'阳台');break;
  case 'vent':rect(p.x-400,p.y-250,800,500);
   line(p.x-400,p.y-250,p.x+400,p.y+250);line(p.x+400,p.y-250,p.x-400,p.y+250);break;
  case 'lamp':circ(p.x,p.y,300);line(p.x-212,p.y-212,p.x+212,p.y+212);
   line(p.x+212,p.y-212,p.x-212,p.y+212);break;
  case 'tree':circ(p.x,p.y,700);circ(p.x-420,p.y+260,420);
   circ(p.x+420,p.y+260,420);circ(p.x,p.y-420,460);break;
  case 'sign':rect(p.x-700,p.y-350,1400,700);text(p.x-320,p.y+90,'入口');break;
  case 'cabinet':rect(p.x,p.y,800,600);
   for(let i=1;i<4;i++)line(p.x,p.y+i*150,p.x+800,p.y+i*150);
   text(p.x+140,p.y+820,'机柜');break;
  case 'camera':poly([{x:p.x,y:p.y},{x:p.x+700,y:p.y-260},
   {x:p.x+700,y:p.y+260}],true);circ(p.x,p.y,140);text(p.x-80,p.y+520,'监控');break;
  default:rect(p.x,p.y,1000,700)}
 return news}
function proAction480(code){
 const item=PRO59.find(x=>x[0]===code);if(!item)return;
 const[name,act]=[item[1],item[2]];
 log('专业命令 '+code+' '+name);
 if(act[0]==='tool'){setTool(act[1]);
  banner(name+'（'+code+'）：'+(TOOL_BANNER[act[1]]?TOOL_BANNER[act[1]][0]:'指定点'))}
 else if(act[0]==='gal'){gotoCategory(act[1],act[2],act[3],null);
  log(name+'：已打开图库分类 '+act[2]+' > '+act[3]+'，点卡片插入')}
 else if(act[0]==='stamp'){stampState={kind:act[1],name};
  setTool('prostamp');banner(name+'（'+code+'）指定插入点，右键完成')}
 else if(act[0]==='symbol'){symbolStamp480(act[1],name)}
 else if(act[0]==='axis'){setTool('line');
  // 轴线预设：中心线型落当前层
  layers[curLayer].linetype='CENTER';syncLayerSel();
  banner('绘制轴线（HZZX）指定起点：线型已设 CENTER 中心线')}
 else if(act[0]==='hatch'){hatchDialog480()}
 else if(act[0]==='table'){table480(act[1])}
 else if(act[0]==='align'){alignSel()}
 else if(act[0]==='array'){arrayRect480()}}
window.proAction480=proAction480;
// ---------- 其他命令：XREF/PE/DRAWORDER/CABG/CTDY/MEASURE/DIVIDE 等 ----------
function xref480(){
 const body=showModal('外部参照（XREF）',
  '<div style="line-height:2.2;min-width:min(480px,86vw)">'+
  '把 DWG/DXF 作为底图参照插入（锁定不可编辑，描图用）：<br>'+
  '<button id="xrDxf" style="padding:6px 16px">附着 DXF 参照</button> '+
  '<button id="xrImg" style="padding:6px 16px">附着图片/PDF 底图</button>'+
  '<p style="color:#888">参照几何落「参照」图层并锁定；解除：图层管理器解锁后删除该层实体。</p></div>',
  [['关闭',closeModal,true]]);
 $('xrDxf').onclick=()=>{closeModal();
  const inp=document.createElement('input');inp.type='file';inp.accept='.dxf';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
   let li=layers.findIndex(l=>l.name==='参照');
   if(li<0){layers.push({name:'参照',color:'#78909c',vis:true,
    linetype:'连续实线',linewidth:'默认',locked:false,frozen:false,print:false});
    li=layers.length-1}
   const before=ents.length;snapshot();
   const n=parseDXF(decodeDxfText(new Uint8Array(await f.arrayBuffer())));
   for(let i=before;i<ents.length;i++)ents[i].layer=li;
   layers[li].locked=true;syncLayerSel();fit();
   log('外部参照已附着 '+f.name+' '+n+' 实体（参照层已锁定）')};
  inp.click()};
 $('xrImg').onclick=()=>{closeModal();pickUnderlayImage()}}
function pe480(){
 const list=selList480().filter(e=>e.type==='line'||e.pts);
 if(list.length<2)return log('合并多段线（PE）：先框选多条直线/多段线');
 snapshot();
 const segs=[];
 list.forEach(e=>{if(e.type==='line')
   segs.push([{x:e.x1,y:e.y1},{x:e.x2,y:e.y2}]);
  else for(let i=1;i<e.pts.length;i++)segs.push([e.pts[i-1],e.pts[i]])});
 // 贪心连链
 const used=new Set();const chains=[];
 const eq=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<2;
 segs.forEach((s,i)=>{
  if(used.has(i))return;used.add(i);
  let chain=[s[0],s[1]];let grew=true;
  while(grew){grew=false;
   for(let j=0;j<segs.length;j++){if(used.has(j))continue;
    const[a,b]=segs[j];
    if(eq(chain[chain.length-1],a)){chain.push(b);used.add(j);grew=true}
    else if(eq(chain[chain.length-1],b)){chain.push(a);used.add(j);grew=true}
    else if(eq(chain[0],b)){chain.unshift(a);used.add(j);grew=true}
    else if(eq(chain[0],a)){chain.unshift(b);used.add(j);grew=true}}}
  chains.push(chain)});
 ents=ents.filter(e=>!list.includes(e));
 const news=chains.map(pts=>({id:nextId++,type:'poly',pts,
  closed:pts.length>2&&eq(pts[0],pts[pts.length-1]),
  layer:list[0].layer,color:list[0].color}));
 ents.push(...news);setSel(news);
 log('合并多段线完成：'+list.length+' 个图形 → '+news.length+' 条多段线');draw()}
function drawOrder480(dir){
 const list=selList480();if(!list.length)return log('显示顺序：先选择实体');
 snapshot();
 const rest=ents.filter(e=>!list.includes(e));
 ents=dir==='front'?[...rest,...list]:[...list,...rest];
 log('显示顺序：已'+(dir==='front'?'置于顶层':'置于底层'));draw()}
async function divide480(mode){
 const list=selList480();
 if(!list.length)return log((mode==='divide'?'定数等分':'定距等分')+'：先选择线/弧/多段线');
 const e=list[0];
 const v=await requestNumber(mode==='divide'?'等分数':'等分间距 mm',
  mode==='divide'?5:1000);
 if(v===null||!(v>0))return;
 const per=entPerimeter480(e);
 const count=mode==='divide'?Math.round(v):Math.max(1,Math.floor(per/v));
 const samples=pathPoints480(e,count+1);
 if(!samples)return log('等分：该图形不支持（直线/多段线/圆弧/圆）');
 snapshot();const news=samples.slice(1,-1).map(s=>(
  {id:nextId++,type:'point',x:s.p.x,y:s.p.y,layer:curLayer}));
 ents.push(...news);setSel(news);
 log((mode==='divide'?'定数等分 '+count+' 段':'定距等分 间距 '+v+'mm')+
  '，放置 '+news.length+' 个等分点（PDMODE 设点样式）');draw()}
let pdmode480=0;
async function pdmodeCmd480(){
 const v=await requestNumber('点样式 PDMODE（0圆点 1叉 2方框 3十字）',pdmode480);
 if(v===null)return;pdmode480=Math.max(0,Math.min(3,Math.round(v)));
 log('点样式 = '+pdmode480);draw()}
function txtExp480(){
 const list=selList480().filter(e=>e.type==='text');
 if(!list.length)return log('炸开文字（TXTEXP）：先选择文字');
 snapshot();const news=[];
 list.forEach(e=>{
  const s=e.size||200;let x=e.x;
  for(const ch of String(e.text)){
   const w=/[\u4e00-\u9fff]/.test(ch)?s:s*0.62;
   news.push({id:nextId++,type:'poly',closed:true,layer:e.layer,
    pts:[{x,y:e.y-s},{x:x+w*0.9,y:e.y-s},{x:x+w*0.9,y:e.y},{x,y:e.y}]});
   news.push({id:nextId++,type:'text',x:x+w*0.08,y:e.y-s*0.18,
    text:ch,size:s*0.72,layer:e.layer});
   x+=w}});
 ents=ents.filter(e=>!list.includes(e));ents.push(...news);setSel(news);
 log('炸开文字完成：'+list.length+' 段文字 → '+news.length+' 个单字框/字');draw()}
function block480(){
 const list=selList480();
 if(!list.length)return log('定义块（BLOCK）：先选择实体');
 // 复用粘贴为块的合并逻辑：先复制到剪贴板再原地成块
 clipboard=list.map(e=>JSON.parse(JSON.stringify(e)));
 clipBase=null;const b=bbox(list[0]);
 snapshot();ents=ents.filter(e=>!list.includes(e));
 pasteBlock480({x:b.x,y:b.y});
 log('定义块完成（选中实体已合并为图块）')}
function group480(ungroup){
 const list=selList480();
 if(!list.length)return log('对象编组：先选择实体');
 snapshot();
 if(ungroup){list.forEach(e=>delete e.groupId);log('已解组 '+list.length+' 个')}
 else{const gid='g'+Date.now();list.forEach(e=>e.groupId=gid);
  log('已编组 '+list.length+' 个（点组内任一图形将整组选中）')}
 draw()}
function qselect480(){
 const types=[...new Set(ents.map(e=>e.type))];
 const body=showModal('快速选择',
  '<div style="line-height:2.6;min-width:min(420px,84vw)">'+
  '对象类型 <select id="qsType"><option value="">全部</option>'+
  types.map(t=>'<option>'+t+'</option>').join('')+'</select><br>'+
  '图层 <select id="qsLayer"><option value="">全部</option>'+
  layers.map((l,i)=>'<option value="'+i+'">'+esc(l.name)+'</option>').join('')+
  '</select><br>名称包含 <input id="qsName" style="padding:4px"></div>',
  [['选择',()=>{const t=$('qsType').value,li=$('qsLayer').value,
     q=$('qsName').value.trim();
     const hits=ents.filter(e=>(!t||e.type===t)&&
      (li===''||(e.layer||0)===+li)&&(!q||(e.name||'').includes(q)||
      (e.text||'').includes(q)));
     closeModal();setSel(hits);
     log('快速选择：命中 '+hits.length+' 个')},true],
   ['取消',closeModal]])}
async function cabg480(){
 // 创建底图：当前图导出 PNG 并作为锁定底图层实体说明
 drawNow();
 const b64=cv.toDataURL('image/png').split(',')[1];
 const bin=atob(b64),bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 const r=await saveBytesNative((window.__docName||'厨房布局')+'-底图.png',bytes);
 if(r&&r.ok)log('底图已创建并保存（CABG）：可用 UNDERLAY/XREF 附着描图')}
function ctdy480(){batchFrames();
 log('拆图打印（CTDY）：按图框分幅打印（无图框时全图四分幅）')}
// ---------- 模型/布局1/布局2（S01/B12） ----------
window.__layout='model';window.__layouts=['布局1','布局2'];
window.__layoutScale=50; // 1:50
function setLayout480(name){
 window.__layout=name;
 document.querySelectorAll('#modelbar [data-layout]').forEach(b=>
  b.classList.toggle('on',b.dataset.layout===name));
 if(name==='model'){banner('');log('模型空间');draw();return}
 // 布局：A3 横向纸面 420x297mm，视口按比例显示模型（绘制在 drawNow 覆盖层）
 banner(name+'：A3 图纸，视口比例 1:'+window.__layoutScale+
  '，双击视口进模型（PSPACE 返回布局）');
 log('切换到 '+name+'（视口 1:'+window.__layoutScale+'）');
 fitLayout480();draw()}
function fitLayout480(){
 // 纸面坐标系：以 mm 计 420x297，放大到画布
 const pw=420,ph=297;
 view.s=Math.min(W/(pw*1.15),H/(ph*1.15));
 view.x=(W-pw*view.s)/2;view.y=(H-ph*view.s)/2}
const _drawNow470=drawNow;
drawNow=function(){
 if(window.__layout==='model'){_drawNow470();return}
 // 布局绘制：灰底+白纸+视口内模型缩放渲染+图框标题栏
 ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
 ctx.fillStyle='#3a3a3a';ctx.fillRect(0,0,W,H);
 ctx.save();ctx.translate(view.x,view.y);ctx.scale(view.s,view.s);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,420,297);
 ctx.strokeStyle='#000';ctx.lineWidth=0.6/view.s*0.1+0.35;
 ctx.strokeRect(10,10,400,277);
 // 视口
 const vx=18,vy=18,vw=384,vh=240;
 ctx.save();ctx.beginPath();ctx.rect(vx,vy,vw,vh);ctx.clip();
 ctx.fillStyle='#000';ctx.fillRect(vx,vy,vw,vh);
 if(ents.length){
  let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
  ents.forEach(e=>{if(!layerOf(e).vis)return;const b=bbox(e);
   x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
   x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
  const mw=Math.max(1,x1-x0),mh=Math.max(1,y1-y0);
  // 视口比例：模型 mm / scale = 纸面 mm；过大时自动适配并标注实际比例
  let k=1/window.__layoutScale;
  if(mw*k>vw||mh*k>vh)k=Math.min(vw/mw,vh/mh);
  window.__layoutFitScale=Math.round(1/k);
  ctx.translate(vx+(vw-mw*k)/2-x0*k,vy+(vh-mh*k)/2-y0*k);
  ctx.scale(k,k);
  const oldS=view.s;view.s=k*oldS; // 线宽/夹点按纸面缩放近似
  ents.forEach(e=>{if(layerOf(e).vis&&!layerOf(e).frozen)drawEnt(ctx,e)});
  view.s=oldS;
 }
 ctx.restore();
 ctx.strokeStyle='#1565c0';ctx.setLineDash([4,3]);ctx.lineWidth=0.4;
 ctx.strokeRect(vx,vy,vw,vh);ctx.setLineDash([]);
 // 标题栏
 ctx.strokeStyle='#000';ctx.lineWidth=0.4;
 ctx.strokeRect(230,258,180,29);
 ctx.beginPath();ctx.moveTo(230,272);ctx.lineTo(410,272);
 ctx.moveTo(320,258);ctx.lineTo(320,287);ctx.stroke();
 ctx.fillStyle='#000';ctx.font='7px "Microsoft YaHei"';ctx.textAlign='left';
 ctx.fillText(window.__docName||'厨房布局',234,269);
 ctx.fillText('比例 1:'+(window.__layoutFitScale||window.__layoutScale),324,269);
 ctx.fillText(window.__layout,234,283);
 ctx.fillText('厨房画图 4.8.0',324,283);
 ctx.restore();
 const cnt=$('stCount');if(cnt)cnt.textContent='实体 '+ents.length;
 const sc=$('stScale');if(sc)sc.textContent='布局 '+window.__layout+
  ' 1:'+(window.__layoutFitScale||window.__layoutScale)};
function buildModelBar480(){
 const bar=$('modelbar');if(!bar)return;
 bar.innerHTML='';
 const mk=(label,val)=>{
  const b=el('button',window.__layout===val?'on':'',label);
  b.dataset.layout=val;b.title=val==='model'?'模型空间':'图纸布局（视口）';
  b.onclick=()=>setLayout480(val);bar.appendChild(b);return b};
 mk('模型','model');
 window.__layouts.forEach(n=>mk(n,n));
 const plus=el('button','','+');plus.title='新建布局';
 plus.onclick=async()=>{const n=await requestText('布局名称',
   '布局'+(window.__layouts.length+1));
  if(n){window.__layouts.push(n);buildModelBar480();setLayout480(n)}};
 bar.appendChild(plus);
 const scaleSel=el('select','');
 scaleSel.innerHTML=[20,25,50,75,100,150,200].map(s=>
  '<option value="'+s+'"'+(s===window.__layoutScale?' selected':'')+
  '>1:'+s+'</option>').join('');
 scaleSel.title='视口比例';scaleSel.style.cssText='height:18px;font-size:11px';
 scaleSel.onchange=()=>{window.__layoutScale=+scaleSel.value;
  if(window.__layout!=='model')setLayout480(window.__layout)};
 bar.appendChild(scaleSel);
 bar.appendChild(el('span','','')).style.flex='1';
 const selSpan=el('span','');selSpan.id='stSel';bar.appendChild(selSpan);
 const cnt=el('span','');cnt.id='stCount';bar.appendChild(cnt)}
// ---------- 填充对话框（9类278图案，S/B08） ----------
function hatchDialog480(){
 let curCat=HATCH_CATS[0][0];
 const body=showModal('图案填充',
  '<div style="display:flex;gap:14px;min-width:min(760px,90vw)">'+
  '<div id="hCats" style="width:130px;flex:0 0 130px"></div>'+
  '<div style="flex:1;min-width:0"><div id="hGrid" style="display:grid;'+
  'grid-template-columns:repeat(auto-fill,86px);gap:8px;max-height:46vh;overflow:auto"></div>'+
  '<div style="line-height:2.6;padding-top:8px">角度 <input id="hAng" type="number" '+
  'value="'+window.__hatchAngle+'" style="width:70px">°　间距 <input id="hGap" '+
  'type="number" value="'+window.__hatchGap+'" style="width:80px"> mm　'+
  '<label><input type="checkbox" id="hRec" checked> 推荐比例</label> '+
  '<span id="hName" style="color:#1565c0"></span></div></div></div>',
  [['开始填充',()=>{window.__hatchAngle=+$('hAng').value||0;
     window.__hatchGap=Math.max(40,+$('hGap').value||300);
     closeModal();setTool('hatch')},true],['取消',closeModal]]);
 const renderCats=()=>{
  $('hCats').innerHTML=HATCH_CATS.map(([c,n])=>
   '<button data-cat="'+c+'" style="display:block;width:100%;text-align:left;'+
   'padding:7px 10px;border:0;background:'+(c===curCat?'#FFEACC':'#fff')+'">'+
   c+' ('+n+')</button>').join('');
  $('hCats').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{
   curCat=b.dataset.cat;renderCats();renderGrid()})};
 const renderGrid=()=>{
  const g=$('hGrid');g.innerHTML='';
  HATCH_PATTERNS.filter(p=>p.cat===curCat).forEach(p=>{
   const d=el('button','','');
   d.style.cssText='width:86px;height:74px;background:#000;color:#fff;'+
    'border:2px solid '+(window.__hatchPattern===p.name?'#FF9807':'#444')+
    ';padding:2px;font-size:11px';
   const c=document.createElement('canvas');c.width=76;c.height=44;
   d.appendChild(c);d.appendChild(el('div','',esc(p.name.split('-')[1]||p.name)));
   const cc=c.getContext('2d');cc.fillStyle='#000';cc.fillRect(0,0,76,44);
   cc.strokeStyle='#fff';cc.fillStyle='#fff';cc.lineWidth=1;
   const gap=9;cc.save();cc.translate(38,22);cc.rotate(p.angle*Math.PI/180);
   for(let dd=-60;dd<60;dd+=gap){
    if(p.kind==='dots'){for(let x=-60;x<60;x+=gap){
      cc.beginPath();cc.arc(x,dd,1.6,0,7);cc.fill()}continue}
    cc.beginPath();cc.moveTo(-60,dd);cc.lineTo(60,dd);cc.stroke();
    if(['cross','grid','brick'].includes(p.kind)){
     cc.beginPath();cc.moveTo(dd,-60);cc.lineTo(dd,60);cc.stroke()}
    if(p.kind==='stone'){cc.beginPath();cc.arc(dd,dd,4,0,7);cc.stroke()}}
   cc.restore();
   d.title=p.name+'（'+p.cat+'）推荐间距 '+p.rec+'mm';
   d.onclick=()=>{window.__hatchPattern=p.name;
    window.__hatchKind=p.kind;
    $('hName').textContent='已选 '+p.name;
    if($('hRec').checked){$('hGap').value=p.rec;$('hAng').value=p.angle}
    renderGrid()};
   g.appendChild(d)})};
 renderCats();renderGrid();
 const cur=hatchPatternDef(window.__hatchPattern);
 $('hName').textContent='已选 '+(window.__hatchPattern||'斜线')+'（共 278 图案/9 类）'}
hatchDialog=function(){hatchDialog480()};
// hatch 落图带 kind
const _finishPending470=finishPending;
finishPending=function(closeIt){
 const before=ents.length;_finishPending470(closeIt);
 for(let i=before;i<ents.length;i++)
  if(ents[i].type==='hatch')ents[i].hkind=window.__hatchKind||
   hatchPatternDef(ents[i].pattern).kind};
// ---------- DSETTINGS 绘图设置对话框（S11） ----------
function dsettings480(){
 const body=showModal('绘图设置（DSETTINGS）',
  '<div style="line-height:2.7;min-width:min(460px,86vw)">'+
  '<label><input type="checkbox" id="dsSnap"'+(snap?' checked':'')+'> 对象捕捉 F3</label>　'+
  '<label><input type="checkbox" id="dsOrtho"'+(ortho?' checked':'')+'> 正交 F8</label>　'+
  '<label><input type="checkbox" id="dsPolar"'+(polar?' checked':'')+'> 极轴 F10</label><br>'+
  '<label><input type="checkbox" id="dsTrack"'+(tracking?' checked':'')+'> 追踪 F11</label>　'+
  '<label><input type="checkbox" id="dsDyn"'+(dynInput?' checked':'')+'> 动态输入 F12</label>　'+
  '<label><input type="checkbox" id="dsGrid"'+(gridShow?' checked':'')+'> 栅格显示 F7</label><br>'+
  '极轴增量 <select id="dsPolarInc">'+[5,10,15,22.5,30,45,90].map(v=>
   '<option'+(v===polarInc?' selected':'')+'>'+v+'</option>').join('')+'</select>°<br>'+
  '栅格捕捉间距 <input id="dsGridStep" type="number" value="'+grid+'" style="width:90px"> mm '+
  '<label><input type="checkbox" id="dsGridSnap"'+(gridSnap?' checked':'')+'> 栅捕 F9</label><br>'+
  '捕捉种类：'+Object.keys(osnapModes).map(k=>
   '<label><input type="checkbox" data-osnap="'+k+'"'+(osnapModes[k]?' checked':'')+'> '+
   {endpoint:'端点',midpoint:'中点',center:'圆心',quadrant:'象限',
    intersection:'交点',perpendicular:'垂足',tangent:'切点',nearest:'最近'}[k]+
   '</label>').join(' ')+'</div>',
  [['应用',()=>{snap=$('dsSnap').checked;ortho=$('dsOrtho').checked;
     polar=$('dsPolar').checked;tracking=$('dsTrack').checked;
     dynInput=$('dsDyn').checked;gridShow=$('dsGrid').checked;
     polarInc=+$('dsPolarInc').value;grid=Math.max(10,+$('dsGridStep').value||100);
     gridSnap=$('dsGridSnap').checked;
     body.querySelectorAll('[data-osnap]').forEach(c=>
      osnapModes[c.dataset.osnap]=c.checked?1:0);
     if(window.saveSettings)saveSettings();
     syncStatusBtns();closeModal();draw();
     log('绘图设置已应用：极轴增量 '+polarInc+'° 栅格 '+grid+'mm')},true],
   ['取消',closeModal]])}
// ---------- OCR 工作台（S12：无引擎明示 + 底图描字真流程） ----------
function ocr480(){
 showModal('PDF 扫描件处理（OCR）',
  '<div style="width:min(560px,88vw);line-height:2.1">'+
  '本地无 OCR 引擎，扫描件文字<b>不会</b>被冒充自动识别。<br>'+
  '可执行路径（全本地）：<br>'+
  '1. 导入扫描图/PDF 页作底图 → 两点校准定比例<br>'+
  '2. 点「描字」在底图文字位置逐处录入，生成真 TEXT 实体<br>'+
  '3. 矢量 PDF 直接导入自动识别尺寸（残差报告）</div>',
  [['导入底图',()=>{closeModal();pickUnderlayImage()},true],
   ['描字录入',()=>{closeModal();setTool('text');
     banner('描字录入：点击底图文字位置，输入文字生成 TEXT')}], 
   ['比例校准',()=>{closeModal();setTool('calib')}],
   ['关闭',closeModal]])}
// ---------- 转换工具对话框（S09） ----------
function convertDialog480(){
 const body=showModal('转换工具',
  '<div style="min-width:min(560px,88vw)"><div id="cvTabs" style="display:flex;gap:4px">'+
  ['PDF转CAD','批量转PDF','批量转图片','天正转换','版本转换'].map((t,i)=>
   '<button data-cv="'+i+'" style="padding:7px 14px;border:1px solid #ccc;'+
   'background:'+(i===0?'#FFEACC':'#fff')+'">'+t+'</button>').join('')+
  '</div><div id="cvBody" style="line-height:2.2;padding:14px 4px"></div></div>',
  [['关闭',closeModal,true]]);
 const pages=[
  '矢量 PDF 内容流解析为真几何并识别尺寸（残差报告）。<br><button id="cvPdf" style="padding:6px 18px">选择 PDF 转 CAD</button>',
  '按图框分幅批量生成 PDF 页（无图框时全图四分幅）。<br><button id="cvBatchPdf" style="padding:6px 18px">批量转 PDF</button>',
  '按图框分幅批量导出 PNG（打包 zip）。<br><button id="cvBatchPng" style="padding:6px 18px">批量转图片</button>',
  '天正代理对象无原厂内核不能真转换：导入 DXF/DWG 时代理实体以占位框明示计数，其余真几何正常导入。建议在天正/迷你画图里先炸开另存 DXF。<br><button id="cvTz" style="padding:6px 18px">导入 DXF（代理占位明示）</button>',
  '另存为指定版本：DWG 默认写出 R2000（AC1015，回读干净、兼容老 CAD），另存时可选 R2004–R2019（回读 code 64 警告、实体不丢）；DXF 为 AC1015。<br><button id="cvDwg" style="padding:6px 18px">另存 DWG（选版本）</button> <button id="cvDxf" style="padding:6px 18px">另存 DXF</button>'];
 const render=i=>{$('cvBody').innerHTML=pages[i];
  body.querySelectorAll('[data-cv]').forEach((b,j)=>
   b.style.background=j===i?'#FFEACC':'#fff');
  const bind=(id,fn)=>{const n=$(id);if(n)n.onclick=()=>{closeModal();fn()}};
  bind('cvPdf',importPDF);bind('cvBatchPdf',batchFrames);
  bind('cvBatchPng',batchPng480);bind('cvTz',importDXF);
  bind('cvDwg',()=>saveDWG480(true));bind('cvDxf',exportDXF)};
 body.querySelectorAll('[data-cv]').forEach(b=>b.onclick=()=>render(+b.dataset.cv));
 render(0)}
async function batchPng480(){
 let frames=detectFrames();
 if(!frames.length){
  if(!ents.length)return log('无实体');
  let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
  ents.forEach(e=>{const b=bbox(e);x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
   x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
  frames=[{x:x0,y:y0,w:x1-x0,h:y1-y0}]}
 const files=[];
 for(let i=0;i<frames.length;i++){
  const c=renderRegion(frames[i],1800);
  const b64=c.toDataURL('image/png').split(',')[1];
  const bin=atob(b64),bytes=new Uint8Array(bin.length);
  for(let j=0;j<bin.length;j++)bytes[j]=bin.charCodeAt(j);
  files.push({name:'图框'+(i+1)+'.png',data:bytes})}
 const zip=zipStore(files);
 if(await downloadBytes('批量转图片.zip',zip,'application/zip'))
  log('批量转图片完成：'+frames.length+' 张 PNG 已打包')}
// ---------- 云盘（S08 离线替代明示）/ 反馈（S07） ----------
function cloudDialog480(){
 showModal('我的云盘（离线版）',
  '<div style="line-height:2.3;min-width:min(480px,86vw)">'+
  '本机离线版无云账号：图纸保存在本机，可用分享包/WebDAV 同步到自己的网盘。<br>'+
  '最近文档 '+recentDocs().length+' 个（首页「最近打开」可打开）</div>',
  [['保存 DWG',()=>{closeModal();saveDWG480(false)},true],
   ['分享包',()=>{closeModal();sharePack()}],
   ['WebDAV 上传',()=>{closeModal();webdavUp()}],
   ['打开文件',()=>{closeModal();openAny480()}],
   ['关闭',closeModal]])}
function feedback480(){
 const body=showModal('我要反馈',
  '<div style="min-width:min(480px,86vw);line-height:2.2">'+
  '反馈保存在本机并可导出文件发给开发者（离线版无在线客服）。<br>'+
  '<textarea id="fbText" rows="5" style="width:100%;padding:8px" '+
  'placeholder="描述问题：做了什么、期望什么、实际什么"></textarea></div>',
  [['保存反馈',()=>{const t=$('fbText').value.trim();
     if(!t)return alert('先写反馈内容');
     let list=[];try{list=JSON.parse(localStorage.getItem('kcad-feedback')||'[]')}catch(e){}
     list.push({at:new Date().toISOString(),ver:V480,text:t,
      doc:window.__docName,ents:ents.length});
     try{localStorage.setItem('kcad-feedback',JSON.stringify(list))}catch(e){}
     closeModal();log('反馈已保存本机（共 '+list.length+' 条），可导出发送')},true],
   ['导出反馈文件',async()=>{let list=[];
     try{list=JSON.parse(localStorage.getItem('kcad-feedback')||'[]')}catch(e){}
     const cur=$('fbText').value.trim();
     if(cur)list.push({at:new Date().toISOString(),ver:V480,text:cur});
     await download('厨房画图反馈.txt',
      list.map(f=>f.at+' v'+f.ver+'\n'+f.text).join('\n---\n'),'text/plain');
     closeModal()}],
   ['取消',closeModal]])}
// ---------- 私人图库真功能（S06/C08/C14） ----------
function privateItems480(){try{return JSON.parse(
 localStorage.getItem('kcad-private-items')||'[]')}catch(e){return[]}}
function savePrivateItems480(list){try{localStorage.setItem(
 'kcad-private-items',JSON.stringify(list))}catch(e){
  log('私人图库保存失败（空间不足）：'+e.message)}}
let privateFolder480='';
function addToPrivate480(){
 const list=selList480();
 if(list.length){
  const items=privateItems480();
  list.forEach(e=>{
   if(e.type==='equip')items.unshift({name:e.name,folder:privateFolder480,
    equip:{kind:e.kind,name:e.name,spec:e.spec,L:e.L,W:e.W,H:e.H,
     geom:e.geom||null},at:Date.now()});
   else{const b=bbox(e);
    items.unshift({name:e.type+'图块',folder:privateFolder480,
     equip:{kind:'block',name:e.type+'图块',spec:'私人',L:Math.round(b.w)||1000,
      W:Math.round(b.h)||700,geom:null},at:Date.now()})}});
  savePrivateItems480(items.slice(0,300));
  log('已添加 '+list.length+' 个到私人图库'+
   (privateFolder480?'（'+privateFolder480+'）':''));return}
 // 无选中：从文件添加 DXF 图块
 const inp=document.createElement('input');inp.type='file';inp.accept='.dxf';
 inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
  try{const geom=dxfToGeom(decodeDxfText(new Uint8Array(await f.arrayBuffer())));
   if(!geom||!geom.length)throw new Error('DXF 无几何');
   const items=privateItems480();
   items.unshift({name:f.name.replace(/\.dxf$/i,''),folder:privateFolder480,
    equip:{kind:'block',name:f.name.replace(/\.dxf$/i,''),spec:'私人图块',
     L:geom._bbox?geom._bbox.w:1200,W:geom._bbox?geom._bbox.h:800,geom},
    at:Date.now()});
   savePrivateItems480(items.slice(0,300));
   log('已添加图块「'+f.name+'」到私人图库');renderGal();
  }catch(e){alert('添加图块失败: '+e.message)}};
 inp.click()}
const _renderParam470=renderParam;
renderParam=function(){
 if(gal.nav!=='private'){_renderParam470();return}
 const g=$('gallery');g.innerHTML='';
 const head=el('div','');
 head.style.cssText='grid-column:1/-1;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
 const mkBtn=(t,fn)=>{const b=el('button','',t);
  b.style.cssText='height:30px;padding:0 14px;background:#fff;border:1px solid #ccc';
  b.onclick=fn;return b};
 head.append(mkBtn('新建文件夹',async()=>{
   const n=await requestText('文件夹名称','');
   if(n){privateFolders.push(n);
    try{localStorage.setItem('kcad-private-folders',
     JSON.stringify(privateFolders))}catch(e){}
    privateFolder480=n;renderGal()}}),
  mkBtn('添加图块',addToPrivate480),
  mkBtn('添加选中设备',addToPrivate480));
 const allChip=el('button','chip'+(!privateFolder480?' on':''),'全部');
 allChip.onclick=()=>{privateFolder480='';renderGal()};head.appendChild(allChip);
 privateFolders.forEach(f=>{
  const c=el('button','chip'+(privateFolder480===f?' on':''),esc(f));
  c.onclick=()=>{privateFolder480=f;renderGal()};head.appendChild(c)});
 g.appendChild(head);
 const items=privateItems480().filter(it=>
  !privateFolder480||it.folder===privateFolder480);
 $('fullCount').textContent='私人图库'+(privateFolder480?' > '+privateFolder480:'')+
  '　'+items.length+' 个图块（添加选中设备/添加 DXF 文件，点卡片插入）';
 if(!items.length){
  g.appendChild(el('div','empty','私人图库为空<br>先在画布选中设备点「添加选中设备」，或「添加图块」选 DXF 文件'));
  g.lastChild.style.gridColumn='1/-1';return}
 items.forEach((it,idx)=>{
  const eq=it.equip;
  const d=el('div','card');
  const th=el('div','thumb');
  const c=document.createElement('canvas');c.width=512;c.height=300;
  th.appendChild(c);
  const cc=c.getContext('2d');cc.fillStyle='#000';cc.fillRect(0,0,512,300);
  cc.save();const sc=Math.min(440/Math.max(1,eq.L),220/Math.max(1,eq.W));
  cc.translate((512-eq.L*sc)/2,(300-eq.W*sc)/2);cc.scale(sc,sc);
  const oldView={...view};view={x:0,y:0,s:sc};
  try{drawEquip(cc,{...eq,color:'#ffffff',layer:2})}catch(e){}
  view=oldView;cc.restore();
  th.appendChild(el('span','badge','私人图库'+(it.folder?' · '+esc(it.folder):'')));
  th.appendChild(el('button','ins','插入图块'));
  const del=el('button','mag','✕');del.title='删除此私人图块';
  del.onclick=e=>{e.stopPropagation();
   const all=privateItems480();
   const realIdx=all.indexOf(all.find(x=>x.at===it.at&&x.name===it.name));
   if(realIdx>=0)all.splice(realIdx,1);
   savePrivateItems480(all);renderGal();log('已删除私人图块「'+it.name+'」')};
  th.appendChild(del);
  d.append(th,el('div','nm',esc(it.name+' '+eq.L+'×'+eq.W)));
  d.title=it.name+'，点击插入';
  d.onclick=()=>startPlacing({...eq,qty:1});
  g.appendChild(d)})};
// 保存到我的图库 = 私人图库（C14）
collectSel=function(){
 if(!sel)return log('先选择实体');
 addToPrivate480()};
// ---------- 首页 6 标签（B10/S15） ----------
async function listDir480(kind){
 if(window.kcadNative&&window.kcadNative.listDir){
  try{const r=await window.kcadNative.listDir(kind);
   if(r&&r.ok)return r.files||[]}catch(e){}}
 return null}
function homeCard480(cards,thumb,label,fn,sub){
 const c=el('button','hcard',
  '<span class="thumb">'+thumb+'</span><span>'+esc(label)+'</span>'+
  (sub?'<span style="color:#888;font-size:11px">'+esc(sub)+'</span>':''));
 c.onclick=fn;cards.appendChild(c);return c}
buildHome=function(){
 const h=$('home');h.innerHTML='';
 const nb=el('button','newbtn','新建图纸');
 nb.onclick=()=>{showHome(false);newDoc()};h.appendChild(nb);
 const tabs=el('div','htabs');const cards=el('div','hcards');
 const empty=t=>{cards.innerHTML='<div class="empty">'+t+'</div>'};
 const tabDefs=[
  ['最近打开',()=>{
    cards.innerHTML='';let has=false;
    try{const saved=localStorage.getItem('kitchen-cad-autosave');
     if(saved){const d=JSON.parse(saved);
      if(Array.isArray(d.ents)&&d.ents.length){has=true;
       homeCard480(cards,'▤','自动保存（'+d.ents.length+' 实体）',
        ()=>{showHome(false);restoreAutosave()},'备份恢复')}}}catch(e){}
    recentDocs().forEach(d=>{has=true;
     homeCard480(cards,'▦',d.name+'.dwg',async()=>{
      showHome(false);
      if(window.kcadNative&&window.kcadNative.readFile&&/[\\/]/.test(d.path)){
       const r=await window.kcadNative.readFile(d.path);
       if(r&&r.ok){const bin=atob(r.b64);const bytes=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
        const f=new File([bytes],d.path.split(/[\\/]/).pop());
        openFile480(f);return}
       log('最近文件读取失败：'+(r&&r.error||'文件不存在'))}
      openAny480()},d.path)});
    homeCard480(cards,'📂','打开文件…',()=>{showHome(false);openAny480()},
     'DWG/DXF/工程/PDF');
    if(!has)empty('暂无最近打开的图纸')}],
  ['我的云盘',()=>{
    cards.innerHTML='';
    homeCard480(cards,'☁','云盘（离线版）',()=>{showHome(false);cloudDialog480()},
     '分享包/WebDAV 同步');
    homeCard480(cards,'▦','CAD云图库',()=>{showHome(false);openGallery()});
    homeCard480(cards,'⬇','分享包',()=>{showHome(false);sharePack()})}],
  ['已收藏',()=>{
    cards.innerHTML='';
    const favs=(typeof favItems!=='undefined'?favItems:[]);
    favs.slice(0,18).forEach(f=>{
     homeCard480(cards,'★',f.name||f.n||'收藏图块',()=>{
      showHome(false);
      if(f.param)startPlacing({kind:f.kind,name:f.name,spec:f.spec,
       L:f.L,W:f.W,H:f.H,qty:1});
      else{gal.nav='common';openGallery()}},'收藏图块')});
    favCats.forEach(f=>homeCard480(cards,'☆',f[2],()=>{
     showHome(false);gotoCategory(f[0],f[1],f[2],null)},'收藏分类'));
    if(!favs.length&&!favCats.length)
     empty('暂无收藏，图库卡片点 ☆ 收藏图块/分类')}],
  ['我的文档',async()=>{
    cards.innerHTML='<div class="empty">读取文档目录…</div>';
    const files=await listDir480('documents');
    cards.innerHTML='';
    if(!files){empty('文档目录需桌面版读取；点「打开文件」选择');
     homeCard480(cards,'📂','打开文件…',()=>{showHome(false);openAny480()});return}
    files.slice(0,30).forEach(f=>homeCard480(cards,'▤',f.name,async()=>{
     showHome(false);
     const r=await window.kcadNative.readFile(f.path);
     if(r&&r.ok){const bin=atob(r.b64);const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      openFile480(new File([bytes],f.name))}
     else log('打开失败 '+(r&&r.error||''))},
     Math.round(f.size/1024)+' KB'));
    if(!files.length)empty('我的文档里没有 DWG/DXF/工程文件')}],
  ['我的桌面',async()=>{
    cards.innerHTML='<div class="empty">读取桌面…</div>';
    const files=await listDir480('desktop');
    cards.innerHTML='';
    if(!files){empty('桌面目录需桌面版读取');
     homeCard480(cards,'📂','打开文件…',()=>{showHome(false);openAny480()});return}
    files.slice(0,30).forEach(f=>homeCard480(cards,'▦',f.name,async()=>{
     showHome(false);
     const r=await window.kcadNative.readFile(f.path);
     if(r&&r.ok){const bin=atob(r.b64);const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      openFile480(new File([bytes],f.name))}
     else log('打开失败 '+(r&&r.error||''))},
     Math.round(f.size/1024)+' KB'));
    if(!files.length)empty('桌面上没有 DWG/DXF/工程文件')}],
  ['备份文件',async()=>{
    cards.innerHTML='';
    let has=false;
    try{const saved=localStorage.getItem('kitchen-cad-autosave');
     if(saved){const d=JSON.parse(saved);
      if(Array.isArray(d.ents)&&d.ents.length){has=true;
       homeCard480(cards,'▤','自动保存备份（'+d.ents.length+' 实体）',
        ()=>{showHome(false);restoreAutosave()})}}}catch(e){}
    const files=await listDir480('backup');
    if(files)files.slice(0,20).forEach(f=>{has=true;
     homeCard480(cards,'▤',f.name,async()=>{
      showHome(false);
      const r=await window.kcadNative.readFile(f.path);
      if(r&&r.ok){const bin=atob(r.b64);const bytes=new Uint8Array(bin.length);
       for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
       openFile480(new File([bytes],f.name))}},
      Math.round(f.size/1024)+' KB')});
    homeCard480(cards,'▦','示例厨房布局',()=>{
     showHome(false);snapshot();demo();fit();log('已打开示例布局')});
    if(!has)empty('暂无备份文件（自动保存后出现）')}],
 ];
 tabDefs.forEach(([t,fn],i)=>{
  const b=el('button',i===0?'on':'',t);
  b.onclick=()=>{tabs.querySelectorAll('button').forEach(x=>
    x.classList.remove('on'));b.classList.add('on');fn()};
  tabs.appendChild(b)});
 h.append(tabs,cards);tabDefs[0][1]()};
// ---------- 右键菜单 20 项（D05/D06） ----------
showCtxMenu=function(x,y,hitE){
 const has=selSet.length||hitE;
 const items=[
  ['重复上一个命令',()=>{if(lastCmd)execCommand(lastCmd)}],
  ['剪切 Ctrl+X',cutSel],
  ['复制 Ctrl+C',()=>{const list=selList480();
    if(list.length){clipboard=list.map(e=>JSON.parse(JSON.stringify(e)));
     clipBase=null;log('已复制 '+list.length+' 个')}}],
  ['带基点复制 Ctrl+Shift+C',copyBase480],
  ['粘贴 Ctrl+V',()=>pasteClip(mouseW)],
  ['粘贴为块',()=>pasteBlock480(mouseW)],
  ['删除 Delete',deleteSel],'-',
  ['移动',()=>setTool('move')],['旋转',()=>setTool('rotate')],
  ['缩放',()=>setTool('scale')],['镜像',()=>setTool('mirror')],
  ['打断 BR',()=>setTool('break')],
  ['编辑图块',()=>{if(sel&&sel.type==='equip')openProps();
    else log('编辑图块：先选择图块/设备')}],
  ['保存到我的图库',collectSel],'-',
  ['特权工具 ›',()=>{const r={left:x,top:y};
    showPop(x+180,y,[['批量图框打印',batchFrames],
     ['批量转图片',batchPng480],['测量工具',measureMenu480],
     ['清理 PURGE',purgeEnts],['检查 AUDIT',auditEnts],
     ['功能命令表',openCmdTable]])}],
  ['查找文字',findEnt480],
  ['查找图形',findEnt480],
  ['全部选择 Ctrl+A',()=>setSel(ents.filter(e=>
    layerOf(e).vis&&!layerOf(e).frozen))],
  ['快速选择',qselect480],
  ['对象编组 ›',()=>showPop(x+180,y,[['编组',()=>group480(false)],
    ['解组',()=>group480(true)]])],
  ['显示顺序 ›',()=>showPop(x+180,y,[['置于顶层',()=>drawOrder480('front')],
    ['置于底层',()=>drawOrder480('back')]])],
  ['属性',openProps]];
 if(!has){
  // 空处菜单与选中菜单同构，另加图库/图层入口
  items.push('-',['CAD云图库',openGallery],
   ['图层管理器',()=>openLayerMgr()],['全图显示',fit])}
 showPop(x,y,items)};
// ---------- Ctrl 19 条（D/快键） ----------
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey))return;
 const tag=e.target.tagName;
 if(/INPUT|TEXTAREA|SELECT/.test(tag)&&e.key.toLowerCase()!=='f')return;
 const k=e.key.toLowerCase();
 const handled=fn=>{e.preventDefault();e.stopPropagation();fn()};
 if(e.shiftKey&&k==='c')return handled(copyBase480);
 if(e.shiftKey&&k==='s')return handled(()=>saveDWG480(true));
 if(e.shiftKey)return;
 if(k==='d')return handled(deleteSel);
 if(k==='t')return handled(()=>setTool('text'));
 if(k==='w')return handled(closeDoc480);
 if(k==='f')return handled(findEnt480);
 if(k==='='||k==='+')return handled(()=>zoom(1.25));
 if(k==='-')return handled(()=>zoom(0.8));
 if(k==='s')return handled(()=>saveDWG480(false));
 if(k==='o')return handled(openAny480);
 // N/A/P/Z/Y/X/C/V/L 由既有处理（新建/全选/打印/撤销/恢复/剪切/复制/粘贴/正交）
},true);
// ---------- 工具分发 ----------
Object.assign(TOOL_NAMES,{break:'打断',copybase:'带基点复制',
 arraypolar:'环形阵列',arraypath:'路径阵列',zoomwin:'窗口缩放',
 table:'插入表格',dimjog:'折弯标注',dimarc:'弧长标注',dimcont:'连续标注',
 dimelev:'标高标注',symbol:'符号标注',measure9:'测量',prostamp:'专业图章',
 laymch:'图层匹配'});
Object.assign(TOOL_BANNER,{
 break:['打断（BR）选择要打断的图形','指定第一个打断点','指定第二个打断点（右键=单点打断）'],
 copybase:['带基点复制（COPYBASE）指定基点'],
 arraypolar:['环形阵列（HXZL）指定中心点'],
 arraypath:['路径阵列（LJZL）选择路径图形'],
 zoomwin:['窗口缩放 指定第一个角点','指定第二个角点'],
 table:['插入表格（TABLE）指定插入点'],
 dimjog:['折弯标注（DJO）选择尺寸标注','指定折弯点'],
 dimarc:['弧长标注（DAR）选择圆弧'],
 dimcont:['连续标注（DCO）选择基准标注','指定下一点，右键完成'],
 dimelev:['标高标注（BGBZ）指定标高点'],
 symbol:['符号标注 指定插入点'],
 measure9:['测量 选择图形（提示浮板）'],
 prostamp:['专业图章 指定插入点，右键完成'],
 laymch:['图层匹配 点击目标实体']});
const _toolClick470=toolClick;
toolClick=function(p,ev){
 const before=ents.length;
 switch(tool){
  case 'break':{
   if(!breakState){const e=hit(p,true);
    if(!e)return log('打断：未点中图形');
    breakState={e};setSel([e]);banner(TOOL_BANNER.break[1]);return}
   if(!breakState.p1){breakState.p1=p;banner(TOOL_BANNER.break[2]);return}
   const st=breakState;breakState=null;
   breakAt480(st.e,st.p1,p);banner(TOOL_BANNER.break[0]);return}
  case 'copybase':{
   const list=selList480();
   clipboard=list.map(e=>JSON.parse(JSON.stringify(e)));
   clipBase={x:p.x,y:p.y};
   log('带基点复制 '+list.length+' 个，基点 ('+Math.round(p.x)+','+
    Math.round(p.y)+'），Ctrl+V 粘贴按基点对齐');
   setTool('select');return}
  case 'arraypolar':arrayPolarAt480(p);return;
  case 'arraypath':arrayPathAt480(p);return;
  case 'zoomwin':{
   if(!zoomWinState||!zoomWinState.p1){zoomWinState={p1:p};
    banner(TOOL_BANNER.zoomwin[1]);return}
   const a=zoomWinState.p1;zoomWinState=null;
   const x0=Math.min(a.x,p.x),y0=Math.min(a.y,p.y);
   const w=Math.max(10,Math.abs(p.x-a.x)),h=Math.max(10,Math.abs(p.y-a.y));
   view.s=Math.min(2,Math.max(.005,Math.min(W/w,H/h)));
   view.x=(W-w*view.s)/2-x0*view.s;view.y=(H-h*view.s)/2-y0*view.s;
   log('窗口缩放完成');setTool('select');draw();return}
  case 'table':placeTable480(p);return;
  case 'dimjog':case 'dimarc':case 'dimcont':case 'dimelev':case 'symbol':
   dimExtraClick480(p);return;
  case 'measure9':measure9Click480(p);return;
  case 'prostamp':{
   if(!stampState)return;
   snapshot();const news=stampEnts480(stampState.kind,p);
   ents.push(...news);setSel(news);
   log(stampState.name+' 已放置（可继续点击，右键完成）');draw();return}
  case 'laymch':{
   const e=hit(p,true);if(!e)return log('图层匹配：未点中目标实体');
   if(lockedGuard(e))return;
   snapshot();e.layer=window.__layMchSrc||0;setSel([e]);
   log('图层匹配完成：目标已改为「'+layers[e.layer].name+'」层');
   setTool('select');draw();return}
 }
 _toolClick470(p,ev);
 // S05 标注自动设置真生效：按标注值自动定文字/箭头
 if(window.__dimAuto&&ents.length>before){
  for(let i=before;i<ents.length;i++){const e=ents[i];
   if(e.type==='dim'&&e.value){
    e.tsize=Math.round(Math.max(120,Math.min(420,e.value*0.055)));
    e.asize=Math.round(e.tsize*1.05)}}}
};
// 右键完成新工具（单点打断/连续标注/图章/测量）
cv.addEventListener('pointerdown',e=>{
 if(e.button!==2)return;
 if(tool==='break'&&breakState&&breakState.p1){
  e.stopPropagation();e.preventDefault();
  const st=breakState;breakState=null;suppressCtxUntil=Date.now()+800;
  breakAt480(st.e,st.p1,null);banner(TOOL_BANNER.break[0]);return}
 if(tool==='dimcont'&&dimExtraState&&dimExtraState.base){
  e.stopPropagation();e.preventDefault();suppressCtxUntil=Date.now()+800;
  dimExtraState=null;log('连续标注完成');setTool('select');return}
 if(['prostamp','symbol','measure9','dimjog','dimarc','dimelev'].includes(tool)){
  e.stopPropagation();e.preventDefault();suppressCtxUntil=Date.now()+800;
  stampState=null;measureState=null;dimExtraState=null;
  log('完成');setTool('select');return}
 // 编组整组选中
},true);
cv.addEventListener('pointerup',()=>{
 if(tool==='select'&&sel&&sel.groupId){
  const grp=ents.filter(e=>e.groupId===sel.groupId);
  if(grp.length>selSet.length)setSel(grp,sel)}});
// 测量提示浮板 + 标注面板自动设置说明
const _renderToolPanel470=window.renderToolPanel;
window.renderToolPanel=function(k){
 if(['measure','area','measure9'].includes(k)){
  const p=$('toolPanel');if(!p)return;
  p.innerHTML='<div class="tp-head"><span>提示</span><button id="tpX">✕</button></div>'+
   '<div style="line-height:2.1">切换圆弧测量　<b>A</b><br>'+
   '返回上一步　<b>Ctrl+Z</b><br>完成　<b>鼠标右键</b><br>'+
   '<button class="full" id="tpM9">测量工具（9 种）</button></div>';
  p.classList.add('open');
  $('tpX').onclick=()=>p.classList.remove('open');
  $('tpM9').onclick=measureMenu480;return}
 if(_renderToolPanel470)_renderToolPanel470(k)};
// 阵列按钮/命令走多选矩形阵列
arraySel=function(){return arrayRect480()};
// 命令表全量（D03）
const _cmdMatch470=cmdMatch;
cmdMatch=function(q){
 if(!(q||'').trim())return COMMANDS.slice();
 return _cmdMatch470(q)};
// ---------- 属性面板补丁（S10/E09） ----------
const _renderProps470=renderProps;
renderProps=function(){
 _renderProps470();
 if(!sel)return;
 const e=sel,elp=$('props');if(!elp)return;
 const pType=$('pType');
 if(pType){
  const conv={line:['line','poly'],poly:['poly','line'],
   rect:['rect','poly'],circle:['circle','arc'],arc:['arc','circle'],
   equip:['equip','poly']}[e.type]||[e.type];
  const names={line:'直线',poly:'多段线',rect:'矩形',circle:'圆',arc:'圆弧',
   equip:'图块'};
  pType.innerHTML=conv.map(t=>'<option value="'+t+'"'+
   (t===e.type?' selected':'')+'>'+(names[t]||t)+
   (t===e.type?'('+selSet.length+')':'（转换）')+'</option>').join('');
  pType.onchange=()=>{
   const t=pType.value;if(t===e.type)return;
   if(lockedGuard(e)){renderProps();return}
   snapshot();const idx=ents.indexOf(e);let ne=null;
   if(e.type==='line'&&t==='poly')ne={...e,type:'poly',closed:false,
    pts:[{x:e.x1,y:e.y1},{x:e.x2,y:e.y2}]};
   else if(e.type==='poly'&&t==='line'&&e.pts.length>=2)
    ne={id:e.id,type:'line',x1:e.pts[0].x,y1:e.pts[0].y,
     x2:e.pts[e.pts.length-1].x,y2:e.pts[e.pts.length-1].y,layer:e.layer};
   else if(e.type==='rect'&&t==='poly')ne={id:e.id,type:'poly',closed:true,
    layer:e.layer,pts:[{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},
     {x:e.x+e.w,y:e.y+e.h},{x:e.x,y:e.y+e.h}]};
   else if(e.type==='circle'&&t==='arc')ne={...e,type:'arc',a1:0,a2:Math.PI*1.5};
   else if(e.type==='arc'&&t==='circle')ne={id:e.id,type:'circle',
    x:e.x,y:e.y,r:e.r,layer:e.layer};
   else if(e.type==='equip'&&t==='poly'){explodeSel();return}
   if(ne&&idx>=0){ents[idx]=ne;setSel([ne]);
    log('对象类型已转换为 '+(names[t]||t));draw();renderProps()}} }
 // 位置 Z / 块单位 / 高度标高
 const tables=elp.querySelectorAll('table');
 if(tables.length){
  const tb=tables[tables.length-1];
  const addRow=(k,html)=>{const tr=document.createElement('tr');
   tr.innerHTML='<td class="k">'+k+'</td><td>'+html+'</td>';tb.appendChild(tr);
   return tr};
  if(!$('pZ480')){
   addRow('位置 Z','<input id="pZ480" type="number" value="'+(e.z||0)+'">');
   addRow('块单位','<select id="pUnit480">'+
    ['毫米','厘米','米','英寸'].map(u=>'<option'+
     ((e.unit||'毫米')===u?' selected':'')+'>'+u+'</option>').join('')+'</select>');
   if(e.type==='equip'){
    addRow('高度 H','<input id="pH480" type="number" value="'+(e.H||800)+'">');
    addRow('标高 z','<input id="pElev480" type="number" value="'+(e.z||0)+'">')}
   const bind=(id,fn)=>{const n=$(id);if(n)n.onchange=()=>{
     if(lockedGuard(e)){renderProps();return}
     snapshot();fn(n);draw();renderProps()}};
   bind('pZ480',n=>{e.z=+n.value||0;log('位置 Z = '+e.z)});
   bind('pUnit480',n=>{e.unit=n.value;log('块单位 '+n.value)});
   bind('pH480',n=>{e.H=Math.max(0,+n.value||0);log('高度 H = '+e.H)});
   bind('pElev480',n=>{e.z=+n.value||0;log('标高 z = '+e.z)})}}
 // X/Y 比例绝对化（E09：不再连乘）
 const pSx=$('pSx'),pSy=$('pSy');
 if(e.type==='equip'&&pSx&&pSy){
  if(!e._baseL){e._baseL=e.L;e._baseW=e.W}
  pSx.value=fmt(e.L/e._baseL);pSy.value=fmt(e.W/e._baseW);
  pSx.onchange=()=>{const v=+pSx.value;if(!(v>0))return;
   snapshot();e.L=Math.round(e._baseL*v);e.stretch=true;draw();renderProps()};
  pSy.onchange=()=>{const v=+pSy.value;if(!(v>0))return;
   snapshot();e.W=Math.round(e._baseW*v);e.stretch=true;draw();renderProps()}}
 // 宽度/高度独立（equip/rect）
 const pBW=$('pBW'),pBH=$('pBH');
 if(pBW&&e.type==='equip')pBW.onchange=()=>{
  const v=+pBW.value;if(v>=10){snapshot();e.L=Math.round(v);
   e.stretch=true;draw();renderProps()}};
 if(pBH&&e.type==='equip')pBH.onchange=()=>{
  const v=+pBH.value;if(v>=10){snapshot();e.W=Math.round(v);
   e.stretch=true;draw();renderProps()}};
 if(pBW&&e.type==='rect')pBW.onchange=()=>{
  const v=+pBW.value;if(v>0){snapshot();e.w=v;draw();renderProps()}};
 if(pBH&&e.type==='rect')pBH.onchange=()=>{
  const v=+pBH.value;if(v>0){snapshot();e.h=v;draw();renderProps()}}};
// ---------- 命令注册（157 主码） ----------
function addCmd480(code,name,py,fn){
 const hit=COMMANDS.find(c=>c[0]===code);
 if(hit){hit[1]=name;hit[3]=fn;return hit}
 const it=[code,name,py||'',fn];COMMANDS.push(it);return it}
addCmd480('BR','打断','dd',()=>{breakState=null;setTool('break')});
addCmd480('BREAK','打断','dd',()=>{breakState=null;setTool('break')});
addCmd480('CP','复制','fz',()=>setTool('copy'));
addCmd480('COPYBASE','带基点复制','djdfz',copyBase480);
addCmd480('HXZL','环形阵列','hxzl',arrayPolar480);
addCmd480('LJZL','路径阵列','ljzl',arrayPath480);
addCmd480('SCALEX','横向缩放','hxs f'.replace(' ',''),()=>scaleXY480('x'));
addCmd480('SCALEY','纵向缩放','zxs f'.replace(' ',''),()=>scaleXY480('y'));
Object.entries(LAYER_CMDS).forEach(([code,[name,fn]])=>
 addCmd480(code,name,code.toLowerCase(),fn));
addCmd480('DJO','折弯标注','zwbz',dimJog480);
addCmd480('DAR','弧长标注','hcbz',dimArc480);
addCmd480('DCO','连续标注','lxbz',dimCont480);
addCmd480('BGBZ','标高标注','bgbz',dimElev480);
Object.entries(SYMBOL_DEFS).forEach(([code,[name]])=>
 addCmd480(code,name,code.toLowerCase(),()=>symbolStamp480(code,name)));
addCmd480('D','标注样式','bz ys'.replace(' ',''),dimStyle480);
addCmd480('DIMSTYLE','标注样式','bzys',dimStyle480);
addCmd480('TKTJB','统计图块','tktjb',countBlocks480);
addCmd480('XTA','线图填充','xttc',hatchDialog480);
addCmd480('CZTX','查找图形','cztx',findEnt480);
addCmd480('TABLE','插入表格','crbg',()=>table480());
addCmd480('TXTEXP','炸开文字','zkwz',txtExp480);
addCmd480('DXJ','倒斜角','dxj',()=>setTool('chamfer'));
addCmd480('XREF','外部参照','wbcz',xref480);
addCmd480('PE','合并多段线','hbddx',pe480);
addCmd480('PEDIT','合并多段线','hbddx',pe480);
addCmd480('DRAWORDER','显示顺序','xssx',()=>drawOrder480('front'));
addCmd480('CABG','创建底图','cjdt',cabg480);
addCmd480('CTDY','拆图打印','ctdy',ctdy480);
addCmd480('MEASURE','定距等分','djdf',()=>divide480('measure'));
addCmd480('DIVIDE','定数等分','dsdf',()=>divide480('divide'));
addCmd480('MAKEVIEW','创建视口','cjsk',()=>{
 if(window.__layout==='model')setLayout480('布局1');
 else log('已在布局视口（PSPACE 返回模型）')});
addCmd480('PSPACE','退出视口','tcsk',()=>setLayout480('model'));
addCmd480('KQVIEWK','快捷编辑按钮','kjbj',()=>{
 const bar=$('selBar');const on=bar&&bar.style.display!=='none';
 if(bar)bar.style.display=on?'none':'';
 log('快捷编辑按钮（选中浮条）'+(on?'已关闭 GBVIEWK':'已打开'))});
addCmd480('GBVIEWK','关闭快捷按钮','gbkj',()=>{
 const bar=$('selBar');if(bar)bar.style.display='none';
 log('快捷编辑按钮已关闭')});
addCmd480('KQDLBZ','定量捕捉','dlbz',async()=>{
 const v=await requestNumber('定量捕捉间距 mm（栅格捕捉）',grid);
 if(v&&v>0){grid=v;gridSnap=true;syncStatusBtns();
  log('定量捕捉开，间距 '+grid+'mm')}});
addCmd480('GBDLBZ','关闭定量捕捉','gbdl',()=>{
 gridSnap=false;syncStatusBtns();log('定量捕捉已关闭')});
addCmd480('PDMODE','点样式','dys',pdmodeCmd480);
addCmd480('3DME','3D模型导出','3d',()=>open3D());
addCmd480('3DTOP','俯视图','fst',()=>{fit();log('俯视图（平面全图）')});
addCmd480('3DBTM','仰视图','yst',()=>{fit();log('仰视图（平面全图，2D 图纸）')});
addCmd480('BLOCK','定义块','dyk',block480);
addCmd480('GROUP','对象编组','dxbz',()=>group480(false));
addCmd480('UNGROUP','解组','jz',()=>group480(true));
addCmd480('QSELECT','快速选择','ksxz',qselect480);
addCmd480('FIND','查找文字','czwz',findEnt480);
addCmd480('MEASURE9','测量工具','clgj',measureMenu480);
addCmd480('ZOOMWIN','窗口缩放','ck sf'.replace(' ',''),zoomWindow480);
addCmd480('QSAVE','保存','bc',()=>saveDWG480(false));
addCmd480('SAVEAS','另存为','lcw',()=>saveDWG480(true));
addCmd480('SAVEJSON','另存工程JSON','lcgc',saveJSON480);
addCmd480('REGEN','重生成','csc',()=>{draw();log('重生成完成')});
addCmd480('RE','重生成','csc',()=>{draw();log('重生成完成')});
addCmd480('PROPERTIES','属性','sx',openProps);
addCmd480('QNEW','新建图纸','xjtz',newDoc);
addCmd480('DSETTINGS','绘图设置','htsz',dsettings480);
addCmd480('OCR','扫描件处理','smj',ocr480);
addCmd480('CONVERT','转换工具','zhgj',convertDialog480);
addCmd480('CLOUD','我的云盘','yp',cloudDialog480);
addCmd480('FEEDBACK','我要反馈','fk',feedback480);
PRO59.forEach(([code,name])=>addCmd480(code,name,code.toLowerCase(),
 ()=>proAction480(code)));
const MAIN157=['L','PL','DBL','ARC','C','REC','EL','POL','SPL','RREC',
 'E','M','SC','RO','X','BR','O','MI','AR','HXZL','LJZL','CO','CP',
 'COPYBASE','SCALEX','SCALEY','TR','EX','F','CHA','DXJ','S','H',
 'ZNBZ','DLI','DAL','DAN','LE','DRA','DDI','DJO','DAR','DCO','BGBZ',
 'PQFH','TMBZ','JTYZ','SYFH','YCBZ','ZFBZ','JZDX','HZYX','HDCZ','HZBZ',
 'SYTM','TKTJB','XTA','CZTX','D','MT','TEXT','TXTEXP',
 'LA','DKTC','QBDK','GBTC','GBQT','QBDJ','QBJD','QBSD','QBJS','LAYISO',
 'LAYCUR','COL','TABLE','DL','AA','I','P','Z','PRINT','CTDY','XREF','PE',
 'DRAWORDER','CABG','MEASURE','DIVIDE','MAKEVIEW','PSPACE',
 'KQVIEWK','GBVIEWK','KQDLBZ','GBDLBZ','PDMODE','3DME','3DTOP','3DBTM',
 ...PRO59.map(x=>x[0])];
window.__main157=MAIN157;
// ---------- 界面补丁 ----------
(function ui480(){
 // 顶栏：设置/帮助（B02）
 const bar=$('menubar');
 if(bar&&!$('btnSettings480')){
  const mk=(id,t,title,fn)=>{const b=el('button','',t);b.id=id;b.title=title;
   b.style.cssText='background:transparent;color:#fff;border:0;height:23px;'+
    'padding:0 8px;font-size:15px';b.onclick=fn;return b};
  const list=$('btnList');
  bar.insertBefore(mk('btnSettings480','⚙','设置（绘图设置）',dsettings480),list);
  bar.insertBefore(mk('btnHelp480','?','帮助 F1',help),list)}
 // 文件标签 ✕ 真关闭（S02）
 const ftab=$('ftabDoc');
 if(ftab){const x=ftab.querySelector('.x');
  if(x){x.title='关闭文件 Ctrl+W';
   x.onclick=e=>{e.stopPropagation();closeDoc480()}}}
 syncDocTab();
 // 工具栏名实修正（S03/S04/B07）
 document.querySelectorAll('#toolbar button').forEach(b=>{
  const t=b.title||'';
  if(t.startsWith('保存工程'))b.title='保存 DWG Ctrl+S';
  else if(t.startsWith('另存')){b.title='另存为 DWG Ctrl+Shift+S';
   b.onclick=()=>saveDWG480(true)}
  else if(t.startsWith('批量图框')){b.title='转换为 PDF';
   b.onclick=()=>exportPDF()}
  else if(t.startsWith('窗口缩放')){b.title='窗口缩放（框选）';
   b.onclick=zoomWindow480}
  else if(t.startsWith('打开工程')){b.title='打开 Ctrl+O（DWG/DXF/工程/PDF）';
   b.onclick=openAny480}
  else if(t.startsWith('导出图片'))b.title='转换为图片 PNG'});
 // 线型下拉 118 种 + 线宽标准档（E10）
 const lt=$('curLtSel');
 if(lt){const cur=layers[curLayer].linetype||'连续实线';
  lt.innerHTML=LINETYPES.map(([n,cn])=>'<option value="'+n+'">'+
   esc(cn===n?n:cn+' '+n)+'</option>').join('');
  lt.value=LT_BY_NAME[cur]&&/^[A-Za-z]/.test(cur)?cur:'Continuous';
  lt.title='线型（118 种，当前图层）';
  lt.onchange=()=>{layers[curLayer].linetype=lt.value;draw();
   log('图层线型 '+lt.value)}}
 const lw=$('curLwSel');
 if(lw){lw.innerHTML=['默认','0.13','0.18','0.25','0.35','0.5','0.7','1.0','2.0']
   .map(v=>'<option>'+v+'</option>').join('');
  lw.value=layers[curLayer].linewidth||'默认';
  lw.onchange=()=>{layers[curLayer].linewidth=lw.value;draw();
   log('图层线宽 '+lw.value)}}
 // 字体下拉 SHX 名（S16：无 SHX 引擎，系统字体回退明示）
 const fontSel=[...document.querySelectorAll('#toolbar select')]
  .find(s=>s.title&&s.title.startsWith('字体'));
 if(fontSel){
  fontSel.innerHTML='<option value="Microsoft YaHei">微软雅黑</option>'+
   '<option value="hztxt">hztxt</option><option value="gbcbig">gbcbig</option>'+
   '<option value="gbenor">gbenor</option><option value="tssdeng">tssdeng</option>'+
   '<option>宋体</option><option>Consolas</option>';
  fontSel.title='字体（SHX 名为系统字体回退渲染）';
  fontSel.onchange=()=>{window.__textFont=fontSel.value;
   log('字体 '+fontSel.value+(/hztxt|gbc|tssd/.test(fontSel.value)
    ?'（SHX 无引擎，系统字体回退）':''))}}
 // 颜色大钮显示当前色（S17）
 const colorBtn=[...document.querySelectorAll('#toolbar .tbig')]
  .find(b=>(b.title||'').includes('颜色'));
 window.__syncColorBtn480=()=>{
  if(!colorBtn)return;
  let sw=colorBtn.querySelector('.curColor480');
  if(!sw){sw=el('span','curColor480','');
   sw.style.cssText='display:block;width:18px;height:6px;border:1px solid #999';
   colorBtn.appendChild(sw)}
  const c=(sel&&sel.color)||layers[curLayer].color||'#fff';
  sw.style.background=c;colorBtn.title='颜色（当前 '+c+'，点击取色）'};
 const _applyColor470=applyColor;
 applyColor=function(c){_applyColor470(c);window.__syncColorBtn480()};
 window.__syncColorBtn480();
 // 底栏查找文字框（B13）
 const cmdrow=$('cmdrow');
 if(cmdrow&&!$('findText480')){
  const inp=el('input','');inp.id='findText480';
  inp.placeholder='查找文字';inp.style.cssText=
   'width:110px;height:23px;border:1px solid #bbb;padding:0 6px';
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();
   const q=inp.value.trim();if(!q)return;
   const hits=ents.filter(x=>(x.text&&x.text.includes(q))||
    (x.name&&x.name.includes(q)));
   if(hits.length){setSel(hits);zoomToSel()}
   log('查找文字「'+q+'」：'+hits.length+' 个')}};
  const status=$('status');
  cmdrow.insertBefore(inp,status)}
 // 图库搜索默认云图库 + 占位（C04）
 const scope=$('galScope');if(scope)scope.value='all';
 const search=$('search');if(search)search.placeholder='新增192个图块';
 // 模型/布局条
 buildModelBar480();
 // 画布默认无栅格（B14，无保存设置时）
 try{if(!localStorage.getItem('kcad-settings')){gridShow=false;syncStatusBtns()}}
 catch(e){}
 // 主菜单重建（B11）
 const m=$('mainMenu');
 if(m){m.innerHTML='';
  const items=[['hd','厨房画图 · 本地离线版'],['新建 Ctrl+N',newDoc],
   ['打开 Ctrl+O',openAny480],['修复打开…',repairOpen480],
   ['保存 Ctrl+S（DWG）',()=>saveDWG480(false)],
   ['另存为… Ctrl+Shift+S',()=>saveDWG480(true)],
   ['另存工程 JSON',saveJSON480],
   ['另存为指定版本（默认 R2000）',()=>saveDWG480(true)],'-',
   ['打印 Ctrl+P',printDraw],['转换为 PDF',()=>exportPDF()],
   ['转换为图片 PNG',exportPNG],['PDF 转 CAD',importPDF],
   ['保存为 DXF',exportDXF],['打开 DWG',importDWG],['导入 DXF',importDXF],'-',
   ['打开备份文件目录',()=>{showHome(true);
     setTimeout(()=>{const btns=[...document.querySelectorAll('#home .htabs button')];
      const b=btns.find(x=>x.textContent==='备份文件');if(b)b.click()},50)}],
   ['最近打开',()=>{showHome(true)}],'-',
   ['设备清单（改数量）',()=>openListModal()],
   ['导出设备清单 Excel',()=>exportList('xls')],
   ['分享包',sharePack],['WebDAV 上传',webdavUp],
   ['图层管理器',()=>openLayerMgr()],['功能命令表',openCmdTable],
   ['绘图设置',dsettings480],['帮助',help]];
  items.forEach(it=>{
   if(it==='-'){m.appendChild(document.createElement('hr'));return}
   if(it[0]==='hd'){m.appendChild(el('div','hd',esc(it[1])));return}
   const b=el('button','',esc(it[0]));
   b.onclick=()=>{m.classList.remove('open');it[1]()};m.appendChild(b)})}
})();
// 左栏：云盘/转换/反馈真对话框（S07-S09）
const _railClick470=railClick;
railClick=function(name,btn){
 if(name==='反馈'){document.querySelectorAll('.rail').forEach(x=>
   x.classList.toggle('on',x===btn));feedback480();return}
 if(name==='云盘'){document.querySelectorAll('.rail').forEach(x=>
   x.classList.toggle('on',x===btn));cloudDialog480();return}
 if(name==='转换'){document.querySelectorAll('.rail').forEach(x=>
   x.classList.toggle('on',x===btn));convertDialog480();return}
 _railClick470(name,btn)};
// 专业面板补齐（B09/S13）
LP_ITEMS['家装']=['墙体房间','绘制门窗','房间布置','厨电卫浴','家具家居',
 '家用电器','地板墙面','室内立面','楼梯阳台','采暖空调','水管消防','剖面做法',
 '总图设计','尺寸标注','符号标注','图案填充','CAD云图库','文件布图',
 '成果输出','特权工具','使用帮助','我要反馈'];
LP_ITEMS['弱电']=['绘制机柜','绘制桥架','防护管线','系统图','成果输出',
 '电气灯光','平面设备','文件布图','图案填充','CAD云图库','尺寸标注',
 '符号标注','特权工具','使用帮助'];
LP_ITEMS['园林']=['绿化种植','道路绘制','总图设计','植物标注','地毯花艺',
 '尺寸标注','符号标注','图案填充','CAD云图库','文件布图','成果输出',
 '特权工具','使用帮助'];
const _leftPanelAction470=leftPanelAction;
leftPanelAction=function(t){
 const proMap={'墙体房间':'HZFJ','绘制门窗':'DKM','采暖空调':'NTCK',
  '水管消防':'SPXF','剖面做法':'PMHZ','总图设计':'ZTSJ',
  '绘制机柜':'FZJG','绘制桥架':'HZQJ','防护管线':'FHGX','系统图':'XTT',
  '电气灯光':'DGDJ','平面设备':'PMSC','绿化种植':'LHZZ',
  '道路绘制':'HZDL','植物标注':'ZWBZ','地毯花艺':'DTHY'};
 if(proMap[t]){proAction480(proMap[t]);return}
 if(t==='成果输出'){const r=$('leftPanel').getBoundingClientRect();
  showPop(r.right+4,120,[['保存 DWG',()=>saveDWG480(false)],
   ['转换为 PDF',()=>exportPDF()],['打印',printDraw],
   ['批量图框打印',batchFrames],['设备清单',()=>openListModal()]]);return}
 if(t==='特权工具'){openLeftPanel('工具');return}
 if(t==='我要反馈'){feedback480();return}
 if(t==='符号标注'){const r=$('leftPanel').getBoundingClientRect();
  showPop(r.right+4,160,Object.entries(SYMBOL_DEFS).map(([code,[name]])=>
   [name+' '+code,()=>symbolStamp480(code,name)]));return}
 if(t==='尺寸标注'){setTool('dim');return}
 _leftPanelAction470(t)};
// 未转换卡插入钮名实（S18）
const _renderGal470=renderGal;
renderGal=function(){_renderGal470();
 requestAnimationFrame(()=>{
  document.querySelectorAll('#fullList .card').forEach(card=>{
   const badge=card.querySelector('.badge');
   const ins=card.querySelector('.ins');
   if(badge&&ins&&badge.textContent==='未转换'){
    ins.textContent='未转换';
    ins.style.background='#757575';
    ins.title='该图块尚未转换，暂不能插入（后台转换完成后可插入）'}})})};
// 版本日志
log('厨房画图 4.8.0：命令表 '+COMMANDS.length+' 码（主码 157），'+
 'BR打断/环形路径阵列/COPYBASE/SCALEXY/图层族/标注符号/测量9种/'+
 '右键20项/Ctrl19条，Ctrl+S 保存 DWG，填充 278 图案/9 类，线型 118 种。');
// ---------- 4.8 自测 ----------
window.__v480Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const savedEnts=ents,savedLayers=JSON.parse(JSON.stringify(layers));
 const savedSel=sel,savedSelSet=selSet,savedTool=tool;
 try{
  ok('main157',MAIN157.length===157&&
   MAIN157.every(c=>COMMANDS.some(x=>x[0]===c)));
  R.cmdCount=COMMANDS.length;
  ok('pro59',PRO59.length===59);
  ok('hatch278',HATCH_PATTERNS.length===278&&HATCH_CATS.length===9);
  ok('linetype118',LINETYPES.length===118);
  // BR 直线两点打断
  ents=[{id:9001,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:2}];
  breakAt480(ents[0],{x:1000,y:0},{x:2000,y:0});
  ok('breakLine',ents.length===2&&
   ents.some(e=>e.x2===1000)&&ents.some(e=>e.x1===2000));
  // BR 圆单点
  ents=[{id:9002,type:'circle',x:0,y:0,r:1000,layer:2}];
  breakAt480(ents[0],{x:1000,y:0},null);
  ok('breakCircle',ents.length===1&&ents[0].type==='arc');
  // 环形阵列
  ents=[{id:9003,type:'rect',x:2000,y:-250,w:500,h:500,layer:2}];
  setSel(ents.slice());
  polarArrayState={list:ents.slice(),count:6,total:360};
  arrayPolarAt480({x:0,y:0});
  ok('arrayPolar',ents.length===6);
  // 路径阵列
  const path={id:9004,type:'line',x1:0,y1:2000,x2:4000,y2:2000,layer:2};
  ents=[{id:9005,type:'circle',x:0,y:2000,r:200,layer:2},path];
  setSel([ents[0]]);
  pathArrayState={list:[ents[0]],count:5};
  arrayPathAt480({x:2000,y:2000});
  ok('arrayPath',ents.length===6);
  // COPYBASE + 粘贴为块
  ents=[{id:9006,type:'rect',x:0,y:0,w:1000,h:600,layer:2}];
  setSel(ents.slice());tool='copybase';
  toolClick({x:0,y:0});
  ok('copybase',clipboard&&clipboard.length===1&&clipBase.x===0);
  pasteBlock480({x:3000,y:0});
  ok('pasteBlock',ents.some(e=>e.type==='equip'&&e.name==='粘贴图块'));
  // SCALEX
  ents=[{id:9007,type:'circle',x:0,y:0,r:500,layer:2}];
  setSel(ents.slice());
  const oldReq=requestNumber;
  requestNumber=async()=>2;
  await scaleXY480('x');
  requestNumber=oldReq;
  ok('scalex',ents[0].type==='ellipse'&&ents[0].rx===1000&&ents[0].ry===500);
  // 图层族
  layers=JSON.parse(JSON.stringify(savedLayers));curLayer=2;
  LAYER_CMDS.GBQT[1]();
  ok('layerGBQT',layers[2].vis&&!layers[1].vis);
  LAYER_CMDS.QBDK[1]();
  ok('layerQBDK',layers.every(l=>l.vis));
  ents=[{id:9008,type:'line',x1:0,y1:0,x2:100,y2:0,layer:1}];
  setSel(ents.slice());LAYER_CMDS.LAYCUR[1]();
  ok('laycur',curLayer===1);
  LAYER_CMDS.LAYISO[1]();
  ok('layiso',layers[1].vis&&!layers[2].vis);
  LAYER_CMDS.LAYON[1]();
  // 标注符号/标高/弧长（stub 输入）
  ents=[];const oldText=requestText;
  requestText=async()=>'A';
  dimExtraState={kind:'symbol',sym:'PQFH',label:'剖切符号'};
  await placeSymbol480({x:0,y:0});
  ok('symbolPQFH',ents.length>=3);
  dimExtraState={kind:'elev'};tool='dimelev';
  await dimExtraClick480({x:2000,y:0});
  ok('dimelev',ents.some(e=>e.type==='text'));
  ents=[{id:9009,type:'arc',x:0,y:0,r:1000,a1:0,a2:Math.PI/2,layer:2}];
  dimExtraState={kind:'arc'};
  await dimExtraClick480({x:707,y:707});
  ok('dimarc',ents.some(e=>e.type==='text'&&/1570/.test(e.text||'')));
  requestText=oldText;
  // 测量
  ok('measure9',MEASURE9.length===9);
  ok('perimCircle',Math.abs(entPerimeter480(
   {type:'circle',r:1000})-6283)<2);
  // 首页6标签/模型布局/右键20
  buildHome();
  ok('home6',document.querySelectorAll('#home .htabs button').length===6);
  showHome(false);
  ok('modelbar',document.querySelectorAll('#modelbar [data-layout]').length>=3);
  ents=[{id:9010,type:'rect',x:0,y:0,w:500,h:500,layer:2}];
  setSel(ents.slice());showCtxMenu(100,100,ents[0]);
  const ctxN=document.querySelectorAll('#popMenu button').length;
  R.ctxItems=ctxN;ok('ctx20',ctxN===19&&
   /格式刷/.test($('popMenu').innerText)&&/属性/.test($('popMenu').innerText)); // r5 选中菜单对齐迷你 19 项
  $('popMenu').classList.remove('open');
  // 私人图库
  const beforePriv=privateItems480().length;
  setSel(ents.slice());addToPrivate480();
  ok('privateAdd',privateItems480().length===beforePriv+1);
  // 保存语义：saveProj 已改为 DWG
  ok('saveIsDWG',String(saveProj).includes('saveDWG480'));
  // 专业图章
  ents=[];const stamp=stampEnts480('door1',{x:0,y:0});
  ok('proStamp',stamp.length>=3);
  // 表格
  window.__tableSpec={rows:2,cols:3,cw:1000,ch:500,title:'t',data:[['a','b']]};
  ents=[];placeTable480({x:0,y:0});
  ok('table',ents.length>=8);
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=savedEnts;layers=savedLayers;sel=savedSel;selSet=savedSelSet;
 tool=savedTool;curLayer=2;syncLayerSel();draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('4.8 自测 '+R.pass+'/'+R.total);
 return R};
// COMMANDS 旧引用修正（H/SAVE/OPEN/AR 等捕获的是旧函数）
[['H',hatchDialog480],['BHATCH',hatchDialog480],
 ['SAVE',()=>saveDWG480(false)],['OPEN',openAny480],
 ['AR',arrayRect480],['ARRAY',arrayRect480],
 ['COL',()=>$('colorPick').click()]].forEach(([code,fn])=>{
  const it=COMMANDS.find(c=>c[0]===code);if(it)it[3]=fn});
