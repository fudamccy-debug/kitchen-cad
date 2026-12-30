// KitchenCAD 4.9.0：gap-audit 剩余项可感知差异修复层（覆盖式加载于 v480 之后）
// A01/A04/A05/A06/A09/A11/A12/A13/A18/A19/A21 B01/B04/B05/B13
// C03/C04/C06/C10/C14 E05/E06/E07/E11。不冒充：未做项在报告明示。
'use strict';
const V490='4.9.0';window.__v490=V490;
// ---------- 状态 ----------
let rectOpt490={mode:'none',v:300};        // A04 none|chamfer|fillet
let arcMode490='center';                    // A05 center|3p
let circleMode490='center';                 // A06 center|2p|3p
let polyMode490='line',polyBulges490=[];    // A09 line|arc
let dblOpt490={gap:240,cap:'both',just:'center'}; // A11 cap none|start|end|both
let trimState490=null;                      // A12 {kind,phase,bounds:Set|null}
let measureArc490=false,measureSegs490=[];  // A21
let areaMode490='add',areaTotal490=0,areaCount490=0;
let printWin490=null,imgWin490=null;        // E05/E06 窗口范围两点
window.__measureHighlight490=null;
// ---------- 几何 ----------
function circum490(p1,p2,p3){
 const d=2*(p1.x*(p2.y-p3.y)+p2.x*(p3.y-p1.y)+p3.x*(p1.y-p2.y));
 if(Math.abs(d)<1e-6)return null;
 const s1=p1.x*p1.x+p1.y*p1.y,s2=p2.x*p2.x+p2.y*p2.y,s3=p3.x*p3.x+p3.y*p3.y;
 const x=(s1*(p2.y-p3.y)+s2*(p3.y-p1.y)+s3*(p1.y-p2.y))/d;
 const y=(s1*(p3.x-p2.x)+s2*(p1.x-p3.x)+s3*(p2.x-p1.x))/d;
 return{x,y,r:Math.hypot(p1.x-x,p1.y-y)}}
function arcFrom3_490(p1,p2,p3){
 const c=circum490(p1,p2,p3);if(!c||!(c.r>0))return null;
 const ang=p=>Math.atan2(p.y-c.y,p.x-c.x);
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 let a1=ang(p1),a2=ang(p3);const am=ang(p2);
 if(norm(am-a1)<=norm(a2-a1)){if(a2<a1)a2+=Math.PI*2}
 else{a1=ang(p3);a2=ang(p1);if(a2<a1)a2+=Math.PI*2}
 return{type:'arc',x:c.x,y:c.y,r:c.r,a1,a2}}
// bulge 段：b=tan(扫角/4)，弧中点在弦左法向 b*半弦处（本层约定，采样自洽）
function bulgeCenter490(p1,p2,b){
 const dx=p2.x-p1.x,dy=p2.y-p1.y,L=Math.hypot(dx,dy);
 if(L<1e-9||!b)return null;
 const nx=-dy/L,ny=dx/L,d=L/2,off=d*(1-b*b)/(2*b);
 const cx=(p1.x+p2.x)/2-nx*off,cy=(p1.y+p2.y)/2-ny*off;
 return{x:cx,y:cy,r:Math.hypot(p1.x-cx,p1.y-cy),nx,ny,d}}
function bulgePts490(p1,p2,b,n){
 n=n||16;if(!b)return[{...p1},{...p2}];
 const c=bulgeCenter490(p1,p2,b);if(!c)return[{...p1},{...p2}];
 const a1=Math.atan2(p1.y-c.y,p1.x-c.x),a2=Math.atan2(p2.y-c.y,p2.x-c.x);
 const mx=(p1.x+p2.x)/2+c.nx*b*c.d,my=(p1.y+p2.y)/2+c.ny*b*c.d;
 const am=Math.atan2(my-c.y,mx-c.x);
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 let sweep=norm(a2-a1);
 if(norm(am-a1)>sweep)sweep=sweep-Math.PI*2; // 反向扫过弧中点
 const pts=[];
 for(let i=0;i<=n;i++){const a=a1+sweep*i/n;
  pts.push({x:c.x+c.r*Math.cos(a),y:c.y+c.r*Math.sin(a)})}
 pts[0]={...p1};pts[n]={...p2};return pts}
function bulgeFromTangent490(S,dir,E){
 const L=Math.hypot(dir.x,dir.y);if(L<1e-9)return 0;
 const tx=dir.x/L,ty=dir.y/L,nx=-ty,ny=tx;
 const vx=S.x-E.x,vy=S.y-E.y,den=2*(nx*vx+ny*vy);
 if(Math.abs(den)<1e-6)return 0;
 const t=-(vx*vx+vy*vy)/den;
 const C={x:S.x+nx*t,y:S.y+ny*t},R=Math.abs(t);
 if(!(R>0))return 0;
 const aS=Math.atan2(S.y-C.y,S.x-C.x),aE=Math.atan2(E.y-C.y,E.x-C.x);
 // 增角切向 (-sin,cos) 与 dir 同向则正扫
 const tang={x:-Math.sin(aS),y:Math.cos(aS)};
 const sgn=(tang.x*tx+tang.y*ty)>=0?1:-1;
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 const sweep=sgn*(sgn>0?norm(aE-aS):norm(aS-aE));
 const am=aS+sweep/2;
 const M={x:C.x+R*Math.cos(am),y:C.y+R*Math.sin(am)};
 const dx=E.x-S.x,dy=E.y-S.y,cl=Math.hypot(dx,dy);
 if(cl<1e-9)return 0;
 const lnx=-dy/cl,lny=dx/cl;
 return((M.x-(S.x+E.x)/2)*lnx+(M.y-(S.y+E.y)/2)*lny)/(cl/2)}
function polySample490(e){
 const pts=e.pts||[],out=[];
 const n=e.closed?pts.length:pts.length-1;
 for(let i=0;i<n;i++){
  const a=pts[i],b=pts[(i+1)%pts.length];
  const seg=bulgePts490(a,b,(e.bulges||[])[i]||0,16);
  seg.slice(out.length?1:0).forEach(p=>out.push(p))}
 if(!e.closed&&pts.length&&out.length<2)out.push({...pts[pts.length-1]});
 return out}
function hasBulge490(e){return e&&e.type==='poly'&&e.bulges&&e.bulges.some(b=>b)}
// ---------- drawEnt/entSegs/bbox：bulge 多段线 + dimang 真标注形态 ----------
const _drawEnt480=drawEnt;
drawEnt=function(c,e){
 if(hasBulge490(e)){
  const col=e.color||layerOf(e).color;c.strokeStyle=col;c.fillStyle=col;
  c.lineWidth=lwOf(e);c.setLineDash(dashOf(e));
  const pts=polySample490(e);
  c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
  if(e.closed)c.closePath();c.stroke();c.setLineDash([]);
  if(selSet.includes(e)){const b=bbox(e);c.strokeStyle='#ffffff';
   c.setLineDash([Math.max(40,7/view.s),Math.max(30,5/view.s)]);
   c.lineWidth=Math.max(5,1.2/view.s);c.strokeRect(b.x,b.y,b.w,b.h);c.setLineDash([]);
   if(e===sel){c.fillStyle='#2196f3';const hs=Math.max(26,4.5/view.s);
    gripsOf(e).forEach(h=>c.fillRect(h.x-hs,h.y-hs,hs*2,hs*2))}}
  return}
 if(e.type==='dimang'){drawDimAng490(c,e);return}
 _drawEnt480(c,e)};
const _entSegs480=entSegs;
entSegs=function(e){
 if(hasBulge490(e)){const pts=polySample490(e),out=[];
  for(let i=1;i<pts.length;i++)out.push([pts[i-1],pts[i]]);
  if(e.closed&&pts.length>2)out.push([pts[pts.length-1],pts[0]]);
  return out}
 return _entSegs480(e)};
const _bbox480=bbox;
bbox=function(e){
 if(hasBulge490(e)){const pts=polySample490(e);
  const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
  const x0=Math.min(...xs),y0=Math.min(...ys);
  return{x:x0,y:y0,w:Math.max(...xs)-x0,h:Math.max(...ys)-y0}}
 if(e&&e.type==='dimang'){const g=dimAngGeom490(e);
  if(g)return{x:g.I.x-g.R-500,y:g.I.y-g.R-500,w:2*g.R+1000,h:2*g.R+1000}}
 return _bbox480(e)};
// DXF/DWG 导出：bulge 段采样展开（几何保真到采样精度，不丢弧）
function sampledSwap490(fn){
 if(!ents.some(hasBulge490))return fn();
 const saved=ents;
 ents=ents.map(e=>hasBulge490(e)?{...e,pts:polySample490(e),bulges:null}:e);
 try{return fn()}finally{ents=saved}}
if(typeof buildDXF==='function'){const _b=buildDXF;
 buildDXF=function(){return sampledSwap490(_b)}}
if(typeof buildDWG==='function'){const _b=buildDWG;
 buildDWG=function(){return sampledSwap490(()=>_b())}}
// ---------- A18/A19 角度标注：延伸线+弧+箭头+文字 ----------
function dimAngGeom490(e){
 const e1=entById(e.refs&&e.refs[0]&&e.refs[0].id);
 const e2=entById(e.refs&&e.refs[1]&&e.refs[1].id);
 if(!e1||!e2||e1.x1===undefined||e2.x1===undefined)return null;
 const I=lineInt({x:e1.x1,y:e1.y1},{x:e1.x2,y:e1.y2},
                 {x:e2.x1,y:e2.y1},{x:e2.x2,y:e2.y2});
 if(!I)return null;
 // 方向：从交点指向各线较远端（标注所在侧）
 const dirOf=ent=>{
  const a={x:ent.x1,y:ent.y1},b={x:ent.x2,y:ent.y2};
  const far=Math.hypot(a.x-I.x,a.y-I.y)>Math.hypot(b.x-I.x,b.y-I.y)?a:b;
  const L=Math.hypot(far.x-I.x,far.y-I.y)||1;
  return{u:{x:(far.x-I.x)/L,y:(far.y-I.y)/L},farDist:L}};
 const d1=dirOf(e1),d2=dirOf(e2);
 const R=Math.max(420,Math.min(1600,Math.min(d1.farDist,d2.farDist)*0.45));
 let a1=Math.atan2(d1.u.y,d1.u.x),a2=Math.atan2(d2.u.y,d2.u.x);
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 let sweep=norm(a2-a1);
 if(sweep>Math.PI){const t=a1;a1=a2;a2=t;sweep=norm(a2-a1)}
 return{I,R,a1,a2:a1+sweep,sweep,
  p1:{x:I.x+R*Math.cos(a1),y:I.y+R*Math.sin(a1)},
  p2:{x:I.x+R*Math.cos(a1+sweep),y:I.y+R*Math.sin(a1+sweep)}}}
function drawDimAng490(c,e){
 const col=e.broken?'#e53935':(e.color||layerOf(e).color);
 c.strokeStyle=col;c.fillStyle=col;c.setLineDash([]);
 c.lineWidth=Math.max(5,1.2/view.s);
 const g=dimAngGeom490(e);
 if(g&&!e.broken){
  // 延伸线：顶点沿两边方向伸出弧外一截
  const ext=g.R+Math.max(160,(e.asize||180)*1.2);
  c.beginPath();
  c.moveTo(g.I.x,g.I.y);c.lineTo(g.I.x+ext*Math.cos(g.a1),g.I.y+ext*Math.sin(g.a1));
  c.moveTo(g.I.x,g.I.y);c.lineTo(g.I.x+ext*Math.cos(g.a2),g.I.y+ext*Math.sin(g.a2));
  c.stroke();
  // 标注弧
  c.beginPath();c.arc(g.I.x,g.I.y,g.R,g.a1,g.a2);c.stroke();
  // 箭头：弧两端沿切向指向外侧
  const AS=e.asize||180;
  [[g.p1,g.a1+Math.PI/2+Math.PI],[g.p2,g.a2-Math.PI/2]].forEach(([p,ta])=>{
   // p1 处箭头指向 a1 减小方向（切向角 a1-90°），p2 指向 a2 增大方向（a2+90°）
   const dir=p===g.p1?g.a1-Math.PI/2:g.a2+Math.PI/2;
   c.beginPath();c.moveTo(p.x,p.y);
   c.lineTo(p.x-AS*Math.cos(dir)+AS*0.36*Math.cos(dir+Math.PI/2),
            p.y-AS*Math.sin(dir)+AS*0.36*Math.sin(dir+Math.PI/2));
   c.lineTo(p.x-AS*Math.cos(dir)-AS*0.36*Math.cos(dir+Math.PI/2),
            p.y-AS*Math.sin(dir)-AS*0.36*Math.sin(dir+Math.PI/2));
   c.closePath();c.fill()});
  // 文字：弧中点外侧
  const am=(g.a1+g.a2)/2,tx=g.I.x+(g.R+300)*Math.cos(am),
        ty=g.I.y+(g.R+300)*Math.sin(am);
  c.font=(e.tsize||220)+'px Consolas';c.textAlign='center';
  c.fillText(e.text||fmtDim(e.value||0,1)+'°',tx,ty);
  e._tx=tx;e._ty=ty;e._R=g.R}
 else{
  c.font=(e.tsize||220)+'px Consolas';c.textAlign='left';
  c.fillText((e.text||fmtDim(e.value||0,1)+'°')+(e.broken?'（已断开）':''),
    e.x||0,e.y||0)}
 if(selSet.includes(e)){const b=bbox(e);c.strokeStyle='#fff';
  c.setLineDash([Math.max(40,7/view.s),Math.max(30,5/view.s)]);
  c.strokeRect(b.x,b.y,b.w,b.h);c.setLineDash([])}}
// ---------- A01 动态输入形态：横幅内嵌数值 + 沿线长度/光标角度，去画布重复框 ----------
function dynBanner490(){
 if(!pendingPts.length)return;
 if(!['line','poly','measure','dbl'].includes(tool))return;
 banner(tool==='line'?'直线（L）指定下一点：鼠标选点或输入'
   :'指定下一点：鼠标选点或输入')}
const _updateDyn480=window.updateDyn;
if(_updateDyn480){
 const upd=function(){_updateDyn480();
  const l1=$('dynL1'),l2=$('dynL2');
  if(l1&&l1.textContent==='长度')l1.textContent='长度=';
  if(l2&&l2.textContent==='角度°')l2.textContent='角度=';
  dynBanner490()};
 window.updateDyn=upd;
 // v450 的 pointermove 闭包按名调用 updateDyn（全局绑定），同步替换
 try{updateDyn=upd}catch(e){}}
const _drawNow480=drawNow;
drawNow=function(){
 const dup=dynInput&&pendingPts.length&&draft&&
  ['line','poly','measure','spline','leader','dim','dimlin','dimalign',
   'rect','rrect','circle','arc','polygon','ellipse'].includes(tool);
 if(dup)dynInput=false;
 try{_drawNow480()}finally{if(dup)dynInput=true}
 // 测量边界高亮（A21）
 if(window.__measureHighlight490&&window.__measureHighlight490.length>2){
  const pts=window.__measureHighlight490;
  ctx.save();ctx.strokeStyle='#ffeb3b';ctx.lineWidth=2;ctx.setLineDash([6,4]);
  ctx.beginPath();pts.forEach((p,i)=>{const s=w2s(p.x,p.y);
   i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y)});
  ctx.closePath();ctx.stroke();ctx.restore()}
 // 预览标签迷你形态：矩形长上/宽右、直线沿线长度+角度弧（index 同源）
 if(dynInput&&pendingPts.length&&draft&&window.drawPreviewLabels)
  drawPreviewLabels()};
// ---------- 工具浮板（选项形态） ----------
function panel490(title,inner){
 const p=$('toolPanel');if(!p)return null;
 p.innerHTML='<div class="tp-head"><span>'+esc(title)+
  '</span><button id="tpX">✕</button></div>'+inner;
 p.classList.add('open');
 const x=$('tpX');if(x)x.onclick=()=>p.classList.remove('open');
 return p}
function modeBtns490(items,cur){
 return items.map(([v,t])=>'<button class="mode'+(cur===v?' on':'')+
  '" data-mode="'+v+'">'+esc(t)+'</button>').join('')}
function bindModes490(p,fn){
 p.querySelectorAll('[data-mode]').forEach(b=>
  b.onclick=()=>fn(b.dataset.mode))}
const _renderToolPanel480=window.renderToolPanel;
window.renderToolPanel=function(k){
 const p=$('toolPanel');
 if(k==='rect'||k==='rrect'){
  const pp=panel490('矩形选项',
   modeBtns490([['none','普通矩形'],['chamfer','倒角 C'],['fillet','圆角 F']],
    rectOpt490.mode)+
   '<label>'+(rectOpt490.mode==='chamfer'?'倒角距离':rectOpt490.mode==='fillet'?'圆角半径':'选项值')+
   ' <span class="step"><input id="tpRectV" type="number" value="'+
   rectOpt490.v+'"></span></label>'+
   '<div style="color:#888;line-height:1.6">命令行 C/F 切换，C300/F200 定值；'+
   '指定两角点，长度/宽度可敲 3000x2000；Tab 切宽度不锁定长度（同迷你），双定尺点宽度字段填数；正方形输等值如 2500x2500，Shift 拖动锁正方形</div>');
  bindModes490(pp,v=>{rectOpt490.mode=v;renderToolPanel(k);
   banner('矩形：'+(v==='none'?'普通':v==='chamfer'?'倒角':'圆角')+
    '，指定第一个角点')});
  $('tpRectV').onchange=e=>{rectOpt490.v=Math.max(0,+e.target.value||0);
   log('矩形'+(rectOpt490.mode==='chamfer'?'倒角距离':'圆角半径')+
    ' = '+rectOpt490.v)};
  return}
 if(k==='arc'){
  const pp=panel490('圆弧画法',
   modeBtns490([['center','圆心-起点-端点'],['3p','三点弧 3P']],arcMode490));
  bindModes490(pp,v=>{arcMode490=v;pendingPts=[];draft=null;
   renderToolPanel(k);banner(arcMode490==='3p'?
    '三点弧：指定起点':'圆弧（ARC）指定圆心：鼠标选点');draw()});
  return}
 if(k==='circle'){
  const pp=panel490('圆画法',
   modeBtns490([['center','圆心-半径（D 直径）'],['2p','两点（直径端点）2P'],
    ['3p','三点 3P']],circleMode490));
  bindModes490(pp,v=>{circleMode490=v;pendingPts=[];draft=null;
   renderToolPanel(k);banner(circleMode490==='2p'?'圆：指定直径第一端点':
    circleMode490==='3p'?'圆：指定圆上第一点':'圆（C）指定圆心：鼠标选点');
   draw()});
  return}
 if(k==='poly'){
  const pp=panel490('多段线',
   modeBtns490([['line','直线段 L'],['arc','圆弧段 A']],polyMode490)+
   '<div style="color:#888;line-height:1.6">A/L 切换段型，弧段与前段相切；'+
   'C 闭合，U 退点，右键完成</div>');
  bindModes490(pp,v=>{polyMode490=v;renderToolPanel(k);
   log('多段线段型：'+(v==='arc'?'圆弧段':'直线段'))});
  return}
 if(k==='dbl'){
  const pp=panel490('双线（墙体）',
   '<label>间距 <span class="step"><input id="tpDblGap" type="number" value="'+
   dblOpt490.gap+'"></span></label>'+
   '<div style="color:#888;margin:4px 0">封口</div>'+
   modeBtns490([['both','两端封口'],['start','起点封口'],['end','终点封口'],
    ['none','不封口']],dblOpt490.cap)+
   '<div style="color:#888;margin:4px 0">对齐</div>'+
   '<div id="tpDblJust">'+modeBtns490([['center','居中'],['left','左对齐'],
    ['right','右对齐']],dblOpt490.just)+'</div>');
  pp.querySelectorAll(':scope > [data-mode]').forEach(b=>
   b.onclick=()=>{dblOpt490.cap=b.dataset.mode;renderToolPanel(k)});
  $('tpDblJust').querySelectorAll('[data-mode]').forEach(b=>
   b.onclick=()=>{dblOpt490.just=b.dataset.mode;renderToolPanel(k)});
  $('tpDblGap').onchange=e=>{dblOpt490.gap=Math.max(10,+e.target.value||240);
   toolParam=dblOpt490.gap;log('双线间距 = '+dblOpt490.gap)};
  return}
 if(k==='trim'||k==='extend'){
  const st=trimState490;
  const pp=panel490(k==='trim'?'修剪':'延伸',
   '<div style="line-height:1.9">'+
   (st&&st.phase==='boundary'
    ?'先选择'+(k==='trim'?'剪切边':'延伸边界')+'（已选 '+
     (st.bounds?st.bounds.size:0)+' 条）<br>回车确认（右键取消），点「全部」用全部图形作界'
    :'点击要'+(k==='trim'?'修剪的线段':'延伸的直线靠端部一侧')+
     '<br>边界：'+(st&&st.bounds?st.bounds.size+' 条':'全部图形'))+
   '</div><button class="full" id="tpBoundOk">确认边界（右键）</button>'+
   '<button class="full" id="tpBoundAll">全部图形作界</button>'+
   '<button class="full" id="tpBoundRe">重选边界</button>');
  $('tpBoundOk').onclick=()=>confirmBounds490();
  $('tpBoundAll').onclick=()=>{if(trimState490){
   trimState490.bounds=null;trimState490.phase='pick';
   banner(boundBanner490());renderToolPanel(k);log('边界：全部图形')}};
  $('tpBoundRe').onclick=()=>{trimState490={kind:k,phase:'boundary',
   bounds:new Set()};banner(boundBanner490());renderToolPanel(k)};
  return}
 if(k==='measure'||k==='area'||k==='measure9'){
  const segTxt=measureSegs490.length
   ?measureSegs490.map((s,i)=>'段'+(i+1)+' '+fmt(s)).join('<br>')+
    '<br><b>总计 '+fmt(measureSegs490.reduce((a,b)=>a+b,0))+' mm</b>'
   :'逐点测量，分段长度在此列出';
  const pp=panel490('提示',
   '<div style="line-height:2">切换圆弧测量　<b>A</b>'+
   (measureArc490?'（圆弧模式：点圆弧或三点定弧）':'')+
   '<br>返回上一步　<b>Ctrl+Z</b><br>完成　<b>鼠标右键</b></div>'+
   '<div style="border-top:1px solid #eee;margin-top:6px;padding-top:6px;'+
   'line-height:1.8">'+segTxt+'</div>'+
   (k==='area'
    ?'<div style="border-top:1px solid #eee;margin-top:6px;padding-top:6px">'+
     modeBtns490([['add','加面积'],['sub','减面积（洞）']],areaMode490)+
     '<div>累计面积 <b>'+fmt(areaTotal490/1e6)+' m²</b>（'+areaCount490+
     ' 块）</div><button class="full" id="tpAreaClear">面积清零</button></div>'
    :'')+
   '<button class="full" id="tpM9">测量工具（9 种）</button>');
  bindModes490(pp,v=>{areaMode490=v;renderToolPanel(k)});
  const ac=$('tpAreaClear');
  if(ac)ac.onclick=()=>{areaTotal490=0;areaCount490=0;
   window.__measureHighlight490=null;renderToolPanel(k);draw()};
  $('tpM9').onclick=()=>{if(window.measureMenu480)measureMenu480()};
  return}
 if(_renderToolPanel480)_renderToolPanel480(k);
 // A18 标注设置补「更多设置」
 if(['dim','dimlin','dimalign','dimang','dimrad','dimdia'].includes(k)&&p){
  const b=el('button','full','更多设置…');b.id='tpDimMore';
  b.onclick=dimMore490;p.appendChild(b)}};
function dimMore490(){
 const body=showModal('标注更多设置',
  '<div style="line-height:2.4;min-width:320px">'+
  '<label>精度 <select id="dmPrec">'+[0,1,2,3].map(v=>
   '<option value="'+v+'"'+(window.__dimPrec===v?' selected':'')+'>'+
   v+' 位小数</option>').join('')+'</select></label><br>'+
  '<label>文字大小 <input id="dmText" type="number" value="'+
   window.__dimText+'" style="width:90px"></label> mm<br>'+
  '<label>箭头大小 <input id="dmArrow" type="number" value="'+
   window.__dimArrow+'" style="width:90px"></label> mm<br>'+
  '<label><input type="checkbox" id="dmAuto"'+(window.__dimAuto?' checked':'')+
  '> 自动设置（按标注值定文字/箭头）</label><br>'+
  '<span style="color:#888">角度标注含延伸线/弧/双箭头，关联两线自动更新</span></div>',
  [['应用到全图',()=>{
    window.__dimPrec=+$('dmPrec').value;
    window.__dimText=Math.max(20,+$('dmText').value||170);
    window.__dimArrow=Math.max(20,+$('dmArrow').value||180);
    window.__dimAuto=$('dmAuto').checked;
    snapshot();let n=0;
    ents.forEach(e=>{if(e.type==='dim'||e.type==='dimang'){
     Object.assign(e,dimProps());n++}});
    closeModal();draw();log('标注设置已应用到全图 '+n+' 个')},true],
   ['取消',closeModal]]);
 return body}
function boundBanner490(){
 const k=trimState490?trimState490.kind:tool;
 if(trimState490&&trimState490.phase==='boundary')
  return(k==='trim'?'修剪（TR）':'延伸（EX）')+'：选择'+
   (k==='trim'?'剪切边':'延伸边界')+'，回车确认/右键取消（已选 '+
   (trimState490.bounds?trimState490.bounds.size:0)+' 条）';
 return k==='trim'?'修剪：点击要修剪的线段（边界 '+
  (trimState490&&trimState490.bounds?trimState490.bounds.size+' 条':'全部')+'）'
  :'延伸：选择图形或绘制延伸线批量延伸碰撞的图形，右键完成'}
function confirmBounds490(){
 if(!trimState490||trimState490.phase!=='boundary')return false;
 if(trimState490.bounds&&!trimState490.bounds.size)
  trimState490.bounds=null; // 未选 = 全部
 trimState490.phase='pick';setSel([]);
 banner(boundBanner490());renderToolPanel(tool);
 log('边界确认：'+(trimState490.bounds?
  trimState490.bounds.size+' 条':'全部图形'));
 return true}
// ---------- setTool / cancel ----------
const _setTool480=setTool;
setTool=function(k){
 _setTool480(k);
 if(k==='trim'||k==='extend'){
  trimState490={kind:k,phase:'boundary',bounds:new Set()};
  banner(boundBanner490());renderToolPanel(k)}
 else if(k==='arc'&&arcMode490==='3p')banner('三点弧：指定起点');
 else if(k==='circle'&&circleMode490!=='center')
  banner(circleMode490==='2p'?'圆：指定直径第一端点':'圆：指定圆上第一点');
 else if(k==='rect'&&rectOpt490.mode!=='none')
  banner('矩形（'+(rectOpt490.mode==='chamfer'?'倒角':'圆角')+
   rectOpt490.v+'）：指定第一个角点');
 else if(k==='measure'){measureSegs490=[];measureArc490=false;
  renderToolPanel(k)}
 else if(k==='poly'){polyBulges490=[]}
 if(window.updateDyn)window.updateDyn()};
const _cancel480=cancelCurrent;
cancelCurrent=function(){
 if(trimState490&&trimState490.phase==='boundary'&&
    (tool==='trim'||tool==='extend')){
  trimState490=null;setTool('select');return true}
 printWin490=null;imgWin490=null;
 return _cancel480()};
// ---------- toolClick ----------
let measureArcPts490=[];
function rectEnt490(a,b){
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
 const w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);
 if(rectOpt490.mode==='fillet')
  return{type:'rect',x,y,w,h,r:Math.min(rectOpt490.v,w/2,h/2)};
 if(rectOpt490.mode==='chamfer'){
  const c=Math.max(0,Math.min(rectOpt490.v,w/2,h/2));
  return{type:'poly',closed:true,pts:[
   {x:x+c,y},{x:x+w-c,y},{x:x+w,y:y+c},{x:x+w,y:y+h-c},
   {x:x+w-c,y:y+h},{x:x+c,y:y+h},{x,y:y+h-c},{x,y:y+c}]}}
 return{type:'rect',x,y,w,h,r:0}}
function dblEnts490(a,b){
 const gap=toolParam!==null&&toolParam!==undefined&&toolParam>0
  ?toolParam:dblOpt490.gap;
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
 const nx=-dy/len,ny=dx/len; // 左法向
 let o1,o2;
 if(dblOpt490.just==='left'){o1=0;o2=-gap}
 else if(dblOpt490.just==='right'){o1=gap;o2=0}
 else{o1=gap/2;o2=-gap/2}
 const A1={x:a.x+nx*o1,y:a.y+ny*o1},B1={x:b.x+nx*o1,y:b.y+ny*o1};
 const A2={x:a.x+nx*o2,y:a.y+ny*o2},B2={x:b.x+nx*o2,y:b.y+ny*o2};
 const gid='dbl'+Date.now()+'-'+Math.floor(Math.random()*1e6);
 if(dblOpt490.cap==='both')
  return[{type:'poly',closed:true,pts:[A1,B1,B2,A2],groupId:gid,
   dbl:{gap,cap:'both',just:dblOpt490.just}}];
 const out=[
  {type:'line',x1:A1.x,y1:A1.y,x2:B1.x,y2:B1.y,groupId:gid},
  {type:'line',x1:A2.x,y1:A2.y,x2:B2.x,y2:B2.y,groupId:gid}];
 if(dblOpt490.cap==='start')
  out.push({type:'line',x1:A1.x,y1:A1.y,x2:A2.x,y2:A2.y,groupId:gid});
 if(dblOpt490.cap==='end')
  out.push({type:'line',x1:B1.x,y1:B1.y,x2:B2.x,y2:B2.y,groupId:gid});
 out[0].dbl={gap,cap:dblOpt490.cap,just:dblOpt490.just};
 return out}
const _toolClick480=toolClick;
toolClick=function(p,ev){
 const before=ents.length;
 const fixLayers=()=>{ // E07 落层随当前层（标注/文字不再写死 3/4）
  for(let i=before;i<ents.length;i++){const e=ents[i];
   if(['dim','dimang','leader','text'].includes(e.type)&&
      (e.layer===3||e.layer===4))e.layer=curLayer}};
 // E05/E06 窗口范围
 if(tool==='printwin'||tool==='imgwin'){
  pendingPts.push(p);
  if(pendingPts.length===2){
   const a=pendingPts[0],b=pendingPts[1];
   const region={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),
    w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)};
   pendingPts=[];draft=null;
   if(tool==='printwin'){printWin490=region;setTool('select');
    printDialog490('window')}
   else{imgWin490=region;setTool('select');imageDialog490('window')}}
  else banner('指定窗口另一角点');
  return}
 // A05 三点弧
 if(tool==='arc'&&arcMode490==='3p'){
  pendingPts.push(p);
  if(pendingPts.length===3){
   const arc=arcFrom3_490(pendingPts[0],pendingPts[1],pendingPts[2]);
   pendingPts=[];draft=null;
   if(!arc){log('三点弧：三点共线，无解');banner('三点弧：指定起点');return}
   snapshot();addEnt(arc);banner('三点弧：指定起点');
   log('三点弧完成，半径 '+fmt(arc.r));draw()}
  else banner(pendingPts.length===1?'三点弧：指定弧上一点':'三点弧：指定端点');
  return}
 // A06 圆两点/三点
 if(tool==='circle'&&circleMode490!=='center'){
  pendingPts.push(p);
  const need=circleMode490==='2p'?2:3;
  if(pendingPts.length===need){
   let ent=null;
   if(need===2){const a=pendingPts[0],b=pendingPts[1];
    ent={type:'circle',x:(a.x+b.x)/2,y:(a.y+b.y)/2,
     r:Math.hypot(b.x-a.x,b.y-a.y)/2}}
   else{const c=circum490(pendingPts[0],pendingPts[1],pendingPts[2]);
    if(c)ent={type:'circle',x:c.x,y:c.y,r:c.r}}
   pendingPts=[];draft=null;
   if(!ent||!(ent.r>0)){log('圆：点共线/重合，无解');
    banner(circleMode490==='2p'?'圆：指定直径第一端点':'圆：指定圆上第一点');
    return}
   snapshot();addEnt(ent);
   banner(circleMode490==='2p'?'圆：指定直径第一端点':'圆：指定圆上第一点');
   log('圆完成（'+need+'点），半径 '+fmt(ent.r));draw()}
  else banner('圆：指定第 '+(pendingPts.length+1)+' 点');
  return}
 // A04 矩形选项
 if((tool==='rect'||tool==='rrect')&&pendingPts.length===1&&
    rectOpt490.mode!=='none'){
  const a=pendingPts[0];pendingPts=[];draft=null;snapshot();
  addEnt(rectEnt490(a,p));
  banner('矩形（'+(rectOpt490.mode==='chamfer'?'倒角':'圆角')+
   rectOpt490.v+'）：指定第一个角点');
  log('矩形完成（'+(rectOpt490.mode==='chamfer'?'倒角':'圆角')+
   rectOpt490.v+'）');draw();return}
 // A11 双线封口/对齐
 if(tool==='dbl'&&pendingPts.length===1){
  const a=pendingPts[0];pendingPts=[];draft=null;snapshot();
  const list=dblEnts490(a,p);list.forEach(e=>addEnt(e));
  banner('双线（DBL）指定起点：鼠标选点');
  log('双线完成，间距 '+list[0].dbl.gap+'，封口 '+dblOpt490.cap+
   '，对齐 '+dblOpt490.just);draw();return}
 // A12 修剪/延伸边界选择
 if((tool==='trim'||tool==='extend')&&trimState490){
  if(trimState490.phase==='boundary'){
   const e=hit(p,true);
   if(!e)return log('边界选择：未点中图形（回车确认，全部作界点浮板）');
   if(trimState490.bounds.has(e.id))trimState490.bounds.delete(e.id);
   else trimState490.bounds.add(e.id);
   setSel(ents.filter(x=>trimState490.bounds.has(x.id)));
   banner(boundBanner490());renderToolPanel(tool);return}
  if(tool==='trim')trim490(p,trimState490.bounds);
  else extend490(p,trimState490.bounds);
  return}
 // A21 圆弧测量
 if(tool==='measure'&&measureArc490){
  const e=hit(p,true);
  if(e&&(e.type==='arc'||e.type==='circle')&&!measureArcPts490.length){
   const sweep=e.type==='circle'?Math.PI*2:
    ((e.a2-e.a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
   const len=e.r*sweep;measureSegs490.push(len);
   log('测弧长 '+fmt(len)+' mm，半径 '+fmt(e.r)+
    '，圆心角 '+fmt(sweep*180/Math.PI)+'°');
   banner('测弧长 '+fmt(len)+' mm（继续点圆弧/三点定弧，A 切回直线）');
   renderToolPanel('measure');return}
  measureArcPts490.push(p);
  if(measureArcPts490.length===3){
   const arcPts=[...measureArcPts490];
   const arc=arcFrom3_490(...arcPts);
   measureArcPts490=[];
   if(!arc)return log('测弧：三点共线，无解');
   const sweep=arc.a2-arc.a1,len=arc.r*sweep;
   measureSegs490.push(len);
   log('测弧长（三点）'+fmt(len)+' mm，半径 '+fmt(arc.r)+
    '，弦长 '+fmt(Math.hypot(p.x-arcPts[0].x,p.y-arcPts[0].y)));
   banner('测弧长 '+fmt(len)+' mm（A 切回直线测量）');
   renderToolPanel('measure')}
  else banner('测弧：指定第 '+(measureArcPts490.length+1)+' 点（或点圆弧）');
  return}
 // A09 多段线弧段：记录 bulge 后走原点击
 if(tool==='poly'&&pendingPts.length){
  const prev=pendingPts[pendingPts.length-1];
  let b=0;
  if(polyMode490==='arc'){
   if(pendingPts.length>=2){
    const pp=pendingPts[pendingPts.length-2];
    b=bulgeFromTangent490(prev,{x:prev.x-pp.x,y:prev.y-pp.y},p)}
   else b=0.4142}
  polyBulges490.push(b)}
 _toolClick480(p,ev);
 fixLayers();
 if(tool==='measure'&&pendingPts.length>=2){
  const a=pendingPts[pendingPts.length-2],b=pendingPts[pendingPts.length-1];
  measureSegs490.push(Math.hypot(b.x-a.x,b.y-a.y));
  renderToolPanel('measure')}
 dynBanner490()};
// ---------- updateDraft 预览 ----------
const _updateDraft480=updateDraft;
updateDraft=function(p){
 if(tool==='arc'&&arcMode490==='3p'&&pendingPts.length){
  if(pendingPts.length===1)
   draft={type:'line',x1:pendingPts[0].x,y1:pendingPts[0].y,
    x2:p.x,y2:p.y,layer:curLayer};
  else{const arc=arcFrom3_490(pendingPts[0],pendingPts[1],p);
   draft=arc?{...arc,layer:curLayer}:null}
  return}
 if(tool==='circle'&&circleMode490!=='center'&&pendingPts.length){
  if(circleMode490==='2p'){const a=pendingPts[0];
   draft={type:'circle',x:(a.x+p.x)/2,y:(a.y+p.y)/2,
    r:Math.hypot(p.x-a.x,p.y-a.y)/2,layer:curLayer}}
  else if(pendingPts.length===1)
   draft={type:'line',x1:pendingPts[0].x,y1:pendingPts[0].y,
    x2:p.x,y2:p.y,layer:curLayer};
  else{const c=circum490(pendingPts[0],pendingPts[1],p);
   draft=c?{type:'circle',x:c.x,y:c.y,r:c.r,layer:curLayer}:null}
  return}
 if((tool==='rect')&&pendingPts.length===1&&rectOpt490.mode!=='none'){
  draft={...rectEnt490(pendingPts[0],p),layer:curLayer};return}
 if(tool==='dbl'&&pendingPts.length===1){
  const list=dblEnts490(pendingPts[0],p);
  draft=list.length===1?{...list[0],layer:curLayer}
   :{type:'poly',closed:false,layer:curLayer,
     pts:list.flatMap(l=>[{x:l.x1,y:l.y1},{x:l.x2,y:l.y2}]),
     _segs:list.map(l=>[{x:l.x1,y:l.y1},{x:l.x2,y:l.y2}])};
  return}
 if(tool==='poly'&&pendingPts.length&&polyMode490==='arc'){
  const prev=pendingPts[pendingPts.length-1];let b=0.4142;
  if(pendingPts.length>=2){const pp=pendingPts[pendingPts.length-2];
   b=bulgeFromTangent490(prev,{x:prev.x-pp.x,y:prev.y-pp.y},p)}
  draft={type:'poly',closed:false,layer:curLayer,
   pts:[...pendingPts,p],bulges:[...polyBulges490,b]};
  return}
 if((tool==='printwin'||tool==='imgwin')&&pendingPts.length===1){
  const a=pendingPts[0];
  draft={type:'rect',x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),
   w:Math.abs(p.x-a.x),h:Math.abs(p.y-a.y),r:0,layer:curLayer,
   color:'#ff9800'};return}
 _updateDraft480(p)};
// ---------- finishPending ----------
const _finishPending480=finishPending;
finishPending=function(closeIt){
 if(tool==='poly'&&pendingPts.length>1&&polyBulges490.some(b=>b)){
  const pts=[...pendingPts],bulges=[...polyBulges490];
  if(closeIt&&polyMode490==='arc'&&pts.length>2){
   const last=pts[pts.length-1],pp=pts[pts.length-2];
   bulges.push(bulgeFromTangent490(last,
    {x:last.x-pp.x,y:last.y-pp.y},pts[0]))}
  snapshot();
  addEnt({type:'poly',pts,closed:!!closeIt,bulges});
  log('多段线完成（含圆弧段 '+bulges.filter(b=>b).length+' 段）');
  pendingPts=[];polyBulges490=[];draft=null;
  banner(TOOL_BANNER.poly[0]);draw();return}
 if(tool==='area'&&pendingPts.length>2){
  const pts=[...pendingPts];let a=0;
  for(let i=0;i<pts.length;i++){const q=pts[i],r=pts[(i+1)%pts.length];
   a+=q.x*r.y-r.x*q.y}
  a=Math.abs(a/2);
  areaTotal490+=areaMode490==='sub'?-a:a;areaCount490++;
  window.__measureHighlight490=pts;
  log('测量面积 '+(areaMode490==='sub'?'减':'加')+' '+fmt(a/1e6)+
   ' m²，累计 '+fmt(areaTotal490/1e6)+' m²（'+areaCount490+' 块）');
  pendingPts=[];draft=null;banner(TOOL_BANNER.area[0]);
  renderToolPanel('area');draw();return}
 if(tool==='measure'){
  if(measureSegs490.length)
   log('测量总计 '+fmt(measureSegs490.reduce((x,y)=>x+y,0))+' mm（'+
    measureSegs490.length+' 段）')}
 _finishPending480(closeIt);
 if(tool==='poly')polyBulges490=[]};
// ---------- handleParamInput 选项 ----------
const _handleParam480=handleParamInput;
handleParamInput=function(v){
 v=String(v||'').trim();const up=v.toUpperCase();
 if((tool==='trim'||tool==='extend')&&trimState490&&
    trimState490.phase==='boundary'){
  if(up==='ALL'){trimState490.bounds=null;trimState490.phase='pick';
   banner(boundBanner490());renderToolPanel(tool);
   log('边界：全部图形');return true}
  if(up==='OK'||up===''){confirmBounds490();return true}}
 if(tool==='rect'||tool==='rrect'){
  let m=up.match(/^([CF])(\d*\.?\d*)$/);
  if(m){rectOpt490.mode=m[1]==='C'?'chamfer':'fillet';
   if(m[2])rectOpt490.v=+m[2];
   renderToolPanel('rect');
   banner('矩形（'+(m[1]==='C'?'倒角':'圆角')+rectOpt490.v+
    '）：指定第一个角点');
   log('矩形选项 '+(m[1]==='C'?'倒角':'圆角')+' = '+rectOpt490.v);
   return true}
  if(up==='NONE'||up==='N'){rectOpt490.mode='none';
   renderToolPanel('rect');banner(TOOL_BANNER.rect[0]);return true}
  if(!pendingPts.length&&rectOpt490.mode!=='none'&&
     /^-?\d*\.?\d+$/.test(v)){rectOpt490.v=Math.abs(+v);
   renderToolPanel('rect');log('矩形选项值 = '+rectOpt490.v);return true}}
 if(tool==='arc'&&(up==='3P'||up==='CE')){
  arcMode490=up==='3P'?'3p':'center';pendingPts=[];draft=null;
  renderToolPanel('arc');
  banner(arcMode490==='3p'?'三点弧：指定起点':'圆弧（ARC）指定圆心：鼠标选点');
  return true}
 if(tool==='circle'&&['2P','3P','CE'].includes(up)){
  circleMode490=up==='CE'?'center':up.toLowerCase();
  pendingPts=[];draft=null;renderToolPanel('circle');
  banner(circleMode490==='2p'?'圆：指定直径第一端点':
   circleMode490==='3p'?'圆：指定圆上第一点':'圆（C）指定圆心：鼠标选点');
  return true}
 if(tool==='poly'&&pendingPts.length&&(up==='A'||up==='L')){
  polyMode490=up==='A'?'arc':'line';renderToolPanel('poly');
  banner('多段线：'+(up==='A'?'圆弧段（与前段相切）':'直线段')+
   '，指定下一点，C 闭合，右键完成');
  log('多段线段型 '+(up==='A'?'圆弧':'直线'));return true}
 if(tool==='poly'&&(up==='U'||up==='UNDO')&&pendingPts.length){
  polyBulges490.pop();return _handleParam480(v)}
 if(tool==='dbl'&&up==='CAP'){
  const order=['both','start','end','none'];
  dblOpt490.cap=order[(order.indexOf(dblOpt490.cap)+1)%4];
  renderToolPanel('dbl');log('双线封口 = '+dblOpt490.cap);return true}
 if((tool==='fillet'||tool==='chamfer')){
  const m=up.match(/^R(\d*\.?\d+)$/);
  if(m){toolParam=+m[1];
   log((tool==='fillet'?'圆角半径':'倒角距离')+' = '+toolParam);
   return true}}
 if(tool==='measure'&&up==='A'){
  measureArc490=!measureArc490;measureArcPts490=[];
  banner(measureArc490?'测弧：点圆弧，或三点定弧（A 切回）':
   TOOL_BANNER.measure[0]);
  renderToolPanel('measure');return true}
 return _handleParam480(v)};
// 选项键直达（画布焦点时，不进命令栏）
addEventListener('keydown',e=>{
 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||
    e.ctrlKey||e.metaKey||e.altKey)return;
 const k=e.key.toUpperCase();
 if((tool==='trim'||tool==='extend')&&trimState490&&
    trimState490.phase==='boundary'&&e.key==='Enter'){
  e.preventDefault();e.stopPropagation();confirmBounds490();return}
 if(tool==='poly'&&pendingPts.length&&(k==='A'||k==='L')){
  e.preventDefault();e.stopPropagation();handleParamInput(k);return}
 if(tool==='measure'&&k==='A'){
  e.preventDefault();e.stopPropagation();handleParamInput('A');return}
 if((tool==='rect')&&!pendingPts.length&&(k==='C'||k==='F')){
  e.preventDefault();e.stopPropagation();handleParamInput(k);return}
},true);
cv.addEventListener('pointerdown',e=>{
 if(e.button===2&&(tool==='trim'||tool==='extend')&&trimState490&&
    trimState490.phase==='boundary'){
  e.preventDefault();e.stopPropagation();
  suppressCtxUntil=Date.now()+800;confirmBounds490()}
},true);
// ---------- A12 修剪/延伸（指定边界） ----------
function boundEnts490(bounds,exclude){
 if(!bounds)return ents.filter(e=>e!==exclude&&layerOf(e).vis&&!layerOf(e).frozen);
 return ents.filter(e=>e!==exclude&&bounds.has(e.id)&&
  layerOf(e).vis&&!layerOf(e).frozen)}
function trim490(p,bounds){
 if(!bounds){trimAt(p);return}
 const e=hit(p);if(!e)return log('修剪：未点中图形');
 if(lockedGuard(e))return;
 if(e.type==='equip'||e.type==='text')
  return log('修剪：设备/文字不支持（已如实标注）');
 const others=boundEnts490(bounds,e);
 if(e.type==='circle'||e.type==='arc'||e.type==='ellipse'){
  const segs=entSegs(e),cuts=[];
  for(const o of others)for(const s1 of segs)for(const s2 of entSegs(o)){
   const r=segInt(s1[0],s1[1],s2[0],s2[1]);
   if(r&&r.t>=0&&r.t<=1&&r.u>=0&&r.u<=1)cuts.push({x:r.x,y:r.y})}
  const uniq=[];
  for(const c of cuts)if(!uniq.some(q=>Math.hypot(q.x-c.x,q.y-c.y)<1))
   uniq.push(c);
  if(uniq.length<2)
   return log('修剪：与所选边界交点不足 2 个（'+uniq.length+'），未修改');
  const ang=q=>{let a=Math.atan2(q.y-e.y,q.x-e.x);
   if(a<0)a+=Math.PI*2;return a};
  const sorted=uniq.map(q=>({q,a:ang(q)})).sort((m,n)=>m.a-n.a);
  const clickA=ang(p);let delIdx=sorted.length-1;
  for(let i=0;i<sorted.length;i++){
   const span=(sorted[(i+1)%sorted.length].a-sorted[i].a+Math.PI*2)%(Math.PI*2);
   const rel=(clickA-sorted[i].a+Math.PI*2)%(Math.PI*2);
   if(rel<=span){delIdx=i;break}}
  snapshot();ents=ents.filter(x=>x!==e);
  const rx=e.rx||e.r,ry=e.ry||e.r;
  for(let i=0;i<sorted.length;i++){
   if(i===delIdx)continue;
   const a1=sorted[i].a;
   let a2=sorted[(i+1)%sorted.length].a;if(a2<=a1)a2+=Math.PI*2;
   if(e.type==='ellipse'||rx!==ry){
    const pts=[],n=Math.max(8,Math.ceil((a2-a1)/0.08));
    for(let k2=0;k2<=n;k2++){const a=a1+(a2-a1)*k2/n;
     pts.push({x:e.x+rx*Math.cos(a),y:e.y+ry*Math.sin(a)})}
    ents.push({id:nextId++,type:'poly',pts,closed:false,
     layer:e.layer,color:e.color})}
   else ents.push({id:nextId++,type:'arc',x:e.x,y:e.y,r:e.r,a1,a2,
     layer:e.layer,color:e.color})}
  setSel([]);draw();
  log('修剪完成（所选边界，交点 '+uniq.length+'）');return}
 // 直线/矩形/多段线
 let pts,closed=false;
 if(e.type==='line')pts=[{x:e.x1,y:e.y1},{x:e.x2,y:e.y2}];
 else if(e.type==='rect'){const{x,y,w,h}=e;closed=true;
  pts=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]}
 else if(e.pts){pts=hasBulge490(e)?polySample490(e):e.pts.map(q=>({...q}));
  closed=!!e.closed}
 else return log('修剪：'+e.type+' 不支持（已如实标注）');
 const segCount=closed?pts.length:pts.length-1;
 let best=null;
 for(let i=0;i<segCount;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],r=distSeg(p,a,b);
  if(!best||r.d<best.d)best={i,a,b,t:r.t,d:r.d}}
 const cuts=[];
 for(const o of others)for(const s2 of entSegs(o)){
  const r=segInt(best.a,best.b,s2[0],s2[1]);
  if(r&&r.t>0.001&&r.t<0.999&&r.u>=-0.001&&r.u<=1.001)cuts.push(r.t)}
 if(!cuts.length)
  return log('修剪：该段与所选边界无交点，未修改');
 cuts.sort((a,b)=>a-b);
 let lo=0,hi=1;
 for(const t of cuts){if(t<best.t)lo=Math.max(lo,t);else hi=Math.min(hi,t)}
 const pt=t=>({x:best.a.x+(best.b.x-best.a.x)*t,
               y:best.a.y+(best.b.y-best.a.y)*t});
 snapshot();ents=ents.filter(x=>x!==e);
 const mk=list=>{if(list.length<2)return;
  if(e.type==='line'&&list.length===2)
   ents.push({id:nextId++,type:'line',x1:list[0].x,y1:list[0].y,
    x2:list[1].x,y2:list[1].y,layer:e.layer,color:e.color});
  else ents.push({id:nextId++,type:'poly',pts:list,closed:false,
    layer:e.layer,color:e.color,groupId:e.groupId})};
 if(closed){
  // 从 hi 交点绕行到 lo 交点，单条开放多段线
  const out=[pt(hi)];
  for(let k2=1;k2<=pts.length;k2++){
   const idx=(best.i+k2)%pts.length;
   if(idx===best.i)break;out.push({...pts[idx]})}
  out.push(pt(lo));mk(out)}
 else{
  const head=pts.slice(0,best.i+1);if(lo>0)head.push(pt(lo));
  const tail=[];if(hi<1)tail.push(pt(hi));
  tail.push(...pts.slice(best.i+1));
  mk(head);mk(tail)}
 setSel([]);draw();log('修剪完成（所选边界 '+bounds.size+' 条）')}
function extend490(p,bounds){
 if(!bounds){extendAt(p);return}
 const e=hit(p);if(!e)return log('延伸：未点中图形');
 if(lockedGuard(e))return;
 const others=boundEnts490(bounds,e);
 if(e.type==='arc'){
  // 弧端延伸到与边界的交点（同圆）
  const ends=[{a:e.a1,p:{x:e.x+e.r*Math.cos(e.a1),y:e.y+e.r*Math.sin(e.a1)}},
              {a:e.a2,p:{x:e.x+e.r*Math.cos(e.a2),y:e.y+e.r*Math.sin(e.a2)}}];
  const nearStart=Math.hypot(p.x-ends[0].p.x,p.y-ends[0].p.y)<
   Math.hypot(p.x-ends[1].p.x,p.y-ends[1].p.y);
  const cand=[];
  for(const o of others)for(const s of entSegs(o)){
   // 线段与圆交点
   const dx=s[1].x-s[0].x,dy=s[1].y-s[0].y;
   const fx=s[0].x-e.x,fy=s[0].y-e.y;
   const A=dx*dx+dy*dy,B=2*(fx*dx+fy*dy),C=fx*fx+fy*fy-e.r*e.r;
   const disc=B*B-4*A*C;if(disc<0||!A)continue;
   for(const sg of[1,-1]){const t=(-B+sg*Math.sqrt(disc))/(2*A);
    if(t>=-0.001&&t<=1.001){
     const q={x:s[0].x+t*dx,y:s[0].y+t*dy};
     cand.push(Math.atan2(q.y-e.y,q.x-e.x))}}}
  const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
  let best=null;
  for(const a of cand){
   const delta=nearStart?norm(e.a1-a):norm(a-e.a2);
   if(delta>0.001&&delta<Math.PI*1.5&&(!best||delta<best.delta))
    best={a,delta}}
  if(!best)return log('延伸：该方向与所选边界无交点，未修改');
  snapshot();
  if(nearStart)e.a1=e.a1-best.delta;else e.a2=e.a2+best.delta;
  draw();log('延伸完成（圆弧，所选边界）');return}
 if(e.type!=='line'&&!(e.pts&&!e.closed))
  return log('延伸：暂支持直线/开放多段线/圆弧，'+e.type+' 不支持');
 let a,b;
 if(e.type==='line'){a={x:e.x1,y:e.y1};b={x:e.x2,y:e.y2}}
 else{a=e.pts[e.pts.length-2];b=e.pts[e.pts.length-1]}
 const nearA=Math.hypot(p.x-a.x,p.y-a.y)<Math.hypot(p.x-b.x,p.y-b.y);
 const from=nearA?b:a,to=nearA?a:b;
 let best=null;
 for(const o of others)for(const s2 of entSegs(o)){
  const r=segInt(from,to,s2[0],s2[1]);
  if(r&&r.t>1.001&&r.u>=-0.001&&r.u<=1.001)
   if(!best||r.t<best.t)best=r}
 if(!best)return log('延伸：该方向与所选边界无交点，未修改');
 snapshot();
 if(e.type==='line'){
  if(nearA){e.x1=best.x;e.y1=best.y}else{e.x2=best.x;e.y2=best.y}}
 else if(nearA)e.pts[0]={x:best.x,y:best.y};
 else e.pts[e.pts.length-1]={x:best.x,y:best.y};
 draw();log('延伸完成到所选边界交点 ('+Math.round(best.x)+','+
  Math.round(best.y)+')')}
// ---------- A13 倒圆角：圆/弧 + 多段线/矩形顶点 ----------
let filletClick490=null;
function vertexOp490(e,click,kind,r){
 let pts,closed;
 if(e.type==='rect'){const{x,y,w,h}=e;closed=true;
  pts=[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]}
 else if(e.type==='poly'){pts=e.pts.map(q=>({...q}));closed=!!e.closed}
 else return false;
 let vi=0,bd=1e18;
 pts.forEach((q,i)=>{const d=Math.hypot(q.x-click.x,q.y-click.y);
  if(d<bd){bd=d;vi=i}});
 const n=pts.length;
 if(!closed&&(vi===0||vi===n-1))
  return log('顶点'+(kind==='fillet'?'圆角':'倒角')+'：端点无相邻边');
 const V=pts[vi],P=pts[(vi-1+n)%n],N=pts[(vi+1)%n];
 const u1={x:P.x-V.x,y:P.y-V.y},u2={x:N.x-V.x,y:N.y-V.y};
 const l1=Math.hypot(u1.x,u1.y),l2=Math.hypot(u2.x,u2.y);
 if(!l1||!l2)return false;
 const cos=Math.max(-1,Math.min(1,(u1.x*u2.x+u1.y*u2.y)/(l1*l2)));
 const theta=Math.acos(cos);
 if(theta<0.01||theta>Math.PI-0.01)return log('顶点夹角异常，无解');
 let d=kind==='fillet'?r/Math.tan(theta/2):r;
 d=Math.min(d,l1*0.9,l2*0.9);
 const c1={x:V.x+u1.x/l1*d,y:V.y+u1.y/l1*d};
 const c2={x:V.x+u2.x/l2*d,y:V.y+u2.y/l2*d};
 const bulge=kind==='fillet'
  ?bulgeFromTangent490(c1,{x:V.x-c1.x,y:V.y-c1.y},c2):0;
 // 组装新 pts/bulges：以 vi 为界展开
 const order=[]; // [pt, bulgeToNext]
 const start=closed?0:0;
 const seq=[];
 for(let k2=0;k2<n;k2++){const i=(start+k2)%n;seq.push(i)}
 const outPts=[],outBulges=[];
 const oldBulges=e.bulges||[];
 for(const i of seq){
  if(i===vi){
   outPts.push(c1);outBulges.push(bulge);
   outPts.push(c2);
   outBulges.push(closed||vi<n-1?(oldBulges[vi]||0):0);
  }else{
   outPts.push(pts[i]);
   outBulges.push(oldBulges[i]||0)}}
 // 修正 c1 前一段 bulge：原 (vi-1)->vi 段改为到 c1（直线段 bulge 0 近似）
 const idxC1=outPts.indexOf(c1);
 if(idxC1>0)outBulges[idxC1-1]=0;
 else if(closed)outBulges[outBulges.length-1]=0;
 snapshot();
 const ne={id:e.id,type:'poly',pts:outPts,closed,bulges:outBulges,
  layer:e.layer,color:e.color,groupId:e.groupId};
 ents=ents.map(x=>x===e?ne:x);
 setSel([]);draw();
 log((kind==='fillet'?'倒圆角':'倒直角')+'完成（顶点，'+
  (kind==='fillet'?'半径':'距离')+' '+r+'）');
 return true}
function trimArcTo490(e,T,click){
 const angT=Math.atan2(T.y-e.y,T.x-e.x);
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 const sweep=norm(e.a2-e.a1)||Math.PI*2;
 const relT=norm(angT-e.a1),relC=norm(Math.atan2(click.y-e.y,click.x-e.x)-e.a1);
 if(relT<=sweep){ // T 在弧上：保留含 click 的一侧
  if(relC<=relT)e.a2=e.a1+relT;
  else e.a1=e.a1+relT,e.a2=e.a1+(sweep-relT)}
 else{ // T 不在弧上：延伸近端到 T
  if(norm(e.a1-angT)<norm(angT-e.a2))e.a1=angT;
  else e.a2=e.a1+sweep+norm(angT-e.a2)}}
function filletCurve490(e1,c1,e2,c2,r){
 const desc=(e,click)=>e.type==='line'
  ?{kind:'line',e,click,a:{x:e.x1,y:e.y1},b:{x:e.x2,y:e.y2}}
  :{kind:'circ',e,click,cx:e.x,cy:e.y,R:e.r};
 const d1=desc(e1,c1),d2=desc(e2,c2);
 const candidates=[];
 const lineCirc=(ld,cd)=>{
  const dx=ld.b.x-ld.a.x,dy=ld.b.y-ld.a.y,L=Math.hypot(dx,dy)||1;
  const nx=-dy/L,ny=dx/L;
  for(const s of[1,-1])for(const RR of[cd.R+r,Math.abs(cd.R-r)]){
   // 偏移线 a+s*r*n + t*dir 与圆心距 RR
   const ox=ld.a.x+s*r*nx,oy=ld.a.y+s*r*ny;
   const fx=ox-cd.cx,fy=oy-cd.cy;
   const ux=dx/L,uy=dy/L;
   const B=2*(fx*ux+fy*uy),C=fx*fx+fy*fy-RR*RR;
   const disc=B*B-4*C;if(disc<0)continue;
   for(const sg of[1,-1]){
    const t=(-B+sg*Math.sqrt(disc))/2;
    candidates.push({x:ox+t*ux,y:oy+t*uy})}}};
 const circCirc=(A,B)=>{
  for(const RA of[A.R+r,Math.abs(A.R-r)])
  for(const RB of[B.R+r,Math.abs(B.R-r)]){
   const dx=B.cx-A.cx,dy=B.cy-A.cy,D=Math.hypot(dx,dy);
   if(!D||D>RA+RB||D<Math.abs(RA-RB))continue;
   const a=(RA*RA-RB*RB+D*D)/(2*D);
   const h=Math.sqrt(Math.max(0,RA*RA-a*a));
   const xm=A.cx+a*dx/D,ym=A.cy+a*dy/D;
   candidates.push({x:xm-h*dy/D,y:ym+h*dx/D});
   candidates.push({x:xm+h*dy/D,y:ym-h*dx/D})}};
 if(d1.kind==='line'&&d2.kind==='circ')lineCirc(d1,d2);
 else if(d1.kind==='circ'&&d2.kind==='line')lineCirc(d2,d1);
 else if(d1.kind==='circ'&&d2.kind==='circ')circCirc(d1,d2);
 else return false;
 const tangent=(d,C)=>{
  if(d.kind==='line'){
   const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y,L2=dx*dx+dy*dy||1;
   const t=((C.x-d.a.x)*dx+(C.y-d.a.y)*dy)/L2;
   return{p:{x:d.a.x+t*dx,y:d.a.y+t*dy},t}}
  const dx=d.cx-C.x,dy=d.cy-C.y,L=Math.hypot(dx,dy)||1;
  // 切点在圆心连线上，距 d 圆心 R
  return{p:{x:d.cx-dx/L*d.R,y:d.cy-dy/L*d.R},t:0.5}};
 let best=null;
 for(const C of candidates){
  const T1=tangent(d1,C),T2=tangent(d2,C);
  if(d1.kind==='line'&&(T1.t<-0.05||T1.t>1.05))continue;
  if(d2.kind==='line'&&(T2.t<-0.05||T2.t>1.05))continue;
  const score=Math.hypot(T1.p.x-c1.x,T1.p.y-c1.y)+
   Math.hypot(T2.p.x-c2.x,T2.p.y-c2.y)+
   0.1*Math.hypot(C.x-(c1.x+c2.x)/2,C.y-(c1.y+c2.y)/2);
  if(!best||score<best.score)best={C,T1:T1.p,T2:T2.p,score}}
 if(!best)return log('倒圆角：半径 '+r+' 无相切解，未修改'),true;
 snapshot();
 const trimDesc=(d,T)=>{
  if(d.kind==='line'){
   const da=Math.hypot(d.a.x-d.click.x,d.a.y-d.click.y);
   const db=Math.hypot(d.b.x-d.click.x,d.b.y-d.click.y);
   if(da<db){d.e.x2=T.x;d.e.y2=T.y}else{d.e.x1=T.x;d.e.y1=T.y}}
  else if(d.e.type==='circle'){
   const a=Math.atan2(T.y-d.e.y,T.x-d.e.x);
   d.e.type='arc';d.e.a1=a;d.e.a2=a+Math.PI*2-0.0001}
  else trimArcTo490(d.e,T,d.click)};
 trimDesc(d1,best.T1);trimDesc(d2,best.T2);
 let a1=Math.atan2(best.T1.y-best.C.y,best.T1.x-best.C.x);
 let a2=Math.atan2(best.T2.y-best.C.y,best.T2.x-best.C.x);
 const norm=a=>((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 if(norm(a2-a1)>Math.PI){const t=a1;a1=a2;a2=t}
 if(a2<a1)a2+=Math.PI*2;
 ents.push({id:nextId++,type:'arc',x:best.C.x,y:best.C.y,r,a1,a2,
  layer:e1.layer,color:e1.color});
 setSel([]);draw();
 log('倒圆角完成，半径 '+r+'（'+e1.type+'/'+e2.type+' 相切真弧）');
 return true}
const _cornerOp480=cornerOp;
cornerOp=function(p,kind){
 const e=hit(p);
 if(!e)return log((kind==='fillet'?'倒圆角':'倒直角')+'：未点中图形');
 if(lockedGuard(e))return;
 const r=toolParam!==null&&toolParam!==undefined?toolParam:300;
 if(!pendingEnt){
  if(!['line','circle','arc','poly','rect'].includes(e.type))
   return log((kind==='fillet'?'倒圆角':'倒直角')+'：'+e.type+
    ' 不支持（已如实标注）');
  pendingEnt=e;filletClick490={...p};setSel([e]);
  banner(TOOL_BANNER[kind][1]+'（半径/距离敲数值或 R300）');
  log('已选第一个图形（'+e.type+'），再选第二个');return}
 const e1=pendingEnt,c1=filletClick490||p;
 pendingEnt=null;filletClick490=null;
 if(e1===e){
  if(e.type==='poly'||e.type==='rect'){
   if(vertexOp490(e,c1,kind,r))
    banner(TOOL_BANNER[kind][0]);
   return}
  return log('不能选同一个图形')}
 if(e1.type==='line'&&e.type==='line'){
  pendingEnt=e1;_cornerOp480(p,kind);return}
 if(kind==='chamfer')
  return log('倒直角：圆/弧暂不支持，请用倒圆角（已如实标注）');
 if((e1.type==='poly'||e1.type==='rect')&&e===e1)return;
 if(['poly','rect'].includes(e1.type)||['poly','rect'].includes(e.type)){
  // 多段线/矩形与其它图形：按顶点处理被点中的那个
  const target=['poly','rect'].includes(e.type)?e:e1;
  const click=target===e?p:c1;
  if(vertexOp490(target,click,kind,r))banner(TOOL_BANNER[kind][0]);
  return}
 if(filletCurve490(e1,c1,e,p,r))banner(TOOL_BANNER[kind][0])};
// 圆角/倒角浮板（半径可视）
const _renderToolPanel490a=window.renderToolPanel;
window.renderToolPanel=function(k){
 if(k==='fillet'||k==='chamfer'){
  const pp=panel490(k==='fillet'?'倒圆角':'倒直角',
   '<label>'+(k==='fillet'?'半径':'距离')+
   ' <span class="step"><input id="tpFilletR" type="number" value="'+
   (toolParam!==null&&toolParam!==undefined?toolParam:300)+'"></span></label>'+
   '<div style="color:#888;line-height:1.6">支持直线/圆/圆弧两两相切，'+
   '多段线/矩形点顶点；命令行 R300 定值</div>');
  $('tpFilletR').onchange=e=>{toolParam=Math.max(0,+e.target.value||0);
   log((k==='fillet'?'圆角半径':'倒角距离')+' = '+toolParam)};
  return}
 _renderToolPanel490a(k)};
// ---------- A18 智能标注：多段线段 / 角度识别 ----------
const _smartDimClick480=smartDimClick;
smartDimClick=function(p){
 if(smartDim){_smartDimClick480(p);return}
 const e=hit(p);
 if(e&&e.type==='poly'&&e.pts&&e.pts.length>1){
  let best=null;
  const n=e.closed?e.pts.length:e.pts.length-1;
  for(let i=0;i<n;i++){
   const a=e.pts[i],b=e.pts[(i+1)%e.pts.length];
   const r=distSeg(p,a,b);
   if(!best||r.d<best.d)best={i,a,b,d:r.d}}
  if(best){
   smartDim={x1:best.a.x,y1:best.a.y,x2:best.b.x,y2:best.b.y,
    _refs:[{id:e.id,pt:'pt'+best.i},
           {id:e.id,pt:'pt'+((best.i+1)%e.pts.length)}],
    _kind:'align'};
   log('智能标注（多段线段 '+fmt(Math.hypot(best.b.x-best.a.x,
    best.b.y-best.a.y))+'）预览随鼠标移动，再点放置');draw();return}}
 if(e&&e.type==='line'){
  // 点在两线交点附近 -> 角度标注
  const tol=Math.max(120,16/view.s);
  for(const o of ents){
   if(o===e||o.type!=='line')continue;
   const I=lineInt({x:e.x1,y:e.y1},{x:e.x2,y:e.y2},
                   {x:o.x1,y:o.y1},{x:o.x2,y:o.y2});
   if(I&&Math.hypot(p.x-I.x,p.y-I.y)<tol){
    snapshot();
    const dim={id:nextId++,type:'dimang',refs:[{id:e.id},{id:o.id}],
     layer:curLayer,...dimProps()};
    ents.push(dim);updateAssocDims(null);
    log('智能标注识别角度 '+dim.text+'（延伸线/弧/箭头，关联两线）');
    draw();return}}}
 _smartDimClick480(p)};
// ---------- B01/B04/B05/B13 界面形态 ----------
(function ui490(){
 const style=el('style','',
  // B04 工具栏高 67
  '#toolbar{height:67px;flex-basis:67px;padding:3px 6px}'+
  '.tbig{height:46px}.tbtn{height:22px}.tlabel{height:22px}'+
  '.tsel{height:22px}.tgroup .gname{height:11px;line-height:11px}'+
  '.tcol{gap:2px}'+
  // B01 单标题栏：蓝栏可拖动，按钮不可拖
  '#menubar{-webkit-app-region:drag}'+
  '#menubar button,#menubar .ftab{-webkit-app-region:no-drag}'+
  '.winCtl490{background:transparent;border:0;color:#fff;width:42px;'+
  'height:33px;font-size:14px;-webkit-app-region:no-drag}'+
  '.winCtl490:hover{background:#2a5a96}.winCtl490.close:hover{background:#e81123}'+
  // B13 底栏：日志行改浮层，坐标/工具读数隐藏，状态图标钮
  '#cmdlog{display:none;position:fixed;left:8px;bottom:64px;width:min(620px,92vw);'+
  'height:190px;z-index:85;box-shadow:0 8px 28px rgba(0,0,0,.4);'+
  'border:1px solid #ccc;padding:8px 10px}'+
  '#cmdlog.open490{display:block}'+
  '#stPos,#stTool,#stSnap,#stScale{display:none}'+
  '.stbtn{width:27px;height:25px;font-size:14px;padding:0}'+
  // C06 分类去计数/星/三级全部
  '.cat .cnt,.chip .cnt,.cat .star{display:none}'+
  '.gal-nav button span{display:none}'+
  // C10 插入浮板宽对齐迷你
  '#insPanel{width:168px}'+
  // C04 搜索推荐下拉
  '#searchDrop490{position:absolute;top:48px;left:0;right:0;background:#fff;'+
  'box-shadow:0 8px 24px rgba(0,0,0,.3);z-index:60;display:none;padding:8px 0}'+
  '#searchDrop490.open{display:block}'+
  '#searchDrop490 .hd{color:#999;padding:4px 14px;font-size:12px}'+
  '#searchDrop490 button{display:block;width:100%;text-align:left;background:#fff;'+
  'border:0;padding:6px 14px}#searchDrop490 button:hover{background:#e8f1fb}');
 document.head.appendChild(style);
 // B01 窗口控制（无边框单标题栏，main.js frame:false）
 const bar=$('menubar');
 if(bar&&!$('winMin490')){
  [['winMin490','—','最小化','min'],['winMax490','▢','最大化/还原','max'],
   ['winClose490','✕','关闭','close']].forEach(([id,t,title,act])=>{
   const b=el('button','winCtl490'+(act==='close'?' close':''),t);
   b.id=id;b.title=title;
   b.onclick=()=>{
    if(window.kcadNative&&window.kcadNative.winCtl)
     window.kcadNative.winCtl(act);
    else log('窗口控制需桌面版（浏览器环境无窗口）')};
   bar.appendChild(b)})}
 // B05 分组对齐：绘图/变换命名，去重复钮，测量组只留测量
 const groups={};
 document.querySelectorAll('#toolbar .tgroup').forEach(g=>{
  const n=g.querySelector('.gname');
  if(n)groups[n.textContent.trim()]=g});
 const rename=(from,to)=>{const g=groups[from];if(!g)return;
  g.querySelector('.gname').textContent=to;groups[to]=g;delete groups[from]};
 rename('直线','绘图');rename('选择','变换');
 const moveBtn=(groupName,titlePrefix,toName)=>{
  const g=groups[groupName],to=groups[toName];if(!g||!to)return;
  const b=[...g.querySelectorAll('button')].find(x=>
   (x.title||'').startsWith(titlePrefix));
  if(!b)return;
  const col=el('div','tcol');col.appendChild(b);
  to.querySelector('.grow').appendChild(col)};
 const dropBtn=(groupName,titlePrefix)=>{
  const g=groups[groupName];if(!g)return;
  const b=[...g.querySelectorAll('button')].find(x=>
   (x.title||'').startsWith(titlePrefix));
  if(b)b.remove()};
 dropBtn('变换','镜像');dropBtn('变换','阵列'); // 修改组已有
 moveBtn('变换','对齐网格','修改');moveBtn('变换','检查','修改');
 moveBtn('测量','清理','修改');
 dropBtn('测量','设备清单'); // 顶栏+标注组已有
 moveBtn('测量','导出清单','文件');
 // B13 状态图标化 + logo + 命令历史入口
 const icons={stSnapBtn:'◎',stGridShowBtn:'▦',stOrthoBtn:'∟',
  stGridSnapBtn:'⊞',stPolarBtn:'∠',stTrackBtn:'⌖',stDynBtn:'⇥',
  stLwBtn:'≡',stFitBtn:'⛶',stLayerBtn:'▤'};
 Object.entries(icons).forEach(([id,ic])=>{
  const b=$(id);if(b)b.textContent=ic});
 const cmdrow=$('cmdrow');
 if(cmdrow&&!$('cmdLogo490')){
  const logo=el('span','','厨');logo.id='cmdLogo490';
  logo.title='厨房画图';
  logo.style.cssText='width:23px;height:23px;background:#366CB3;color:#fff;'+
   'display:flex;align-items:center;justify-content:center;'+
   'border-radius:3px;font-weight:bold;flex:0 0 auto';
  cmdrow.insertBefore(logo,cmdrow.firstChild);
  const hist=el('button','fnbtn','命令历史');hist.id='cmdHist490';
  hist.style.width='76px';
  hist.onclick=()=>{const l=$('cmdlog');
   l.classList.toggle('open490');l.scrollTop=1e6};
  cmdrow.insertBefore(hist,$('cmdTableBtn').nextSibling)}
})();
// ---------- C03/C04/C06 图库形态 ----------
cardBadge=function(it){
 return(it.d||it.t||it.b)?'':'未转换'};
const _renderGal480=renderGal;
renderGal=function(){
 _renderGal480();
 requestAnimationFrame(()=>{
  // C03 角标只留未转换（诚实标），其余状态标去掉
  document.querySelectorAll('#fullList .badge,#gallery .badge')
   .forEach(b=>{if(!['未转换','图库会员专属','免费'].includes(b.textContent))b.remove()});
  // C06 三级「全部」去掉（默认即全部）、常用快捷入口行去掉
  document.querySelectorAll('#galLv3Row .cat').forEach(b=>{
   if(b.textContent.trim()==='全部')b.remove()});
  document.querySelectorAll('#galCatBox .lvrow').forEach(row=>{
   if(row.textContent.includes('快捷入口'))row.remove()});
  // C04 过滤单选文案
  document.querySelectorAll('#galChips .radio label').forEach(l=>{
   l.innerHTML=l.innerHTML.replace('已生成预览','可插入')});
 })};
(function search490(){
 const scope=$('galScope'),search=$('search');
 if(scope){
  const paramOpt=scope.querySelector('option[value="param"]');
  if(paramOpt)paramOpt.remove();
  if(scope.value==='param')scope.value='all';
  scope.value='all'}
 if(search)search.placeholder='新增192个图块';
 const wrap=search&&search.closest('.gal-search');
 if(!wrap||$('searchDrop490'))return;
 wrap.style.position='relative';
 const drop=el('div','');drop.id='searchDrop490';wrap.appendChild(drop);
 const recent=()=>{try{return JSON.parse(
  localStorage.getItem('kcad-recent-search')||'[]')}catch(e){return[]}};
 const save=q=>{if(!q)return;
  const list=[q,...recent().filter(x=>x!==q)].slice(0,8);
  try{localStorage.setItem('kcad-recent-search',JSON.stringify(list))}catch(e){}};
 const show=()=>{
  const rec=recent(),hot=['灶台','冰箱','工作台','水池','货架','油烟罩'];
  drop.innerHTML='';
  const add=(title,items)=>{
   if(!items.length)return;
   drop.appendChild(el('div','hd',title));
   items.forEach(q=>{const b=el('button','',esc(q));
    b.onclick=()=>{search.value=q;save(q);drop.classList.remove('open');
     renderGal()};drop.appendChild(b)})};
  add('最近搜索',rec);add('热门推荐',hot);
  drop.classList.add('open')};
 search.addEventListener('focus',show);
 search.addEventListener('blur',()=>
  setTimeout(()=>drop.classList.remove('open'),180));
 search.addEventListener('keydown',e=>{
  if(e.key==='Enter'){save(search.value.trim());
   drop.classList.remove('open')}});
 const btn=$('galSearchBtn');
 if(btn)btn.addEventListener('click',()=>save(search.value.trim()));
})();
// ---------- C10 插入浮板只留六项 ----------
const _renderInsPanel480=renderInsPanel;
renderInsPanel=function(){
 _renderInsPanel480();
 const p=$('insPanel');if(!p||!placing)return;
 p.querySelectorAll('label').forEach(l=>{
  if(/^(高|标高)：/.test(l.textContent.trim())||
     l.textContent.includes('独立长宽'))
   l.style.display='none'})};
// ---------- C14 收藏进私人图库 ----------
toggleFavItem=function(it){
 const k=favKeyOf(it);if(!k)return false;
 if(isFavItem(it)){
  favItems=favItems.filter(f=>f.key!==k);saveFavItems();
  savePrivateItems480(privateItems480().filter(x=>
   !(x.src&&x.src.p===it.p)));
  log('已取消收藏「'+it.n+'」（私人图库同步移除）');
  if(fullItems)renderGal();
  return false}
 favItems.unshift({key:k,p:it.p,n:it.n,lv2:it.lv2,lv3:it.lv3,
  a:it.a,d:it.d,t:it.t,at:Date.now()});saveFavItems();
 const d=parseDims(it.n);
 const items=privateItems480().filter(x=>!(x.src&&x.src.p===it.p));
 items.unshift({name:it.n,folder:'',src:it,at:Date.now(),
  equip:{kind:'block',name:it.n,spec:stripLv(it.lv3||'')||it.lv2||'',
   L:it.L||d.L,W:it.W||d.W,geom:null}});
 savePrivateItems480(items.slice(0,300));
 log('已收藏「'+it.n+'」到私人图库');
 if(fullItems)renderGal();
 return true};
const _renderParam480=renderParam;
renderParam=function(){
 _renderParam480();
 if(gal.nav!=='private')return;
 // 带 src 的收藏卡：点开走真图块插入（几何现取），非占位块
 const items=privateItems480().filter(it=>
  !privateFolder480||it.folder===privateFolder480);
 document.querySelectorAll('#gallery .card').forEach((card,i)=>{
  const it=items[i];
  if(it&&it.src)card.onclick=()=>insertBlock(it.src)})};
// ---------- E05/E06 打印与图片导出设置 ----------
TOOL_NAMES.printwin='打印窗口';TOOL_NAMES.imgwin='图片窗口';
TOOL_BANNER.printwin=['指定打印窗口第一角点'];
TOOL_BANNER.imgwin=['指定图片窗口第一角点'];
function boundsOf490(list){
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 (list||ents).forEach(e=>{if(!layerOf(e).vis||layerOf(e).frozen)return;
  const b=bbox(e);x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
  x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
 if(x1<x0)return null;
 const pad=Math.max(150,(x1-x0)*0.02,(y1-y0)*0.02);
 return{x:x0-pad,y:y0-pad,w:(x1-x0)+pad*2,h:(y1-y0)+pad*2}}
function regionFor490(range,winRegion){
 if(range==='window'&&winRegion)return winRegion;
 if(range==='view')return{x:-view.x/view.s,y:-view.y/view.s,
  w:W/view.s,h:H/view.s};
 if(range==='sel'){
  const list=selSet.length?selSet:(sel?[sel]:[]);
  return list.length?boundsOf490(list):null}
 return boundsOf490(ents)}
function render490(region,pxW,opts){
 opts=opts||{};
 const pxH=Math.max(1,Math.round(pxW*region.h/region.w));
 const c=document.createElement('canvas');c.width=pxW;c.height=pxH;
 const cc=c.getContext('2d');
 if(opts.bg&&opts.bg!=='transparent'){cc.fillStyle=opts.bg;
  cc.fillRect(0,0,pxW,pxH)}
 cc.save();const s=pxW/region.w;cc.scale(s,s);cc.translate(-region.x,-region.y);
 const oldSel=sel,oldSelSet=selSet,oldView={...view},oldGrid=gridShow;
 sel=null;selSet=[];view={x:0,y:0,s};gridShow=false;
 try{ents.forEach(e=>{
   if(!layerOf(e).vis||layerOf(e).frozen)return;
   const eb=bbox(e);
   if(eb.x>region.x+region.w||eb.x+eb.w<region.x||
      eb.y>region.y+region.h||eb.y+eb.h<region.y)return;
   if(opts.mono){const col=e.color;e.color=opts.mono;
    drawEnt(cc,e);e.color=col}
   else drawEnt(cc,e)})}
 finally{sel=oldSel;selSet=oldSelSet;view=oldView;gridShow=oldGrid}
 cc.restore();return c}
const PAPER490={A4:[210,297],A3:[297,420],A2:[420,594],A1:[594,841],
 Letter:[216,279]};
function printLayout490(paper,orient,scaleDenom,region){
 let[pw,ph]=PAPER490[paper]||PAPER490.A4;
 if(orient==='landscape')[pw,ph]=[ph,pw];
 const margin=10,printW=pw-margin*2,printH=ph-margin*2;
 let reg={...region},scale;
 if(scaleDenom>0){ // 1:N：纸面可打印宽对应 N 倍图面宽，居中扩区
  const needW=printW*scaleDenom,needH=printH*scaleDenom;
  const cx=region.x+region.w/2,cy=region.y+region.h/2;
  reg={x:cx-needW/2,y:cy-needH/2,w:needW,h:needH};
  scale=scaleDenom}
 else scale=Math.max(region.w/printW,region.h/printH);
 return{paperW:pw,paperH:ph,printW,printH,region:reg,
  scaleDenom:Math.round(scale*10)/10,
  pxW:Math.round(printW/25.4*200)}}
function printDialog490(rangePreset){
 if(!ents.length)return log('图中无实体，先绘图或插入设备');
 const range=rangePreset||'all';
 showModal('打印设置',
  '<div style="line-height:2.6;min-width:360px">'+
  '<label>打印机 <select id="prPrinter"><option>系统默认打印机</option>'+
  '</select></label> <span style="color:#888">（打印窗内可选）</span><br>'+
  '<label>纸张 <select id="prPaper">'+
  Object.keys(PAPER490).map(p=>'<option'+(p==='A4'?' selected':'')+'>'+p+
   '</option>').join('')+'</select></label> '+
  '<label>方向 <select id="prOrient"><option value="landscape">横向</option>'+
  '<option value="portrait">纵向</option></select></label><br>'+
  '<label>比例 <select id="prScale"><option value="0">布满图纸</option>'+
  [20,50,100,150,200].map(n=>'<option value="'+n+'">1:'+n+'</option>').join('')+
  '</select></label><br>'+
  '<label>打印区域 <select id="prRange">'+
  [['all','全图'],['view','当前视图'],['sel','选中图形'],
   ['window','窗口']].map(([v,t])=>'<option value="'+v+'"'+
   (range===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label><br>'+
  '<label><input type="checkbox" id="prMono" checked> 黑白线条</label> '+
  '<label><input type="checkbox" id="prFrame" checked> 图框+标题栏</label>'+
  '</div>',
  [['打印',()=>{
    const r=$('prRange').value;
    if(r==='window'&&!printWin490){
     closeModal();setTool('printwin');
     banner('指定打印窗口第一角点');return}
    const region=regionFor490(r,printWin490);
    if(!region)return log('打印：该区域无图形');
    const lay=printLayout490($('prPaper').value,$('prOrient').value,
     +$('prScale').value,region);
    const c=render490(lay.region,lay.pxW,
     {bg:'#fff',mono:$('prMono').checked?'#111':null});
    const frame=$('prFrame').checked;
    const html='<!doctype html><html><head><meta charset="utf-8">'+
     '<title>'+esc(window.__docName||'厨房布局')+'</title><style>'+
     '@page{size:'+lay.paperW+'mm '+lay.paperH+'mm;margin:10mm}'+
     'body{margin:0;font-family:"Microsoft YaHei",sans-serif}'+
     (frame?'.sheet{border:1.5px solid #111;padding:4mm}'+
      '.titlebar{display:flex;justify-content:space-between;'+
      'border-top:1px solid #111;padding-top:2mm;margin-top:3mm}':'')+
     'img{width:100%;display:block}</style></head><body>'+
     (frame?'<div class="sheet">':'')+
     '<img src="'+c.toDataURL('image/png')+'">'+
     (frame?'<div class="titlebar"><span>'+
      esc(window.__docName||'厨房布局')+'</span><span>比例 1:'+
      lay.scaleDenom+'</span><span>'+new Date().toLocaleDateString('zh-CN')+
      '</span></div></div>':'')+
     '</body></html>';
    const w=window.open('');
    if(!w)return alert('浏览器拦截弹窗');
    w.document.write(html);w.document.close();
    setTimeout(()=>w.print(),350);
    closeModal();
    log('打印：'+$('prPaper').value+' '+
     ($('prOrient').value==='landscape'?'横向':'纵向')+' 比例 1:'+
     lay.scaleDenom+' 区域 '+r)},true],
   ['取消',closeModal]])}
printDraw=function(){printDialog490()};
function imageDialog490(rangePreset){
 if(!ents.length)return log('图中无实体，先绘图或插入设备');
 const range=rangePreset||'all';
 showModal('转换为图片',
  '<div style="line-height:2.6;min-width:360px">'+
  '<label>范围 <select id="imRange">'+
  [['all','全图'],['view','当前视图'],['sel','选中图形'],
   ['window','窗口']].map(([v,t])=>'<option value="'+v+'"'+
   (range===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label><br>'+
  '<label>分辨率 <select id="imRes">'+
  [1280,1920,2560,3840].map(n=>'<option value="'+n+'"'+
   (n===2560?' selected':'')+'>宽 '+n+' px</option>').join('')+
  '</select></label><br>'+
  '<label>背景 <select id="imBg"><option value="#000000">黑色（画布）</option>'+
  '<option value="#ffffff">白色</option>'+
  '<option value="transparent">透明（PNG）</option></select></label><br>'+
  '<label>格式 <select id="imFmt"><option value="png">PNG</option>'+
  '<option value="jpg">JPG</option></select></label></div>',
  [['导出',async()=>{
    const r=$('imRange').value;
    if(r==='window'&&!imgWin490){
     closeModal();setTool('imgwin');banner('指定图片窗口第一角点');return}
    const region=regionFor490(r,imgWin490);
    if(!region)return log('导出图片：该区域无图形');
    const fmt=$('imFmt').value;
    let bg=$('imBg').value;
    if(fmt==='jpg'&&bg==='transparent')bg='#ffffff';
    const c=render490(region,+$('imRes').value,
     {bg,mono:bg==='#ffffff'?'#111':null});
    const b64=c.toDataURL(fmt==='jpg'?'image/jpeg':'image/png',0.92)
     .split(',')[1];
    const bin=atob(b64),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    closeModal();
    if(await saveNative((window.__docName||'厨房布局')+'.'+fmt,bytes))
     log('图片已导出 '+c.width+'×'+c.height+'（范围 '+r+'）')},true],
   ['取消',closeModal]])}
exportPNG=function(){imageDialog490()};
// 旧按钮/菜单/命令引用重绑到设置对话框
document.querySelectorAll('#toolbar button').forEach(b=>{
 const t=b.title||'';
 if(t.startsWith('打印'))b.onclick=()=>printDialog490();
 if(t.startsWith('转换为图片')||t.startsWith('导出图片'))
  b.onclick=()=>imageDialog490()});
document.querySelectorAll('#mainMenu button').forEach(b=>{
 if(b.textContent.startsWith('打印'))b.onclick=()=>printDialog490();
 if(b.textContent.startsWith('转换为图片'))
  b.onclick=()=>imageDialog490()});
// ---------- E07 默认图层 0/Defpoints，当前 0，落层随当前层 ----------
function defaultLayers490(){
 return[
  {name:'0',color:'#ffffff',vis:true,linetype:'连续实线',
   linewidth:'默认',locked:false,frozen:false,print:true},
  {name:'Defpoints',color:'#ffffff',vis:true,linetype:'连续实线',
   linewidth:'默认',locked:false,frozen:false,print:false}]}
const _addEnt480=addEnt;
addEnt=function(e){
 if(['dim','dimang','leader','text'].includes(e.type)&&
    (e.layer===3||e.layer===4))e.layer=curLayer;
 return _addEnt480(e)};
const _newDoc480=newDoc;
newDoc=async function(){
 const before=ents.length;
 await _newDoc480();
 if(before&&ents.length)return; // 取消新建
 layers=defaultLayers490();curLayer=0;window.__curLayer0_490=true;syncLayerSel();draw();
 log('新建图纸：图层 0/Defpoints，当前层 0')};
if(typeof closeDoc480==='function'){
 const _closeDoc=closeDoc480;
 closeDoc480=async function(){
  await _closeDoc();
  if(!ents.length){layers=defaultLayers490();curLayer=0;
   syncLayerSel();draw()}}}
curLayer=0;window.__curLayer0_490=true;syncLayerSel();
// ---------- E11 备份目录入口 + 快照列表 ----------
async function backupDialog490(){
 let snaps=[];
 try{
  const db=await new Promise((res,rej)=>{
   const rq=indexedDB.open('kitchen-cad',1);
   rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error)});
  snaps=await new Promise(res=>{
   const rq=db.transaction('autosave').objectStore('autosave').getAll();
   rq.onsuccess=()=>res(rq.result||[]);rq.onerror=()=>res([])});
  db.close()}catch(e){}
 let lsInfo='';
 try{const s=localStorage.getItem('kitchen-cad-autosave');
  if(s){const d=JSON.parse(s);
   lsInfo='localStorage 自动保存：'+(d.ents?d.ents.length:0)+' 实体'}}catch(e){}
 const body=showModal('备份文件',
  '<div style="line-height:2.2;min-width:380px">'+
  (snaps.length?snaps.slice().reverse().map((s,i)=>
   '自动保存快照 '+(i+1)+'：'+new Date(s.ts).toLocaleString('zh-CN')+
   '，'+(s.ents?s.ents.length:0)+' 实体 '+
   '<button data-snap="'+(snaps.length-1-i)+'">恢复</button>').join('<br>')
   :'暂无 IndexedDB 自动保存快照')+
  (lsInfo?'<br>'+esc(lsInfo):'')+
  '<br><span style="color:#888">备份目录为应用数据目录（userData），'+
  '含自动保存与自测文件</span></div>',
  [['打开备份目录',()=>{
     if(window.kcadNative&&window.kcadNative.openBackup)
      window.kcadNative.openBackup().then(r=>{
       log(r&&r.ok?'已打开备份目录 '+r.path:'打开备份目录失败 '+
        (r&&r.error||''))});
     else log('打开备份目录需桌面版；首页「备份文件」可查看列表')},true],
   ['立即备份',async()=>{
     if(window.autosaveIDB)await autosaveIDB(true);
     log('已立即备份当前图（'+ents.length+' 实体）');
     closeModal();backupDialog490()}],
   ['关闭',closeModal]]);
 body.querySelectorAll('[data-snap]').forEach(b=>{
  b.onclick=()=>{const s=snaps[+b.dataset.snap];if(!s)return;
   snapshot();ents=s.ents;if(s.layers)layers=s.layers;
   nextId=ents.reduce((m,e)=>Math.max(m,e.id||0),0)+1;
   curLayer=Math.min(curLayer,layers.length-1);
   setSel([]);syncLayerSel();fit();closeModal();
   log('已恢复备份快照 '+ents.length+' 实体')}})}
(function backupMenu490(){
 const m=$('mainMenu');if(!m||$('menuBackup490'))return;
 const b=el('button','','备份文件目录…');b.id='menuBackup490';
 b.onclick=()=>{m.classList.remove('open');backupDialog490()};
 const anchor=[...m.querySelectorAll('button')].find(x=>
  x.textContent.startsWith('打开备份文件目录'));
 if(anchor)anchor.after(b);else m.appendChild(b)})();
// ---------- 新命令 + 旧命令重绑 ----------
if(typeof addCmd480==='function'){
 addCmd480('ARC3','三点弧','sdh',()=>{
  arcMode490='3p';setTool('arc')});
 addCmd480('CIR2','圆两点','yld',()=>{
  circleMode490='2p';setTool('circle')});
 addCmd480('CIR3','圆三点','ysd',()=>{
  circleMode490='3p';setTool('circle')});
 addCmd480('PRINTSET','打印设置','dysz',()=>printDialog490());
 addCmd480('IMGSET','图片导出设置','tpdc',()=>imageDialog490());
 addCmd480('BACKUPDIR','备份目录','bfml',backupDialog490);
 addCmd480('PRINT','打印','dy',()=>printDialog490());
 addCmd480('PLOT','打印','dy',()=>printDialog490());
 addCmd480('PNG','导出图片','dctp',()=>imageDialog490())}
log('厨房画图 4.9.0：动态输入横幅形态/矩形倒角圆角/三点弧/圆两点三点/'+
 '多段线弧段/双线封口对齐/修剪延伸选边界/圆角圆弧/角度标注箭头延伸线/'+
 '测量提示浮板/无边框单标题栏/工具栏67/底栏图标/图库角标搜索分类/'+
 '收藏进私人图库/打印图片设置/默认图层0/备份目录。');
// ---------- 4.9 自测 ----------
window.__v490Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const savedEnts=ents,savedLayers=JSON.parse(JSON.stringify(layers));
 const savedSel=sel,savedSelSet=selSet,savedTool=tool;
 const savedCur=curLayer,savedParam=toolParam;
 const savedPriv=localStorage.getItem('kcad-private-items');
 const savedFav=localStorage.getItem('kcad-fav-items');
 try{
  ok('E07cur0',window.__curLayer0_490===true);
  // A01 动态输入横幅形态
  ents=[];setTool('line');pendingPts=[{x:0,y:0}];
  mouseW={x:3000,y:-4000};dynBanner490();
  ok('A01banner',/直线（L）指定下一点：鼠标选点或输入/
   .test($('insBanner').textContent));
  if(window.updateDyn)window.updateDyn();
  ok('A01dynLabel',$('dynL1').textContent==='长度='&&
   $('dynL2').textContent==='角度=');
  pendingPts=[];
  // A04 矩形倒角/圆角
  rectOpt490={mode:'chamfer',v:300};setTool('rect');
  toolClick({x:0,y:0});toolClick({x:2000,y:1000});
  ok('A04chamfer',ents.length===1&&ents[0].type==='poly'&&
   ents[0].closed&&ents[0].pts.length===8&&ents[0].pts[0].x===300);
  rectOpt490={mode:'fillet',v:200};ents=[];setTool('rect');
  toolClick({x:0,y:0});toolClick({x:2000,y:1000});
  ok('A04fillet',ents[0].type==='rect'&&ents[0].r===200);
  rectOpt490={mode:'none',v:300};
  // A05 三点弧
  arcMode490='3p';ents=[];setTool('arc');
  toolClick({x:1000,y:0});toolClick({x:0,y:1000});toolClick({x:-1000,y:0});
  ok('A05arc3p',ents.length===1&&ents[0].type==='arc'&&
   Math.abs(ents[0].r-1000)<1&&Math.abs(ents[0].x)<1&&
   Math.abs((ents[0].a2-ents[0].a1)-Math.PI)<0.01);
  arcMode490='center';
  // A06 圆两点/三点
  circleMode490='2p';ents=[];setTool('circle');
  toolClick({x:0,y:0});toolClick({x:2000,y:0});
  ok('A06circle2p',ents[0].type==='circle'&&ents[0].x===1000&&
   ents[0].r===1000);
  circleMode490='3p';ents=[];setTool('circle');
  toolClick({x:1000,y:0});toolClick({x:0,y:1000});toolClick({x:-1000,y:0});
  ok('A06circle3p',ents[0].type==='circle'&&
   Math.abs(ents[0].r-1000)<1&&Math.abs(ents[0].x)<1);
  circleMode490='center';
  // A09 多段线弧段
  ents=[];polyMode490='line';setTool('poly');
  toolClick({x:0,y:0});toolClick({x:2000,y:0});
  ok('A09paramA',handleParamInput('A')&&polyMode490==='arc');
  toolClick({x:3000,y:1000});handleParamInput('L');
  toolClick({x:3000,y:2000});finishPending(false);
  const pl=ents.find(e=>e.type==='poly');
  ok('A09polyArc',!!pl&&pl.bulges&&Math.abs(pl.bulges[1])>0.05&&
   polySample490(pl).length>10);
  polyMode490='line';
  // A11 双线封口/对齐
  dblOpt490={gap:240,cap:'both',just:'left'};toolParam=null;
  ents=[];setTool('dbl');toolClick({x:0,y:0});toolClick({x:3000,y:0});
  ok('A11dblCapJust',ents.length===1&&ents[0].type==='poly'&&
   ents[0].closed&&Math.min(...ents[0].pts.map(p=>p.y))===-240&&
   Math.max(...ents[0].pts.map(p=>p.y))===0);
  dblOpt490={gap:240,cap:'none',just:'center'};ents=[];setTool('dbl');
  toolClick({x:0,y:0});toolClick({x:3000,y:0});
  ok('A11dblGroup',ents.length===2&&
   ents[0].groupId&&ents[0].groupId===ents[1].groupId);
  // A12 修剪选边界（只认 x=1000，x=2000 不作界）
  ents=[{id:9101,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0},
        {id:9102,type:'line',x1:1000,y1:-500,x2:1000,y2:500,layer:0},
        {id:9103,type:'line',x1:2000,y1:-500,x2:2000,y2:500,layer:0}];
  setTool('trim');
  ok('A12boundPhase',trimState490.phase==='boundary');
  toolClick({x:1000,y:100});confirmBounds490();
  toolClick({x:2500,y:0});
  ok('A12trimBound',ents.some(e=>e.type==='line'&&e.x1===0&&e.x2===1000)&&
   !ents.some(e=>e.type==='line'&&e.y1===0&&e.x2>1000));
  // A12 延伸选边界（跳过非边界 x=1000，延到 x=2000）
  ents=[{id:9111,type:'line',x1:0,y1:0,x2:500,y2:0,layer:0},
        {id:9112,type:'line',x1:1000,y1:-500,x2:1000,y2:500,layer:0},
        {id:9113,type:'line',x1:2000,y1:-500,x2:2000,y2:500,layer:0}];
  setTool('extend');toolClick({x:2000,y:100});confirmBounds490();
  toolClick({x:480,y:0});
  ok('A12extendBound',ents[0].x2===2000);
  trimState490=null;
  // A13 圆角 直线-圆
  ents=[{id:9121,type:'line',x1:-2000,y1:0,x2:2000,y2:0,layer:0},
        {id:9122,type:'circle',x:1000,y:800,r:1000,layer:0}];
  toolParam=300;setTool('fillet');
  cornerOp({x:-1000,y:0},'fillet');cornerOp({x:1000,y:-200},'fillet');
  const fa=ents.find(e=>e.type==='arc'&&Math.abs(e.r-300)<0.01);
  ok('A13filletLineCircle',!!fa&&Math.abs(Math.abs(fa.y)-300)<1&&
   ents.some(e=>e.id===9122&&e.type==='arc'));
  // A13 圆角 圆-圆
  ents=[{id:9131,type:'circle',x:0,y:0,r:1000,layer:0},
        {id:9132,type:'circle',x:3000,y:0,r:1000,layer:0}];
  toolParam=500;setTool('fillet');
  cornerOp({x:1000,y:0},'fillet');cornerOp({x:2000,y:0},'fillet');
  ok('A13filletCircleCircle',
   ents.some(e=>e.type==='arc'&&Math.abs(e.r-500)<0.01));
  // A13 矩形顶点圆角
  ents=[{id:9141,type:'rect',x:0,y:0,w:2000,h:1000,r:0,layer:0}];
  toolParam=300;setTool('fillet');
  cornerOp({x:10,y:10},'fillet');cornerOp({x:20,y:20},'fillet');
  ok('A13filletVertex',ents[0].type==='poly'&&ents[0].pts.length===5&&
   ents[0].bulges.some(b=>Math.abs(b)>0.1));
  // A19 角度标注几何（延伸线/弧/箭头数据）
  ents=[{id:9151,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0},
        {id:9152,type:'line',x1:0,y1:0,x2:0,y2:3000,layer:0}];
  const dang={id:9153,type:'dimang',refs:[{id:9151},{id:9152}],
   value:90,text:'90.0°',layer:0,tsize:220,asize:180};
  ents.push(dang);
  const dg=dimAngGeom490(dang);
  ok('A19dimAngGeom',!!dg&&dg.R>=420&&
   Math.abs(dg.sweep-Math.PI/2)<0.01);
  drawEnt(ctx,dang);
  ok('A19dimAngDraw',dang._R>=420&&isFinite(dang._tx));
  // A18 智能标注多段线段 + 角度识别
  ents=[{id:9161,type:'poly',closed:false,layer:0,
   pts:[{x:0,y:0},{x:2000,y:0},{x:2000,y:1000}]}];
  curLayer=0;setTool('dim');smartDimClick({x:1000,y:0});
  ok('A18smartPoly',!!smartDim&&smartDim._refs[0].pt==='pt0');
  smartDimClick({x:0,y:-500});
  ok('A18smartPolyDim',ents.some(e=>e.type==='dim'&&e.layer===0));
  ents=[{id:9171,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0},
        {id:9172,type:'line',x1:0,y1:0,x2:0,y2:3000,layer:0}];
  setTool('dim');smartDimClick({x:30,y:0});
  ok('A18smartAngle',ents.some(e=>e.type==='dimang'));
  // A21 测量浮板/弧长/面积加减
  ents=[{id:9181,type:'arc',x:0,y:0,r:1000,a1:0,a2:Math.PI/2,layer:0}];
  setTool('measure');
  ok('A21measurePanel',/切换圆弧/.test($('toolPanel').innerText)&&
   /总计|逐点测量/.test($('toolPanel').innerText));
  handleParamInput('A');
  toolClick({x:707,y:707});
  ok('A21measureArc',measureSegs490.length===1&&
   Math.abs(measureSegs490[0]-1570.8)<1);
  areaTotal490=0;areaCount490=0;areaMode490='add';setTool('area');
  toolClick({x:0,y:0});toolClick({x:1000,y:0});
  toolClick({x:1000,y:1000});toolClick({x:0,y:1000});
  finishPending(false);
  ok('A21areaAdd',Math.abs(areaTotal490-1e6)<1&&
   !!window.__measureHighlight490);
  areaMode490='sub';setTool('area');
  toolClick({x:0,y:0});toolClick({x:500,y:0});
  toolClick({x:500,y:500});toolClick({x:0,y:500});
  finishPending(false);
  ok('A21areaSub',Math.abs(areaTotal490-750000)<1);
  areaTotal490=0;areaCount490=0;window.__measureHighlight490=null;
  // B01/B04/B05/B13
  ok('B01winCtl',!!$('winMin490')&&!!$('winMax490')&&!!$('winClose490'));
  const tbH=$('toolbar').offsetHeight;
  R.toolbarH=tbH;
  ok('B04toolbar67',tbH===67);
  const gnames=[...document.querySelectorAll('#toolbar .gname')]
   .map(e=>e.textContent.trim());
  ok('B05groups',gnames.includes('绘图')&&gnames.includes('变换')&&
   !gnames.includes('直线')&&!gnames.includes('选择'));
  ok('B13bottom',getComputedStyle($('cmdlog')).display==='none'&&
   $('stSnapBtn').textContent==='◎'&&!!$('cmdHist490')&&!!$('cmdLogo490'));
  // C03/C04/C06/C10
  ok('C03badge',cardBadge({d:'x.dxf'})==='免费'&&
   cardBadge({t:'x.png'})==='免费'&&cardBadge({})==='图库会员专属');
  ok('C04search',!$('galScope').querySelector('option[value="param"]')&&
   $('galScope').value==='all'&&!!$('searchDrop490')&&
   $('search').placeholder==='新增192个图块');
  const probe=el('span','cat','<span class="cnt">5</span>');
  document.body.appendChild(probe);
  ok('C06noCount',getComputedStyle(probe.querySelector('.cnt'))
   .display==='none');
  probe.remove();
  startPlacing({kind:'block',name:'测试灶',spec:'灶台',L:1500,W:750,
   qty:1,H:800,z:0});
  const ipW=$('insPanel').clientWidth;
  const hzLabel=[...$('insPanel').querySelectorAll('label')]
   .find(l=>/^高：/.test(l.textContent.trim()));
  ok('C10insPanel',ipW>600&&$('insPanel').clientHeight<=100&&
   (!hzLabel||hzLabel.style.display==='none')); // r5 插入浮板改顶部选项条
  finishPlacing();
  // C14 收藏进私人图库
  const fake={p:'test490/x.dwg',n:'测试灶 1800x1000',lv2:'灶台',
   lv3:'1..燃气灶'};
  toggleFavItem(fake);
  ok('C14favPrivate',privateItems480().some(x=>x.src&&
   x.src.p===fake.p)&&isFavItem(fake));
  toggleFavItem(fake);
  ok('C14favOff',!privateItems480().some(x=>x.src&&
   x.src.p===fake.p)&&!isFavItem(fake));
  // E05 打印设置
  const lay=printLayout490('A4','landscape',100,
   {x:0,y:0,w:8000,h:5000});
  ok('E05printLayout',lay.paperW===297&&lay.paperH===210&&
   Math.abs(lay.region.w-27700)<1&&lay.pxW>2000);
  ents=[{id:9191,type:'rect',x:0,y:0,w:8000,h:5000,layer:0}];
  printDialog490();
  ok('E05printDialog',!!$('prPaper')&&!!$('prScale')&&!!$('prRange'));
  closeModal();
  // E06 图片范围/分辨率
  const rc=render490({x:0,y:0,w:8000,h:5000},800,{bg:'#000'});
  ok('E06render',rc.width===800&&rc.height===500);
  imageDialog490();
  ok('E06imageDialog',!!$('imRange')&&!!$('imRes')&&!!$('imBg'));
  closeModal();
  // E07 默认图层 + 落层随当前
  ok('E07defaultLayers',
   defaultLayers490().map(l=>l.name).join(',')==='0,Defpoints');
  layers=defaultLayers490();curLayer=0;ents=[];
  addEnt({type:'text',x:0,y:0,text:'t',size:200,layer:4});
  addEnt({type:'dim',x1:0,y1:0,x2:1000,y2:0,layer:3});
  ok('E07layerFollow',ents.every(e=>e.layer===0));
  // E11 备份入口
  ok('E11backupMenu',!!$('menuBackup490'));
  await backupDialog490();
  ok('E11backupDialog',/备份/.test($('modal').innerText));
  closeModal();
  // E02 DXF 路线A：AC1015 补齐句柄/子类/VPORT/HANDSEED（迷你回读）
  layers=savedLayers;
  ents=[{id:9201,type:'rect',x:0,y:0,w:8000,h:5000,layer:1},
   {id:9202,type:'equip',name:'双眼炒灶',spec:'',L:1800,W:1000,H:800,
    x:300,y:300,rot:0,layer:2},
   {id:9203,type:'dim',x1:0,y1:5600,x2:8000,y2:5600,ox:0,oy:0,layer:3},
   {id:9204,type:'arc',x:4000,y:6000,r:1000,a1:0,a2:Math.PI/2,layer:0},
   {id:9205,type:'circle',x:1000,y:1000,r:500,layer:0},
   {id:9206,type:'line',x1:0,y1:0,x2:8000,y2:5000,layer:1},
   {id:9207,type:'text',x:3200,y:2600,text:'商用厨房布局示意',size:320,layer:4}];
  const dxf=buildDXF();
  const pr=dxf.split('\n');const pairs=[];
  for(let i=0;i+1<pr.length;i+=2)pairs.push([pr[i].trim(),pr[i+1]]);
  const hs=pairs.filter((p,i)=>p[0]==='5'&&i>0&&
   !['$HANDSEED'].includes(pairs[i-1][1])&&pairs[i-1][0]!=='9')
   .map(p=>p[1].trim()).filter(v=>v);
  const seed=(/\$HANDSEED\n5\n([0-9A-F]+)/.exec(dxf)||[])[1];
  ok('E02dxfVport',/2\nVPORT\n/.test(dxf)&&/\*Active/.test(dxf)&&
   /AcDbViewportTableRecord/.test(dxf));
  ok('E02dxfHandseed',!!seed&&
   parseInt(seed,16)>Math.max(...hs.map(v=>parseInt(v,16))));
  ok('E02dxfHandlesUnique',hs.length>30&&new Set(hs).size===hs.length);
  ok('E02dxfSubclass',['AcDbEntity','AcDbLine','AcDbPolyline','AcDbText',
   'AcDbCircle','AcDbArc','AcDbDimension','AcDbAlignedDimension',
   'AcDbBlockBegin','AcDbBlockEnd','AcDbLayerTableRecord',
   'AcDbLinetypeTableRecord','AcDbTextStyleTableRecord',
   'AcDbDimStyleTableRecord','AcDbBlockTableRecord']
   .every(c=>dxf.includes('100\n'+c+'\n')));
  ok('E02dxfDimstyle105',/0\nDIMSTYLE\n105\n[0-9A-F]+\n/.test(dxf));
  ok('E02dxfDimBlockRec',/BLOCK_RECORD[\s\S]*?2\n\*D1\n/.test(dxf)&&
   /2\nDIMENSION|0\nDIMENSION/.test(dxf));
  ok('E02dxfLim',/\$LIMMIN/.test(dxf)&&/\$LIMMAX/.test(dxf));
  const entHeads=pairs.filter((p,i)=>p[0]==='0'&&
   ['LINE','CIRCLE','ARC','LWPOLYLINE','TEXT','DIMENSION','POINT',
    'BLOCK','ENDBLK'].includes(p[1].trim()));
  ok('E02dxfEveryEntHandle',entHeads.length>0&&pairs.every((p,i)=>
   !(p[0]==='0'&&['LINE','CIRCLE','ARC','LWPOLYLINE','TEXT',
    'DIMENSION','POINT','BLOCK','ENDBLK'].includes(p[1].trim()))||
   (pairs[i+1]&&pairs[i+1][0]==='5'&&pairs[i+2]&&
    pairs[i+2][0]==='330'&&pairs[i+3]&&
    pairs[i+3][1].trim()==='AcDbEntity')));
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=savedEnts;layers=savedLayers;sel=savedSel;selSet=savedSelSet;
 curLayer=savedCur;toolParam=savedParam;pendingPts=[];draft=null;
 trimState490=null;measureArc490=false;
 if(savedPriv===null)localStorage.removeItem('kcad-private-items');
 else localStorage.setItem('kcad-private-items',savedPriv);
 if(savedFav===null)localStorage.removeItem('kcad-fav-items');
 else localStorage.setItem('kcad-fav-items',savedFav);
 favItems=[];try{favItems=JSON.parse(
  localStorage.getItem('kcad-fav-items')||'[]')}catch(e){}
 setTool(savedTool||'select');syncLayerSel();draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('4.9 自测 '+R.pass+'/'+R.total);
 return R};
