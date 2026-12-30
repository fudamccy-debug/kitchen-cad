// KitchenCAD 5.0.0 残余项层（覆盖式加载于 v490 之后）
// ①DXF GBK 编码导出（声明 ANSI_936 与字节一致）
// ②A04 矩形线宽/面积/旋转 ③A09 多段线线宽 W
// ④A11 双线连续链/转角交接自动修剪（斜接）
// ⑤A12 修剪/延伸边界栏选/窗选/交叉选 + 投影模式
// ⑥A18 坐标标注/间距链智能标注（手动逐点 + 选中设备自动链）
// 不冒充：T 形与既有墙交接、投影对圆弧边界、DWG 多段线宽度见报告。
'use strict';
const V500='5.0.0';window.__v500=V500;
// ---------- 状态 ----------
let rectOpt500={width:0,area:0,rotation:0}; // width mm(模型), area m², rotation 度
let polyWidth500=0,polyWidths500=[];        // A09 当前段宽/逐段宽
let dblChain500=null;                        // A11 {pts,groupId,closed,snapped}
let fence500=null;                           // A12 {pts:[]}
let proj500=false;                           // A12 投影模式
let dimMode500='smart';                      // A18 smart|coord|chain
let coordState500=null,chainState500=null;   // A18 {pt,ref} / {pts,refs,off,flip}
// ---------- ① DXF GBK 编码 ----------
// TextEncoder 只有 UTF-8；用 TextDecoder('gbk') 反查全部双字节组合建
// 字符->GBK 字节表（约 2.4 万对，首次约几十 ms，之后缓存）。
// GBK 无此字（如 Ø/emoji）退回 DXF 标准 \U+XXXX 转义（ASCII 字节）。
let _gbkMap500=null;
function gbkMap500(){
 if(_gbkMap500)return _gbkMap500;
 const dec=new TextDecoder('gbk'),m=new Map(),buf=new Uint8Array(2);
 for(let a=0x81;a<=0xfe;a++)for(let b=0x40;b<=0xfe;b++){
  if(b===0x7f)continue;
  buf[0]=a;buf[1]=b;
  const s=dec.decode(buf);
  if(s.length===1&&s!=='\ufffd'&&!m.has(s))m.set(s,[a,b])}
 _gbkMap500=m;return m}
function encodeGBK500(str){
 const m=gbkMap500(),out=[];
 for(let i=0;i<str.length;i++){
  const ch=str[i],code=str.charCodeAt(i);
  if(code<0x80){out.push(code);continue}
  const pair=m.get(ch);
  if(pair){out.push(pair[0],pair[1]);continue}
  const esc='\\U+'+code.toString(16).toUpperCase().padStart(4,'0');
  for(let j=0;j<esc.length;j++)out.push(esc.charCodeAt(j))}
 return new Uint8Array(out)}
function buildDXFBytes500(){return encodeGBK500(buildDXF())}
const _exportDXF490=exportDXF;
exportDXF=async function(){
 const bytes=buildDXFBytes500();
 if(await downloadBytes('厨房布局.dxf',bytes,'application/dxf'))
  log('DXF已导出（GBK 编码，'+bytes.length+' 字节，中文设备名与 ANSI_936 声明一致）')};
const _sharePack490=sharePack;
sharePack=async function(){
 const enc=new TextEncoder();
 const rows=equipList();
 const csv='\ufeff设备名称,规格型号,长度mm,宽度mm,尺寸,数量\n'+
  rows.map(r=>[r.name,r.spec,r.L,r.W,r.L+'×'+r.W,r.qty].map(csvCell).join(',')).join('\n');
 const zip=zipStore([
  {name:'厨房布局.json',data:enc.encode(projectJSON())},
  {name:'厨房布局.dxf',data:buildDXFBytes500()},
  {name:'设备清单.csv',data:enc.encode(csv)},
  {name:'说明.txt',data:enc.encode('厨房画图分享包\n厨房布局.json 用厨房画图「打开工程」\n厨房布局.dxf 用迷你画图/AutoCAD 打开（GBK 编码）\n设备清单.csv 用开单软件 Excel 导入\n')}]);
 if(await downloadBytes('厨房布局-分享包.zip',zip,'application/zip'))
  log('分享包已导出 '+zip.length+' 字节（工程+DXF(GBK)+清单），可发微信/网盘')};
// 菜单/工具栏/命令表捕获的是旧函数引用，重绑到 GBK 版
(function rebindDxf500(){
 document.querySelectorAll('button').forEach(b=>{
  const t=(b.title||'')+' '+(b.textContent||'');
  if(/导出\s*DXF/.test(t))b.onclick=()=>exportDXF();
  else if(/分享包/.test(t)&&b.id!=='menuBackup490')
   b.onclick=()=>sharePack()});
 if(typeof COMMANDS!=='undefined')COMMANDS.forEach(c=>{
  if(c[0]==='DXF'||c[0]==='DCDXF')c[3]=()=>exportDXF();
  if(c[0]==='SHARE')c[3]=()=>sharePack()})})();
// ---------- 宽度绘制（A04/A09）+ 坐标标注绘制（A18） ----------
function entWidth500(e){
 if(!e)return 0;
 if(e.widths&&e.widths.length)return Math.max(0,...e.widths);
 return e.plineWidth||0}
const _drawEnt490=drawEnt;
drawEnt=function(c,e){
 if(e.type==='dimcoord'){drawDimCoord500(c,e);return}
 const w=entWidth500(e);
 if(w>0&&(e.type==='poly'||e.type==='rect')){
  const col=e.color||layerOf(e).color;
  c.strokeStyle=col;c.fillStyle=col;c.setLineDash(dashOf(e));
  c.lineJoin='miter';c.lineCap='square';
  let pts,closed;
  if(e.type==='rect'){
   pts=[{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},{x:e.x+e.w,y:e.y+e.h},
        {x:e.x,y:e.y+e.h}];closed=true}
  else{pts=e.pts;closed=!!e.closed}
  const segPts=i=>{ // 第 i 段采样点（bulge 弧段展开）
   const a=pts[i],b=pts[(i+1)%pts.length];
   const bl=(e.bulges||[])[i]||0;
   return bl?bulgePts490(a,b,bl,16):[a,b]};
  const n=closed?pts.length:pts.length-1;
  const constW=!e.widths||e.widths.every(x=>x===(e.widths[0]||0));
  if(constW){
   c.lineWidth=Math.max(w,1.2/view.s);c.beginPath();
   for(let i=0;i<n;i++){const sp=segPts(i);
    sp.forEach((p,j)=>{if(i===0&&j===0)c.moveTo(p.x,p.y);
     else c.lineTo(p.x,p.y)})}
   if(closed)c.closePath();c.stroke()}
  else for(let i=0;i<n;i++){
   const sw=(e.widths||[])[i]||0;
   c.lineWidth=Math.max(sw,1.2/view.s);
   const sp=segPts(i);c.beginPath();
   sp.forEach((p,j)=>j?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke()}
  c.setLineDash([]);
  if(selSet.includes(e)){const b=bbox(e);c.strokeStyle='#ffffff';
   c.setLineDash([Math.max(40,7/view.s),Math.max(30,5/view.s)]);
   c.lineWidth=Math.max(5,1.2/view.s);c.strokeRect(b.x,b.y,b.w,b.h);
   c.setLineDash([]);
   if(e===sel){c.fillStyle='#2196f3';const hs=Math.max(26,4.5/view.s);
    gripsOf(e).forEach(h=>c.fillRect(h.x-hs,h.y-hs,hs*2,hs*2))}}
  return}
 _drawEnt490(c,e)};
const _bbox490=bbox;
bbox=function(e){
 if(e&&e.type==='dimcoord'){
  const x0=Math.min(e.x,e.tx||e.x),y0=Math.min(e.y,e.ty||e.y);
  return{x:x0-200,y:y0-400,
   w:Math.abs((e.tx||e.x)-e.x)+2400,h:Math.abs((e.ty||e.y)-e.y)+700}}
 const b=_bbox490(e),w=entWidth500(e);
 if(w>0&&(e.type==='poly'||e.type==='rect'))
  return{x:b.x-w/2,y:b.y-w/2,w:b.w+w,h:b.h+w};
 return b};
function dimCoordText500(e){
 return 'X='+fmtDim(e.x,e.prec)+' Y='+fmtDim(-e.y,e.prec)}
function drawDimCoord500(c,e){
 const col=e.broken?'#e53935':(e.color||layerOf(e).color);
 c.strokeStyle=col;c.fillStyle=col;c.setLineDash([]);
 c.lineWidth=Math.max(5,1.2/view.s);
 const tx=e.tx!==undefined?e.tx:e.x+900,ty=e.ty!==undefined?e.ty:e.y-600;
 const dir=tx>=e.x?1:-1;
 // 引线：标注点 -> 斜段 -> 水平肩线
 c.beginPath();c.moveTo(e.x,e.y);c.lineTo(tx,ty);
 c.lineTo(tx+dir*1500,ty);c.stroke();
 // 标注点十字
 const r=Math.max(90,7/view.s);
 c.beginPath();c.moveTo(e.x-r,e.y);c.lineTo(e.x+r,e.y);
 c.moveTo(e.x,e.y-r);c.lineTo(e.x,e.y+r);c.stroke();
 c.font=(e.tsize||220)+'px Consolas';
 c.textAlign=dir>0?'left':'right';
 c.fillText(dimCoordText500(e)+(e.broken?'（已断开）':''),
  tx+dir*60,ty-90);
 if(selSet.includes(e)){const b=bbox(e);c.strokeStyle='#fff';
  c.setLineDash([Math.max(40,7/view.s),Math.max(30,5/view.s)]);
  c.strokeRect(b.x,b.y,b.w,b.h);c.setLineDash([])}}
// ---------- A04 矩形线宽/面积/旋转 ----------
// 面积：第二角点定宽（或高），另一边由面积反算；旋转：绕第一角点
// 旋转坐标系内成形（落图为闭合多段线）；线宽：plineWidth 模型宽度。
function rectDims500(a,b){
 let dx=b.x-a.x,dy=b.y-a.y;
 const rot=(rectOpt500.rotation||0)*Math.PI/180;
 if(rot){const cs=Math.cos(-rot),sn=Math.sin(-rot);
  const lx=dx*cs-dy*sn,ly=dx*sn+dy*cs;dx=lx;dy=ly}
 let w=Math.abs(dx),h=Math.abs(dy);
 const area=(rectOpt500.area||0)*1e6; // m² -> mm²
 if(area>0){
  if(w>=h&&w>1)h=area/w;
  else if(h>1)w=area/h;
  else{w=h=Math.sqrt(area)}}
 return{w,h,sx:dx<0?-1:1,sy:dy<0?-1:1,rot}}
function rectEnt500(a,b){
 const{w,h,sx,sy,rot}=rectDims500(a,b);
 const width=rectOpt500.width||0;
 if(!rot&&rectOpt490.mode==='none'&&tool!=='rrect'){
  const e={type:'rect',x:Math.min(a.x,a.x+sx*w),
   y:Math.min(a.y,a.y+sy*h),w,h,r:0};
  if(width)e.plineWidth=width;
  if(rectOpt500.area)e.rectArea=rectOpt500.area;
  return e}
 // 局部坐标（第一角点为原点，sx/sy 定象限）下的轮廓点
 let local;
 const c=Math.max(0,Math.min(rectOpt490.v,w/2,h/2));
 if(tool==='rrect'||rectOpt490.mode==='fillet'){
  const r=tool==='rrect'?(toolParam||200):c;
  local=[];
  const corner=(cx,cy,a1)=>{for(let i=0;i<=6;i++){
   const t=a1+i/6*Math.PI/2;
   local.push({x:cx+r*Math.cos(t),y:cy+r*Math.sin(t)})}};
  corner(w-r,r,-Math.PI/2);corner(w-r,h-r,0);
  corner(r,h-r,Math.PI/2);corner(r,r,Math.PI)}
 else if(rectOpt490.mode==='chamfer')
  local=[{x:c,y:0},{x:w-c,y:0},{x:w,y:c},{x:w,y:h-c},
         {x:w-c,y:h},{x:c,y:h},{x:0,y:h-c},{x:0,y:c}];
 else local=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
 const cs=Math.cos(rot),sn=Math.sin(rot);
 const pts=local.map(p=>{
  const lx=sx*p.x,ly=sy*p.y;
  return{x:a.x+lx*cs-ly*sn,y:a.y+lx*sn+ly*cs}});
 const e={type:'poly',closed:true,pts};
 if(width)e.plineWidth=width;
 if(rot)e.rectRot=rectOpt500.rotation;
 if(rectOpt500.area)e.rectArea=rectOpt500.area;
 return e}
function rectActive500(){
 // 仅倒角/圆角时走 v490 原路（圆角落 rect.r，不回归）
 return rectOpt500.width>0||rectOpt500.area>0||
  rectOpt500.rotation!==0}
// ---------- A11 双线连续链 + 转角交接修剪 ----------
// 链上每段两条偏置线在转角处求交（斜接），交点即修剪/延伸终点；
// 锐角斜接超限改斜切（bevel，两偏置点）。两端封口=单条闭合轮廓。
function dblOffsets500(){
 const gap=toolParam!==null&&toolParam!==undefined&&toolParam>0
  ?toolParam:dblOpt490.gap;
 if(dblOpt490.just==='left')return{gap,o1:0,o2:-gap};
 if(dblOpt490.just==='right')return{gap,o1:gap,o2:0};
 return{gap,o1:gap/2,o2:-gap/2}}
function dblSideChain500(pts,off,closed){
 const n=pts.length,out=[];
 const segN=closed?n:n-1;
 const dirs=[];
 for(let i=0;i<segN;i++){
  const a=pts[i],b=pts[(i+1)%n];
  const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
  dirs.push({ux:dx/L,uy:dy/L,nx:-dy/L,ny:dx/L})}
 const offPt=(p,d)=>({x:p.x+d.nx*off,y:p.y+d.ny*off});
 for(let i=0;i<n;i++){
  const isEnd=!closed&&(i===0||i===n-1);
  if(isEnd){out.push(offPt(pts[i],dirs[i===0?0:segN-1]));continue}
  const dPrev=dirs[(i-1+segN)%segN],dNext=dirs[i%segN];
  const p1=offPt(pts[i],dPrev),p2=offPt(pts[i],dNext);
  const I=lineInt(p1,{x:p1.x+dPrev.ux,y:p1.y+dPrev.uy},
                  p2,{x:p2.x+dNext.ux,y:p2.y+dNext.uy});
  const limit=Math.abs(off)*4+Math.abs(dblOffsets500().gap)*2;
  if(I&&Math.hypot(I.x-pts[i].x,I.y-pts[i].y)<=limit)out.push(I);
  else{out.push(p1);out.push(p2)}} // 斜切
 return out}
function dblChainEnts500(pts,closed,gid){
 const{gap,o1,o2}=dblOffsets500();
 const side1=dblSideChain500(pts,o1,closed);
 const side2=dblSideChain500(pts,o2,closed);
 const meta={gap,cap:closed?'closed':dblOpt490.cap,
  just:dblOpt490.just,chain:pts.length};
 if(closed||dblOpt490.cap==='both'){
  const outline=closed
   ?[...side1,...side2.slice().reverse()]
   :[...side1,...side2.slice().reverse()];
  return[{type:'poly',closed:true,pts:outline,groupId:gid,dbl:meta}]}
 const out=[
  {type:'poly',closed:false,pts:side1,groupId:gid,dbl:meta},
  {type:'poly',closed:false,pts:side2,groupId:gid}];
 if(dblOpt490.cap==='start')
  out.push({type:'line',x1:side1[0].x,y1:side1[0].y,
   x2:side2[0].x,y2:side2[0].y,groupId:gid});
 if(dblOpt490.cap==='end')
  out.push({type:'line',
   x1:side1[side1.length-1].x,y1:side1[side1.length-1].y,
   x2:side2[side2.length-1].x,y2:side2[side2.length-1].y,
   groupId:gid});
 return out}
function dblRebuild500(){
 const st=dblChain500;if(!st||st.pts.length<2)return;
 ents=ents.filter(e=>e.groupId!==st.groupId);
 dblChainEnts500(st.pts,st.closed,st.groupId)
  .forEach(e=>addEnt(e));
 draw()}
function dblFinish500(msg){
 if(!dblChain500)return false;
 const n=dblChain500.pts.length;
 dblChain500=null;pendingPts=[];draft=null;
 banner('双线（DBL）指定起点：鼠标选点（连续链，右键完成，C 闭合）');
 log(msg||('双线连续链完成，'+n+' 个节点，转角交接已自动修剪（斜接）'));
 draw();return true}
// ---------- A12 栏选/窗选边界 + 投影模式 ----------
function addBounds500(list,remove){
 if(!trimState490||!trimState490.bounds)return 0;
 let n=0;
 list.forEach(e=>{
  if(remove){if(trimState490.bounds.delete(e.id))n++}
  else if(!trimState490.bounds.has(e.id)){
   trimState490.bounds.add(e.id);n++}});
 setSel(ents.filter(x=>trimState490.bounds.has(x.id)));
 banner(boundBanner490());renderToolPanel(tool);
 return n}
function fencePick500(pts){
 if(pts.length<2)return[];
 return ents.filter(e=>{
  const l=layerOf(e);if(!l.vis||l.frozen)return false;
  for(const s of entSegs(e))
   for(let i=1;i<pts.length;i++){
    const r=segInt(s[0],s[1],pts[i-1],pts[i]);
    if(r&&r.t>=-0.001&&r.t<=1.001&&r.u>=-0.001&&r.u<=1.001)
     return true}
  return false})}
function fenceFinish500(){
 if(!fence500)return false;
 const pts=fence500.pts;fence500=null;draft=null;
 const picked=fencePick500(pts);
 const n=addBounds500(picked,false);
 log('栏选边界：栏线穿过 '+picked.length+' 个图形，新加入边界 '+n+
  ' 条（共 '+(trimState490&&trimState490.bounds?
   trimState490.bounds.size:0)+' 条），右键确认边界');
 draw();return true}
// 投影模式：线性边界边按无限长直线求交（临时拉长 entSegs 结果，
// 圆/弧/椭圆边界不投影）。修剪/延伸本体仍走 v490 trim490/extend490。
function withProjection500(fn){
 if(!proj500||!trimState490||!trimState490.bounds)return fn();
 const bounds=trimState490.bounds;
 const orig=entSegs;
 entSegs=function(e){
  const segs=orig(e);
  if(!bounds.has(e.id)||
     !['line','poly','rect'].includes(e.type))return segs;
  return segs.map(([a,b])=>{
   const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
   const ux=dx/L*1e7,uy=dy/L*1e7;
   return[{x:a.x-ux,y:a.y-uy},{x:b.x+ux,y:b.y+uy}]})};
 try{return fn()}finally{entSegs=orig}}
// 边界阶段拖框：左→右窗选（完全包含），右→左交叉选；
// 无拖动=原点选。Shift 拖框=从边界移除。
cv.addEventListener('pointerdown',ev=>{
 if(ev.button!==0||fence500)return;
 if(!['trim','extend'].includes(tool)||!trimState490||
    trimState490.phase!=='boundary')return;
 ev.preventDefault();ev.stopPropagation();
 const r=cv.getBoundingClientRect();
 const raw=s2w(ev.clientX-r.left,ev.clientY-r.top);
 const shift=ev.shiftKey;
 const move=e2=>{
  const raw2=s2w(e2.clientX-r.left,e2.clientY-r.top);
  boxSel={x1:raw.x,y1:raw.y,x2:raw2.x,y2:raw2.y,
   count:boxPick(boxSel0(raw,raw2)).length};
  draw()};
 const boxSel0=(a,b)=>({x1:a.x,y1:a.y,x2:b.x,y2:b.y});
 const up=e2=>{
  removeEventListener('pointermove',move);
  removeEventListener('pointerup',up);
  const raw2=s2w(e2.clientX-r.left,e2.clientY-r.top);
  const box=boxSel0(raw,raw2);boxSel=null;
  const dragPx=Math.hypot(raw2.x-raw.x,raw2.y-raw.y)*view.s;
  if(dragPx<4){toolClick(snapPt(raw2),e2);draw();return}
  const picked=boxPick(box);
  const n=addBounds500(picked,shift);
  log((box.x2<box.x1?'交叉选':'窗选')+'边界：框中 '+picked.length+
   ' 个，'+(shift?'移除 ':'新加入 ')+n+' 条（共 '+
   trimState490.bounds.size+' 条），右键确认边界');
  draw()};
 addEventListener('pointermove',move);
 addEventListener('pointerup',up);
},true);
// ---------- A18 坐标标注 / 间距链 ----------
function refNear500(p){
 const tol=Math.max(60,12/view.s);let best=null,bd=tol;
 for(const e of ents){
  const l=layerOf(e);if(!l.vis||l.frozen)continue;
  const cands=[];
  if(e.type==='line')cands.push(['p1',e.x1,e.y1],['p2',e.x2,e.y2]);
  else if(e.type==='circle'||e.type==='arc')
   cands.push(['center',e.x,e.y]);
  else if(e.pts)e.pts.forEach((q,i)=>cands.push(['pt'+i,q.x,q.y]));
  else if(e.type==='equip'||e.type==='rect'){
   const b=bbox(e);
   cands.push(['bboxTL',b.x,b.y],['bboxTR',b.x+b.w,b.y],
    ['bboxBL',b.x,b.y+b.h],['bboxBR',b.x+b.w,b.y+b.h])}
  for(const[pt,x,y]of cands){
   const d=Math.hypot(p.x-x,p.y-y);
   if(d<bd){bd=d;best={id:e.id,pt,point:{x,y}}}}}
 return best}
function chainDims500(pts,refs,off,flip,withTotal){
 // 链方向取首末点主轴；每段一标注，偏移同侧；可选总长标注再外一层
 const horiz=Math.abs(pts[pts.length-1].x-pts[0].x)>=
             Math.abs(pts[pts.length-1].y-pts[0].y);
 const sgn=flip?1:-1;
 const mk=(a,b,ra,rb,offV)=>{
  const d={type:'dim',layer:curLayer,...dimProps(),
   x1:horiz?a.x:a.x,y1:a.y,x2:b.x,y2:b.y,
   ox:horiz?0:sgn*offV,oy:horiz?sgn*offV:0,
   value:horiz?Math.abs(b.x-a.x):Math.abs(b.y-a.y),kind:'lin'};
  if(ra&&rb)d.refs=[{id:ra.id,pt:ra.pt},{id:rb.id,pt:rb.pt}];
  return addEnt(d)};
 const out=[];
 for(let i=1;i<pts.length;i++)
  out.push(mk(pts[i-1],pts[i],refs[i-1],refs[i],off));
 if(withTotal&&pts.length>2)
  out.push(mk(pts[0],pts[pts.length-1],refs[0],
   refs[refs.length-1],off+700));
 return out}
function chainFromSelection500(){
 const list=selSet.filter(e=>['equip','rect','circle'].includes(e.type));
 if(list.length<2)
  return log('间距链：先选中至少 2 个设备/矩形/圆，再点「选中设备间距链」');
 const centers=list.map(e=>{const b=bbox(e);
  return{e,p:{x:b.x+b.w/2,y:b.y+b.h/2}}});
 const xs=centers.map(c=>c.p.x),ys=centers.map(c=>c.p.y);
 const horiz=(Math.max(...xs)-Math.min(...xs))>=
             (Math.max(...ys)-Math.min(...ys));
 centers.sort((a,b)=>horiz?a.p.x-b.p.x:a.p.y-b.p.y);
 snapshot();
 const dims=chainDims500(centers.map(c=>c.p),
  centers.map(()=>null),900,false,true);
 log('间距链智能标注：'+list.length+' 个对象按'+
  (horiz?'横向':'纵向')+'中心排序，'+(dims.length-1)+
  ' 段间距 + 总长 '+fmt(dims[dims.length-1].value)+' mm');
 draw();return dims}
const _updateAssocDims490=updateAssocDims;
updateAssocDims=function(changedIds){
 const n=_updateAssocDims490(changedIds);
 for(const d of ents){
  if(d.type!=='dimcoord'||!d.ref)continue;
  if(changedIds&&!changedIds.includes(d.ref.id))continue;
  const p=refPoint(d.ref);
  if(!p){d.broken=true;continue}
  d.broken=false;
  const dx=p.x-d.x,dy=p.y-d.y;
  d.x=p.x;d.y=p.y;
  if(d.tx!==undefined)d.tx+=dx;
  if(d.ty!==undefined)d.ty+=dy}
 return n};
// ---------- 工具分发 ----------
const _toolClick490=toolClick;
toolClick=function(p,ev){
 // A12 栏选收点
 if(fence500&&['trim','extend'].includes(tool)){
  fence500.pts.push({x:p.x,y:p.y});
  draft={type:'poly',closed:false,layer:curLayer,
   pts:[...fence500.pts],color:'#ffeb3b'};
  banner('栏选边界：已定 '+fence500.pts.length+
   ' 点，继续点栏线，点浮板「完成栏选」或敲 F 完成');
  draw();return}
 // A12 投影模式修剪/延伸
 if(['trim','extend'].includes(tool)&&trimState490&&
    trimState490.phase==='pick'&&proj500){
  withProjection500(()=>_toolClick490(p,ev));return}
 // A18 坐标/间距链
 if(tool==='dim'&&dimMode500==='coord'){
  if(!coordState500){
   const ref=refNear500(p);
   coordState500={pt:ref?ref.point:{x:p.x,y:p.y},ref};
   banner('坐标标注：指定文字放置位置（X='+
    fmt(coordState500.pt.x)+' Y='+fmt(-coordState500.pt.y)+'）');
   return}
  snapshot();
  const st=coordState500;coordState500=null;draft=null;
  const e=addEnt({type:'dimcoord',x:st.pt.x,y:st.pt.y,
   tx:p.x,ty:p.y,layer:curLayer,...dimProps(),
   ref:st.ref?{id:st.ref.id,pt:st.ref.pt}:null});
  log('坐标标注 '+dimCoordText500(e)+
   (st.ref?'（关联实体，移动自动更新）':''));
  banner('坐标标注：指定标注点');draw();return}
 if(tool==='dim'&&dimMode500==='chain'){
  if(!chainState500)
   chainState500={pts:[],refs:[],off:700,flip:false};
  const ref=refNear500(p);
  const pt=ref?ref.point:{x:p.x,y:p.y};
  const st=chainState500;
  if(st.pts.length){
   snapshot();
   chainDims500([st.pts[st.pts.length-1],pt],
    [st.refs[st.refs.length-1],ref],st.off,st.flip,false);
   log('间距链段 '+fmt(Math.hypot(
    pt.x-st.pts[st.pts.length-1].x,
    pt.y-st.pts[st.pts.length-1].y))+
    '（继续点下一点，右键完成）')}
  st.pts.push(pt);st.refs.push(ref);
  banner('间距链：指定下一点（已 '+st.pts.length+' 点，右键完成）');
  draw();return}
 // A04 矩形线宽/面积/旋转（及原倒角/圆角统一走 rectEnt500）
 if((tool==='rect'||tool==='rrect')&&pendingPts.length===1&&
    rectActive500()){
  const a=pendingPts[0];pendingPts=[];draft=null;snapshot();
  const e=addEnt(rectEnt500(a,p));
  const d=rectDims500(a,p);
  banner('矩形：指定第一个角点'+
   (rectOpt500.rotation?'（旋转 '+rectOpt500.rotation+'°）':'')+
   (rectOpt500.area?'（面积 '+rectOpt500.area+' m²）':'')+
   (rectOpt500.width?'（线宽 '+rectOpt500.width+'）':''));
  log('矩形完成 '+fmt(d.w)+'×'+fmt(d.h)+
   '，面积 '+fmt(d.w*d.h/1e6)+' m²'+
   (rectOpt500.rotation?'，旋转 '+rectOpt500.rotation+'°':'')+
   (rectOpt500.width?'，线宽 '+rectOpt500.width:''));
  draw();return}
 // A11 双线连续链
 if(tool==='dbl'){
  if(!dblChain500){
   dblChain500={pts:[{x:p.x,y:p.y}],closed:false,
    groupId:'dblchain'+Date.now()+'-'+
     Math.floor(Math.random()*1e6),snapped:false};
   pendingPts=[{x:p.x,y:p.y}];
   banner('双线（DBL）指定下一点（连续链，右键完成，C 闭合）');
   draw();return}
  const st=dblChain500;
  const last=st.pts[st.pts.length-1];
  if(Math.hypot(p.x-last.x,p.y-last.y)<1)return;
  if(!st.snapped){snapshot();st.snapped=true}
  st.pts.push({x:p.x,y:p.y});
  pendingPts=[...st.pts];
  dblRebuild500();
  banner('双线连续链 '+st.pts.length+
   ' 节点：指定下一点，右键完成，C 闭合（转角自动修剪）');
  return}
 // A09 多段线逐段宽记录
 if(tool==='poly'){
  if(!pendingPts.length)polyWidths500=[];
  else polyWidths500.push(polyWidth500);
  _toolClick490(p,ev);return}
 _toolClick490(p,ev)};
const _updateDraft490=updateDraft;
updateDraft=function(p){
 if(fence500){
  draft={type:'poly',closed:false,layer:curLayer,
   pts:[...fence500.pts,p],color:'#ffeb3b'};return}
 if(tool==='dim'&&dimMode500==='coord'&&coordState500){
  draft={type:'dimcoord',x:coordState500.pt.x,
   y:coordState500.pt.y,tx:p.x,ty:p.y,layer:curLayer,
   ...dimProps()};return}
 if((tool==='rect'||tool==='rrect')&&pendingPts.length===1&&
    rectActive500()){
  draft={...rectEnt500(pendingPts[0],p),layer:curLayer};return}
 if(tool==='dbl'&&dblChain500&&dblChain500.pts.length){
  const pts=[...dblChain500.pts,p];
  if(pts.length>=2){
   const list=dblChainEnts500(pts,false,'draft500');
   draft=list.length===1?{...list[0],layer:curLayer}
    :{type:'poly',closed:false,layer:curLayer,
      pts:list.flatMap(l=>l.pts),
      _segs:list.flatMap(l=>l.pts.slice(1).map((q,i)=>[l.pts[i],q]))};
   return}}
 if(tool==='poly'&&pendingPts.length&&polyWidth500>0){
  draft={type:'poly',closed:false,layer:curLayer,
   pts:[...pendingPts,p],
   widths:[...polyWidths500,polyWidth500],
   bulges:polyMode490==='arc'?[...polyBulges490,0.4142]:undefined};
  return}
 _updateDraft490(p)};
const _finishPending490=finishPending;
finishPending=function(closeIt){
 if(tool==='dbl'&&dblChain500){
  if(closeIt&&dblChain500.pts.length>2){
   dblChain500.closed=true;dblRebuild500();
   dblFinish500('双线闭合链完成，'+dblChain500.pts.length+
    ' 节点，交接已自动修剪（斜接）');return}
  dblFinish500();return}
 if(tool==='poly'&&pendingPts.length>1){
  const widths=[...polyWidths500];
  if(closeIt)widths.push(polyWidth500);
  const before=ents.length;
  _finishPending490(closeIt);
  for(let i=before;i<ents.length;i++){
   const e=ents[i];
   if(e.type==='poly'&&widths.some(w=>w>0)){
    e.widths=widths.slice(0,Math.max(1,e.pts.length-
     (e.closed?0:1)));
    if(e.widths.every(w=>w===e.widths[0])){
     e.plineWidth=e.widths[0];delete e.widths}
    log('多段线线宽 '+(e.plineWidth||e.widths.join('/')))}}
  polyWidths500=[];return}
 _finishPending490(closeIt)};
const _handleParam490=handleParamInput;
handleParamInput=function(v){
 v=String(v||'').trim();const up=v.toUpperCase();
 // A12 边界选项
 if(['trim','extend'].includes(tool)){
  if(up==='F'){
   if(fence500)return fenceFinish500(),true;
   if(trimState490&&trimState490.phase==='boundary'){
    fence500={pts:[]};
    banner('栏选边界：逐点定栏线，敲 F 或点浮板完成');
    renderToolPanel(tool);return true}}
  if(up==='P'||up==='PROJ'){
   proj500=!proj500;
   log('修剪/延伸投影模式 '+(proj500?
    '开（线性边界按无限长直线求交）':'关'));
   renderToolPanel(tool);return true}}
 // A04 矩形选项 W线宽 / AR面积(m²) / R旋转(度)
 if(tool==='rect'||tool==='rrect'){
  let m=up.match(/^W(\d*\.?\d*)$/);
  if(m){rectOpt500.width=m[1]?+m[1]:0;renderToolPanel('rect');
   log('矩形线宽 = '+rectOpt500.width+'（0=普通线）');return true}
  m=up.match(/^(?:AR|AREA)(\d*\.?\d*)$/);
  if(m){rectOpt500.area=m[1]?+m[1]:0;renderToolPanel('rect');
   log('矩形面积 = '+rectOpt500.area+' m²（0=不限，第二角点定一边）');
   return true}
  m=up.match(/^R(-?\d*\.?\d+)$/);
  if(m){rectOpt500.rotation=+m[1];renderToolPanel('rect');
   log('矩形旋转 = '+rectOpt500.rotation+'°');return true}}
 // A09 多段线线宽 W（下一段起生效）
 if(tool==='poly'){
  const m=up.match(/^W(\d*\.?\d*)$/);
  if(m){polyWidth500=m[1]?+m[1]:0;renderToolPanel('poly');
   banner('多段线线宽 = '+polyWidth500+
    '（下一段起生效，W0 恢复普通线）');
   log('多段线线宽 = '+polyWidth500);return true}}
 // A11 双线闭合
 if(tool==='dbl'&&(up==='C'||up==='CLOSE')&&dblChain500&&
    dblChain500.pts.length>2){
  dblChain500.closed=true;dblRebuild500();
  const n=dblChain500.pts.length;
  dblFinish500('双线闭合链完成，'+n+' 节点，交接已自动修剪（斜接）');
  return true}
 // A18 标注模式
 if(tool==='dim'){
  if(['COORD','ZB','ZBBZ'].includes(up)){
   dimMode500='coord';coordState500=null;renderToolPanel('dim');
   banner('坐标标注：指定标注点');return true}
  if(['CHAIN','JJ','JJBZ'].includes(up)){
   dimMode500='chain';chainState500=null;renderToolPanel('dim');
   banner('间距链：逐点指定（右键完成）');return true}
  if(['SMART','ZN'].includes(up)){
   dimMode500='smart';renderToolPanel('dim');
   banner(TOOL_BANNER.dim[0]);return true}
  if(up==='F'&&dimMode500==='chain'&&chainState500){
   chainState500.flip=!chainState500.flip;
   log('间距链偏移侧已翻转');return true}}
 return _handleParam490(v)};
// 右键完成间距链/栏选（window 捕获先于画布监听，防 v490 抢先确认边界）
addEventListener('pointerdown',ev=>{
 if(ev.target!==cv)return;
 if(ev.button!==2)return;
 if(tool==='dim'&&dimMode500==='chain'&&chainState500&&
    chainState500.pts.length){
  ev.preventDefault();ev.stopPropagation();
  suppressCtxUntil=Date.now()+800;
  const n=chainState500.pts.length;chainState500=null;
  banner('间距链：指定第一点（右键完成）');
  log('间距链完成，'+n+' 点 '+(n-1)+' 段');draw()}
 if(fence500){
  ev.preventDefault();ev.stopPropagation();
  suppressCtxUntil=Date.now()+800;
  fenceFinish500()}
},true);
const _setTool490=setTool;
setTool=function(k){
 if(k!=='dbl')dblChain500=null;
 if(!['trim','extend'].includes(k))fence500=null;
 if(k!=='dim'){coordState500=null;chainState500=null}
 _setTool490(k);
 if(k==='dbl')
  banner('双线（DBL）指定起点：鼠标选点（连续链，右键完成，C 闭合）');
 if(k==='dim'&&dimMode500==='coord')
  banner('坐标标注：指定标注点');
 if(k==='dim'&&dimMode500==='chain')
  banner('间距链：逐点指定（右键完成）')};
const _cancel490=cancelCurrent;
cancelCurrent=function(){
 if(fence500){fence500=null;draft=null;draw();
  log('栏选已取消');return true}
 if(dblChain500&&dblChain500.pts.length<2){
  dblChain500=null;pendingPts=[];draft=null;draw();return true}
 if(coordState500){coordState500=null;draft=null;draw();return true}
 if(chainState500){chainState500=null;draw();
  log('间距链已结束');return true}
 return _cancel490()};
// ---------- 浮板追加选项 ----------
const _renderToolPanel490=window.renderToolPanel;
window.renderToolPanel=function(k){
 _renderToolPanel490(k);
 const p=$('toolPanel');if(!p||!p.classList.contains('open'))return;
 const add=html=>{const d=el('div','',html);
  d.style.cssText='border-top:1px solid #eee;margin-top:6px;'+
   'padding-top:6px;line-height:2';p.appendChild(d);return d};
 if(k==='rect'||k==='rrect'){
  const d=add(
   '<label>线宽 <input id="tpRectW" type="number" value="'+
   rectOpt500.width+'" style="width:76px"> mm</label><br>'+
   '<label>面积 <input id="tpRectArea" type="number" step="0.1" value="'+
   rectOpt500.area+'" style="width:76px"> m²</label><br>'+
   '<label>旋转 <input id="tpRectRot" type="number" value="'+
   rectOpt500.rotation+'" style="width:76px"> °</label>'+
   '<div style="color:#888;line-height:1.6">命令行 W50 线宽、'+
   'AR12 面积 12m²、R30 旋转 30°；0 清除。面积时第二角点定一边，'+
   '另一边反算</div>');
  d.querySelector('#tpRectW').onchange=e=>{
   rectOpt500.width=Math.max(0,+e.target.value||0);
   log('矩形线宽 = '+rectOpt500.width)};
  d.querySelector('#tpRectArea').onchange=e=>{
   rectOpt500.area=Math.max(0,+e.target.value||0);
   log('矩形面积 = '+rectOpt500.area+' m²')};
  d.querySelector('#tpRectRot').onchange=e=>{
   rectOpt500.rotation=+e.target.value||0;
   log('矩形旋转 = '+rectOpt500.rotation+'°')};
  return}
 if(k==='poly'){
  const d=add('<label>线宽 <input id="tpPolyW" type="number" value="'+
   polyWidth500+'" style="width:76px"> mm</label>'+
   '<div style="color:#888;line-height:1.6">命令行 W50 定宽（下一段起'+
   '生效，可逐段变宽），W0 恢复普通线</div>');
  d.querySelector('#tpPolyW').onchange=e=>{
   polyWidth500=Math.max(0,+e.target.value||0);
   log('多段线线宽 = '+polyWidth500)};
  return}
 if(k==='dbl'){
  add('<div style="color:#888;line-height:1.6">连续链：逐点点击'+
   '连续转折，右键完成，C 闭合；转角交接自动修剪（斜接）</div>');
  return}
 if(k==='trim'||k==='extend'){
  const d=add(
   '<button class="full" id="tpFence500">'+
   (fence500?'完成栏选（F）':'栏选边界（F）')+'</button>'+
   '<button class="full" id="tpProj500">投影模式：'+
   (proj500?'开':'关')+'（P）</button>'+
   '<div style="color:#888;line-height:1.6">边界阶段可拖框：'+
   '左→右窗选（完全包含），右→左交叉选，Shift 拖框移除；'+
   '投影开时线性边界按无限长直线求交</div>');
  d.querySelector('#tpFence500').onclick=()=>{
   if(fence500)fenceFinish500();
   else handleParamInput('F')};
  d.querySelector('#tpProj500').onclick=()=>handleParamInput('P');
  return}
 if(k==='dim'){
  const d=add('<div style="color:#888">智能标注模式</div>'+
   modeBtns490([['smart','智能'],['coord','坐标 ZB'],
    ['chain','间距链 JJ']],dimMode500)+
   '<button class="full" id="tpChainSel500">选中设备间距链'+
   '（含总长）</button>'+
   '<div style="color:#888;line-height:1.6">坐标：点标注点再点'+
   '文字位，关联实体自动更新；间距链：逐点点选，右键完成，'+
   'F 翻偏移侧</div>');
  d.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
   dimMode500=b.dataset.mode;coordState500=null;chainState500=null;
   renderToolPanel('dim');
   banner(dimMode500==='coord'?'坐标标注：指定标注点':
    dimMode500==='chain'?'间距链：逐点指定（右键完成）':
    TOOL_BANNER.dim[0])});
  d.querySelector('#tpChainSel500').onclick=()=>chainFromSelection500();
  return}};
if(typeof addCmd480==='function'){
 addCmd480('COORD','坐标标注','zbbz',()=>{
  dimMode500='coord';setTool('dim')});
 addCmd480('ZB','坐标标注','zbbz',()=>{
  dimMode500='coord';setTool('dim')});
 addCmd480('CHAIN','间距链标注','jjbz',()=>{
  dimMode500='chain';setTool('dim')});
 addCmd480('JJ','间距链标注','jjbz',()=>{
  dimMode500='chain';setTool('dim')});
 addCmd480('DXF','导出DXF','dcdxf',()=>exportDXF());
 addCmd480('SHARE','分享包','fxb',()=>sharePack())}
log('厨房画图 5.0.0 残余项：DXF GBK 编码/矩形线宽面积旋转/'+
 '多段线线宽W/双线连续链交接修剪/修剪边界栏选窗选投影/'+
 '坐标与间距链智能标注。');
// ---------- 5.0 自测 ----------
window.__v500Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const saved={ents,layers:JSON.parse(JSON.stringify(layers)),sel,selSet,
  tool,curLayer,toolParam,view:{...view},
  rectOpt:{...rectOpt500},rect490:{...rectOpt490},
  dblOpt:{...dblOpt490},polyWidth:polyWidth500,
  dimMode:dimMode500,proj:proj500};
 const hasBytes=(u8,arr)=>{for(let i=0;i+arr.length<=u8.length;i++){
  let m=true;for(let j=0;j<arr.length;j++)
   if(u8[i+j]!==arr[j]){m=false;break}
  if(m)return true}return false};
 try{
  curLayer=0;
  // ① DXF GBK
  const gbk=encodeGBK500('双眼炒灶');
  ok('GBKbytes',[...gbk].join(',')==='203,171,209,219,179,180,212,238');
  ok('GBKroundtrip',new TextDecoder('gbk').decode(gbk)==='双眼炒灶');
  ok('GBKfallbackU',new TextDecoder('latin1')
   .decode(encodeGBK500('Ø500'))==='\\U+00D8500');
  ents=[{id:9501,type:'equip',name:'双眼炒灶',spec:'',L:1800,W:1000,
   H:800,x:300,y:300,rot:0,layer:0},
   {id:9502,type:'text',x:0,y:2000,text:'商用厨房',size:300,layer:0}];
  const dxfBytes=buildDXFBytes500();
  const dxfHead=new TextDecoder('latin1').decode(dxfBytes.slice(0,600));
  ok('GBKdxfDecl',dxfHead.includes('ANSI_936'));
  ok('GBKdxfName',hasBytes(dxfBytes,[203,171,209,219,179,180,212,238]));
  ok('GBKdxfNoUtf8',!hasBytes(dxfBytes,[0xe5,0x8f,0x8c])); // 双 的 UTF-8
  ok('GBKdxfDecode',new TextDecoder('gbk').decode(dxfBytes)
   .includes('双眼炒灶 1800x1000'));
  // ② A04 线宽/面积/旋转
  rectOpt490={mode:'none',v:300};
  rectOpt500={width:0,area:0,rotation:0};
  ents=[];setTool('rect');
  ok('A04paramW',handleParamInput('W50')&&rectOpt500.width===50);
  ok('A04panel',!!$('tpRectW')&&!!$('tpRectArea')&&!!$('tpRectRot'));
  toolClick({x:0,y:0});toolClick({x:2000,y:1000});
  ok('A04width',ents.length===1&&ents[0].plineWidth===50);
  ok('A04widthDxf',buildDXF().includes('\n43\n50\n'));
  ok('A04widthBbox',Math.abs(bbox(ents[0]).w-2050)<0.01);
  rectOpt500={width:0,area:0,rotation:0};ents=[];setTool('rect');
  ok('A04paramArea',handleParamInput('AR12')&&rectOpt500.area===12);
  toolClick({x:0,y:0});toolClick({x:3000,y:100});
  ok('A04area',ents[0].w===3000&&Math.abs(ents[0].h-4000)<0.01&&
   Math.abs(ents[0].w*ents[0].h/1e6-12)<1e-9);
  rectOpt500={width:0,area:0,rotation:0};ents=[];setTool('rect');
  ok('A04paramRot',handleParamInput('R30')&&rectOpt500.rotation===30);
  const cs=Math.cos(Math.PI/6),sn=Math.sin(Math.PI/6);
  const bPt={x:2000*cs-1000*sn,y:2000*sn+1000*cs};
  toolClick({x:0,y:0});toolClick(bPt);
  const rp=ents[0];
  ok('A04rotation',rp.type==='poly'&&rp.closed&&rp.rectRot===30&&
   Math.hypot(rp.pts[2].x-bPt.x,rp.pts[2].y-bPt.y)<0.01&&
   Math.abs(Math.hypot(rp.pts[1].x,rp.pts[1].y)-2000)<0.01);
  rectOpt500={width:0,area:0,rotation:0};
  // ③ A09 多段线线宽 W
  ents=[];polyMode490='line';setTool('poly');
  ok('A09paramW',handleParamInput('W50')&&polyWidth500===50);
  ok('A09panel',!!$('tpPolyW'));
  toolClick({x:0,y:0});toolClick({x:2000,y:0});
  toolClick({x:2000,y:1000});finishPending(false);
  ok('A09width',ents.length===1&&ents[0].plineWidth===50);
  ok('A09widthDxf',buildDXF().includes('\n43\n50\n'));
  ents=[];setTool('poly');handleParamInput('W20');
  toolClick({x:0,y:0});toolClick({x:2000,y:0});
  handleParamInput('W80');toolClick({x:2000,y:1000});
  finishPending(false);
  ok('A09widthVar',!!ents[0].widths&&
   ents[0].widths.join(',')==='20,80');
  const dxfW=buildDXF();
  ok('A09widthVarDxf',dxfW.includes('\n40\n20\n41\n80\n'));
  polyWidth500=0;
  // DXF 导入宽度回读
  ents=[];
  parseDXF2('0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n8\n0\n90\n3\n70\n0\n'+
   '43\n50\n10\n0\n20\n0\n10\n2000\n20\n0\n10\n2000\n20\n-1000\n'+
   '0\nENDSEC\n0\nEOF\n');
  ok('A09widthImport',ents.length===1&&ents[0].plineWidth===50);
  // ④ A11 双线连续链/交接修剪
  dblOpt490={gap:240,cap:'both',just:'center'};toolParam=null;
  ents=[];setTool('dbl');
  toolClick({x:0,y:0});toolClick({x:3000,y:0});
  ok('A11singleLegacy',ents.length===1&&ents[0].type==='poly'&&
   ents[0].closed);
  toolClick({x:3000,y:3000});finishPending(false);
  const outline=ents[0];
  const nearPt=(pts,x,y)=>pts.some(p=>
   Math.hypot(p.x-x,p.y-y)<0.01);
  ok('A11chain',ents.length===1&&outline.closed&&
   outline.dbl.chain===3);
  ok('A11junctionTrim',nearPt(outline.pts,2880,120)&&
   nearPt(outline.pts,3120,-120));
  dblOpt490={gap:240,cap:'none',just:'center'};
  ents=[];setTool('dbl');
  toolClick({x:0,y:0});toolClick({x:3000,y:0});
  toolClick({x:3000,y:3000});finishPending(false);
  ok('A11chainOpen',ents.length===2&&
   ents.every(e=>e.type==='poly'&&e.pts.length===3)&&
   nearPt(ents[0].pts,2880,120));
  dblOpt490={gap:240,cap:'both',just:'center'};
  ents=[];setTool('dbl');
  toolClick({x:0,y:0});toolClick({x:3000,y:0});
  toolClick({x:3000,y:3000});toolClick({x:0,y:3000});
  ok('A11chainClose',handleParamInput('C')&&ents.length===1&&
   ents[0].closed&&ents[0].dbl.cap==='closed');
  // ⑤ A12 栏选/窗选/交叉选/投影
  ents=[{id:9511,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0},
        {id:9512,type:'line',x1:0,y1:2000,x2:3000,y2:2000,layer:0},
        {id:9513,type:'line',x1:5000,y1:0,x2:8000,y2:0,layer:0}];
  setTool('trim');
  ok('A12fenceStart',handleParamInput('F')&&!!fence500);
  toolClick({x:1000,y:-500});toolClick({x:1000,y:2500});
  fenceFinish500();
  ok('A12fence',trimState490.bounds.has(9511)&&
   trimState490.bounds.has(9512)&&!trimState490.bounds.has(9513));
  // 拖框窗选/交叉选（真指针事件）
  ents=[{id:9521,type:'line',x1:0,y1:0,x2:1000,y2:0,layer:0},
        {id:9522,type:'line',x1:2000,y1:0,x2:6000,y2:0,layer:0}];
  view={x:0,y:0,s:0.1};setTool('trim');
  const rect=cv.getBoundingClientRect();
  const dragBox=(x1,y1,x2,y2)=>{
   const ev=(type,x,y)=>new PointerEvent(type,{bubbles:true,
    button:0,clientX:rect.left+x*0.1,clientY:rect.top+y*0.1});
   cv.dispatchEvent(ev('pointerdown',x1,y1));
   dispatchEvent(ev('pointermove',x2,y2));
   dispatchEvent(ev('pointerup',x2,y2))};
  dragBox(-500,-500,1500,500); // 左→右窗选: 只含 9521
  ok('A12window',trimState490.bounds.has(9521)&&
   !trimState490.bounds.has(9522));
  dragBox(3000,500,-500,-500); // 右→左交叉选: 9522 部分相交也入
  ok('A12crossing',trimState490.bounds.has(9522));
  // 投影: 短边界段无限延伸求交
  ents=[{id:9531,type:'line',x1:0,y1:500,x2:3000,y2:500,layer:0},
        {id:9532,type:'line',x1:1000,y1:-100,x2:1000,y2:100,layer:0}];
  proj500=false;setTool('trim');
  toolClick({x:1000,y:0});confirmBounds490();
  toolClick({x:2500,y:500});
  ok('A12noProjNoTrim',ents.some(e=>e.id===9531&&e.x2===3000));
  ok('A12projParam',handleParamInput('P')&&proj500===true);
  toolClick({x:2500,y:500});
  ok('A12projTrim',ents.some(e=>e.type==='line'&&e.y1===500&&
   e.x1===0&&Math.abs(e.x2-1000)<0.01)&&
   !ents.some(e=>e.type==='line'&&e.y1===500&&e.x2>1000));
  // 投影延伸
  ents=[{id:9541,type:'line',x1:0,y1:500,x2:500,y2:500,layer:0},
        {id:9542,type:'line',x1:2000,y1:-100,x2:2000,y2:100,layer:0}];
  setTool('extend');toolClick({x:2000,y:0});confirmBounds490();
  toolClick({x:480,y:500});
  ok('A12projExtend',Math.abs(ents[0].x2-2000)<0.01);
  proj500=false;trimState490=null;
  // ⑥ A18 坐标/间距链
  ents=[{id:9551,type:'line',x1:1000,y1:2000,x2:4000,y2:2000,layer:0}];
  dimMode500='smart';setTool('dim');
  ok('A18panel',typeof chainFromSelection500==='function'&&!$('tpChainSel500'));
  ok('A18paramCoord',handleParamInput('ZB')&&dimMode500==='coord');
  toolClick({x:1000,y:2000});toolClick({x:500,y:1200});
  const dc=ents.find(e=>e.type==='dimcoord');
  ok('A18coord',!!dc&&dc.x===1000&&dc.y===2000&&
   dimCoordText500(dc).startsWith('X=1000'));
  ok('A18coordDxf',buildDXF().includes('X=1000'));
  ents[0].x1=1500;updateAssocDims([9551]);
  ok('A18coordAssoc',dc.x===1500&&dc.tx===1000);
  ents=[];setTool('dim');
  ok('A18paramChain',handleParamInput('JJ')&&dimMode500==='chain');
  toolClick({x:0,y:0});toolClick({x:1000,y:0});
  toolClick({x:2500,y:0});
  const chainDims=ents.filter(e=>e.type==='dim');
  ok('A18chain',chainDims.length===2&&
   chainDims[0].value===1000&&chainDims[1].value===1500&&
   chainDims[0].oy===chainDims[1].oy);
  chainState500=null;
  ents=[0,1800,3600].map((x,i)=>({id:9560+i,type:'equip',
   name:'设备'+i,spec:'',L:1800,W:800,x,y:0,rot:0,layer:0}));
  setSel([...ents]);setTool('dim');
  const selDims=chainFromSelection500();
  ok('A18chainSel',!!selDims&&selDims.length===3&&
   selDims[0].value===1800&&selDims[1].value===1800&&
   selDims[2].value===3600);
  ok('A18commands',COMMANDS.some(c=>c[0]==='ZB')&&
   COMMANDS.some(c=>c[0]==='JJ'));
  dimMode500='smart';
  // ⑦ PDF 矢量导入真值（1:20 房间3000x2000；样本见 samples/pdf-*.pdf）
  const pdfSaved={undoStack,redoStack,lastSnap:_lastSnap,
   pdfDims:window.__pdfDims};
  const mkPdf=contents=>{
   const pageIds=contents.map((_,i)=>4+i*2);
   const objs=['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+
     '] /Count '+contents.length+' >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
   contents.forEach((c,i)=>{
    objs.push('<< /Type /Page /Parent 2 0 R '+
     '/MediaBox [0 0 841.89 595.28] /Contents '+(pageIds[i]+1)+' 0 R >>');
    objs.push('<< /Length '+c.length+' >>\nstream\n'+c+'endstream')});
   let out='%PDF-1.4\n';const offs=[];
   objs.forEach((b,i)=>{offs.push(out.length);
    out+=(i+1)+' 0 obj\n'+b+'\nendobj\n'});
   const xref=out.length;
   out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n'+
    offs.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+
    'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+
    xref+'\n%%EOF\n';
   return new TextEncoder().encode(out).buffer};
  const roomPdf='120 180 425.197 283.465 re S\n'+
   '120 140 m 545.197 140 l S\n'+
   'BT /F1 12 Tf 1 0 0 1 314 146 Tm (3000) Tj ET\n'+
   '80 180 m 80 463.465 l S\n'+
   'BT /F1 12 Tf 0 1 -1 0 72 303 Tm (2000) Tj ET\n'+
   'BT /F1 14 Tf 1 0 0 1 120 90 Tm (KITCHEN 1:20) Tj ET\n';
  const page2Pdf='120 180 340.157 226.772 re S\n'+
   '120 140 m 460.157 140 l S\n'+
   'BT /F1 12 Tf 1 0 0 1 272 146 Tm (2400) Tj ET\n'+
   '80 180 m 80 406.772 l S\n'+
   'BT /F1 12 Tf 0 1 -1 0 72 275 Tm (1600) Tj ET\n';
  const runPdf=async(contents,name)=>{
   ents=[];sel=null;selSet=[];window.__pdfDims=null;
   const n=await importPDFBuffer(mkPdf(contents),name);
   if(typeof closeModal==='function')closeModal();
   const lines=ents.filter(e=>e.type==='line');
   let maxH=0,x0=1e18,x1=-1e18;
   lines.forEach(e=>{if(Math.abs(e.y2-e.y1)<1)
     maxH=Math.max(maxH,Math.abs(e.x2-e.x1));
    x0=Math.min(x0,e.x1,e.x2);x1=Math.max(x1,e.x1,e.x2)});
   return{n,lines:lines.length,maxH,bboxW:x1-x0,
    dims:ents.filter(e=>e.type==='dim').map(e=>e.value),
    texts:ents.filter(e=>e.type==='text').map(e=>e.text),
    info:window.__pdfDims}};
  const pPlain=await runPdf([roomPdf],'selftest-plain.pdf');
  R.pdfPlain=pPlain;
  ok('pdfPlainK',Math.abs(pPlain.info.k-20)<0.01&&
   Math.abs(pPlain.maxH-3000)<1&&pPlain.dims.join()=='3000,2000');
  const pCm=await runPdf(['q 1 0 0 1 40 30 cm 0.5 0 0 0.5 0 0 cm\n'+
   roomPdf+'Q\n'],'selftest-cm.pdf');
  R.pdfCm=pCm;
  ok('pdfCmNested',Math.abs(pCm.info.k-40)<0.01&&
   Math.abs(pCm.maxH-3000)<1&&pCm.dims.length===2);
  const pClip=await runPdf(['q 0 0 841.89 595.28 re W n\n'+
   '100 100 m 700 100 l 700 500 l h W n\n'+roomPdf+'Q\n'],
   'selftest-clip.pdf');
  R.pdfClip=pClip;
  ok('pdfClipDiscarded',pClip.lines===pPlain.lines&&
   Math.abs(pClip.maxH-3000)<1);
  const pHex=await runPdf([roomPdf.replace('(3000) Tj','<33303030> Tj')
   .replace('(2000) Tj','<32303030> Tj')],'selftest-hex.pdf');
  R.pdfHex=pHex;
  ok('pdfHexText',pHex.texts.includes('3000')&&
   Math.abs(pHex.info.k-20)<0.01&&pHex.dims.length===2);
  const pFmt=await runPdf([roomPdf.replace('(3000) Tj','(3,000) Tj')
   .replace('(2000) Tj','(2000mm) Tj')],'selftest-fmt.pdf');
  R.pdfFmt=pFmt;
  ok('pdfDimFormat',pFmt.dims.join()=='3000,2000'&&
   Math.abs(pFmt.info.k-20)<0.01);
  const p2=await runPdf([roomPdf,page2Pdf],'selftest-2pages.pdf');
  R.pdf2Pages=p2;
  ok('pdf2PagesOffset',p2.info.pages===2&&
   p2.dims.join()=='3000,2000,2400,1600'&&p2.bboxW>9000&&
   p2.info.dims.every(d=>!d.outlier));
  undoStack=pdfSaved.undoStack;redoStack=pdfSaved.redoStack;
  _lastSnap=pdfSaved.lastSnap;window.__pdfDims=pdfSaved.pdfDims;
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=saved.ents;layers=saved.layers;sel=saved.sel;selSet=saved.selSet;
 curLayer=saved.curLayer;toolParam=saved.toolParam;view=saved.view;
 rectOpt500=saved.rectOpt;rectOpt490=saved.rect490;
 dblOpt490=saved.dblOpt;polyWidth500=saved.polyWidth;
 dimMode500=saved.dimMode;proj500=saved.proj;
 pendingPts=[];draft=null;dblChain500=null;fence500=null;
 coordState500=null;chainState500=null;trimState490=null;
 setTool(saved.tool||'select');syncLayerSel();draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('5.0 自测 '+R.pass+'/'+R.total);
 return R};

// ---------- taskC 修复：COMMANDS 旧函数引用重绑 ----------
// index.html 命令表捕获的是定义时函数；v470 差量撤销/v480+ 多处重定义后
// UNDO/REDO 等仍指向旧版（UNDO 旧版 JSON.parse 补丁对象直接抛错，
// 2026-12-29 taskC 实测）。统一重绑到当前全局函数。
(function rebindCmdsTaskC(){
 if(typeof COMMANDS==='undefined')return;
 const map={UNDO:()=>undo(),REDO:()=>redo(),
  E:()=>deleteSel(),ERASE:()=>deleteSel(),
  LIST:()=>openListModal(),NEW:()=>newDoc(),
  DWG:()=>exportDWG(),DXF:()=>exportDXF(),PNG:()=>exportPNG(),
  SHARE:()=>sharePack(),PRINT:()=>printDraw(),PLOT:()=>printDraw()};
 Object.entries(map).forEach(([code,fn])=>{
  const it=COMMANDS.find(c=>c[0]===code);if(it)it[3]=fn});
})();
