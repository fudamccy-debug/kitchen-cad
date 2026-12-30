// ---- v4.5 绘图引擎深度对齐：极轴/追踪/真捕捉/动态输入/命令参数/3D预留 ----
// 规范来源：AutoCAD 引擎通式（极轴默认开、F3/F8/F10/F11/F12、正交极轴互斥、
// <角锁角、动态输入 Tab 切字段、捕捉覆盖词）+ SketchUp 推断/推拉/组件 + 酷家乐一键3D。
(function(){
"use strict";
const SET_KEY='kcad-engine-450';
let trackPt=null;            // 捕捉追踪获取点
let angleLock=null;          // <45 锁角（弧度，屏幕系）
let circleDia=false;         // 圆 D 直径模式
window.__shiftOrtho=false;
window.__alignInfo=null;

// ---------- 设置持久化 ----------
function saveSettings(){
 try{localStorage.setItem(SET_KEY,JSON.stringify({snap,ortho,polar,tracking,dynInput,
  gridShow,gridSnap,grid,polarInc,lwShow,osnapModes,lineMode:window.__lineMode}))}catch(e){}}
function loadSettings(){
 try{const d=JSON.parse(localStorage.getItem(SET_KEY)||'null');if(!d)return;
  if(typeof d.snap==='boolean')snap=d.snap;
  if(typeof d.ortho==='boolean')ortho=d.ortho;
  if(typeof d.polar==='boolean')polar=d.polar;
  if(typeof d.tracking==='boolean')tracking=d.tracking;
  if(typeof d.dynInput==='boolean')dynInput=d.dynInput;
  if(typeof d.gridShow==='boolean')gridShow=d.gridShow;
  if(typeof d.gridSnap==='boolean')gridSnap=d.gridSnap;
  if(d.grid>0)grid=d.grid;
  if(d.polarInc>0)polarInc=d.polarInc;
  if(typeof d.lwShow==='boolean')lwShow=d.lwShow;
  if(d.osnapModes)osnapModes=Object.assign(osnapModes,d.osnapModes);
  if(d.lineMode)window.__lineMode=d.lineMode;
 }catch(e){}}
loadSettings();
if(ortho&&polar)polar=false; // 正交/极轴互斥（AutoCAD 通式）

// ---------- 状态栏：线宽开关 + 同步持久化 ----------
const _sync=syncStatusBtns;
syncStatusBtns=function(){_sync();
 const b=$('stLwBtn');if(b)b.classList.toggle('on',!!lwShow);
 const pb=$('stPolarBtn');if(pb)pb.title='极轴追踪 F10（增量 '+polarInc+'°，右键设置）';
 saveSettings()};
const _lwOf=lwOf;
lwOf=function(e){return lwShow?_lwOf(e):Math.max(5,1.2/view.s)};
$('stLwBtn').onclick=()=>{lwShow=!lwShow;syncStatusBtns();draw();
 log('线宽显示 '+(lwShow?'开（按线宽）':'关（一律细线）'))};
// 正交/极轴互斥：包装原按钮与 F8/F10（原处理已注册，用捕获阶段纠正）
function enforceMutex(changed){
 if(changed==='ortho'&&ortho&&polar){polar=false;syncStatusBtns();log('极轴已关（与正交互斥）')}
 if(changed==='polar'&&polar&&ortho){ortho=false;syncStatusBtns();log('正交已关（与极轴互斥）')}}
$('stOrthoBtn').addEventListener('click',()=>enforceMutex('ortho'));
$('stPolarBtn').addEventListener('click',()=>enforceMutex('polar'));
addEventListener('keydown',e=>{
 if(e.key==='F8')setTimeout(()=>enforceMutex('ortho'),0);
 if(e.key==='F10')setTimeout(()=>enforceMutex('polar'),0);
 if(e.key==='Shift'&&!window.__shiftOrtho){window.__shiftOrtho=true;refreshCursor()}
},true);
addEventListener('keyup',e=>{
 if(e.key==='Shift'){window.__shiftOrtho=false;refreshCursor()}},true);
function refreshCursor(){
 if(!pendingPts.length&&!xform)return;
 mouseW=snapPt(mouseRaw);updateDraft(mouseW);draw();updateDyn()}

// ---------- 捕捉：真切点/最近点/种类开关/优先级/附近交点 ----------
const SNAP_PRI={endpoint:0,intersection:1,center:2,midpoint:3,quadrant:4,
 perpendicular:5,tangent:6,nearest:7};
snapCandidates=function(p){
 const out=[],tol=14/view.s;
 const nearEnts=ents.filter(e=>{const l=layerOf(e);
  if(!l.vis||l.frozen)return false;
  const b=bbox(e);
  return p.x>b.x-tol-2000&&p.x<b.x+b.w+tol+2000&&p.y>b.y-tol-2000&&p.y<b.y+b.h+tol+2000});
 for(const e of nearEnts){
  const segs=entSegs(e);
  for(const[a,b]of segs){
   if(osnapModes.endpoint)out.push({x:a.x,y:a.y,kind:'endpoint'},{x:b.x,y:b.y,kind:'endpoint'});
   if(osnapModes.midpoint)out.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,kind:'midpoint'});
   if(osnapModes.nearest){const r=distSeg(p,a,b);
    if(r.t>0.02&&r.t<0.98)out.push({x:r.q.x,y:r.q.y,kind:'nearest'})}
   if(pendingPts.length&&osnapModes.perpendicular){
    const p0=pendingPts[pendingPts.length-1];
    const dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy;
    if(L2){const t=((p0.x-a.x)*dx+(p0.y-a.y)*dy)/L2;
     if(t>=0&&t<=1)out.push({x:a.x+t*dx,y:a.y+t*dy,kind:'perpendicular'})}}}
  if(e.type==='circle'||e.type==='arc'||e.type==='ellipse'){
   const rx=e.rx||e.r,ry=e.ry||e.r;
   if(osnapModes.center)out.push({x:e.x,y:e.y,kind:'center'});
   if(osnapModes.quadrant)out.push({x:e.x+rx,y:e.y,kind:'quadrant'},
    {x:e.x-rx,y:e.y,kind:'quadrant'},{x:e.x,y:e.y+ry,kind:'quadrant'},
    {x:e.x,y:e.y-ry,kind:'quadrant'});
   if(pendingPts.length&&osnapModes.tangent&&e.type!=='ellipse'){
    // 真切点：外点 p0 到圆的两条切线切点
    const p0=pendingPts[pendingPts.length-1];
    const dx=p0.x-e.x,dy=p0.y-e.y,d=Math.hypot(dx,dy);
    if(d>e.r){const a=Math.atan2(dy,dx),b=Math.acos(e.r/d);
     [a+b,a-b].forEach(t=>out.push(
      {x:e.x+e.r*Math.cos(t),y:e.y+e.r*Math.sin(t),kind:'tangent'}))}}}
  if(e.type==='point'&&osnapModes.endpoint)out.push({x:e.x,y:e.y,kind:'endpoint'});
  if(e.type==='text'&&osnapModes.endpoint)out.push({x:e.x,y:e.y,kind:'endpoint'})}
 if(osnapModes.intersection){
  for(let i=0;i<nearEnts.length;i++)for(let j=i+1;j<nearEnts.length;j++)
   for(const s1 of entSegs(nearEnts[i]))for(const s2 of entSegs(nearEnts[j])){
    const r=segInt(s1[0],s1[1],s2[0],s2[1]);
    if(r&&r.t>=-0.001&&r.t<=1.001&&r.u>=-0.001&&r.u<=1.001&&
       Math.hypot(r.x-p.x,r.y-p.y)<tol*2)
     out.push({x:r.x,y:r.y,kind:'intersection'})}}
 return out};

// ---------- snapPt：捕捉 > 追踪 > 正交/极轴/锁角 > 栅捕 ----------
snapPt=function(raw){
 let p={x:raw.x,y:raw.y};snapInfo=null;window.__alignInfo=null;
 const base=pendingPts.length?pendingPts[pendingPts.length-1]
   :(xform?xform.base:null);
 const tol=14/view.s;
 // 1) 对象捕捉（优先级加权：距离 + 种类权重）
 if(snap){
  let best=null,bs=1e18;
  for(const q of snapCandidates(p)){
   const d=Math.hypot(q.x-p.x,q.y-p.y);
   if(d>tol)continue;
   const score=d+SNAP_PRI[q.kind]*tol*0.18;
   if(score<bs){bs=score;best=q}}
  if(best){snapInfo=best;
   if(tracking&&best.kind!=='nearest')trackPt={x:best.x,y:best.y};
   return{x:best.x,y:best.y}}}
 // 2) 捕捉追踪：与获取点水平/垂直对齐
 if(tracking&&trackPt&&(pendingPts.length||xform||placing)){
  const dx=Math.abs(p.x-trackPt.x),dy=Math.abs(p.y-trackPt.y);
  if(dx<tol||dy<tol){
   if(dx<=dy){p={x:trackPt.x,y:p.y};
    window.__alignInfo={x1:trackPt.x,y1:trackPt.y,x2:p.x,y2:p.y,label:'追踪'}}
   else{p={x:p.x,y:trackPt.y};
    window.__alignInfo={x1:trackPt.x,y1:trackPt.y,x2:p.x,y2:p.y,label:'追踪'}}
   return p}}
 // Shift 拖矩形锁正方形（等边，象限随鼠标）
 if(base&&(tool==='rect'||tool==='rrect')&&window.__shiftOrtho){
  const dx=p.x-base.x,dy=p.y-base.y,m=Math.max(Math.abs(dx),Math.abs(dy));
  return{x:base.x+(dx<0?-m:m),y:base.y+(dy<0?-m:m)}}
 // 矩形对角点不是方向点：极轴/正交/锁角会把 8000x5000 旋成 8170x4717（5.1 实锤），跳过角度类吸附，对象捕捉仍生效
 if(base&&tool!=='rect'&&tool!=='rrect'){
  const dx=p.x-base.x,dy=p.y-base.y,len=Math.hypot(dx,dy);
  // 3) 锁角 <45
  if(angleLock!==null&&len>0){
   p={x:base.x+len*Math.cos(angleLock),y:base.y+len*Math.sin(angleLock)};
   window.__alignInfo={x1:base.x,y1:base.y,x2:p.x,y2:p.y,
    label:fmt(-angleLock*180/Math.PI)+'° 锁角'};
   return p}
  // 4) 正交（F8 或 Shift 临时）/ 垂直线工具
  if(ortho||window.__shiftOrtho||tool==='vline'){
   if(tool==='vline')p={x:base.x,y:p.y};
   else if(Math.abs(dx)>=Math.abs(dy))p={x:p.x,y:base.y};
   else p={x:base.x,y:p.y};
   window.__alignInfo={x1:base.x,y1:base.y,x2:p.x,y2:p.y,
    label:(p.y===base.y?'0°':'90°')};
   return p}
  // 5) 极轴：增量角吸附（水平/垂直容差更大，手感最强）
  if(polar&&len>tol*0.4){
   const ang=Math.atan2(dy,dx),step=polarInc*Math.PI/180;
   const snapped=Math.round(ang/step)*step;
   const deg=((snapped*180/Math.PI)%360+360)%360;
   const isHV=Math.abs(deg%90)<0.01;
   const tolAng=(isHV?5:3.5)*Math.PI/180;
   if(Math.abs(ang-snapped)<tolAng){
    const cs=Math.abs(Math.cos(snapped))<1e-9?0:Math.cos(snapped),sn=Math.abs(Math.sin(snapped))<1e-9?0:Math.sin(snapped);
    p={x:base.x+len*cs,y:base.y+len*sn};
    const disp=(((-snapped*180/Math.PI)%360)+360)%360;
    window.__alignInfo={x1:base.x,y1:base.y,x2:p.x,y2:p.y,
     label:fmt(disp>180?disp-360:disp)+'°'};
    return p}}}
 if(gridSnap)return{x:Math.round(p.x/grid)*grid,y:Math.round(p.y/grid)*grid};
 return p};

// ---------- 参数语法：3000<45 / @3000<45 / <45 / #x,y / 矩形长x宽 / C / U / D / 捕捉覆盖 ----------
const _param=handleParamInput;
let snapOverride=null;
function normFull450(v){return String(v||'')
 .replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0))
 .replace(/[＜《]/g,'<').replace(/[ｘＸ×]/g,'x').replace(/＊/g,'*')
 .replace(/[，、]/g,',').replace(/．/g,'.').replace(/－/g,'-')
 .replace(/＠/g,'@').replace(/＃/g,'#')}
window.normFull450=normFull450;
handleParamInput=function(v){
 v=normFull450(v).trim();if(!v)return false;
 const up=v.toUpperCase();
 // 捕捉覆盖词（AutoCAD：END/MID/CEN/INT/PER/TAN/NEA/NON）
 const OVR={END:'endpoint',MID:'midpoint',CEN:'center',QUA:'quadrant',
  INT:'intersection',PER:'perpendicular',TAN:'tangent',NEA:'nearest'};
 if(OVR[up]){snapOverride=OVR[up];
  const keep=osnapModes[snapOverride];osnapModes[snapOverride]=1;
  log('下一点捕捉覆盖：'+up+'（移动到目标附近点击）');return true}
 if(up==='NON'){snapOverride='none';log('下一点不捕捉');return true}
 // 工具选项
 if((up==='C'||up==='CLOSE')&&pendingPts.length>2&&
    ['line','poly','spline','cloud'].includes(tool)){
  if(tool==='line'){const a=pendingPts[0];
   toolClick({x:a.x,y:a.y});finishPending(false)}
  else finishPending(true);
  log('闭合');return true}
 if((up==='U'||up==='UNDO')&&pendingPts.length){
  pendingPts.pop();draft=null;
  banner((TOOL_BANNER[tool]||[])[pendingPts.length?1:0]||'');
  updateDraft(mouseW);draw();log('退回上一点（还剩 '+pendingPts.length+' 点）');
  return true}
 if(up==='D'&&tool==='circle'){circleDia=true;
  banner('圆：输入直径（回车确认）');log('圆：直径模式，输入直径数值');return true}
 const base=pendingPts.length?pendingPts[pendingPts.length-1]
   :(xform?xform.base:null);
 let m;
 // <角度 锁角
 m=v.match(/^<(-?\d*\.?\d+)$/);
 if(m&&base){angleLock=-parseFloat(m[1])*Math.PI/180;
  banner('角度锁定 '+m[1]+'°：移动定方向后输入长度或点击落点');
  log('锁角 '+m[1]+'°');refreshCursor();return true}
 // @长度<角度 / 长度<角度
 m=v.match(/^@?(-?\d*\.?\d+)<(-?\d*\.?\d+)$/);
 if(m&&base){const len=parseFloat(m[1]),a=-parseFloat(m[2])*Math.PI/180;
  angleLock=null;
  const p={x:base.x+len*Math.cos(a),y:base.y+len*Math.sin(a)};
  if(xform&&!pendingPts.length)xformClick(p);else toolClick(p);
  return true}
 // #x,y 绝对坐标
 m=v.match(/^#(-?\d*\.?\d+)[,，](-?\d*\.?\d+)$/);
 if(m){toolClick({x:parseFloat(m[1]),y:parseFloat(m[2])});return true}
 // 矩形 长x宽（按鼠标方向定象限）
 m=v.match(/^(-?\d*\.?\d+)[xX×*](-?\d*\.?\d+)$/);
 if(m&&pendingPts.length&&(tool==='rect'||tool==='rrect')){
  const p0=pendingPts[0];
  const sx=mouseW.x>=p0.x?1:-1,sy=mouseW.y>=p0.y?1:-1;
  toolClick({x:p0.x+sx*Math.abs(parseFloat(m[1])),
             y:p0.y+sy*Math.abs(parseFloat(m[2]))});
  return true}
 // 圆直径数值
 if(circleDia&&tool==='circle'&&pendingPts.length&&/^-?\d*\.?\d+$/.test(v)){
  circleDia=false;const p0=pendingPts[0];
  toolClick({x:p0.x+parseFloat(v)/2,y:p0.y});return true}
 // 变换中输距离（移动/复制沿当前方向）
 if(xform&&!pendingPts.length&&/^-?\d*\.?\d+$/.test(v)&&
    ['move','copy'].includes(tool)){
  const dx=mouseW.x-xform.base.x,dy=mouseW.y-xform.base.y;
  const len=Math.hypot(dx,dy)||1,n=parseFloat(v);
  xformClick({x:xform.base.x+dx/len*n,y:xform.base.y+dy/len*n});
  return true}
 if(angleLock!==null&&base&&/^-?\d*\.?\d+$/.test(v)){
  const n=parseFloat(v),lk=angleLock;angleLock=null;
  const p={x:base.x+n*Math.cos(lk),y:base.y+n*Math.sin(lk)};
  if(xform&&!pendingPts.length)xformClick(p);else toolClick(p);
  return true}
 const r=_param(v);
 if(r)angleLock=null;
 return r};
// 捕捉覆盖在点击时生效：包装 toolClick 前的 snapPt 结果已在 pointerdown 算好，
// 这里在 pointerdown 捕获阶段按覆盖重算 mouseW
cv.addEventListener('pointerdown',e=>{
 if(!snapOverride||e.button!==0)return;
 const{sx,sy}=evPt(e);const raw=s2w(sx,sy);
 if(snapOverride==='none'){mouseW=raw}
 else{const tol=20/view.s;let best=null,bd=tol;
  for(const q of snapCandidates(raw)){
   if(q.kind!==snapOverride)continue;
   const d=Math.hypot(q.x-raw.x,q.y-raw.y);
   if(d<bd){bd=d;best=q}}
  if(best){mouseW={x:best.x,y:best.y};snapInfo=best;
   // 主处理随后会用 snapPt(raw) 重算，这里把 raw 伪装成已捕捉点：
   // 通过临时把 pendingPts 旁路不可行，改走直接 toolClick 并拦截
   e.stopImmediatePropagation();e.preventDefault();
   if(placing)placeAt(mouseW);
   else if(['move','copy','rotate','scale','mirror'].includes(tool))xformClick(mouseW);
   else if(tool!=='select')toolClick(mouseW,e);
   log('捕捉覆盖落点 '+fmt(mouseW.x)+','+fmt(mouseW.y))}}
 snapOverride=null;
},true);

// ---------- 动态输入框（光标旁双字段，Tab 切换，数字直达） ----------
const dyn=document.createElement('div');dyn.id='dynBox';
dyn.innerHTML='<label id="dynL1">长度</label><input id="dynA" autocomplete="off">'
 +'<label id="dynL2">角度</label><input id="dynB" autocomplete="off">';
dyn.style.cssText='position:absolute;display:none;gap:4px;align-items:center;'
 +'background:rgba(30,30,30,.92);border:1px solid #555;border-radius:3px;'
 +'padding:3px 6px;z-index:30;color:#ccc;font-size:11px;pointer-events:auto';
$('wrap').appendChild(dyn);
const dynA=$('dynA'),dynB=$('dynB');
[dynA,dynB].forEach(i=>i.style.cssText='width:74px;background:#111;color:#fff;'
 +'border:1px solid #666;border-radius:2px;padding:2px 4px;font-family:Consolas');
function dynContext(){
 if(!dynInput)return null;
 if(placing)return{kind:'place'};
 if(xform&&['move','copy','rotate','scale','mirror'].includes(tool))
  return{kind:'xform',base:xform.base};
 if(!pendingPts.length)return null;
 const base=pendingPts[pendingPts.length-1];
 if(['line','poly','dbl','measure','spline','leader','dimlin','dimalign',
     'cloud','area','hatch','tri','para'].includes(tool))
  return{kind:'lenang',base};
 if(tool==='rect'||tool==='rrect')return{kind:'wh',base:pendingPts[0]};
 if(tool==='circle'||tool==='polygon'||tool==='arc')return{kind:'radius',base:pendingPts[0]};
 if(tool==='ellipse')return{kind:'ellipse',base:pendingPts[0]};
 return null}
function updateDyn(){
 const c=dynContext();
 if(!c){dyn.style.display='none';return}
 const editing=document.activeElement===dynA||document.activeElement===dynB||
  document.activeElement===$('bdA')||document.activeElement===$('bdB');
 const p=w2s(mouseW.x,mouseW.y);
 dyn.style.display='none'; // 迷你只有顶部选项条，光标旁不重复显示
 dyn.style.left=Math.min(W-230,p.x+16)+'px';
 dyn.style.top=Math.max(4,p.y+16)+'px';
 if(editing)return;
 const set=(l1,v1,l2,v2)=>{
  $('dynL1').textContent=l1;dynA.value=v1;
  $('dynL2').textContent=l2||'';dynB.value=v2||'';
  dynB.style.display=l2?'':'none';$('dynL2').style.display=l2?'':'none'};
 if(c.kind==='lenang'||c.kind==='xform'){
  if(tool==='rotate'&&c.kind==='xform'){
   const a=Math.atan2(-(mouseW.y-c.base.y),mouseW.x-c.base.x)*180/Math.PI;
   set('角度°',fmt(a));return}
  if(tool==='scale'&&c.kind==='xform'){
   set('比例',fmt(Math.hypot(mouseW.x-c.base.x,mouseW.y-c.base.y)/1000));return}
  const len=Math.hypot(mouseW.x-c.base.x,mouseW.y-c.base.y);
  const ang=Math.atan2(-(mouseW.y-c.base.y),mouseW.x-c.base.x)*180/Math.PI;
  set('长度',fmt(len),'角度°',fmt(ang))}
 else if(c.kind==='wh')
  set('长度',fmt(Math.abs(mouseW.x-c.base.x)),'宽度',fmt(Math.abs(mouseW.y-c.base.y)));
 else if(c.kind==='radius')
  set(circleDia?'直径':'半径',
   fmt(Math.hypot(mouseW.x-c.base.x,mouseW.y-c.base.y)*(circleDia?2:1)));
 else if(c.kind==='ellipse')
  set('长半轴',fmt(Math.abs(mouseW.x-c.base.x)),'短半轴',fmt(Math.abs(mouseW.y-c.base.y)));
 else if(c.kind==='place')
  set('长',fmt(placing.L),'宽',fmt(placing.W))}
window.updateDyn=updateDyn;
window.dynContext450=dynContext;
cv.addEventListener('pointermove',()=>setTimeout(updateDyn,0));
cv.addEventListener('pointerup',()=>setTimeout(updateDyn,30));
cv.addEventListener('pointerdown',()=>{
 const a=document.activeElement;
 if(a&&/INPUT|TEXTAREA/.test(a.tagName))a.blur()},true);
function commitDyn(){
 const c=dynContext();if(!c)return;
 // 动态框内直接敲 3000<45 / @3000<45 / <45 / 矩形 3000x2000：整串走参数语法，
 // 不能 parseFloat 截断（2026-12-29 实画对比实锤角度/高被吞）
 const raw=normFull450(dynA.value||'').trim();
 if(/^@?-?\d*\.?\d+<-?\d*\.?\d+$/.test(raw)||/^<-?\d*\.?\d+$/.test(raw)||
    /^-?\d*\.?\d+[xX*]-?\d*\.?\d+$/.test(raw)){
  dynA.blur();dynB.blur();handleParamInput(raw);
  if(tool==='line'){pendingPts=[];draft=null;
   banner('直线（L）指定起点：鼠标选点');draw()}
  setTimeout(()=>{updateDyn();if(window.__bannerDynSync510)window.__bannerDynSync510()},0);return}
 if(/[<xX*@#]/.test(raw)){log('输入格式不对：'+raw+'（长度<角度 或 长x宽，未落图）');return}
 const a=parseFloat(normFull450(dynA.value)),b=parseFloat(normFull450(dynB.value));
 if(!(a===a)||Math.abs(a)>1000000||(b===b&&Math.abs(b)>1000000)){
  log('数值超出范围（上限 1000000），未落图');return}
 if((c.kind==='wh'||c.kind==='lenang')&&a<=0){
  log('长度须大于 0，未落图');return}
 dynA.blur();dynB.blur();
 if(c.kind==='place'){
  if(a>=10){const r=placing.W/placing.L;placing.L=a;
   placing.W=(b>=10?b:a*r);renderInsPanel();updateDraft(mouseW);draw()}
  return}
 if(!(a===a))return;
 if(c.kind==='lenang'||c.kind==='xform'){
  if(tool==='rotate'&&c.kind==='xform'){handleParamInput(String(a));return}
  if(tool==='scale'&&c.kind==='xform'){handleParamInput(String(a));return}
  const curAng=Math.atan2(-(mouseW.y-c.base.y),mouseW.x-c.base.x)*180/Math.PI;
  const ang=(b===b)?b:curAng;
  handleParamInput(a+'<'+ang);
  if(tool==='line'){pendingPts=[];draft=null;
   banner('直线（L）指定起点：鼠标选点');draw()}
  setTimeout(()=>{updateDyn();if(window.__bannerDynSync510)window.__bannerDynSync510()},0);return}
 if(c.kind==='wh'){handleParamInput(a+'x'+(b===b?b:a));setTimeout(()=>{updateDyn();if(window.__bannerDynSync510)window.__bannerDynSync510()},0);return}
 if(c.kind==='radius'){handleParamInput(String(a));return}
 if(c.kind==='ellipse'){
  toolClick({x:c.base.x+a,y:c.base.y});
  toolClick({x:c.base.x,y:c.base.y+(b===b?b:a)});return}
 setTimeout(()=>{updateDyn()},0)}
window.commitDyn=commitDyn;
[dynA,dynB].forEach((inp,i)=>{
 inp.addEventListener('focus',()=>setTimeout(()=>{if(Date.now()-(inp._typedAt||0)>300)try{inp.select()}catch(e){}},0));
 inp.addEventListener('click',()=>setTimeout(()=>{try{inp.select()}catch(e){}},0));
 inp.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Tab'){e.preventDefault();
   // 迷你矩形 Tab 不锁定（同 v510 横幅）：离开字段恢复鼠标实时长/宽
   const c=dynContext();
   if(c&&c.kind==='wh'){
    inp.value=fmt(Math.abs(i===0?mouseW.x-c.base.x:mouseW.y-c.base.y));
    const bd=$(i===0?'bdA':'bdB');if(bd)bd.value=inp.value}
   (i===0?dynB:dynA).focus();(i===0?dynB:dynA).select()}
  else if(e.key==='Enter'){e.preventDefault();commitDyn()}
  else if(e.key==='Escape'){e.preventDefault();inp.blur();updateDyn()}})});
// 画布敲数字/@/</. 直接进动态框或命令栏
addEventListener('keydown',e=>{
 const tag=e.target.tagName;
 if(e.key==='Enter'&&pendingPts.length&&!/INPUT|TEXTAREA|SELECT/.test(tag)){
  const cmdEl=$('cmd'),v=cmdEl?cmdEl.value.trim():'';
  if(v&&/^[\d@<]/.test(v)&&handleParamInput(v)){
   cmdEl.value='';e.preventDefault();e.stopPropagation();
   setTimeout(()=>{updateDyn();if(window.__bannerDynSync510)window.__bannerDynSync510()},0);return}}
 if(/INPUT|TEXTAREA|SELECT/.test(tag)||e.ctrlKey||e.metaKey)return;
 if(e.key==='Tab'&&dynContext()){
  const cmdEl=$('cmd');
  if(document.activeElement===cmdEl&&/^-?\d*\.?\d+$/.test(cmdEl.value.trim()))
   return; // 命令栏 Tab 由 index 处理：切第二字段不提交
  e.preventDefault();const bdA=$('bdA');
  if(bdA&&$('bannerDyn510')&&$('bannerDyn510').style.display!=='none'){
   bdA.focus();bdA.select()}
  else{dynA.focus();dynA.select()}
  return}
 if(/^[0-9.@<]$/.test(e.key)||(e.key==='-'&&dynContext())){
  const c=dynContext();
  if(c){e.preventDefault();dyn.style.display='flex';
   if(e.key==='@'||e.key==='<'){ // 坐标语法走命令栏
    const cmd=$('cmd');cmd.focus();cmd.value=e.key}
   else{const bdA=$('bdA');
    if(bdA&&$('bannerDyn510')&&$('bannerDyn510').style.display!=='none'){
     bdA._typedAt=Date.now();bdA.focus();bdA.value=e.key;dynA.value=e.key}
    else{dynA._typedAt=Date.now();dynA.focus();dynA.value=e.key}}
   return}
  if(pendingPts.length||xform||(tool&&tool!=='select')){
   e.preventDefault();const cmd=$('cmd');cmd.focus();cmd.value=e.key;
   if(!pendingPts.length&&tool&&tool!=='select')
    log('先指定起点，再回车确认尺寸（已输入 '+e.key+'，继续敲完如 8000x5000）')}}
 // 工具选项键：C 闭合 / U 退点（命令栏字母逻辑会抢，先拦截）
 if((e.key==='c'||e.key==='C')&&pendingPts.length>2&&
    ['line','spline','cloud'].includes(tool)){
  e.preventDefault();e.stopPropagation();handleParamInput('C');return}
 if((e.key==='u'||e.key==='U')&&pendingPts.length){
  e.preventDefault();e.stopPropagation();handleParamInput('U');return}
},true);

// ---------- 状态栏右键设置：极轴增量 / 捕捉种类 / 栅格间距 ----------
$('stPolarBtn').addEventListener('contextmenu',e=>{
 e.preventDefault();
 showPop(e.clientX,e.clientY,[90,45,30,22.5,18,15,10,5].map(v=>
  [(v===polarInc?'● ':'○ ')+'极轴增量 '+v+'°',()=>{
    polarInc=v;polar=true;enforceMutex('polar');syncStatusBtns();
    log('极轴增量 '+v+'°')}]));});
$('stSnapBtn').addEventListener('contextmenu',e=>{
 e.preventDefault();
 const names={endpoint:'端点',midpoint:'中点',center:'圆心',quadrant:'象限点',
  intersection:'交点',perpendicular:'垂足',tangent:'切点',nearest:'最近点'};
 showPop(e.clientX,e.clientY,Object.keys(names).map(k=>
  [(osnapModes[k]?'☑ ':'☐ ')+names[k],()=>{
    osnapModes[k]=osnapModes[k]?0:1;saveSettings();
    log('捕捉 '+names[k]+' '+(osnapModes[k]?'开':'关'))}]));});
$('stGridSnapBtn').addEventListener('contextmenu',async e=>{
 e.preventDefault();
 const v=await requestNumber('栅格捕捉间距 mm',grid);
 if(v&&v>0){grid=v;gridSnap=true;syncStatusBtns();log('栅格间距 '+grid)}});

// ---------- 设备 3D 数据模型：H 高度 / z 标高 / material / model3d ----------
const H_RULES=[[/油烟罩|排烟罩|烟罩/,600,1900,'hood'],
 [/冰箱|冷柜|冰柜|保鲜柜|冷藏|冷冻/,1900,0,'fridge'],
 [/货架|层架|置物架/,1800,0,'shelf'],
 [/蒸柜|蒸饭|消毒柜|烤箱|发酵/,1700,0,'cabinet'],
 [/水池|水槽|洗碗|洗涤/,850,0,'sink'],
 [/灶|炉|炒|煲|炸|煮面|汤/,800,0,'stove'],
 [/工作台|操作台|售卖台|柜台|台面/,800,0,'counter'],
 [/柜/,900,0,'cabinet']];
function equip3dDefaults(name,kind){
 for(const[re,H,z,k]of H_RULES)if(re.test(name||''))return{H,z,kind:k};
 return{H:850,z:0,kind:kind||'box'}}
function ensureEquip3d(e){
 if(!e||e.type!=='equip')return e;
 const d=equip3dDefaults(e.name,e.kind);
 if(!(e.H>0))e.H=d.H;
 if(e.z===undefined||e.z===null)e.z=d.z;
 if(!e.material)e.material='不锈钢';
 if(!e.model3d)e.model3d={kind:d.kind,params:{}};
 return e}
window.ensureEquip3d=ensureEquip3d;
const _startPlacing=startPlacing;
startPlacing=function(eq){
 const d=equip3dDefaults(eq.name,eq.kind);
 if(!(eq.H>0))eq.H=d.H;
 if(eq.z===undefined)eq.z=d.z;
 if(!eq.material)eq.material='不锈钢';
 if(!eq.model3d)eq.model3d={kind:d.kind,params:{}};
 _startPlacing(eq)};
const _placeAt=placeAt;
placeAt=function(p){_placeAt(p);
 const e=ents[ents.length-1];ensureEquip3d(e)};
ents.forEach(ensureEquip3d);
// 插入浮板加高/标高
const _insPanel=renderInsPanel;
renderInsPanel=function(){_insPanel();
 if(!placing)return;
 const p=$('insPanel');
 const div=document.createElement('div');
 div.innerHTML='<label>高：<input id="ipH" type="number" step="any"></label>'
  +'<label>标高：<input id="ipZ" type="number" step="any"></label>';
 p.appendChild(div);
 $('ipH').value=fmt(placing.H||850);$('ipZ').value=fmt(placing.z||0);
 $('ipH').oninput=()=>{const v=+$('ipH').value;if(v>=0&&v<=10000)placing.H=v};
 $('ipZ').oninput=()=>{const v=+$('ipZ').value;if(v>=-1000&&v<=10000)placing.z=v}};
// 属性面板加高/标高/材质
const _props=renderProps;
renderProps=function(){_props();
 if(!sel||sel.type!=='equip')return;
 ensureEquip3d(sel);
 const tables=$('props').querySelectorAll('table');
 const t=tables[tables.length-1];if(!t)return;
 const add=(label,html)=>{const tr=document.createElement('tr');
  tr.innerHTML='<td class="k">'+label+'</td><td>'+html+'</td>';t.appendChild(tr)};
 add('高度 H','<input id="pH" type="number" step="any" value="'+fmt(sel.H)+'">');
 add('标高 z','<input id="pZ" type="number" step="any" value="'+fmt(sel.z)+'">');
 add('材质','<select id="pMat">'+['不锈钢','镀锌钢','大理石','木质','玻璃','塑料']
  .map(v=>'<option'+(v===sel.material?' selected':'')+'>'+v+'</option>').join('')+'</select>');
 const bind=(id,fn)=>{const n=$(id);if(n)n.onchange=()=>{
  if(lockedGuard(sel))return;snapshot();fn(n);draw()}};
 bind('pH',n=>{if(+n.value>=0)sel.H=+n.value});
 bind('pZ',n=>{sel.z=+n.value});
 bind('pMat',n=>{sel.material=n.value})};

// ---------- 一键 3D 预览（等轴测盒体，可旋转/俯仰/导出PNG） ----------
const MAT_COLOR={'不锈钢':'#b0bec5','镀锌钢':'#90a4ae','大理石':'#d7ccc8',
 '木质':'#bcaaa4','玻璃':'#81d4fa','塑料':'#a5d6a7'};
function shade(hex,f){
 const n=parseInt(hex.slice(1),16);
 const r=Math.min(255,((n>>16)&255)*f),g=Math.min(255,((n>>8)&255)*f),
       b=Math.min(255,(n&255)*f);
 return 'rgb('+(r|0)+','+(g|0)+','+(b|0)+')'}
function open3D(){
 ents.forEach(ensureEquip3d);
 const eqs=ents.filter(e=>e.type==='equip');
 const walls=ents.filter(e=>(e.type==='line'||e.type==='rect'||e.type==='poly')&&
   layerOf(e).vis);
 if(!eqs.length&&!walls.length)return log('图中无设备/墙体，先画平面再一键3D');
 const body=showModal('一键3D预览（拖动旋转，滚轮缩放）',
  '<canvas id="cv3d" width="860" height="560" style="background:#20262b;'
  +'width:100%;cursor:grab"></canvas>'
  +'<p style="color:#888;padding-top:6px">设备 '+eqs.length
  +' 台按高度/标高拉成盒体，墙体按 2800 拉高；材质色区分。'
  +'改高度：选中设备在属性面板改「高度 H / 标高 z」后重开。'
  +'此为预览级（非渲染级），真三维建模/漫游为后续路线。</p>',
  [['导出PNG',()=>{const a=document.createElement('a');
     a.href=$('cv3d').toDataURL('image/png');a.download='厨房3D预览.png';a.click()}],
   ['关闭',closeModal]]);
 const c=$('cv3d'),g=c.getContext('2d');
 let az=-0.6,el2=0.62,sc=0.045,ox=430,oy=330;
 // 场景范围定缩放
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 ents.forEach(e=>{const b=bbox(e);
  x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
  x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
 const cx=(x0+x1)/2,cy=(y0+y1)/2;
 sc=Math.min(860/Math.max(1,(x1-x0)*1.3),560/Math.max(1,(y1-y0)*1.1+2800));
 const proj=(x,y,z)=>{
  const dx=x-cx,dy=y-cy;
  const rx=dx*Math.cos(az)-dy*Math.sin(az);
  const ry=dx*Math.sin(az)+dy*Math.cos(az);
  return[ox+rx*sc,oy+(ry*Math.sin(el2)-z*Math.cos(el2))*sc,ry]};
 function box(pts,z0,z1,col,label){
  // pts: 4 个平面角点（顺时针）
  const bot=pts.map(p=>proj(p.x,p.y,z0));
  const top=pts.map(p=>proj(p.x,p.y,z1));
  const depth=bot.reduce((s,p)=>s+p[2],0)/4;
  const faces=[];
  for(let i=0;i<4;i++){const j=(i+1)%4;
   faces.push({d:(bot[i][2]+bot[j][2])/2,
    poly:[bot[i],bot[j],top[j],top[i]],f:i%2?0.72:0.88})}
  faces.push({d:depth+1e9,poly:top,f:1.08});
  return{depth,faces,label,
   labelPt:proj(pts.reduce((s,p)=>s+p.x,0)/4,
                pts.reduce((s,p)=>s+p.y,0)/4,z1)}};
 function render(){
  g.fillStyle='#20262b';g.fillRect(0,0,860,560);
  const items=[];
  // 地面
  const fl=[{x:x0-400,y:y0-400},{x:x1+400,y:y0-400},
            {x:x1+400,y:y1+400},{x:x0-400,y:y1+400}]
    .map(p=>proj(p.x,p.y,0));
  g.beginPath();fl.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
  g.closePath();g.fillStyle='#2e383f';g.fill();
  g.strokeStyle='#455a64';g.stroke();
  walls.forEach(e=>{
   const segs=entSegs(e);
   segs.forEach(([a,b])=>{
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    const nx=-dy/len*60,ny=dx/len*60;
    const wb=box([{x:a.x+nx,y:a.y+ny},{x:b.x+nx,y:b.y+ny},
      {x:b.x-nx,y:b.y-ny},{x:a.x-nx,y:a.y-ny}],0,e.wallH||2800,'#8d9eab');
    wb.alpha=0.32;items.push(wb)})});
  eqs.forEach(e=>{
   const r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
   const tr=(x,y)=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs});
   const col=MAT_COLOR[e.material]||'#b0bec5';
   items.push(box([tr(0,0),tr(e.L,0),tr(e.L,e.W),tr(0,e.W)],
     e.z||0,(e.z||0)+(e.H||850),col,e.name))});
  items.sort((a,b)=>a.depth-b.depth);
  items.forEach(it=>{
   it.faces.sort((a,b)=>a.d-b.d).forEach(fc=>{
    g.beginPath();
    fc.poly.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    g.closePath();
    g.globalAlpha=it.alpha||1;g.fillStyle=shade(it.col||'#b0bec5',fc.f);g.fill();g.globalAlpha=1;
    g.strokeStyle='rgba(0,0,0,.45)';g.stroke()});
   if(it.label){g.fillStyle='#eceff1';g.font='11px "Microsoft YaHei"';
    g.textAlign='center';g.fillText(it.label,it.labelPt[0],it.labelPt[1]-4)}});
  g.fillStyle='#90a4ae';g.font='12px "Microsoft YaHei"';g.textAlign='left';
  g.fillText('方位 '+Math.round(az*180/Math.PI)+'°  设备 '+eqs.length+' 台',10,20)}
 // box 需要带颜色
 const _box=box;
 box=function(pts,z0,z1,col,label){const r=_box(pts,z0,z1,col,label);r.col=col;return r};
 render();
 let drag3=null;
 c.addEventListener('pointerdown',e=>{drag3={x:e.clientX,y:e.clientY,az,el2}});
 addEventListener('pointermove',e=>{
  if(!drag3)return;
  az=drag3.az+(e.clientX-drag3.x)*0.008;
  el2=Math.max(0.15,Math.min(1.35,drag3.el2+(e.clientY-drag3.y)*0.005));
  render()});
 addEventListener('pointerup',()=>drag3=null);
 c.addEventListener('wheel',e=>{e.preventDefault();
  sc*=e.deltaY<0?1.12:0.89;render()},{passive:false});
 log('一键3D预览：设备 '+eqs.length+' 台，墙体段 '+walls.length)}
window.open3D=open3D;

// ---------- 新命令 ----------
COMMANDS.push(
 ['3D','一键3D预览','yj3d',open3D],['VIEW3D','一键3D预览','yj3d',open3D],
 ['LWT','线宽显示开关','xk',()=>$('stLwBtn').click()],
 ['POLAR','极轴追踪开关','jz',()=>$('stPolarBtn').click()],
 ['OTRACK','捕捉追踪开关','bzzz',()=>$('stTrackBtn').click()],
 ['DYN','动态输入开关','dtsr',()=>$('stDynBtn').click()],
 ['OSNAP','对象捕捉开关','dxbz',()=>$('stSnapBtn').click()],
 ['ORTHO','正交开关','zj',()=>$('stOrthoBtn').click()],
 ['GRID','栅格间距','sg',async()=>{
   const v=await requestNumber('栅格捕捉间距 mm',grid);
   if(v&&v>0){grid=v;gridSnap=true;syncStatusBtns();log('栅格间距 '+grid)}}],
 ['DSETTINGS','绘图设置','htsz',()=>{
   log('绘图设置：极轴增量右键「极轴」按钮；捕捉种类右键「捕捉」按钮；'
     +'栅格间距右键「栅捕」按钮；当前极轴 '+(polar?'开':'关')+' '+polarInc
     +'°，正交 '+(ortho?'开':'关')+'，追踪 '+(tracking?'开':'关')
     +'，动态 '+(dynInput?'开':'关'))}]);

// ---------- 横幅提示补参数说明 ----------
TOOL_BANNER.line=['直线（L）指定起点：鼠标选点或输坐标',
 '指定下一点：敲数字输长度，Tab 输角度，右键完成'];
TOOL_BANNER.poly=['多段线（PL）指定起点',
 '指定下一点：敲数字输长度、Tab 输角度，C 闭合 U 退点，右键完成'];
TOOL_BANNER.circle=['圆（C）指定圆心','指定半径：敲数字输半径，D 改输直径'];
TOOL_BANNER.rect=['矩形（REC）指定起点：鼠标选点','矩形（REC）指定对角点或输入'];
TOOL_BANNER.offset=['偏移（O）先敲距离数值回车，再选择对象','指定偏移方向点'];
TOOL_BANNER.fillet=['倒圆角（F）先敲半径数值回车，再选第一条直线','选择第二条直线'];
TOOL_BANNER.move=['移动（M）选择对象后指定基点','指定目标点：敲数字输距离、Tab 输角度'];
TOOL_BANNER.copy=['复制（CO）选择对象后指定基点','指定目标点：敲数字输距离，右键完成'];
TOOL_BANNER.rotate=['旋转（RO）选择对象后指定基点','指定旋转角：敲数字输角度回车'];

// ---------- 引擎自测 ----------
window.__engineTest=function(){
 const R={};const ok=(k,v)=>R[k]=!!v;
 const keep={ents:ents.slice(),pendingPts:pendingPts.slice(),tool,
  polar,ortho,tracking,snap,gridSnap,view:{...view}};
 try{
  ents=[];view.s=0.2;snap=true;gridSnap=false;
  // 极轴水平吸附（默认开）
  polar=true;ortho=false;tracking=false;pendingPts=[{x:0,y:0}];
  let p=snapPt({x:2000,y:120}); // 3.4° 内应吸到水平
  ok('polarH',p.y===0&&window.__alignInfo&&/0°/.test(window.__alignInfo.label));
  p=snapPt({x:120,y:2000});
  ok('polarV',p.x===0);
  p=snapPt({x:1414,y:1500}); // 约46.7°，15°增量应吸45°
  ok('polar45',Math.abs(p.x-p.y)<1);
  p=snapPt({x:2000,y:700}); // 19.3°，距15°差4.3°>3.5 不吸
  ok('polarFree',p.y===700);
  // 正交
  ortho=true;polar=false;p=snapPt({x:2000,y:900});
  ok('orthoH',p.y===0);
  ortho=false;polar=true;
  // 对象捕捉优先级：端点压过最近点
  ents=[{type:'line',x1:0,y1:0,x2:2000,y2:0,layer:2}];
  pendingPts=[];
  p=snapPt({x:30,y:25});
  ok('snapEndpoint',p.x===0&&p.y===0&&snapInfo.kind==='endpoint');
  p=snapPt({x:1000,y:25});
  ok('snapMid',p.x===1000&&snapInfo.kind==='midpoint');
  p=snapPt({x:600,y:25});
  ok('snapNearestOrPerp',p.y===0);
  // 真切点
  ents=[{type:'circle',x:0,y:0,r:500,layer:2}];
  pendingPts=[{x:1500,y:0}];polar=false;tracking=false;
  const tans=snapCandidates({x:400,y:300}).filter(q=>q.kind==='tangent');
  ok('tangentTrue',tans.length===2&&
   tans.every(q=>Math.abs(Math.hypot(q.x,q.y)-500)<1&&
    Math.abs((1500-q.x)*q.x+(0-q.y)*q.y)<1));
  // 追踪对齐
  ents=[{type:'line',x1:0,y1:0,x2:2000,y2:0,layer:2}];
  tracking=true;polar=false;pendingPts=[{x:5000,y:5000}];
  snapPt({x:2000,y:10}); // 获取端点 (2000,0)
  p=snapPt({x:2030,y:3000});
  ok('trackingAlign',p.x===2000&&window.__alignInfo);
  tracking=false;
  // 参数语法
  ents=[];setTool('line');pendingPts=[{x:0,y:0}];mouseW={x:1000,y:0};
  ok('paramPolar',handleParamInput('3000<45')&&
   ents.some(e=>e.type==='line'&&Math.abs(e.x2-2121.32)<1&&
    Math.abs(e.y2+2121.32)<1));
  ents=[];pendingPts=[{x:0,y:0}];
  ok('paramLockAngle',handleParamInput('<90')&&angleLock!==null);
  p=snapPt({x:300,y:-2000});
  ok('lockAngleSnap',Math.abs(p.x)<1);
  handleParamInput('2000'); // 沿锁角落点并清锁
  ok('lockAngleLen',ents.some(e=>e.type==='line'&&Math.abs(e.x2)<1&&
   Math.abs(e.y2+2000)<1)&&angleLock===null);
  // 矩形对角点不吃极轴/正交（5.1 红项：8000x5000 曾被极轴旋成 8170x4717）
  ents=[];setTool('rect');pendingPts=[{x:0,y:0}];polar=true;ortho=false;tracking=false;
  p=snapPt({x:8000,y:5000});
  ok('rectCornerNoPolar',p.x===8000&&p.y===5000);
  ortho=true;polar=false;p=snapPt({x:8000,y:5000});
  ok('rectCornerNoOrtho',p.x===8000&&p.y===5000);
  ortho=false;polar=true;
  // 矩形长x宽
  ents=[];setTool('rect');pendingPts=[{x:0,y:0}];mouseW={x:100,y:100};
  ok('paramRect',handleParamInput('3000x2000')&&
   ents.some(e=>e.type==='rect'&&e.w===3000&&e.h===2000));
  // 圆直径
  ents=[];setTool('circle');pendingPts=[{x:0,y:0}];
  handleParamInput('D');
  ok('paramCircleDia',handleParamInput('1000')&&
   ents.some(e=>e.type==='circle'&&e.r===500));
  // U 退点 / C 闭合
  setTool('poly');pendingPts=[{x:0,y:0},{x:1000,y:0},{x:1000,y:1000}];
  handleParamInput('U');
  ok('paramUndoPt',pendingPts.length===2);
  pendingPts.push({x:1000,y:1000});
  ents=[];handleParamInput('C');
  ok('paramClose',ents.some(e=>e.type==='poly'&&e.closed));
  // 动态框存在
  ok('dynBox',!!$('dynBox')&&!!$('dynA')&&!!$('dynB'));
  // 3D 默认高度
  const eq=ensureEquip3d({type:'equip',name:'双眼炒灶',L:1800,W:1000});
  ok('equip3dStove',eq.H===800&&eq.z===0&&eq.model3d.kind==='stove');
  const hood=ensureEquip3d({type:'equip',name:'油烟罩',L:2400,W:1100});
  ok('equip3dHood',hood.H===600&&hood.z===1900);
  // DXF 厚度
  ents=[{id:999,type:'equip',name:'双眼炒灶',spec:'SZ-2',L:1800,W:1000,
    H:800,z:0,x:0,y:0,rot:0,layer:2}];
  ok('dxfThickness',/\n39\n800\n/.test(buildDXF()));
 }catch(err){R.error=String(err&&err.stack||err)}
 ents=keep.ents;pendingPts=keep.pendingPts;polar=keep.polar;
 ortho=keep.ortho;tracking=keep.tracking;snap=keep.snap;
 gridSnap=keep.gridSnap;view=keep.view;setTool(keep.tool);
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('引擎自测 '+R.pass+'/'+R.total);
 return R};

syncStatusBtns();draw();
log('引擎 v4.5：极轴 '+(polar?'开 '+polarInc+'°':'关')
 +' / 追踪 '+(tracking?'开':'关')+' / 动态输入 '+(dynInput?'开':'关')
 +' / 捕捉 '+(snap?'开':'关')+'（设置已持久化，右键底栏按钮可调）');
})();
