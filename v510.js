// KitchenCAD 5.1.0 taskD 差异清零层（覆盖式加载于 v500 之后）
// 对齐迷你画图：顶栏右/图库过滤与会员标/插入浮板/标注浮板/横幅动态框/
// 字体默认 hztxt/DWG 版本选择/@相对与绝对坐标 y 向上。
// 联网项（多人协同/下载手机APP/会员）只做同形态入口，点击明示离线取舍，
// 不冒充已联网；本地功能（设备清单/数据包/参数化设备/高标高/ZB·JJ）
// 不删，移入主菜单/命令/属性面板，形态与迷你一致、功能不丢。
'use strict';
const V510='5.1.0';window.__v510=V510;

// ---------- ① 顶栏右：多人协同/下载手机APP/设置/帮助 ----------
(function topBar510(){
 const bar=$('menubar');if(!bar)return;
 const list=$('btnList'),xls=$('btnXls');
 if(list)list.style.display='none';       // 设备清单移主菜单（已有）
 if(xls)xls.style.display='none';         // 导出Excel 移主菜单（已有）
 const mk=(id,t,title,fn)=>{const b=el('button','',t);b.id=id;b.title=title;
  b.style.cssText='background:transparent;color:#fff;border:0;height:23px;'+
   'padding:0 8px;font-size:13px;white-space:nowrap';b.onclick=fn;return b};
 const offline510=what=>()=>{
  showModal(what,'<div style="line-height:2;min-width:min(420px,84vw)">'+
   what+'是迷你画图的联网服务（需账号与云端服务器）。<br>'+
   '厨房画图是离线版：不联网、不注册，图纸与图库都在本机，'+
   '因此此项不可用——不是故障。<br>'+
   '<span style="color:#888">替代：图纸发给别人用主菜单「分享包」；'+
   '换机用「图库数据包」导入导出；手机看图把 DXF/DWG 发到手机用看图软件打开。</span></div>',
   [['知道了',closeModal,true]]);
  log(what+'：联网项，离线版不可用（已明示）')};
 if(!$('btnCollab510')){
  const anchor=$('btnSettings480')||list;
  bar.insertBefore(mk('btnCollab510','多人协同','多人协同（联网项）',
   offline510('多人协同')),anchor);
  bar.insertBefore(mk('btnApp510','下载手机APP','下载手机APP（联网项）',
   offline510('下载手机APP')),anchor)}
 // 设置/帮助改文字形态（迷你为文字钮）
 const st=$('btnSettings480');if(st){st.textContent='设置';st.style.fontSize='13px'}
 const hp=$('btnHelp480');if(hp){hp.textContent='帮助';hp.style.fontSize='13px'}
 // 主菜单补数据包入口（图库顶栏数据包钮撤下后功能不丢）
 const m=$('mainMenu');
 if(m&&![...m.querySelectorAll('button')].some(b=>b.textContent==='图库数据包')){
  const b=el('button','','图库数据包');
  b.onclick=()=>{m.classList.remove('open');openPackModal()};
  m.appendChild(b)}
 // 主菜单「另存为指定版本」文案随版本选择更新
 if(m)[...m.querySelectorAll('button')].forEach(b=>{
  if(b.textContent.startsWith('另存为指定版本'))
   b.textContent='另存为指定版本（默认 R2000，可选 R2004–R2019）…'});
})();

// ---------- ② 图库：过滤 全部/图库会员专属/免费 + 会员标 + 撤数据包钮/参数化轴 ----------
// 语义映射（本地无会员体系，不冒充收费）：
// 免费 = 已转换可直接插入；图库会员专属 = 未转换（迷你会员才能下载的同类位置）。
appendFilterRadio=function(chips){
 const radio=el('span','radio');
 [['all','全部'],['pending','图库会员专属'],['ready','免费']].forEach(([v,t])=>{
  const lab=el('label','',(gal.filter===v?'<b>●</b> ':'○ ')+t);
  lab.onclick=()=>{gal.filter=v;renderGal()};
  radio.appendChild(lab)});
 chips.appendChild(radio)};
cardBadge=function(it){
 if(it.d||it.t||it.b)return'免费';
 return'图库会员专属'};
(function galUi510(){
 const pb=$('galPackBtn');if(pb)pb.style.display='none';
 // 参数化设备：撤左导航轴（迷你无），入口保留在搜索范围下拉与 EQUIP 命令；
 // 私人图库页仍可达（renderParam 同页）。导航重渲染时摘除该钮。
 const _nav=renderGalNav;
 renderGalNav=function(){_nav();
  const nav=$('galNav');if(!nav)return;
  [...nav.querySelectorAll('button')].forEach(b=>{
   if(b.textContent.trim().startsWith('参数化设备'))b.remove()})};
 // 卡片收藏星标撤除（迷你卡片无☆；收藏分类功能在二级分类旁保留）
 const st=document.createElement('style');
 st.textContent='#galCatBox .star{display:none}'+
  '.card .badge{background:#FF9807}'+
  '#fullList .card .thumb button:not(.ins):not(.mag){display:none}';
 document.head.appendChild(st);
})();

// ---------- ③ 插入浮板撤高/标高（数据模型与属性面板保留） ----------
(function insPanel510(){
 const _r=renderInsPanel;
 renderInsPanel=function(){_r();
  const p=$('insPanel');if(!p)return;
  ['ipH','ipZ'].forEach(id=>{const n=$(id);
   if(n){const lab=n.closest('label');if(lab)lab.remove();else n.remove()}});
  // 空容器 div 一并清掉
  [...p.querySelectorAll('div')].forEach(d=>{
   if(!d.children.length&&!d.textContent.trim())d.remove()})};
})();

// ---------- ④ 标注浮板撤模式区（ZB/JJ 命令保留）+ 更多设置 ----------
(function dimPanel510(){
 const _rtp=window.renderToolPanel;
 window.renderToolPanel=function(k){_rtp(k);
  if(k!=='dim')return;
  const p=$('toolPanel');if(!p)return;
  [...p.children].forEach(d=>{
   if(d.textContent&&d.textContent.includes('智能标注模式'))d.remove()});
  if(p.classList.contains('open')&&!$('tpMore510')&&!$('tpDimMore')){
   const b=el('button','full','更多设置');b.id='tpMore510';
   b.onclick=()=>{if(typeof dimStyle480==='function')dimStyle480()};
   p.appendChild(b)}};
})();

// ---------- ⑤ 横幅内嵌动态框：长度=[ ] 角度=[ ]（回车确认数值） ----------
// 迷你形态：横幅内嵌输入；光标旁动态框保留为沿线标签（数值同步）。
(function bannerDyn510(){
 const b=$('insBanner');if(!b)return;
 b.style.width='min(72%,760px)';
 const wrap=el('span','');
 wrap.id='bannerDyn510';
 wrap.style.cssText='display:none;align-items:center;gap:4px;margin-left:14px;'+
  'font-size:13px;white-space:nowrap';
 wrap.innerHTML='<label id="bdL1">长度=</label>'+
  '<input id="bdA" autocomplete="off" style="width:86px;height:22px;'+
  'border:1px solid #bbb;padding:0 6px;font-family:Consolas">'+
  '<label id="bdL2">角度=</label>'+
  '<input id="bdB" autocomplete="off" style="width:70px;height:22px;'+
  'border:1px solid #bbb;padding:0 6px;font-family:Consolas">'+
  '<span style="color:#888">（回车确认数值）</span>';
 b.appendChild(wrap);
 const bdA=$('bdA'),bdB=$('bdB');
 // banner() 用 textContent 会冲掉子节点：改为只改首个文本节点
 const _banner=banner;
 banner=function(txt){
  if(txt){b.classList.add('open');
   let tn=[...b.childNodes].find(n=>n.nodeType===3);
   if(!tn){tn=document.createTextNode('');b.insertBefore(tn,wrap)}
   tn.textContent=txt}
  else if(!placing)b.classList.remove('open')};
 let _syncing510=false;
 const sync=()=>{
  // updateDyn 全局版（下方包装）会再 scheduleSync510：不设防则
  // sync->updateDyn->schedule->sync 自激，空闲也 60fps 空转写 DOM
  // （2026-12-29 程序化实测空闲 600ms 36 次 rAF、0 次绘制）。
  _syncing510=true;
  if(typeof updateDyn==='function')try{updateDyn()}catch(e){}
  _syncing510=false;
  const show=b.classList.contains('open')&&
   typeof window.dynContext450==='function'&&!!window.dynContext450();
  wrap.style.display=show?'inline-flex':'none';
  if(!show)return;
  const editing=document.activeElement===bdA||
   document.activeElement===bdB;
  if(editing)return;
  $('bdL1').textContent=(($('dynL1').textContent||'长度').replace(/=$/,''))+'=';
  bdA.value=$('dynA').value;
  const has2=$('dynB').style.display!=='none';
  $('bdL2').style.display=has2?'':'none';
  bdB.style.display=has2?'':'none';
  $('bdL2').textContent=(($('dynL2').textContent||'角度').replace(/=$/,''))+'=';
  bdB.value=$('dynB').value};
 let _syncRaf510=0;
 const scheduleSync510=()=>{if(_syncRaf510||_syncing510)return;
  _syncRaf510=requestAnimationFrame(()=>{_syncRaf510=0;sync()})};
 window.__bannerDynSchedule510=scheduleSync510;
 cv.addEventListener('pointermove',scheduleSync510);
 const commit=()=>{
  $('dynA').value=bdA.value;$('dynB').value=bdB.value;
  bdA.blur();bdB.blur();
  if(typeof commitDyn==='function')commitDyn();
  setTimeout(sync,50)};
 [bdA,bdB].forEach((inp,i)=>{
  inp.addEventListener('focus',()=>setTimeout(()=>{if(Date.now()-(inp._typedAt||0)>300)try{inp.select()}catch(e){}},0));
  inp.addEventListener('click',()=>setTimeout(()=>{try{inp.select()}catch(e){}},0));
  inp.addEventListener('keydown',e=>{e.stopPropagation();
   if(e.key==='Tab'){e.preventDefault();
    // 迷你矩形 Tab 不锁定（2026-12-29 用户裁决照抄）：离开字段恢复
    // 鼠标实时长/宽，切到另一字段蓝选；鼠标点击字段则保留已填值
    // （点击不走此路）。直线长度/角度 Tab 仍保留锁定。
    const c=typeof window.dynContext450==='function'&&window.dynContext450();
    if(c&&c.kind==='wh'){
     inp.value=fmt(Math.abs(i===0?mouseW.x-c.base.x:mouseW.y-c.base.y));
     const dyn=$(i===0?'dynA':'dynB');if(dyn)dyn.value=inp.value}
    (i===0?bdB:bdA).focus();(i===0?bdB:bdA).select()}
   else if(e.key==='Enter'){e.preventDefault();commit()}
   else if(e.key==='Escape'){e.preventDefault();inp.blur();sync()}})});
 window.__bannerDynSync510=sync;
})();

// ---------- ⑥ 字体默认 hztxt + 默认字高 350→250 ----------
(function font510(){
 window.__textFont='hztxt';
 if(!window.__textSize||window.__textSize===350)window.__textSize=250;
 const fontSel=[...document.querySelectorAll('#toolbar select')]
  .find(s=>s.title&&s.title.startsWith('字体'));
 if(fontSel)fontSel.value='hztxt';
 const sizeSel=[...document.querySelectorAll('#toolbar select')]
  .find(s=>s.title&&s.title.startsWith('字高'));
 if(sizeSel&&![...sizeSel.options].some(o=>o.value==='250')){
  const o=document.createElement('option');o.textContent='250';
  sizeSel.insertBefore(o,sizeSel.children[1]||null)}
 if(sizeSel)sizeSel.value='250';
})();

// ---------- ⑦ DWG 版本选择 R2000–R2019（另存时选，保存沿用上次） ----------
// 默认 R2000/AC1015：acad-ts 写 R2004+（AC1018–AC1032）时 LibreDWG 回读报
// code 64（VALUEOUTOFBOUNDS，实体不丢、迷你可开，根因在 vendor 上游未定位）；
// AC1015 回读干净。默认降 R2000 清零 console，用户仍可另存选高版本（明示）。
const DWG_VERS510=[['R2000','AC1015'],['R2019','AC1032'],['R2018','AC1032'],
 ['R2013','AC1027'],['R2010','AC1024'],['R2007','AC1021'],['R2004','AC1018']];
window.__dwgVer510='AC1015';window.__dwgVerLabel510='R2000';
(function dwgVer510(){
 const _save=saveDWG480;
 saveDWG480=function(saveAs){
  if(!saveAs)return _save(false);
  return new Promise(res=>{
   const body=showModal('另存为指定版本',
    '<div style="line-height:2.2;min-width:min(380px,84vw)">DWG 版本 '+
    '<select id="dwgVerSel510" style="height:28px;min-width:180px">'+
    DWG_VERS510.map(([r,a])=>'<option value="'+a+'" data-r="'+r+'"'+
     (r===window.__dwgVerLabel510?' selected':'')+'>'+
     'AutoCAD '+r+'（'+a+'）'+(r==='R2000'?'（默认）':'')+
     '</option>').join('')+'</select><br>'+
    '<span style="color:#888">默认 R2000（AC1015），兼容老 CAD 且回读干净；'+
    'R2004–R2019 写出后 LibreDWG 回读会报 code 64 警告（实体不丢、'+
    '迷你画图可打开），R2018/R2019 同为 AC1032。'+
    '保存（Ctrl+S）沿用此处选择。</span></div>',
    [['另存 DWG',async()=>{const s=$('dwgVerSel510');
       window.__dwgVer510=s.value;
       window.__dwgVerLabel510=s.selectedOptions[0].dataset.r;
       closeModal();
       log('保存 DWG ('+window.__dwgVerLabel510+'/'+window.__dwgVer510+')…');
       res(await _save(true))},true],
     ['取消',()=>{closeModal();res({ok:false,canceled:true})}]]);
  })};
 window.saveDWG480=saveDWG480;
 // 命令表/菜单捕获旧引用处重绑另存
 if(typeof COMMANDS!=='undefined')COMMANDS.forEach(c=>{
  if(c[0]==='SAVEAS')c[3]=()=>saveDWG480(true)});
})();

// ---------- ⑧ @相对 / 绝对 / # 坐标 y 向上（与迷你/AutoCAD 一致） ----------
// 内部坐标 y 向下；输入按 CAD 习惯 y 向上为正，落点取反。
// 角度语法 3000<45 原已是 CAD 方向，不动。
(function coord510(){
 const _hp=handleParamInput;
 handleParamInput=function(v){
  const s=String(v||'').trim();
  let m=s.match(/^@(-?\d*\.?\d+)[,，](-?\d*\.?\d+)$/);
  if(m&&pendingPts.length){
   const p0=pendingPts[pendingPts.length-1];
   toolClick({x:p0.x+ +m[1],y:p0.y- +m[2]});
   log('相对坐标 @'+m[1]+','+m[2]+'（y 向上为正）');return true}
  m=s.match(/^#(-?\d*\.?\d+)[,，](-?\d*\.?\d+)$/);
  if(m&&(pendingPts.length||
    ['line','poly','rect','circle','measure'].includes(tool))){
   toolClick({x:+m[1],y:- +m[2]});
   log('绝对坐标 '+m[1]+','+m[2]+'（y 向上为正）');return true}
  m=s.match(/^(-?\d*\.?\d+)[,，](-?\d*\.?\d+)$/);
  if(m&&(pendingPts.length||
    ['line','poly','rect','circle','measure'].includes(tool))){
   toolClick({x:+m[1],y:- +m[2]});
   log('绝对坐标 '+m[1]+','+m[2]+'（y 向上为正）');return true}
  return _hp(v)};
})();

if(typeof addCmd480==='function'&&typeof chainFromSelection500==='function')
 addCmd480('JJSEL','选中设备间距链','jjl',()=>chainFromSelection500());
log('厨房画图 5.1.0 taskD：顶栏右多人协同/下载手机APP（联网项明示）/'+
 '图库过滤全部·图库会员专属·免费+会员标/插入浮板撤高标高/'+
 '标注浮板撤模式区+更多设置/横幅内嵌长度角度框/字体默认 hztxt 字高250/'+
 'DWG 默认 R2000/AC1015（另存可选 R2004–R2019）+打开即全图/设备 DXF 写 INSERT 块/@坐标 y 向上。');

// ---------- ⑨ 交互/性能修复 A：右键/Esc 中央取消 + 捕捉收窄 + LOD ----------
// 迷你规格：画线/插图/活动状态右键直接结束取消（不提交多段线、不弹菜单、
// 已落段/已放置保留）；空闲/选中右键菜单保留；Esc 一次清活动+选中。
(function interact510(){
 // 横幅/日志文案与新语义对齐（覆盖层动态字符串在此统一改写；
 // 插入 placing 时保留迷你原文「右键完成」）
 const norm510=t=>{
  if(typeof t!=='string'||placing)return t;
  return t.replace(/右键\/回车确认/g,'回车确认，右键取消')
   .replace(/右键\/回车完成/g,'回车完成，右键取消')
   .replace(/右键确认边界/g,'回车确认边界，右键取消')
   .replace(/右键确认/g,'回车确认，右键取消')
   .replace(/右键完成闭合/g,'回车完成闭合，右键取消')
   .replace(/右键闭合/g,'回车闭合，右键取消')
   .replace(/右键完成/g,'回车完成，右键取消')
   .replace(/（右键=单点打断）/g,'（回车=单点打断，右键取消）')};
 const _banner510=banner;
 banner=function(txt){return _banner510(norm510(txt))};
 const _log510=log;
 log=function(m){
  if(typeof m==='string'&&!/插入|已插入|连放/.test(m))m=norm510(m);
  return _log510(m)};
 if(typeof TOOL_BANNER!=='undefined'){
  TOOL_BANNER.line=['直线（L）指定起点：鼠标选点',
   '直线（L）指定下一点：鼠标选点或输入'];
  TOOL_BANNER.poly=['多段线（PL）指定起点',
   '指定下一点：敲数字输长度、Tab 输角度，C 闭合 U 退点，回车/双击完成，右键取消'];
  TOOL_BANNER.copy=['复制（CO）选择对象后指定基点',
   '指定目标点：敲数字输距离，回车完成，右键取消'];
  if(TOOL_BANNER.break)TOOL_BANNER.break[2]='指定第二个打断点（回车=单点打断，右键取消）';
  if(TOOL_BANNER.dimcont)TOOL_BANNER.dimcont[1]='指定下一点，回车完成，右键取消';
  if(TOOL_BANNER.prostamp)TOOL_BANNER.prostamp[0]='专业图章 指定插入点，回车完成，右键取消'}
 // 工具浮板内「完成 鼠标右键/确认边界（右键）」文本节点改写（不重建 DOM，保监听）
 if(window.renderToolPanel){
  const _rtp510=window.renderToolPanel;
  window.renderToolPanel=function(k){_rtp510(k);
   const p=$('toolPanel');if(!p)return;
   const walk=n=>{if(n.nodeType===3){
     n.textContent=n.textContent
      .replace(/完成(\s*)鼠标右键/g,'完成$1回车，取消 右键/Esc')
      .replace(/确认边界（右键）/g,'确认边界（回车）')
      .replace(/右键\/回车确认/g,'回车确认，右键取消')
      .replace(/右键完成/g,'回车完成，右键取消')}
    else[...n.childNodes].forEach(walk)};
   walk(p)}}
 // 动态框同步只在 updateDyn 后 rAF 合并（已删 120ms 定时器）
 if(window.updateDyn){
  const _upd510=window.updateDyn;
  window.updateDyn=function(){_upd510();
   if(window.__bannerDynSchedule510)window.__bannerDynSchedule510()}}
 // drawNow 计数（自测空闲不重绘用）
 window.__drawCount510=0;
 const _drawNow510=drawNow;
 drawNow=function(){window.__drawCount510++;return _drawNow510()};

 // v450 IIFE 私有状态（snapOverride/circleDia）无法直接清：跟踪其武装，
 // 取消时消费捕捉覆盖、标记直径模式过期，避免误伤下一次点击/输入。
 let _snapOvr510=false,_diaStale510=false,_consumeOvr510=false;
 const _param510=handleParamInput;
 handleParamInput=function(v){
  const up=String(v||'').trim().toUpperCase();
  if(['END','MID','CEN','QUA','INT','PER','TAN','NEA','NON'].includes(up))
   _snapOvr510=true;
  if(up==='D'&&tool==='circle')_diaStale510=false;
  if(_diaStale510&&tool==='circle'&&pendingPts.length&&
     /^-?\d*\.?\d+$/.test(up)){
   // 直径模式已随取消过期：按半径落点（v450 私有 circleDia 仍为真，
   // 故持续拦截数值输入，直到用户再敲 D 重新武装直径模式）
   const p0=pendingPts[0];
   toolClick({x:p0.x+parseFloat(up),y:p0.y});
   log('圆半径 '+up+'（直径模式已随取消过期）');return true}
  return _param510(v)};
 cv.addEventListener('pointerdown',e=>{
  if(_consumeOvr510){_consumeOvr510=false;
   e.stopPropagation();e.preventDefault()}},true);
 function isActive510(){
  return !!(placing||pendingPts.length||xform||smartDim||angleFirst||
   pendingEnt||drag||boxSel||brushSrc||tool!=='select'||
   (typeof stretchState!=='undefined'&&stretchState)||
   (typeof breakState!=='undefined'&&breakState)||
   (typeof dimExtraState!=='undefined'&&dimExtraState)||
   (typeof stampState!=='undefined'&&stampState)||
   (typeof measureState!=='undefined'&&measureState)||
   (typeof zoomWinState!=='undefined'&&zoomWinState)||
   (typeof polarArrayState!=='undefined'&&polarArrayState)||
   (typeof pathArrayState!=='undefined'&&pathArrayState)||
   (typeof trimState490!=='undefined'&&trimState490)||
   (typeof fence500!=='undefined'&&fence500)||
   (typeof chainState500!=='undefined'&&chainState500)||
   (typeof coordState500!=='undefined'&&coordState500)||
   (typeof dblChain500!=='undefined'&&dblChain500)||
   (typeof printWin490!=='undefined'&&printWin490)||
   (typeof imgWin490!=='undefined'&&imgWin490)||
   (typeof filletClick490!=='undefined'&&filletClick490))}
 window.__isActive510=isActive510;
 function restoreEnt510(t,o){
  const c=JSON.parse(JSON.stringify(o));
  for(const k of Object.keys(t))if(!(k in c))delete t[k];
  Object.assign(t,c)}
 function cancelAll510(reason){
  const had=isActive510()||selSet.length>0||
   $('popMenu').classList.contains('open');
  const wasPlacing=!!placing;
  if(_snapOvr510){_snapOvr510=false;_consumeOvr510=true;
   const r=cv.getBoundingClientRect();
   cv.dispatchEvent(new PointerEvent('pointerdown',
    {clientX:r.left-5000,clientY:r.top-5000,button:0,buttons:1,
     bubbles:true,cancelable:true}))}
  if(tool==='circle')_diaStale510=true;
  // 拖动中取消：实体回原位（orig 已存），平移回原视图
  if(drag){
   if(drag.k==='move'&&drag.targets&&drag.orig)
    drag.targets.forEach((t,i)=>{if(drag.orig[i])restoreEnt510(t,drag.orig[i])});
   else if(drag.k==='grip'&&sel&&drag.orig)restoreEnt510(sel,drag.orig);
   else if(drag.k==='pan'){view.x=drag.vx;view.y=drag.vy}}
  if(placing)finishPlacing();
  pendingPts=[];draft=null;xform=null;smartDim=null;angleFirst=null;
  pendingEnt=null;drag=null;boxSel=null;brushSrc=null;snapInfo=null;
  window.__alignInfo=null;window.__measureHighlight490=[];
  if(typeof stretchState!=='undefined')stretchState=null;
  if(typeof breakState!=='undefined')breakState=null;
  if(typeof dimExtraState!=='undefined')dimExtraState=null;
  if(typeof stampState!=='undefined')stampState=null;
  if(typeof measureState!=='undefined')measureState=null;
  if(typeof zoomWinState!=='undefined')zoomWinState=null;
  if(typeof polarArrayState!=='undefined')polarArrayState=null;
  if(typeof pathArrayState!=='undefined')pathArrayState=null;
  if(typeof trimState490!=='undefined')trimState490=null;
  if(typeof fence500!=='undefined')fence500=null;
  if(typeof chainState500!=='undefined')chainState500=null;
  if(typeof coordState500!=='undefined')coordState500=null;
  if(typeof dblChain500!=='undefined')dblChain500=null;
  if(typeof printWin490!=='undefined')printWin490=null;
  if(typeof imgWin490!=='undefined')imgWin490=null;
  if(typeof filletClick490!=='undefined')filletClick490=null;
  if(typeof measureSegs490!=='undefined')measureSegs490=[];
  if(typeof measureArcPts490!=='undefined')measureArcPts490=[];
  if(typeof measureArc490!=='undefined')measureArc490=false;
  if(typeof polyBulges490!=='undefined')polyBulges490=[];
  if(typeof polyWidths500!=='undefined')polyWidths500=[];
  if(typeof dimMode500!=='undefined')dimMode500='smart';
  $('popMenu').classList.remove('open');
  if(typeof hideComplete==='function')hideComplete();
  $('insBanner').classList.remove('open');
  $('insPanel').classList.remove('open');
  if(tool!=='select')setTool('select');
  setSel([]);banner('');
  if(window.updateDyn)try{window.updateDyn()}catch(e){}
  draw();
  if(had)log(wasPlacing&&reason==='right'
   ?'插入完成（已放置保留）':'已取消（已落段/已放置保留）');
  return had}
 window.__cancelAll510=cancelAll510;
 cancelCurrent=function(){return cancelAll510('api')};
 window.__right510=function(e){
  if(!isActive510()){window.__ctxBlock510=false;return false}
  e.preventDefault();e.stopPropagation();
  window.__ctxBlock510=true; // 一次性令牌吞紧随 contextmenu，与耗时无关
  cancelAll510('right');return true};
 window.__esc510=function(e){
  const t=e.target;
  // 模态/图层管理器开着：只关覆盖层，不误清画布；
  // requestText/Number/Confirm 模态有自身 Esc（resolve 取消），放行
  if($('modal').classList.contains('open')){
   if($('modal').querySelector('[id^="reqIn"]'))return false;
   e.preventDefault();e.stopPropagation();closeModal();return true}
  if($('layerMgr').classList.contains('open')){
   e.preventDefault();e.stopPropagation();
   if(typeof closeLayerMgr==='function')closeLayerMgr();
   else $('layerMgr').classList.remove('open');
   return true}
  const inField=/INPUT|TEXTAREA|SELECT/.test(t.tagName||'')||
   t.isContentEditable;
  if(inField){
   const okField=['cmd','dynA','dynB','bdA','bdB'].includes(t.id)||
    (t.closest&&t.closest('#insPanel'));
   if(!okField)return false}
  e.preventDefault();e.stopPropagation();
  if(t.blur)t.blur();
  cancelAll510('esc');return true};
 // 回车/空格完成活动序列（替代旧右键完成；pendingPts 由 index 走 finishPending）
 window.__finish510=function(){
  if(typeof fence500!=='undefined'&&fence500&&
     typeof fenceFinish500==='function'){fenceFinish500();return true}
  if(typeof trimState490!=='undefined'&&trimState490&&
     trimState490.phase==='boundary'&&
     ['trim','extend'].includes(tool)&&
     typeof confirmBounds490==='function'){confirmBounds490();return true}
  if(typeof chainState500!=='undefined'&&chainState500&&
     chainState500.pts.length){
   const n=chainState500.pts.length;chainState500=null;
   banner('间距链：指定第一点（回车完成，右键取消）');
   log('间距链完成，'+n+' 点 '+(n-1)+' 段');draw();return true}
  if(tool==='break'&&typeof breakState!=='undefined'&&
     breakState&&breakState.p1&&typeof breakAt480==='function'){
   const st=breakState;breakState=null;
   breakAt480(st.e,st.p1,null);banner(TOOL_BANNER.break[0]);return true}
  if(tool==='dimcont'&&typeof dimExtraState!=='undefined'&&
     dimExtraState&&dimExtraState.base){
   dimExtraState=null;log('连续标注完成');setTool('select');return true}
  if(['prostamp','symbol','measure9','dimjog','dimarc','dimelev']
     .includes(tool)){
   if(typeof stampState!=='undefined')stampState=null;
   if(typeof measureState!=='undefined')measureState=null;
   if(typeof dimExtraState!=='undefined')dimExtraState=null;
   log('完成');setTool('select');return true}
  if(xform&&tool==='copy'){xform=null;log('复制完成');
   setTool('select');return true}
  return false};
 // ---- 捕捉收窄：半径 tol+2000 -> 22/view.s（覆盖捕捉覆盖 20/view.s）；
 // 段级 bbox 预筛；交点只对光标邻域段两两求；entSegs 结果缓存 ----
 const _segCache510=new WeakMap();
 function segs510(e){
  let sig;
  if(e.pts){let sx=0,sy=0;for(const q of e.pts){sx+=q.x;sy+=q.y}
   sig='p'+e.pts.length+'|'+sx+'|'+sy+'|'+(e.closed?1:0)+'|'+
    (e.bulges?e.bulges.join(','):'')}
  else sig=[e.type,e.x,e.y,e.x1,e.y1,e.x2,e.y2,e.w,e.h,e.L,e.W,e.r,
   e.rx,e.ry,e.rot,e.a1,e.a2,e.geomAspect,e.stretch?1:0].join('|');
  const hitC=_segCache510.get(e);
  if(hitC&&hitC.sig===sig)return hitC.segs;
  const segs=entSegs(e);
  _segCache510.set(e,{sig,segs});
  return segs}
 snapCandidates=function(p){
  const out=[],R=22/view.s;
  let near;
  if(typeof gridNear==='function')near=gridNear(p,R);
  else near=ents;
  near=near.filter(e=>{const l=layerOf(e);
   if(!l.vis||l.frozen)return false;
   const b=bbox(e);
   return p.x>=b.x-R&&p.x<=b.x+b.w+R&&p.y>=b.y-R&&p.y<=b.y+b.h+R});
  const nearSegs=[]; // 交点候选段（bbox 邻域内）
  for(const e of near){
   for(const[a,b]of segs510(e)){
    // 段 bbox 与光标 R 邻域不交：其端/中/垂/最近点都不可能被接受
    if(Math.max(a.x,b.x)<p.x-R||Math.min(a.x,b.x)>p.x+R||
       Math.max(a.y,b.y)<p.y-R||Math.min(a.y,b.y)>p.y+R)continue;
    nearSegs.push([a,b]);
    if(osnapModes.endpoint)out.push({x:a.x,y:a.y,kind:'endpoint'},
      {x:b.x,y:b.y,kind:'endpoint'});
    if(osnapModes.midpoint)out.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,
      kind:'midpoint'});
    if(osnapModes.nearest){const r=distSeg(p,a,b);
     if(r.t>0.02&&r.t<0.98)out.push({x:r.q.x,y:r.q.y,kind:'nearest'})}
    if(pendingPts.length&&osnapModes.perpendicular){
     const p0=pendingPts[pendingPts.length-1];
     const dx=b.x-a.x,dy=b.y-a.y,L2=dx*dx+dy*dy;
     if(L2){const t=((p0.x-a.x)*dx+(p0.y-a.y)*dy)/L2;
      if(t>=0&&t<=1)out.push({x:a.x+t*dx,y:a.y+t*dy,
        kind:'perpendicular'})}}}
   if(e.type==='circle'||e.type==='arc'||e.type==='ellipse'){
    const rx=e.rx||e.r,ry=e.ry||e.r;
    if(osnapModes.center)out.push({x:e.x,y:e.y,kind:'center'});
    if(osnapModes.quadrant)out.push({x:e.x+rx,y:e.y,kind:'quadrant'},
     {x:e.x-rx,y:e.y,kind:'quadrant'},{x:e.x,y:e.y+ry,kind:'quadrant'},
     {x:e.x,y:e.y-ry,kind:'quadrant'});
    if(pendingPts.length&&osnapModes.tangent&&e.type!=='ellipse'){
     const p0=pendingPts[pendingPts.length-1];
     const dx=p0.x-e.x,dy=p0.y-e.y,d=Math.hypot(dx,dy);
     if(d>e.r){const a=Math.atan2(dy,dx),bb=Math.acos(e.r/d);
      [a+bb,a-bb].forEach(t=>out.push(
       {x:e.x+e.r*Math.cos(t),y:e.y+e.r*Math.sin(t),
        kind:'tangent'}))}}}
   if(e.type==='point'&&osnapModes.endpoint)
    out.push({x:e.x,y:e.y,kind:'endpoint'});
   if(e.type==='text'&&osnapModes.endpoint)
    out.push({x:e.x,y:e.y,kind:'endpoint'})}
  if(osnapModes.intersection){
   for(let i=0;i<nearSegs.length;i++)
    for(let j=i+1;j<nearSegs.length;j++){
     const s1=nearSegs[i],s2=nearSegs[j];
     const r=segInt(s1[0],s1[1],s2[0],s2[1]);
     if(r&&r.t>=-0.001&&r.t<=1.001&&r.u>=-0.001&&r.u<=1.001&&
        Math.hypot(r.x-p.x,r.y-p.y)<R)
      out.push({x:r.x,y:r.y,kind:'intersection'})}}
  return out};
 // ---- 设备 geom LOD：屏幕 <36px 只画外框（缩略图 c!==ctx 不降级） ----
 // 修复3框位：LOD 外框与正常绘制同位同色——框=geomFit 矩形（基点锚定
 // ox,oy），不发明 L×W 满框；色=frameColor510（与 drawEquip 外框一致，
 // 草稿/预览不随当前白层、落图随独立设备层），不用 e.color||层色直取。
 const _drawEquip510=drawEquip;
 drawEquip=function(c,e,scale){
  if(c===ctx&&e&&e.geom){
   const f=geomFit(e);
   if(Math.max(f.fw,f.fh)*view.s<36){
    c.strokeStyle=typeof frameColor510==='function'
     ?frameColor510(e):(e.color||layerOf(e).color);
    c.lineWidth=1.3/Math.max(0.001,view.s);
    c.strokeRect(f.ox,f.oy,f.fw,f.fh);return}}
  return _drawEquip510(c,e,scale)};
})();

// ---------- 5.1 自测 ----------
window.__v510Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const saved={ents,layers:JSON.parse(JSON.stringify(layers)),sel,selSet,
  tool,curLayer,view:{...view},placing};
 try{
  // 顶栏右
  ok('topCollab',!!$('btnCollab510'));
  ok('topApp',!!$('btnApp510'));
  ok('topSettingsHelp',!!$('btnSettings480')&&
   $('btnSettings480').textContent==='设置'&&
   $('btnHelp480').textContent==='帮助');
  ok('topListHidden',$('btnList').style.display==='none'&&
   $('btnXls').style.display==='none');
  // 图库过滤/会员标/数据包钮/参数化轴
  const chips=el('div','');appendFilterRadio(chips);
  ok('galFilterLabels',/全部/.test(chips.textContent)&&
   /图库会员专属/.test(chips.textContent)&&/免费/.test(chips.textContent)&&
   !/未转换|已生成预览/.test(chips.textContent));
  ok('galBadgeMember',cardBadge({})==='图库会员专属'&&
   cardBadge({d:1})==='免费');
  ok('galPackHidden',$('galPackBtn').style.display==='none');
  renderGalNav();
  ok('galNoParamAxis',![...$('galNav').querySelectorAll('button')]
   .some(b=>b.textContent.trim().startsWith('参数化设备')));
  // 插入浮板无高/标高
  startPlacing({kind:'block',name:'测试灶510',spec:'',L:1500,W:750,qty:1});
  const ip=$('insPanel').innerText;
  ok('insNoHZ',!/标高/.test(ip)&&!$('ipH')&&!$('ipZ')&&/长/.test(ip));
  ok('insDataKept',placing.H>0&&placing.z!==undefined);
  finishPlacing();
  // 标注浮板无模式区、有更多设置
  setTool('dim');renderToolPanel('dim');
  const tp=$('toolPanel').innerText;
  ok('dimNoMode',!/智能标注模式|坐标 ZB|间距链 JJ/.test(tp)&&
   /标注设置/.test(tp)&&/标注精度/.test(tp));
  ok('dimMoreBtn',!!($('tpMore510')||$('tpDimMore')));
  setTool('select');
  // 横幅内嵌动态框
  ok('bannerDyn',!!$('bannerDyn510')&&!!$('bdA')&&!!$('bdB'));
  setTool('line');pendingPts=[{x:0,y:0}];mouseW={x:3000,y:0};
  banner(TOOL_BANNER.line[1]);updateDyn();
  if(window.__bannerDynSync510)window.__bannerDynSync510();
  ok('bannerDynShow',$('bannerDyn510').style.display!=='none'&&
   Math.abs(parseFloat($('bdA').value)-3000)<1);
  pendingPts=[];draft=null;setTool('select');banner('');
  // 字体默认
  ok('fontHztxt',window.__textFont==='hztxt');
  ok('textSize250',window.__textSize===250);
  // @相对 y 向上：起点(0,0) @3000,1000 -> 内部 (3000,-1000)
  ents=[];setTool('line');pendingPts=[{x:0,y:0}];
  ok('atYUp',handleParamInput('@3000,1000')&&
   ents.some(e=>e.type==='line'&&Math.abs(e.x2-3000)<0.01&&
    Math.abs(e.y2+1000)<0.01));
  // 绝对 y 向上：500,3000 -> 内部 (500,-3000)
  ents=[];pendingPts=[{x:0,y:0}];
  ok('absYUp',handleParamInput('500,3000')&&
   ents.some(e=>e.type==='line'&&Math.abs(e.x2-500)<0.01&&
    Math.abs(e.y2+3000)<0.01));
  pendingPts=[];draft=null;setTool('select');
  // DXF 设备 INSERT 块 + hztxt 样式
  ents=[{id:9510,type:'equip',name:'双眼炒灶',spec:'',L:1800,W:1000,
    H:800,x:300,y:300,rot:0,layer:0,geom:[{t:'c',x:.5,y:.5,r:.2}]},
   {id:9511,type:'text',x:0,y:2000,text:'商用厨房',size:250,layer:0}];
  const dxf=buildDXF();
  ok('dxfInsert',/\nINSERT\n/.test(dxf)&&dxf.includes('KCAD_双眼炒灶_1'));
  ok('dxfBlockDef',dxf.includes('BLOCK_RECORD')&&
   (dxf.match(/KCAD_双眼炒灶_1/g)||[]).length>=3);
  ok('dxfHztxtStyle',dxf.includes('simplex.shx')&&!dxf.includes('hztxt.shx')&&dxf.includes('\n7\nhztxt\n'));
  ok('dxfEquipGeomInBlock',dxf.includes('双眼炒灶 1800x1000'));
  // ---- 修复A：右键/Esc/性能（真派发事件） ----
  const raf2=async()=>{await new Promise(r=>requestAnimationFrame(r));
   await new Promise(r=>requestAnimationFrame(r))};
  const rect510=cv.getBoundingClientRect();
  const fire510=(type,x,y,button=0)=>cv.dispatchEvent(new PointerEvent(type,
   {clientX:rect510.left+x,clientY:rect510.top+y,button,
    buttons:button===2?2:1,bubbles:true,cancelable:true}));
  const ctx510=()=>cv.dispatchEvent(new MouseEvent('contextmenu',
   {clientX:rect510.left+220,clientY:rect510.top+220,
    bubbles:true,cancelable:true}));
  const esc510=(t=document.body)=>t.dispatchEvent(new KeyboardEvent(
   'keydown',{key:'Escape',bubbles:true,cancelable:true}));
  const menuOpen510=()=>$('popMenu').classList.contains('open');
  const keepSnap510=snap;
  // 直线已落段保留 + 右键结束不弹菜单 + 令牌吞 contextmenu（等 >800ms 仍吞）
  ents=[];setTool('line');toolClick({x:0,y:0});toolClick({x:1000,y:0});
  ok('lineSegLanded',ents.length===1&&pendingPts.length===1);
  fire510('pointerdown',300,200,2);
  ok('lineRightEnds',tool==='select'&&pendingPts.length===0&&
   ents.length===1&&!menuOpen510());
  await new Promise(r=>setTimeout(r,850));
  ctx510();
  ok('ctxTokenNoTimeWindow',!menuOpen510());
  ctx510(); // 令牌已消费：空闲右键菜单保留
  ok('idleMenuKept',menuOpen510());
  esc510();
  ok('escClosesMenu',!menuOpen510());
  // 多段线右键不提交
  ents=[];setTool('poly');
  toolClick({x:0,y:0});toolClick({x:1000,y:0});toolClick({x:1000,y:1000});
  fire510('pointerdown',300,200,2);ctx510();
  ok('polyRightNoSubmit',ents.length===0&&tool==='select'&&
   pendingPts.length===0&&!menuOpen510());
  // 多段线回车仍完成
  setTool('poly');
  toolClick({x:0,y:0});toolClick({x:1000,y:0});toolClick({x:1000,y:1000});
  document.body.dispatchEvent(new KeyboardEvent('keydown',
   {key:'Enter',bubbles:true,cancelable:true}));
  ok('polyEnterFinishes',ents.some(e=>e.type==='poly'));
  // 插图右键完成：已放置保留、不弹菜单
  ents=[];
  startPlacing({kind:'block',name:'测试灶510',spec:'',L:1500,W:750,qty:1});
  placeAt({x:0,y:0});
  fire510('pointerdown',300,200,2);ctx510();
  ok('placingRightDone',!placing&&ents.length===1&&!menuOpen510());
  // 选中右键菜单保留且选中不丢；Esc 一次清选中+菜单
  setSel([ents[0]]);
  fire510('pointerdown',300,200,2);ctx510();
  ok('selectedMenuKept',menuOpen510()&&selSet.length===1);
  esc510();
  ok('escOnceClearsSel',selSet.length===0&&!menuOpen510()&&
   tool==='select');
  // Esc 一次清活动+选中（多段线进行中且有选中）
  setTool('poly');toolClick({x:0,y:0});toolClick({x:500,y:0});
  setSel([ents[0]]);
  esc510();
  ok('escOnceClearsAll',tool==='select'&&pendingPts.length===0&&
   selSet.length===0&&ents.length===1);
  // 焦点在插入浮板输入框 Esc 也取消
  startPlacing({kind:'block',name:'测试灶510',spec:'',L:1500,W:750,qty:1});
  const ipL510=$('ipL');if(ipL510)ipL510.focus();
  esc510(ipL510||document.body);
  ok('escInInsPanel',!placing);
  // 修剪边界右键取消不确认；栏选/间距链/打断右键不提交
  ents=[{id:9610,type:'line',x1:0,y1:0,x2:2000,y2:0,layer:0}];
  setTool('trim');setSel([ents[0]]);
  fire510('pointerdown',300,200,2);ctx510();
  ok('trimRightCancel',tool==='select'&&!trimState490&&
   selSet.length===0&&!menuOpen510());
  setTool('trim');fence500={pts:[{x:0,y:-100},{x:2000,y:-100}]};
  fire510('pointerdown',300,200,2);ctx510();
  ok('fenceRightCancel',!fence500&&!trimState490&&tool==='select');
  setTool('dim');dimMode500='chain';
  chainState500={pts:[{x:0,y:0}],refs:[null],off:700,flip:false};
  fire510('pointerdown',300,200,2);ctx510();
  ok('chainRightCancel',!chainState500&&dimMode500==='smart'&&
   tool==='select'&&ents.length===1);
  setTool('break');breakState={e:ents[0],p1:{x:1000,y:0}};
  fire510('pointerdown',300,200,2);ctx510();
  ok('breakRightNoCommit',!breakState&&ents.length===1&&
   tool==='select');
  // pointermove rAF 合并：30 个事件只派发 1 帧
  setTool('select');ents=[];await raf2();
  const ms0={...window.__moveStats510};
  for(let i=0;i<30;i++)fire510('pointermove',100+i,120);
  await raf2();
  const ms1=window.__moveStats510;
  R.moveStats={seen:ms1.seen-ms0.seen,
   dispatched:ms1.dispatched-ms0.dispatched,
   coalesced:ms1.coalesced-ms0.coalesced};
  ok('moveCoalesced',R.moveStats.seen===30&&
   R.moveStats.dispatched<=2&&R.moveStats.coalesced>=28);
  // 空闲移动不全重绘（捕捉标记不变）
  snap=true;view={x:80,y:80,s:.1};draw();await raf2();
  fire510('pointermove',400,300);await raf2();
  const dc0=window.__drawCount510,idle0=window.__moveStats510.idleSkip;
  fire510('pointermove',420,310);await raf2();
  fire510('pointermove',440,320);await raf2();
  R.idleDrawDelta=window.__drawCount510-dc0;
  ok('idleNoRedraw',R.idleDrawDelta===0&&
   window.__moveStats510.idleSkip>idle0);
  snap=keepSnap510;
  // 模态 Esc 只关模态，不清选中
  ents=[{id:9614,type:'line',x1:0,y1:0,x2:1000,y2:0,layer:0}];
  setSel([ents[0]]);
  showModal('测试模态510','<div>内容</div>',[['关闭',closeModal,true]]);
  esc510();
  ok('escModalOnly',!$('modal').classList.contains('open')&&
   selSet.length===1);
  esc510();
  ok('escAfterModalClearsSel',selSet.length===0);
  // 捕捉覆盖武装后 Esc：下一次点选不被覆盖吞掉
  ents=[{id:9615,type:'rect',x:0,y:0,w:1000,h:1000,layer:0}];
  view={x:80,y:80,s:.1};setTool('line');pendingPts=[{x:0,y:0}];
  handleParamInput('END');esc510();
  fire510('pointerdown',130,130,0);
  ok('snapOverrideConsumedOnCancel',selSet.length===1&&tool==='select');
  esc510();
  // 捕捉收窄正确性：端点/交点/切点 + 5000 线邻域耗时
  ents=[{id:9611,type:'line',x1:0,y1:0,x2:2000,y2:0,layer:0},
        {id:9612,type:'line',x1:1000,y1:-1000,x2:1000,y2:1000,layer:0}];
  pendingPts=[];view.s=.2;
  let cands=snapCandidates({x:1000,y:10});
  ok('snapIntersectionKept',cands.some(c=>c.kind==='intersection'&&
   Math.abs(c.x-1000)<1&&Math.abs(c.y)<1));
  cands=snapCandidates({x:10,y:10});
  ok('snapEndpointKept',cands.some(c=>c.kind==='endpoint'&&
   c.x===0&&c.y===0));
  ents=[{id:9613,type:'circle',x:0,y:0,r:500,layer:0}];
  pendingPts=[{x:1500,y:0}];
  cands=snapCandidates({x:400,y:300});
  ok('snapTangentKept',cands.filter(c=>c.kind==='tangent').length===2);
  pendingPts=[];
  ents=[];for(let i=0;i<5000;i++)
   ents.push({id:10000+i,type:'line',x1:i*3000,y1:0,
    x2:i*3000+1000,y2:0,layer:0});
  const tSnap510=performance.now();let found510=null;
  for(let k=0;k<20;k++){
   const cs=snapCandidates({x:3000*2500+1000,y:0});
   found510=cs.find(c=>c.kind==='endpoint'&&
    Math.abs(c.x-(3000*2500+1000))<1)}
  R.snapMs510=Math.round((performance.now()-tSnap510)/20*100)/100;
  ok('snapGrid5000',!!found510);
  ents=[];pendingPts=[];draft=null;setTool('select');
  $('popMenu').classList.remove('open');
  // DWG 版本逐个写出头校验
  const vers={};
  for(const[r,a]of DWG_VERS510){
   window.__dwgVer510=a;window.__dwgVerLabel510=r;
   const bytes=await buildDWG();
   vers[r]=String.fromCharCode(...bytes.slice(0,6))+'/'+bytes.length}
  R.dwgVers=vers;
  ok('dwgVersAll',DWG_VERS510.every(([r,a])=>vers[r].startsWith(a+'/')));
  // 回到默认 R2000/AC1015 再回读（R2004+ 回读报 code 64，见⑦注释）
  window.__dwgVer510='AC1015';window.__dwgVerLabel510='R2000';
  // DWG 回读 fit：导入后视口应覆盖实体范围
  ents=[{id:9512,type:'rect',x:0,y:0,w:6000,h:4000,layer:0}];
  const dwgBytes=await buildDWG();
  ok('dwgDefaultMagicR2000',
   String.fromCharCode(...dwgBytes.slice(0,6))==='AC1015');
  ents=[];view={x:80,y:80,s:.1};
  const n=await openDWGBuffer(dwgBytes.buffer.slice(
   dwgBytes.byteOffset,dwgBytes.byteOffset+dwgBytes.byteLength),
   'v510-selftest.dwg');
  R.dwgReadback={n,view:{...view}};
  ok('dwgReadbackFit',n>=1&&view.s>0.05&&view.s<1);

 }catch(e){R.error=String(e&&e.stack||e)}
 ents=saved.ents;layers=saved.layers;sel=saved.sel;selSet=saved.selSet;
 curLayer=saved.curLayer;view=saved.view;placing=saved.placing;
 pendingPts=[];draft=null;setTool(saved.tool||'select');
 if(typeof syncLayerSel==='function')syncLayerSel();
 draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('5.1 自测 '+R.pass+'/'+R.total);
 return R};

// ---------- ⑨ 修复B：图库/颜色/渲染（对齐迷你：设备青层/墙灰层） ----------
// 设备独立图层 设备-<名> 青 #00ffff（图层管理器可改色，只影响本台）；
// 墙双线落 WALL_墙 灰 #c0c0c0；geom 每形原色（dxfgeom 解析 62/420/ByLayer/
// ByBlock）画布/预览/导出同源 resolveColor510；预览 contain 不裁框；
// geom 外框必画；geomAspect/geomBbox 落 equip 字段持久化（JSON 不丢）。
const EQUIP_CYAN510='#00ffff',WALL_GREY510='#c0c0c0';
(function previewContain510(){
 const st=document.createElement('style');
 st.textContent='.card .thumb img,.hcard .thumb img{object-fit:contain!important;'+
  'background:#000}'+
  '#modal .m-body img{max-width:100%;max-height:70vh;object-fit:contain;background:#000}';
 document.head.appendChild(st)})();
function ensureLayer510(name,color,linewidth){
 let i=layers.findIndex(l=>l.name===name);
 if(i<0){layers.push({name,color,vis:true,linetype:'连续实线',
   linewidth:linewidth||'默认',locked:false,frozen:false,print:true});
  i=layers.length-1;if(typeof syncLayerSel==='function')syncLayerSel()}
 return i}
function frameColor510(e){
 // 参数化/私人预览写死 color:'#ffffff',layer:2 是占位白，非用户显式色
 const inE=e._inEnts510!==undefined?e._inEnts510:ents.includes(e);
 const previewWhite=e.color==='#ffffff'&&!inE;
 if(e.color&&!previewWhite)return e.color;
 const l=layers[e.layer];
 // 未落图设备(草稿/卡片预览)不随当前层色,落图后为独立设备层青,保证预览=画布
 if(e.type==='equip'&&!inE)return EQUIP_CYAN510;
 if(l&&l.color&&!(l.color==='#ffffff'&&
   ['0','Defpoints','设备'].includes(l.name)))return l.color;
 return EQUIP_CYAN510}
function resolveColor510(e,g){
 if(e.color&&(e._inEnts510!==undefined?e._inEnts510:ents.includes(e)))return e.color; // 工具栏/属性显式色=整台覆盖
 const mode=e.colorMode||'orig';
 if(mode==='override'&&e.color)return e.color;
 if(mode==='layer'&&(!g.cm||g.cm==='bylayer'||g.cm==='byblock'))
  return frameColor510(e);
 return (g&&g.c)||frameColor510(e)}
window.resolveColor510=resolveColor510;
// geomFit：优先持久化 geomAspect（保存/重开/撤销后不变形），拉伸模式保留。
// 修复3框位·基点锚定：ox=oy=0，几何外框左上角恒与 equip 原点（插入
// 基点/placeAt 落点）重合，不再 letterbox 居中浮动；L/W 与几何比不符
// （旧工程/独立改长宽）时几何贴基点、外框=geomFit，不发明满框。
geomFit=function(e){
 if(e&&e.stretch&&e.geom)
  return{fw:e.L,fh:e.W,ox:0,oy:0,aspect:e.L/Math.max(1,e.W),stretch:true};
 const aspect=e.geomAspect||(e.geom&&e.geom._aspect)||(e.L/Math.max(1,e.W));
 let fw=e.L,fh=fw/aspect;if(fh>e.W){fh=e.W;fw=fh*aspect}
 return{fw,fh,ox:0,oy:0,aspect}};
// 外框矩形（局部坐标）：geom 设备=geomFit 矩形，参数化=L×W。画布/LOD/
// SVG/导出/打散/bbox/捕捉段共用此框，保证框位一处定义、全处重合。
function frameRect510(e){
 if(e&&e.geom){const f=geomFit(e);
  return{x:f.ox,y:f.oy,w:f.fw,h:f.fh}}
 return{x:0,y:0,w:e.L||0,h:e.W||0}}
window.frameRect510=frameRect510;
// 尺寸以 geom bbox 为准：$INSUNITS 换算 mm（4=mm）；单位未知且数值不
// 像 mm 时等比归一长边 1800（保留宽高比，不拉伸）。名称/索引尺寸不进
// 此函数——只作 nameDims 标注（见 insertBlock510）。
function geomDims510(geom){
 const bb=geom&&geom._bbox;
 if(!bb||!(bb.w>0)||!(bb.h>0))return null;
 const f={1:25.4,2:304.8,3:1609344,4:1,5:10,6:1000,10:914.4}[geom._units];
 if(f)return{L:Math.max(10,Math.round(bb.w*f)),
  W:Math.max(10,Math.round(bb.h*f)),units:geom._units,scaled:false};
 if(bb.w>=100&&bb.w<=30000&&bb.h>=50&&bb.h<=30000)
  return{L:Math.round(bb.w),W:Math.round(bb.h),units:0,scaled:false};
 const sc=1800/Math.max(bb.w,bb.h);
 return{L:Math.max(10,Math.round(bb.w*sc)),
  W:Math.max(10,Math.round(bb.h*sc)),units:0,scaled:true}}
window.geomDims510=geomDims510;
// 把 bbox 尺寸落到 eq：L/W/geomBbox/geomAspect 同源；nameDims 只标注。
function applyGeomDims510(eq,nameDims){
 const d=geomDims510(eq&&eq.geom);
 if(!d)return null;
 eq.L=d.L;eq.W=d.W;
 eq.geomBbox={w:d.L,h:d.W};
 eq.geomAspect=d.L/d.W;
 if(nameDims&&nameDims.L>0&&nameDims.W>0)
  eq.nameDims={L:Math.round(nameDims.L),W:Math.round(nameDims.W)};
 return d}
window.applyGeomDims510=applyGeomDims510;
// bbox/捕捉段：geom 设备按外框（geomFit）算，不按发明的 L×W 满框；
// 选中虚线框/夹点/捕捉端点与画布外框重合，基点角恒为 (e.x,e.y)。
const _bbox510=bbox;
bbox=function(e){
 if(e&&e.type==='equip'&&e.geom){
  const fr=frameRect510(e),r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
  const cs4=[[fr.x,fr.y],[fr.x+fr.w,fr.y],[fr.x+fr.w,fr.y+fr.h],
   [fr.x,fr.y+fr.h]].map(([x,y])=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs}));
  const xs=cs4.map(p=>p.x),ys=cs4.map(p=>p.y);
  const x0=Math.min.apply(null,xs),y0=Math.min.apply(null,ys);
  return{x:x0,y:y0,w:Math.max.apply(null,xs)-x0,
   h:Math.max.apply(null,ys)-y0}}
 return _bbox510(e)};
const _entSegs510=entSegs;
entSegs=function(e){
 if(e&&e.type==='equip'&&e.geom){
  const fr=frameRect510(e),r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
  const tr=(x,y)=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs});
  const cs4=[tr(fr.x,fr.y),tr(fr.x+fr.w,fr.y),
   tr(fr.x+fr.w,fr.y+fr.h),tr(fr.x,fr.y+fr.h)];
  return cs4.map((p,i)=>[p,cs4[(i+1)%4]])}
 return _entSegs510(e)};
// 导出（DXF 块/DWG）内部写 L×W 框+名尺寸标注：导出期间把 geom 设备
// L/W 临时换成外框尺寸，导出框/标注即 geomFit 真尺寸，几何映射不变
// （aspect 不变、ox=oy=0），导出后原样恢复（含异步 DWG）。
function withFrameDims510(fn){
 const saved=[];
 ents.forEach(e=>{
  if(e.type!=='equip'||!e.geom)return;
  const fr=frameRect510(e);
  if(Math.abs(fr.w-e.L)>0.01||Math.abs(fr.h-e.W)>0.01){
   saved.push([e,e.L,e.W]);e.L=fr.w;e.W=fr.h}});
 const restore=()=>saved.forEach(([e,L,W])=>{e.L=L;e.W=W});
 try{const r=fn();
  if(r&&typeof r.then==='function')return r.then(
   v=>{restore();return v},err=>{restore();throw err});
  restore();return r}
 catch(err){restore();throw err}}
// drawEquip：geom 外框与 geomFit 重合（修复3框位，不发明 L×W 满框）
// + 每形原色 + 线宽去 6mm 下限
// 5.2：离群形 ob 跳过不画（dxfgeom 只排除 bbox 不删形，归一化坐标
// 可落在 0..1 外，不跳会拉出框外乱线）；其余几何裁剪到外框内
// （同 tools/render-thumbs 缩略图口径），文字/圆越框部分不溢出。
const _drawEquip510=drawEquip;
drawEquip=function(c,e,scale){
 if(!e.geom){_drawEquip510(c,{...e,color:frameColor510(e)},scale);return}
 const f=geomFit(e),frame=frameColor510(e);
 // LOD 真生效（旧包装被本定义覆盖失效）：屏宽<36px 只画框
 if(c===ctx&&Math.max(f.fw,f.fh)*view.s<36){
  c.strokeStyle=frame;c.lineWidth=1.3/Math.max(0.001,view.s);
  c.strokeRect(f.ox,f.oy,f.fw,f.fh);return}
 const ga=e.geomAspect||(e.geom&&e.geom._aspect)||f.aspect;
 c.lineWidth=1.3/Math.max(0.001,view.s);
 c.strokeStyle=frame;c.fillStyle=frame;
 // geom 自带整框时不叠强制外框（双框多线主因）
 if(!(typeof geomHasFrame==='function'&&geomHasFrame(e.geom)))
  c.strokeRect(f.ox,f.oy,f.fw,f.fh);
 const _cp=0.7/Math.max(0.001,view.s);c.save();c.beginPath();
 c.rect(f.ox-_cp,f.oy-_cp,f.fw+2*_cp,f.fh+2*_cp);c.clip(); // 裁剪外扩半线宽，角落线不被切半
 // 同色连续段合并为一条 path 一次 stroke（保绘制顺序）：置物架
 // geom 1058 形旧版逐形 beginPath+stroke+resolveColor（含
 // ents.includes 全表扫描/形），橡皮筋每帧全图重绘时是主成本。
 e._inEnts510=ents.includes(e);
 let runCol=null,runOpen=false;
 const flush=()=>{if(runOpen){c.stroke();runOpen=false}};
 for(const g of e.geom){
  if(g.ob)continue;
  if(g.t==='text'){flush();runCol=null;
   c.fillStyle=resolveColor510(e,g);
   if(typeof drawGeomText==='function')
    drawGeomText(c,g,f.ox+g.x*f.fw,f.oy+g.y*f.fh,f.fh);
   continue}
  const col=resolveColor510(e,g);
  if(col!==runCol){flush();runCol=col;
   c.strokeStyle=col;c.fillStyle=col;c.beginPath();runOpen=true}
  if(g.t==='c'){
   const cx=f.ox+g.x*f.fw,cy=f.oy+g.y*f.fh;
   if(e.stretch){const rx=Math.max(1,g.r*Math.max(1,1/ga)*f.fw),
     ry=Math.max(1,g.r*Math.max(1,ga)*f.fh);
    c.moveTo(cx+rx,cy);c.ellipse(cx,cy,rx,ry,0,0,7)}
   else{const r=Math.max(1,g.r*Math.max(f.fw,f.fh));
    c.moveTo(cx+r,cy);c.arc(cx,cy,r,0,7)}}
  else if(g.pts&&g.pts.length){
   g.pts.forEach((q,i)=>i?c.lineTo(f.ox+q[0]*f.fw,f.oy+q[1]*f.fh)
     :c.moveTo(f.ox+q[0]*f.fw,f.oy+q[1]*f.fh));
   if(g.closed)c.closePath()}}
 flush();delete e._inEnts510;
 c.restore()};
// startPlacing：aspect/bbox 落字段 + 丢弃计数明示
const _startPlacing510=startPlacing;
startPlacing=function(eq){
 if(eq&&eq.geom){
  if(eq.geom._aspect&&!eq.geomAspect)eq.geomAspect=eq.geom._aspect;
  if(eq.geom._bbox&&!eq.geomBbox)eq.geomBbox={...eq.geom._bbox};
  if(!eq.colorMode)eq.colorMode='orig';
  const d=eq.geom._dropped;
  if(d&&Object.keys(d).length)
   log('图块几何净化丢弃：'+Object.entries(d)
     .map(([k,v])=>k+'×'+v).join(' '))}
 _startPlacing510(eq)};
// insertBlock 后（修复3框位）：尺寸以 geom bbox 为准（$INSUNITS 换算
// mm），名称/索引尺寸只存 nameDims 标注、绝不决定 L/W——旧逻辑名称
// 尺寸优先致 L/W 比与几何比不符、letterbox 留白+发明满框双框错位。
const _insertBlock510=insertBlock;
insertBlock=async function(it){
 await _insertBlock510(it);
 if(!placing||!placing.geom||!placing.geom._bbox)return;
 const nd=(typeof parseDims==='function'&&parseDims(it.n).found)
  ?parseDims(it.n):(it.L&&it.W?{L:it.L,W:it.W}:null);
 const d=applyGeomDims510(placing,nd);
 if(!d)return;
 // 缓存同步：下次同图块 startPlacing 直接是 bbox 尺寸，不再闪旧框
 try{if(typeof blockCache!=='undefined'&&blockCache.has(it.p)){
  const c=blockCache.get(it.p);
  c.L=placing.L;c.W=placing.W;c.geomBbox={...placing.geomBbox};
  c.geomAspect=placing.geomAspect;
  if(placing.nameDims)c.nameDims={...placing.nameDims}}}catch(e){}
 renderInsPanel();updateDraft(mouseW);draw();
 log('图块尺寸以几何包围盒为准：'+placing.L+'×'+placing.W+'mm'+
  (d.units?'（$INSUNITS='+d.units+' 换算）':d.scaled?'（单位未知，等比归一）':'')+
  (placing.nameDims&&(Math.abs(placing.nameDims.L-placing.L)>1||
    Math.abs(placing.nameDims.W-placing.W)>1)
   ?'；名称尺寸 '+placing.nameDims.L+'×'+placing.nameDims.W+' 仅标注':'') )};
// placeAt：每台独立设备层（青，可改色），不再落当前白 0 层
function deviceLayer510(eq){
 const base='设备-'+String(eq.name||'设备')
  .replace(/[\\r\\n<>\\\\/\":;?*|=`,]/g,'_').slice(0,24);
 const used=new Set(ents.filter(x=>x!==eq).map(x=>x.layer));
 for(let n=1;;n++){
  const name=n===1?base:base+'-'+n;
  const i=layers.findIndex(l=>l.name===name);
  if(i<0)return ensureLayer510(name,EQUIP_CYAN510,'0.13');
  if(!used.has(i)&&layers[i].color===EQUIP_CYAN510)return i}}
const _placeAt510=placeAt;
placeAt=function(p){
 const before=ents.length;
 _placeAt510(p);
 for(let i=before;i<ents.length;i++){
  const eq=ents[i];
  if(eq.type!=='equip')continue;
  eq.layer=deviceLayer510(eq);
  if(eq.geom&&eq.geom._aspect&&!eq.geomAspect)
   eq.geomAspect=eq.geom._aspect;
  if(eq.geom&&eq.geom._bbox&&!eq.geomBbox)
   eq.geomBbox={...eq.geom._bbox};
  if(!eq.colorMode)eq.colorMode='orig';
  if(placing&&!placing._layerLogged){placing._layerLogged=1;
   log('设备图层「'+layers[eq.layer].name+'」青色（图层管理器可改色，只影响本台）')}}
 if(typeof syncLayerSel==='function')syncLayerSel();
 draw()};
// 墙双线：当前层为 0 时落 WALL_墙 灰（迷你 HZQT 语义）；显式当前层尊重用户
const _addEnt510=addEnt;
addEnt=function(e){
 if(tool==='dbl'&&(e.type==='line'||e.type==='poly')&&
    (e.layer===undefined||e.layer===curLayer)&&
    layers[curLayer]&&layers[curLayer].name==='0')
  e.layer=ensureLayer510('WALL_墙',WALL_GREY510,'0.2');
 return _addEnt510(e)};
const _updateDraft510=updateDraft;
updateDraft=function(p){
 _updateDraft510(p);
 if(tool==='dbl'&&draft&&!draft.color&&
    layers[curLayer]&&layers[curLayer].name==='0')
  draft.color=WALL_GREY510};
// 大图预览：有 DXF 时同源 geom 渲染（与画布同解析同绘制），无则原 PNG
const _previewBlock510=previewBlock;
previewBlock=function(it){
 if(!it.d)return _previewBlock510(it);
 const a=it.a[0]||[];
 const body=showModal('图块预览',
  '<div style="width:min(760px,86vw)">'+
  '<canvas id="pvCanvas510" width="760" height="480" '+
  'style="width:100%;background:#000;display:block"></canvas>'+
  '<div style="line-height:2;padding-top:10px">'+esc(it.n)+'.dwg<br>'+
  '<span style="color:#888">分类：'+esc(it.a.map(x=>x.join(' > ')).join('；'))+
  '<br>状态：'+cardBadge(it)+'（预览与画布同源几何/颜色）</span></div></div>',
  [['插入图块',()=>{closeModal();insertBlock(it)},true],['关闭',closeModal]]);
 fetchBlockGeom(it).then(r=>{
  const cv2=$('pvCanvas510');if(!cv2)return;
  const geom=r.geom,d=parseDims(it.n);
  // 修复3框位：预览尺寸同以 geom bbox 为准（名称尺寸只标注，不定框）
  const gd=geomDims510(geom);
  let L=gd?gd.L:(it.L||d.L),Wd=gd?gd.W:(it.W||d.W);
  const cc=cv2.getContext('2d');
  cc.fillStyle='#000';cc.fillRect(0,0,760,480);
  const sc=Math.min(700/Math.max(1,L),420/Math.max(1,Wd));
  cc.save();cc.translate((760-L*sc)/2,(480-Wd*sc)/2);cc.scale(sc,sc);
  const oldView={...view};view={x:0,y:0,s:sc};
  drawEquip(cc,{kind:'block',name:it.n,L,W:Wd,geom,
   geomAspect:geom._aspect,colorMode:'orig',layer:-1});
  view=oldView;cc.restore();
 }).catch(err=>log('大图预览几何加载失败：'+err.message));
 return body};
// 属性面板：色框显实际色 + 设备颜色模式（原色/随设备层/整台覆盖）
const _renderProps510=renderProps;
renderProps=function(){
 _renderProps510();
 if(!sel)return;
 const pc=$('pColor');
 if(pc&&sel.type==='equip')pc.value=frameColor510(sel);
 if(sel.type!=='equip')return;
 const tables=$('props').querySelectorAll('table');
 const t=tables[tables.length-1];if(!t||$('pColorMode510'))return;
 const tr=document.createElement('tr');
 const mode=sel.colorMode||'orig';
 tr.innerHTML='<td class="k">设备颜色</td><td>'+
  '<select id="pColorMode510">'+
  '<option value="orig"'+(mode==='orig'?' selected':'')+'>图块原色</option>'+
  '<option value="layer"'+(mode==='layer'?' selected':'')+'>随设备层</option>'+
  '<option value="override"'+(mode==='override'?' selected':'')+'>整台覆盖</option>'+
  '</select> <span style="color:#888">层：'+
  esc((layers[sel.layer]||{}).name||'')+'</span></td>';
 t.appendChild(tr);
 $('pColorMode510').onchange=ev=>{
  if(lockedGuard(sel)){renderProps();return}
  snapshot();sel.colorMode=ev.target.value;
  if(sel.colorMode==='orig')delete sel.color;
  if(sel.colorMode==='override'&&!sel.color)
   sel.color=frameColor510(sel);
  draw();renderProps();
  log('设备「'+sel.name+'」颜色模式 '+sel.colorMode)}};
if(typeof addCmd480==='function')
 addCmd480('ORIGCOLOR','恢复图块原色','hfyS',()=>{
  const list=selSet.filter(e=>e.type==='equip');
  if(!list.length)return log('恢复原色：先选择设备');
  snapshot();list.forEach(e=>{e.colorMode='orig';delete e.color});
  draw();log('已恢复图块原色 '+list.length+' 台')});
// DXF 导出保色：equip 块内每形 + 图层表写 62(最近ACI)+420(真彩原值)
const _buildDXF510=buildDXF;
buildDXF=function(){
 const dxf=withFrameDims510(()=>_buildDXF510());
 try{
  const lines=dxf.split('\n'),pairs=[];
  for(let i=0;i+1<lines.length;i+=2)pairs.push([lines[i].trim(),lines[i+1]]);
  const equips=ents.filter(e=>e.type==='equip'&&layerOf(e).vis);
  const colorsOf=e=>[frameColor510(e),
   ...(e.geom?e.geom.filter(g=>!g.ob).map(g=>resolveColor510(e,g)):[]),frameColor510(e)]; // 与 buildDXF 跳 ob 同序
  const out=[];let section=null,table=null,blockName=null,entIdx=-1,
   layerIdx=-1,insertIdx=-1,curEnt=null;
  const pushColor=hex=>{
   if(!/^#[0-9a-f]{6}$/i.test(hex||''))return;
   out.push(['62',String(hexToACI(hex))],
    ['420',String(parseInt(hex.slice(1),16))])};
  for(let i=0;i<pairs.length;i++){
   const[code,val]=pairs[i];
   if(code==='0'&&val==='SECTION'){section='?'}
   else if(section==='?'&&code==='2')section=val;
   else if(code==='0'&&val==='ENDSEC'){section=null;blockName=null}
   if(section==='TABLES'&&code==='0'&&val==='TABLE')table='?';
   else if(table==='?'&&code==='2')table=val;
   else if(code==='0'&&val==='ENDTAB')table=null;
   if(code==='0'){
    curEnt=val;
    if(section==='BLOCKS'&&val==='BLOCK'){blockName='?';entIdx=-1}
    else if(section==='BLOCKS'&&blockName&&blockName!=='?'&&
      val!=='ENDBLK')entIdx++;
    if(section==='TABLES'&&table==='LAYER'&&val==='LAYER')layerIdx++;
    if(section==='ENTITIES'&&val==='INSERT')insertIdx++;
    out.push(pairs[i]);continue}
   if(blockName==='?'&&code==='2'){blockName=val;out.push(pairs[i]);continue}
   // 已有 62（ep 写显式色）跳过，改由下方统一注入 62+420
   const inEquipBlock=section==='BLOCKS'&&blockName&&
     /^KCAD_.*_(\d+)$/.test(blockName);
   if(code==='62'&&(inEquipBlock||
      (section==='ENTITIES'&&curEnt==='INSERT')||
      (section==='TABLES'&&table==='LAYER'&&curEnt==='LAYER')))
    continue;
   out.push(pairs[i]);
   if(code!=='8'&&!(section==='TABLES'&&table==='LAYER'&&
      curEnt==='LAYER'&&code==='70'))continue;
   if(inEquipBlock&&code==='8'){
    const n=+blockName.match(/_(\d+)$/)[1],e=equips[n-1];
    if(e)pushColor(colorsOf(e)[Math.max(0,entIdx)]||frameColor510(e))}
   else if(section==='ENTITIES'&&curEnt==='INSERT'&&code==='8'){
    const e=equips[insertIdx];if(e)pushColor(frameColor510(e))}
   else if(section==='TABLES'&&table==='LAYER'&&curEnt==='LAYER'&&
      code==='70'){
    const l=layers[layerIdx];if(l)pushColor(l.color)}}
  return out.map(p=>p[0]+'\n'+p[1]).join('\n')+'\n';
 }catch(err){log('DXF 保色注入失败（已回退原导出）：'+err.message);return dxf}};
// DWG 导出同 DXF：外框/标注按 geomFit 真尺寸（withFrameDims510 换尺寸）
if(typeof buildDWG==='function'){
 const _buildDWG510=buildDWG;
 buildDWG=function(){return withFrameDims510(()=>_buildDWG510())}}
// SVG 导出：equip 画 geom 全形 + 原色（与画布一致）
exportSVG=async function(){
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 ents.forEach(e=>{const b=bbox(e);x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
  x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
 if(x1<x0){x0=y0=0;x1=y1=1000}
 let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+x0+' '+y0+' '+
  (x1-x0)+' '+(y1-y0)+'"><rect x="'+x0+'" y="'+y0+'" width="'+(x1-x0)+
  '" height="'+(y1-y0)+'" fill="black"/>';
 ents.forEach(e=>{
  const col=esc(e.type==='equip'?frameColor510(e):
    (e.color||layerOf(e).color));
  if(e.type==='line'||e.type==='dim')
   s+='<line x1="'+e.x1+'" y1="'+e.y1+'" x2="'+e.x2+'" y2="'+e.y2+
     '" stroke="'+col+'" stroke-width="12"/>';
  else if(e.type==='circle')
   s+='<circle cx="'+e.x+'" cy="'+e.y+'" r="'+e.r+
     '" fill="none" stroke="'+col+'" stroke-width="12"/>';
  else if(e.type==='rect')
   s+='<rect x="'+e.x+'" y="'+e.y+'" width="'+e.w+'" height="'+e.h+
     '" fill="none" stroke="'+col+'" stroke-width="12"/>';
  else if(e.type==='equip'){
   const deg=(e.rot||0)*180/Math.PI;
   const fr=frameRect510(e); // 修复3框位：SVG 外框=geomFit，不发明满框
   s+='<g transform="translate('+e.x+' '+e.y+') rotate('+deg+')">'+
    ((typeof geomHasFrame==='function'&&geomHasFrame(e.geom))?''
    :'<rect x="'+fr.x+'" y="'+fr.y+'" width="'+fr.w+'" height="'+fr.h+
    '" fill="none" stroke="'+col+'" stroke-width="14"/>');
   if(e.geom){const f=geomFit(e);
    for(const g of e.geom){if(g.ob)continue; // 离群形不进 SVG
     const gc=esc(resolveColor510(e,g));
     if(g.t==='c')s+='<circle cx="'+(f.ox+g.x*f.fw)+'" cy="'+
       (f.oy+g.y*f.fh)+'" r="'+(g.r*Math.max(f.fw,f.fh))+
       '" fill="none" stroke="'+gc+'" stroke-width="10"/>';
     else if(g.t==='text')s+='<text x="'+(f.ox+g.x*f.fw)+'" y="'+
       (f.oy+g.y*f.fh)+'" fill="'+gc+'" font-size="'+
       geomTextFs(g,f.fh)+'">'+esc(g.str)+'</text>';
     else if(g.pts)s+='<'+(g.closed?'polygon':'polyline')+' points="'+
       g.pts.map(q=>(f.ox+q[0]*f.fw)+','+(f.oy+q[1]*f.fh)).join(' ')+
       '" fill="none" stroke="'+gc+'" stroke-width="10"/>'} }
   s+='<text y="'+(fr.y+fr.h+220)+'" fill="'+col+'" font-size="170">'+
    esc(e.name)+' '+Math.round(fr.w)+'×'+Math.round(fr.h)+'</text></g>'}
  else if(e.type==='ellipse')
   s+='<ellipse cx="'+e.x+'" cy="'+e.y+'" rx="'+e.rx+'" ry="'+e.ry+
     '" fill="none" stroke="'+col+'" stroke-width="12"/>';
  else if(e.type==='arc'){
   const pts=[];for(let a=e.a1;a<=e.a2;a+=0.15)
    pts.push((e.x+e.r*Math.cos(a))+','+(e.y+e.r*Math.sin(a)));
   s+='<polyline points="'+pts.join(' ')+
     '" fill="none" stroke="'+col+'" stroke-width="12"/>'}
  else if(e.type==='spline'||e.type==='hatch'||e.type==='poly'){
   const pts=e.pts||[];
   s+='<'+((e.closed||e.type==='hatch')?'polygon':'polyline')+
    ' points="'+pts.map(p=>p.x+','+p.y).join(' ')+
    '" fill="none" stroke="'+col+'" stroke-width="12"/>'}
  else if(e.type==='leader')
   s+='<line x1="'+e.x1+'" y1="'+e.y1+'" x2="'+e.x2+'" y2="'+e.y2+
     '" stroke="'+col+'" stroke-width="12"/><text x="'+(e.x2+650)+
     '" y="'+e.y2+'" fill="'+col+'" font-size="170">'+
     esc(e.text||'')+'</text>';
  else if(e.type==='text')
   s+='<text x="'+e.x+'" y="'+e.y+'" fill="'+col+'" font-size="'+
     (e.size||200)+'">'+esc(e.text)+'</text>'});
 s+='</svg>';
 if(await download('厨房布局.svg',s,'image/svg+xml'))log('SVG已导出')};
log('修复B 图库/颜色：预览contain不裁框/geom补外框/每台独立设备青层可改色/'+
 '墙WALL_墙灰/原色62·420·ByLayer·ByBlock/大图预览与画布同源。');
log('修复3框位：外框与geomFit重合不发明满框/尺寸以geom bbox为准名称尺寸'+
 '只标注/基点锚定ox=oy=0/LOD外框同位同色/bbox·捕捉·导出·打散同框。');

// ---------- 修复B 自测 ----------
window.__v510GalleryTest=()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const saved={ents,layers:JSON.parse(JSON.stringify(layers)),sel,selSet,
  tool,curLayer,view:{...view},placing,pendingPts,draft};
 try{
  layers=[{name:'0',color:'#ffffff',vis:true,linetype:'连续实线',
    linewidth:'默认',locked:false,frozen:false,print:true},
   {name:'Defpoints',color:'#ffffff',vis:true,linetype:'连续实线',
    linewidth:'默认',locked:false,frozen:false,print:false}];
  curLayer=0;ents=[];sel=null;selSet=[];
  // 插入两台 -> 两独立青层，改一台不影响另一台
  const geom=[{pts:[[0,1],[1,1],[1,0],[0,0]],closed:true,
    c:'#ffffff',cm:'bylayer',sl:'0'},
   {pts:[[0,1],[1,0]],closed:false,c:'#ff0000',cm:'explicit',sl:'RED'}];
  geom._aspect=3;geom._bbox={w:1500,h:500};
  startPlacing({kind:'block',name:'置物架',spec:'',L:1500,W:500,qty:1,geom});
  ok('aspectField',placing.geomAspect===3&&placing.geomBbox.w===1500);
  placeAt({x:0,y:0});placeAt({x:2000,y:0});finishPlacing();
  const eqs=ents.filter(e=>e.type==='equip');
  ok('twoEquipLayers',eqs.length===2&&eqs[0].layer!==eqs[1].layer&&
   layers[eqs[0].layer].color==='#00ffff'&&
   layers[eqs[0].layer].name.startsWith('设备-置物架'),
   eqs.map(e=>layers[e.layer]&&layers[e.layer].name));
  ok('notLayer0',eqs.every(e=>layers[e.layer].name!=='0'));
  layers[eqs[0].layer].color='#ff0000';
  ok('recolorOneOnly',frameColor510(eqs[0])==='#ff0000'&&
   frameColor510(eqs[1])==='#00ffff');
  ok('origColorKept',resolveColor510(eqs[1],eqs[1].geom[1])==='#ff0000'&&
   resolveColor510(eqs[1],eqs[1].geom[0])==='#ffffff');
  eqs[1].colorMode='layer';
  ok('layerMode',resolveColor510(eqs[1],eqs[1].geom[0])==='#00ffff'&&
   resolveColor510(eqs[1],eqs[1].geom[1])==='#ff0000');
  eqs[1].colorMode='orig';
  // JSON 往返 aspect 不丢、geomFit 不拉伸
  const rt=JSON.parse(JSON.stringify(eqs[1]));
  const f=geomFit(rt);
  ok('jsonAspectFit',rt.geomAspect===3&&Math.abs(f.fw-1500)<1&&
   Math.abs(f.fh-500)<1,f);
  // 墙双线落 WALL_墙 灰
  setTool('dbl');pendingPts=[];
  toolClick({x:0,y:2000});toolClick({x:3000,y:2000});
  const walls=ents.filter(e=>layers[e.layer]&&
   layers[e.layer].name==='WALL_墙');
  ok('wallLayer',walls.length>=1&&
   layers[walls[0].layer].color==='#c0c0c0',
   walls.map(e=>layers[e.layer].name));
  setTool('select');pendingPts=[];draft=null;
  // DXF 导出 62+420：黑层往返不翻白、equip 形色在块内
  layers.push({name:'黑层',color:'#000000',vis:true,linetype:'连续实线',
   linewidth:'默认',locked:false,frozen:false,print:true});
  ents.push({id:9901,type:'line',x1:0,y1:0,x2:100,y2:0,
   layer:layers.length-1});
  const dxf=buildDXF();
  ok('dxf420Black',dxf.includes('420\n0\n'));
  ok('dxf420Red',dxf.includes('420\n16711680'));
  ok('dxf420Cyan',dxf.includes('420\n65535'));
  ok('dxfEquipBlock',dxf.includes('KCAD_置物架_1'));
  // 打散保色
  sel=eqs[1];selSet=[eqs[1]];explodeSel();
  ok('explodeColors',ents.some(e=>e.type==='poly'&&e.color==='#ff0000')&&
   ents.some(e=>e.type==='poly'&&e.color==='#00ffff'));
  sel=null;selSet=[];
  // 预览 contain 样式在位
  ok('containCss',[...document.querySelectorAll('style')]
   .some(s=>s.textContent.includes('object-fit:contain!important')));
  // 参数化预览色青（非白）
  ok('paramPreviewCyan',
   frameColor510({type:'equip',kind:'shelf',name:'货架',L:1500,W:500,
    color:'#ffffff',layer:2})==='#00ffff');
  // ---- 修复3框位 ----
  // 旧工程/名称尺寸错位：L1800×W1000、几何比 3 → 外框 1800×600 贴基点，
  // 不发明 1800×1000 满框；bbox/捕捉段同框
  const legacy={id:9910,type:'equip',kind:'block',name:'置物架',spec:'',
   L:1800,W:1000,x:700,y:900,rot:0,layer:eqs[1].layer,geomAspect:3,
   geom:[{pts:[[0,1],[1,1],[1,0],[0,0]],closed:true,
     c:'#ffffff',cm:'bylayer',sl:'0'}]};
  const lf=geomFit(legacy);
  ok('frameAnchorFit',lf.fw===1800&&lf.fh===600&&lf.ox===0&&lf.oy===0,lf);
  const lb=bbox(legacy);
  ok('frameBbox',lb.x===700&&lb.y===900&&lb.w===1800&&lb.h===600,lb);
  const lsegs=entSegs(legacy);
  ok('frameSnapSegs',lsegs.length===4&&
   Math.max(...lsegs.flatMap(s=>[s[0].y,s[1].y]))===1500&&
   lsegs[0][0].x===700&&lsegs[0][0].y===900,lsegs);
  // drawEquip 记录桩：首个 strokeRect 必须是 geomFit 框、色=frameColor
  const rec={rects:[],styles:[],clips:[],pts:[]};
  const stub={lineWidth:0,strokeStyle:'',fillStyle:'',font:'',
   textAlign:'',textBaseline:'',
   strokeRect(x,y,w,h){rec.rects.push([x,y,w,h]);
    rec.styles.push(this.strokeStyle)},
   rect(x,y,w,h){rec.clips.push([x,y,w,h])},clip(){rec.clipped=true},
   beginPath(){},moveTo(x,y){rec.pts.push([x,y])},
   lineTo(x,y){rec.pts.push([x,y])},closePath(){},stroke(){},
   arc(){},ellipse(){},save(){},restore(){},translate(){},rotate(){},
   setLineDash(){},fillText(){},strokeText(){}};
  drawEquip(stub,legacy);
  ok('frameDrawRect',rec.rects.length>=1&&
   JSON.stringify(rec.rects[0])==='[0,0,1800,600]',rec.rects);
  ok('frameDrawColor',rec.styles[0]===frameColor510(legacy),rec.styles);
  // 5.2：ob 离群形不画 + 裁剪框与外框重合
  const obEq={...legacy,geom:[
   {pts:[[0,0],[1,0],[1,1],[0,1]],closed:true,
    c:'#ffffff',cm:'bylayer',sl:'0'},
   {pts:[[5,5],[9,9]],closed:false,ob:1,
    c:'#ff0000',cm:'explicit',sl:'OUT'},
   {t:'c',x:8,y:8,r:0.5,ob:1,c:'#ff0000',cm:'explicit',sl:'OUT'}]};
  rec.clips=[];rec.pts=[];rec.clipped=false;
  drawEquip(stub,obEq);
  ok('obShapeSkipped',rec.pts.length===4&&
   rec.pts.every(p=>p[0]>=0&&p[0]<=1800&&p[1]>=0&&p[1]<=600),rec.pts);
  // 裁剪框=外框外扩半线宽（角落不切半），中心与外框重合
  ok('geomClipFrame',rec.clipped&&rec.clips[0]&&rec.clips[0][0]<0&&
   rec.clips[0][1]<0&&rec.clips[0][2]>1800&&rec.clips[0][3]>600&&
   Math.abs(rec.clips[0][0]+rec.clips[0][2]/2-900)<1e-9&&
   Math.abs(rec.clips[0][1]+rec.clips[0][3]/2-300)<1e-9,rec.clips);
  // LOD：小屏幕只画外框，同位同色（草稿不在 ents、层 0 白 → 青，
  // 旧 LOD 直取层色会画白满框）
  const lodEq={...legacy,x:0,y:0,layer:0};
  const savedS=view.s,origSR=ctx.strokeRect.bind(ctx);
  let lodRect=null,lodStyle=null;
  view.s=0.01; // 1800*0.01=18px <36
  ctx.strokeRect=function(x,y,w,h){lodRect=[x,y,w,h];
   lodStyle=this.strokeStyle};
  try{drawEquip(ctx,lodEq)}finally{
   ctx.strokeRect=origSR;view.s=savedS}
  ok('lodFrameRect',JSON.stringify(lodRect)==='[0,0,1800,600]',lodRect);
  ok('lodFrameColor',lodStyle==='#00ffff'&&
   lodStyle===frameColor510(lodEq),lodStyle);
  // 尺寸以 bbox 为准：名称 1800×1000 只标注，L/W 落 bbox 1500×500
  const ins={kind:'block',name:'置物架',L:1800,W:1000,geom};
  applyGeomDims510(ins,{L:1800,W:1000});
  ok('bboxDimsNameOnly',ins.L===1500&&ins.W===500&&
   ins.nameDims.L===1800&&ins.nameDims.W===1000&&
   ins.geomBbox.w===1500&&ins.geomAspect===3,ins);
  // 英寸 bbox 换算：60×30in → 1524×762（名称尺寸不参与）
  const inchGeom=[{pts:[[0,1],[1,1],[1,0],[0,0]],closed:true}];
  inchGeom._bbox={w:60,h:30};inchGeom._units=1;inchGeom._aspect=2;
  const ins2={kind:'block',name:'架',L:1800,W:1000,geom:inchGeom};
  applyGeomDims510(ins2,{L:1800,W:1000});
  ok('bboxDimsInch',ins2.L===1524&&ins2.W===762,ins2);
  // 基点锚定落图：placeAt 落点=外框角=bbox 角
  startPlacing({kind:'block',name:'置物架',spec:'',L:1500,W:500,
   qty:1,geom});
  placeAt({x:700,y:900});finishPlacing();
  const placed=ents[ents.length-1];
  const pb=bbox(placed);
  ok('anchorPlaceAt',placed.x===700&&placed.y===900&&
   pb.x===700&&pb.y===900&&pb.w===1500&&pb.h===500,pb);
  // DXF 导出框/标注按 geomFit 真尺寸，导出后 L/W 恢复
  ents=[legacy];
  const dxf2=buildDXF();
  ok('dxfFrameDims',dxf2.includes('置物架 1800x600')&&
   !dxf2.includes('1800x1000')&&legacy.L===1800&&legacy.W===1000);
  // 打散首框=geomFit 框（高 600 非满框 1000）
  sel=legacy;selSet=[legacy];explodeSel();
  const framePoly=ents.find(e=>e.type==='poly'&&e.pts&&e.pts.length===4);
  ok('explodeFrame',!!framePoly&&
   Math.max(...framePoly.pts.map(p=>p.y))===1500&&
   Math.min(...framePoly.pts.map(p=>p.y))===900,
   framePoly&&framePoly.pts);
  sel=null;selSet=[];
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=saved.ents;layers=saved.layers;sel=saved.sel;selSet=saved.selSet;
 curLayer=saved.curLayer;view=saved.view;placing=saved.placing;
 pendingPts=saved.pendingPts||[];draft=saved.draft||null;
 setTool(saved.tool||'select');
 if(typeof syncLayerSel==='function')syncLayerSel();
 draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('修复B 自测 '+R.pass+'/'+R.total);
 return R};
// 打散保色：分解出的线条带每形原色，不回落整台一色；
// 修复3框位：打散首框改 geomFit 外框，不留发明的 L×W 满框
const _explode510=explodeSel;
explodeSel=function(){
 if(!sel||sel.type!=='equip'||!sel.geom)return _explode510();
 const e=sel,colors=[frameColor510(e),
  ...e.geom.filter(g=>!g.ob).map(g=>resolveColor510(e,g))]; // 与打散跳 ob 同序
 const fr=frameRect510(e),r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
 const tr=(x,y)=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs});
 _explode510();
 const added=ents.slice(-colors.length);
 if(added[0]&&added[0].type==='poly')
  added[0].pts=[tr(fr.x,fr.y),tr(fr.x+fr.w,fr.y),
   tr(fr.x+fr.w,fr.y+fr.h),tr(fr.x,fr.y+fr.h)];
 added.forEach((x,i)=>{if(colors[i])x.color=colors[i]});
 draw()};
