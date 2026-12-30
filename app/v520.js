// KitchenCAD 5.1.0 r5：实画差异清零（③顶部选项条 ④右键对齐迷你
// ⑤小箭头/设备框内白字名/门窗青色）。规格来源 mini-spec §1/§7 +
// report510-r4-draw §4 第 3/4/5 项。覆盖层，不改旧层断言语义。
window.__v520='5.1.0r5';

// ---------- ③ 工具浮板/插入浮板 -> 顶部选项条（迷你形态，不遮左画布） ----------
// 旧形态 196x529 竖板遮左画布、首点落板丢失（r4 elementFromPoint 实锤）。
// 新形态：画布顶部横条（top:44 在横幅下），内容横向排布、可换行滚动，
// 左画布首点区不再被遮；条本身只占顶部窄带（同迷你选项条）。
(function topBar520(){
 const st=document.createElement('style');st.id='kcad520css';
 st.textContent=
 '#toolPanel,#insPanel{top:44px;left:8px;right:8px;width:auto;'+
 'max-height:92px;overflow:auto;padding:6px 8px}'+
 '#toolPanel.open,#insPanel.open{display:flex;flex-wrap:wrap;'+
 'align-items:center;gap:6px 12px}'+
 '#toolPanel .tp-head,#insPanel .ip-head{margin:0;gap:10px;flex:none}'+
 '#toolPanel label,#insPanel label{margin:0;flex:none}'+
 '#toolPanel .mode{width:auto;padding:0 14px;margin:0;flex:none}'+
 '#toolPanel .full,#insPanel .full{width:auto;padding:0 14px;'+
 'margin:0;flex:none;height:28px}'+
 '#insPanel .row{margin:0;flex:none}'+
 '#insPanel .row button{flex:none;padding:0 12px}'+
 '#toolPanel .step input{width:78px;flex:none}'+
 '#insPanel input[type=number]{width:92px;flex:none}'+
 '#toolPanel>div{flex:none;max-width:430px;font-size:12px;'+ 'line-height:1.45;color:#666}'+ '#toolPanel .mode{height:27px}'+ '#toolPanel label input[type=number]{width:72px}'+ '#toolPanel>div{border-top:0!important;margin:0!important;'+ 'padding:0!important;display:flex;flex-wrap:wrap;'+ 'gap:4px 10px;align-items:center}'+ '#toolPanel br{display:none}'+ '#toolPanel,#insPanel{max-height:104px;align-items:flex-start}'+
 '#popMenu button:disabled{color:#aaa;cursor:default}'+
 '#popMenu button:disabled:hover{background:#fff}';
 document.head.appendChild(st)})();

// ---------- ⑤ 标注字高：迷你创建时校准（2026-12-29 双开量测） ----------
// 迷你新建标注字形高恒约10物理px（同缩放三值90/300/900px线长均10px；
// 放大后新建仍10px），已落图随缩放同比长大（10->16->27px），故不是
// 渲染恒定，而是创建瞬间按当前视图校准世界字高。Consolas 字形高
// 约0.73em，em 取13.7物理px；箭头长约9物理px。手动关自动时尊重设置。
window.__dimArrow=90;
window.__dimCalib520=function(){
 const dpr=(typeof devicePixelRatio==='number'&&devicePixelRatio>0)
  ?devicePixelRatio:1;
 const k=Math.max(0.0001,(view&&view.s||0.1)*dpr);
 return{tsize:Math.max(1,Math.round(13.7/k)),
        asize:Math.max(1,Math.round(9/k)),dpr,scale:view&&view.s}};
(function dimAuto520(){
 const _tc=window.toolClick||toolClick;
 toolClick=function(p,ev){
  const before=ents.length;_tc(p,ev);
  if(window.__dimAuto)for(let i=before;i<ents.length;i++){
   const e=ents[i];
   if(e.type==='dim'||e.type==='dimang'){
    const c=window.__dimCalib520();e.tsize=c.tsize;e.asize=c.asize;if(!e.color)e.color='#00bf00'}
   if(e.type==='leader'&&(!e.size||e.size>170))e.size=140}};
})();

// ---------- ⑤ 设备框内名称白字（吊柜量测校准 2026-12-29） ----------
// 吊柜源 MTEXT 字高103.309/框高400=25.83%，迷你全图75/292=25.7%，
// 灰#c0c0c0、偏左、垂直居中。geom 自带字原样画不叠名牌；无自带字
// 的外加名牌按同占框高比25.83%校准（上限160防大设备遮轮廓），
// 居中白字+描边保留为我方识别名牌，不冒充源字位置/颜色。
(function equipName520(){
 const _de=drawEquip;
 drawEquip=function(c,e,scale){
  _de(c,e,scale);
  const name=String(e.name||'').trim();if(!name)return;
  if(e.geom)return; // 迷你同件置物架无外加名牌、吊柜只有块内自带字；geom 设备不叠名牌
  const fr=(typeof frameRect510==='function')?frameRect510(e)
    :{x:0,y:0,w:e.L||0,h:e.W||0};
  const L=fr.w,Wd=fr.h;if(L<200||Wd<120)return;
  let fs=Math.min(160,Wd*0.2583,L/(name.length*1.1));
  if(c===ctx&&fs*view.s<7)return;
  if(fs<10)return;
  c.save();c.setLineDash([]);
  c.font=fs+'px "Microsoft YaHei"';
  c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=Math.max(2,fs*0.05);c.strokeStyle='rgba(0,0,0,.75)';
  c.strokeText(name,fr.x+L/2,fr.y+Wd/2);
  c.fillStyle='#ffffff';c.fillText(name,fr.x+L/2,fr.y+Wd/2);
  c.restore()}})();

// ---------- ② 偏移量单字段（迷你实测 2026-12-29） ----------
// 触发：直线指定起点/下一点时鼠标进入端点/中点/交点捕捉候选
// （2026-12-29 扫描实测：端点/中点/交点触发；普通最近点、圆心、
// 象限点、圆上最近点不触发；垂足/切点未测，按白名单不触发），
// 选项条由长度/角度双字段切为“偏移量=”单字段，移开后粘性保持到落点/Esc/
// 右键。补测：点进偏移量 Edit 输入500回车，下一点态直接落段并回
// 指定起点；起点态落下起点并切回长度/角度双字段。方向语义已于
// 2026-12-29 晚在迷你画图 DXF 实测 14 例（水平/竖直/斜参考线、
// 四象限、正负值、起点/下一点两态）：落点 P=捕捉参考点 S +
// unit(鼠标 M-S)*输入值 n，负值严格反向；下一点态基准同样是 S
// 不是线段起点。|P-S| 与 |n| 逐例精确相等（证据
// reports-20261229-calib/offset-dir-20261229/）。
(function offset520(){
 const st={active:false,phase:null,ref:null,kind:null,suppress:null};
 window.__offset520=st;
 const clear=()=>{st.active=false;st.phase=null;st.ref=null;st.kind=null};
 window.__offsetClear520=clear;
 const phase=()=>pendingPts.length?'next':'start';
 const eligible=()=>dynInput&&tool==='line'&&!placing&&!xform;
 const maybeTrigger=()=>{
  if(!eligible()){if(tool!=='line')clear();return}
  if(st.active&&st.phase!==phase())clear();
  if(st.suppress){
   const sp=st.suppress;
   if(!snapInfo||snapInfo.kind!==sp.kind||
      Math.hypot(snapInfo.x-sp.ref.x,snapInfo.y-sp.ref.y)>0.01||
      Math.hypot(mouseW.x-sp.ref.x,mouseW.y-sp.ref.y)>14/view.s)
    st.suppress=null}
  if(!st.active&&snap&&snapInfo&&!st.suppress&&
     ['endpoint','midpoint','intersection'].includes(snapInfo.kind)){
   st.active=true;st.phase=phase();st.kind=snapInfo.kind;
   st.ref={x:snapInfo.x,y:snapInfo.y}}};
 const value=()=>{
  if(!st.active||!st.ref)return 0;
  return Math.hypot(mouseW.x-st.ref.x,mouseW.y-st.ref.y)};
 const ctx=()=>{
  maybeTrigger();
  if(eligible()&&st.active)
   return{kind:'offset',phase:st.phase,ref:st.ref,base:st.ref};
  return null};
 const _dynContext=window.dynContext450;
 window.dynContext450=function(){return ctx()||(_dynContext&&_dynContext())};
 const _updateDyn=window.updateDyn;
 const upd=function(){
  maybeTrigger();
  _updateDyn();
  if(!(eligible()&&st.active))return;
  banner(st.phase==='next'
   ?'直线（L）指定下一点：鼠标选点或输入'
   :'直线（L）指定起点：鼠标选点或输入');
  const editing=document.activeElement===$('dynA')||
   document.activeElement===$('bdA');
  $('dynL1').textContent='偏移量=';
  if(!editing)$('dynA').value=fmt(value());
  $('dynL2').textContent='';$('dynL2').style.display='none';
  $('dynB').value='';$('dynB').style.display='none';
  if(window.__bannerDynSchedule510)window.__bannerDynSchedule510()};
 window.updateDyn=upd;
 try{updateDyn=upd}catch(e){}
 const _commitDyn=window.commitDyn;
 const commit=function(){
  const c=ctx();
  if(!c||c.kind!=='offset')return _commitDyn();
  const raw=(typeof normFull450==='function'
   ?normFull450($('dynA').value||''):String($('dynA').value||'')).trim();
  const n=parseFloat(raw);
  if(!isFinite(n)||Math.abs(n)>1000000){
   log('偏移量数值超出范围，未落图');return}
  const base=c.base;
  let dx=mouseW.x-base.x,dy=mouseW.y-base.y;
  let len=Math.hypot(dx,dy);
  if(len<1e-9){dx=1;dy=0;len=1}
  const p={x:base.x+dx/len*n,y:base.y+dy/len*n};
  $('dynA').blur();const bdA=$('bdA');if(bdA)bdA.blur();
  st.suppress={kind:st.kind,ref:st.ref};clear();
  toolClick(p);
  if(c.phase==='next'){
   pendingPts=[];draft=null;
   banner('直线（L）指定起点：鼠标选点');draw()}
  setTimeout(()=>{upd();
   if(window.__bannerDynSync510)window.__bannerDynSync510()},0)};
 window.commitDyn=commit;
 try{commitDyn=commit}catch(e){}
 const _toolClick=toolClick;
 toolClick=function(p,ev){
  const wasLine=tool==='line';
  const r=_toolClick(p,ev);
  if(wasLine)clear();
  return r};
 const _setTool=setTool;
 setTool=function(k){clear();st.suppress=null;return _setTool(k)};
 const _cancel=cancelCurrent;
 cancelCurrent=function(){clear();st.suppress=null;return _cancel()};
 cv.addEventListener('pointermove',()=>setTimeout(upd,0));
 // 起点态原 dynContext 为空：数字直达偏移量字段（同下一点态手感）
 document.addEventListener('keydown',e=>{
  if(st.active&&/^[0-9.\-]$/.test(e.key)&&
     !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName||'')&&
     !e.ctrlKey&&!e.metaKey){
   e.preventDefault();e.stopPropagation();
   const bdA=$('bdA');
   if(bdA){bdA._typedAt=Date.now();bdA.focus();bdA.value=e.key;
    $('dynA').value=e.key}}},true);
 // 单字段 Tab 不切到隐藏的第二字段
 document.addEventListener('keydown',e=>{
  if(e.key==='Tab'&&st.active&&
     ['bdA','dynA'].includes(document.activeElement&&document.activeElement.id)){
   e.preventDefault();e.stopPropagation()}},true);
})();

// ---------- ⑤ 门/窗图章青色（迷你 DKM/BZC 青色落图） ----------
// 当前层为 0 时落「门窗」青层 #00ffff（同墙落 WALL_墙 语义）；
// 用户显式选了其他当前层时尊重用户。
(function doorCyan520(){
 const KINDS=['door1','door2','doorslide','doorhole','window',
  'baywindow','floorwindow','louver'];
 const _st=stampEnts480;
 stampEnts480=function(kind,p){
  const news=_st(kind,p);
  if(KINDS.includes(kind)&&layers[curLayer]&&
     layers[curLayer].name==='0'){
   const li=ensureLayer510('门窗','#00ffff','0.13');
   news.forEach(e=>e.layer=li)}
  return news}})();

// ---------- ④ 右键菜单构成对齐迷你（mini-spec §1 逐项） ----------
// showPop 扩展：[label,fn,disabled]，灰项不可点（迷你粘贴/打开所在
// 文件夹灰）。旧 showPop 两参调用不受影响。
(function popDisabled520(){
 const _sp=showPop;
 showPop=function(x,y,items){
  _sp(x,y,items.map(it=>it==='-'?it:[it[0],it[1]]));
  const btns=[...$('popMenu').querySelectorAll('button')];
  let bi=0;
  items.forEach(it=>{if(it==='-')return;
   if(it[2]&&btns[bi]){btns[bi].disabled=true;
    btns[bi].title=typeof it[2]==='string'?it[2]:'当前不可用'}
   bi++})}})();

function ctxSub520(x,y,items){showPop(x+196,y,items)}
function rotateDrawing520(){
 if(!ents.length)return log('图纸旋转：当前图为空');
 snapshot();
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 ents.forEach(e=>{const b=bbox(e);x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
  x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
 const base={x:(x0+x1)/2,y:(y0+y1)/2};
 ents.forEach(e=>rotateEntTo(e,JSON.parse(JSON.stringify(e)),base,
  Math.PI/2));
 setSel([]);fit();log('图纸已旋转 90°（Ctrl+Z 可撤销）')}
function settings520(){
 const body=showModal('设置',
  '<div style="line-height:2.4;min-width:340px">'+
  '标注：精度/文字/箭头在标注工具顶部选项条与「更多设置」里改<br>'+
  '图层颜色：图层管理器颜色列可改（设备独立层只影响本台）<br>'+
  '快捷键与命令：功能命令表（F1 帮助）<br>'+
  '<button id="setDim" style="padding:4px 14px">标注样式…</button> '+
  '<button id="setCmd" style="padding:4px 14px">功能命令表</button> '+
  '<button id="setHelp" style="padding:4px 14px">帮助 F1</button></div>',
  [['关闭',closeModal,true]]);
 const bind=(id,fn)=>{const n=$(id);if(n)n.onclick=()=>{closeModal();fn()}};
 bind('setDim',()=>{if(typeof dimStyle480==='function')dimStyle480()});
 bind('setCmd',openCmdTable);bind('setHelp',help)}
function sameBlock520(){
 const list=selList480().filter(e=>e.type==='equip');
 if(!list.length)return log('选择相同图块：先选择设备图块');
 const name=list[0].name;
 const hits=ents.filter(e=>e.type==='equip'&&e.name===name);
 setSel(hits);log('选择相同图块「'+name+'」：'+hits.length+' 个')}
function blockNumber520(){
 const list=selList480().filter(e=>e.type==='equip');
 if(!list.length)return log('图块编号：先选择设备图块');
 snapshot();
 list.forEach((e,i)=>{const b=bbox(e);
  ents.push({id:nextId++,type:'text',x:b.x,y:b.y-160,
   text:String(i+1),size:260,layer:e.layer})});
 draw();log('图块编号完成：'+list.length+' 个（编号文字在图块上方）')}
function replaceBlock520(){
 const list=selList480().filter(e=>e.type==='equip');
 if(!list.length)return log('替换图块：先选择设备图块');
 log('替换图块：明示——无一键等位替换，打开图库选新图块放置后删旧块');
 openGallery()}
function saveBlockDwg520(){
 const list=selList480();
 if(!list.length)return log('保存图块为 DWG：先选择图块');
 if(typeof saveDWG480==='function'){saveDWG480(false);
  log('保存图块为 DWG：已按全图导出（明示：非仅选中块）')}
 else log('保存图块为 DWG：导出功能不可用')}
let quickEditOff520=false;
function toggleQuickEdit520(){
 quickEditOff520=!quickEditOff520;
 const bar=$('selBar');
 if(bar&&quickEditOff520)bar.classList.remove('open');
 if(!quickEditOff520&&window.updateSelBar)updateSelBar();
 log('快捷编辑按钮已'+(quickEditOff520?'关闭':'打开'))}
if(window.updateSelBar){
 const _usb=window.updateSelBar;
 window.updateSelBar=function(){
  if(quickEditOff520){const b=$('selBar');
   if(b)b.classList.remove('open');return}
  _usb()}}

showCtxMenu=function(x,y,hitE){
 const has=!!(selSet.length||hitE);
 const pasteGrey=!(clipboard&&clipboard.length);
 const copyFn=()=>{const list=selList480();
  if(!list.length)return log('复制：先选择图形');
  clipboard=list.map(e=>JSON.parse(JSON.stringify(e)));
  if(typeof clipBase!=='undefined')clipBase=null;
  log('已复制 '+list.length+' 个')};
 const sub=(label,items)=>[label,()=>ctxSub520(x,y,items)];
 const graphicEdit=[
  ['移动',()=>setTool('move')],['旋转',()=>setTool('rotate')],
  ['缩放',()=>setTool('scale')],['镜像',()=>setTool('mirror')],
  ['阵列',()=>{if(typeof arraySel==='function')arraySel();
    else setTool('array')}],
  ['偏移',()=>setTool('offset')],['修剪',()=>setTool('trim')],
  ['延伸',()=>setTool('extend')],['倒圆角',()=>setTool('fillet')],
  ['倒直角',()=>setTool('chamfer')],['打断 BR',()=>setTool('break')],
  ['打散',explodeSel],
  ['全部选择 Ctrl+A',()=>setSel(ents.filter(e=>
    layerOf(e).vis&&!layerOf(e).frozen))],
  ['快速选择',qselect480],
  ['编组',()=>group480(false)],['解组',()=>group480(true)]];
 const blockOps=[
  ['插入图块',openGallery],
  ['定义块 BLOCK',()=>{if(typeof block480==='function')block480()}],
  ['打散图块',explodeSel],
  ['添加到私人图库',collectSel],
  ['选择相同图块',sameBlock520],
  ['替换图块',replaceBlock520],
  ['图块编号',blockNumber520],
  ['保存图块为DWG文件',saveBlockDwg520],
  ['提取表格',()=>openListModal()]];
 if(!has){
  // 空闲（迷你 21 项构成，逐项对齐）
  showPop(x,y,[
   ['重复上次操作',()=>{if(lastCmd)execCommand(lastCmd);
     else log('无上次操作')}],
   ['复制',copyFn],
   ['基点复制',copyBase480],
   ['剪切',cutSel],
   ['粘贴',()=>pasteClip(mouseW),pasteGrey?'剪贴板为空':false],
   ['删除',deleteSel],
   sub('图形编辑 ›',graphicEdit),
   sub('图块操作 ›',blockOps),
   sub('图片工具 ›',[
    ['附着图片底图',()=>{if(typeof pickUnderlayImage==='function')
       pickUnderlayImage()}],
    ['外部参照 XREF',()=>{if(typeof xref480==='function')xref480()}],
    ['导出图片 PNG',exportPNG],
    ['批量转图片',()=>{if(typeof batchPng480==='function')
       batchPng480()}]]),
   sub('表格工具 ›',[
    ['插入表格 TABLE',()=>setTool('table')],
    ['设备清单（改数量）',()=>openListModal()],
    ['导出清单 CSV',()=>exportList('csv')],
    ['导出清单 Excel',()=>exportList('xls')]]),
   sub('统计工具 ›',[
    ['设备清单统计',()=>openListModal()],
    ['测量工具',()=>{if(typeof measureMenu480==='function')
       measureMenu480()}],
    ['测面积 AA',()=>setTool('area')],
    ['清理 PURGE',purgeEnts],['检查 AUDIT',auditEnts]]),
   sub('文字工具 ›',[
    ['单行文字 TEXT',()=>setTool('text')],
    ['多行文字 MT',()=>setTool('mtext')],
    ['查找文字',findEnt480],
    ['炸开文字',()=>{if(typeof txtExp480==='function')txtExp480()}]]),
   ['查找图块',findEnt480],
   ['刷新 (F5)',()=>{draw();log('刷新')}],
   ['拆图浏览\\打印',()=>{if(typeof ctdy480==='function')ctdy480();
     else batchFrames()}],
   ['图纸旋转',rotateDrawing520],
   ['创建底图',()=>{if(typeof cabg480==='function')cabg480()}],
   ['3D浏览',()=>{if(window.open3D)open3D()}],
   ['生成3D户型图',()=>{log('生成3D户型图：明示——与 3D 浏览同一'+
      '一键 3D 预览，无独立户型生成');if(window.open3D)open3D()}],
   ['打开所在文件夹',()=>{},'本地离线图纸无文件路径，明示不可用'],
   [quickEditOff520?'打开快捷编辑按钮':'关闭快捷编辑按钮',
    toggleQuickEdit520],
   ['设置',settings520]]);return}
 // 选中（迷你对象菜单逐项；图块项进「其他编辑」子菜单）
 const list=selList480();
 const curL=list.length?list[0].layer:curLayer;
 showPop(x,y,[
  ['删除',deleteSel],
  ['复制',copyFn],
  ['基点复制',copyBase480],
  ['剪切',cutSel],
  ['粘贴',()=>pasteClip(mouseW),pasteGrey?'剪贴板为空':false],
  ['移动',()=>setTool('move')],
  ['缩放',()=>setTool('scale')],
  ['旋转',()=>setTool('rotate')],
  ['镜像',()=>setTool('mirror')],
  ['阵列',()=>{if(typeof arraySel==='function')arraySel();
    else setTool('array')}],
  ['查找图块',findEnt480],
  sub('其他编辑 ›',[...graphicEdit.slice(5),'-',...blockOps]),
  ['关闭当前图层',()=>{if(layers[curL]){layers[curL].vis=false;
     if(typeof syncLayerSel==='function')syncLayerSel();draw();
     log('已关闭图层「'+layers[curL].name+'」（图层管理器可重开）')}}],
  ['关闭其他图层',()=>{layers.forEach((l,i)=>{if(i!==curL)l.vis=false});
    if(typeof syncLayerSel==='function')syncLayerSel();draw();
    log('已关闭其他图层（图层管理器可重开）')}],
  ['选中该图层所有对象',()=>{
    const hits=ents.filter(e=>e.layer===curL);
    setSel(hits);log('已选中图层「'+(layers[curL]||{}).name+
     '」全部 '+hits.length+' 个对象')}],
  sub('图形次序 ›',[
   ['置于顶层',()=>drawOrder480('front')],
   ['置于底层',()=>drawOrder480('back')]]),
  ['格式刷',formatBrush],
  ['取消选择 (Esc)',()=>setSel([])],
  ['属性',openProps]])};

// ---------- 自测 ----------
window.__v520Test=async()=>{
 const R={};const ok=(k,v,d)=>{R[k]=!!v;if(d!==undefined)R[k+'_d']=d};
 const saved={ents,layers,sel,selSet,curLayer,view,placing,
  pendingPts,tool,clipboard};
 try{
  // ③ 顶部选项条：矩形面板横条、不遮左画布中部
  setTool('rect');
  const p=$('toolPanel'),pr=p.getBoundingClientRect();
  const wrapR=$('wrap').getBoundingClientRect();
  ok('topBarOpen',p.classList.contains('open'));
  ok('topBarWide',pr.width>wrapR.width*0.7,Math.round(pr.width));
  ok('topBarShort',pr.height<=100,Math.round(pr.height));
  ok('topBarAtTop',pr.top-wrapR.top<120,Math.round(pr.top-wrapR.top));
  const midLeft=document.elementFromPoint(wrapR.left+60,
   wrapR.top+wrapR.height/2);
  ok('leftCanvasFree',midLeft===cv,
   midLeft?(midLeft.id||midLeft.tagName):'null');
  setTool('select');
  // ④ 右键构成
  ents=[{id:99520,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0}];
  layers=JSON.parse(JSON.stringify(saved.layers));curLayer=0;
  clipboard=null;setSel([]);
  showCtxMenu(300,300,null);
  const idle=[...$('popMenu').querySelectorAll('button')];
  const idleTxt=idle.map(b=>b.textContent.trim());
  R.idleItems=idleTxt;
  ok('idleCount',idleTxt.length>=21,idleTxt.length);
  ok('idleMiniItems',['重复上次操作','复制','基点复制','剪切','粘贴',
   '删除','图形编辑 ›','图块操作 ›','图片工具 ›','表格工具 ›',
   '统计工具 ›','文字工具 ›','查找图块','刷新 (F5)','拆图浏览\\打印',
   '图纸旋转','创建底图','3D浏览','生成3D户型图','打开所在文件夹',
   '关闭快捷编辑按钮','设置'].every(t=>idleTxt.includes(t)),
   idleTxt.join('/'));
  ok('idlePasteGrey',idle[idleTxt.indexOf('粘贴')].disabled);
  ok('idleFolderGrey',idle[idleTxt.indexOf('打开所在文件夹')].disabled);
  // 子菜单可开（图形编辑）
  idle[idleTxt.indexOf('图形编辑 ›')].click();
  const subTxt=[...$('popMenu').querySelectorAll('button')]
   .map(b=>b.textContent.trim());
  ok('idleSubmenu',subTxt.includes('偏移')&&subTxt.includes('修剪'),
   subTxt.join('/'));
  $('popMenu').classList.remove('open');
  // 选中菜单
  setSel([ents[0]]);
  showCtxMenu(300,300,ents[0]);
  const selTxt=[...$('popMenu').querySelectorAll('button')]
   .map(b=>b.textContent.trim());
  R.selItems=selTxt;
  ok('selMiniItems',['删除','复制','基点复制','剪切','粘贴','移动',
   '缩放','旋转','镜像','阵列','查找图块','其他编辑 ›','关闭当前图层',
   '关闭其他图层','选中该图层所有对象','图形次序 ›','格式刷',
   '取消选择 (Esc)','属性'].every(t=>selTxt.includes(t)),
   selTxt.join('/'));
  ok('selCount',selTxt.length===19,selTxt.length);
  $('popMenu').classList.remove('open');
  // 关闭/选中该图层真生效
  ents.push({id:99521,type:'line',x1:0,y1:500,x2:1000,y2:500,layer:0});
  showCtxMenu(300,300,ents[0]);
  [...$('popMenu').querySelectorAll('button')]
   .find(b=>b.textContent.trim()==='选中该图层所有对象').click();
  ok('selLayerAll',selSet.length===2,selSet.length);
  // ⑤ 箭头小
  ok('arrowDefault90',window.__dimArrow===90,window.__dimArrow);
  ents=[];setSel([]);setTool('dimlin');pendingPts=[];
  toolClick({x:0,y:0});toolClick({x:8000,y:0});
  toolClick({x:0,y:800});
  const dim=ents.find(e=>e.type==='dim');
  ok('dimArrowSmall',!!dim&&dim.asize===window.__dimCalib520().asize&&dim.tsize===window.__dimCalib520().tsize,
   dim?('asize='+dim.asize+' tsize='+dim.tsize):'no-dim');
  setTool('select');pendingPts=[];
  // ⑤ 门窗青层
  ents=[];curLayer=0;
  const door=stampEnts480('door1',{x:0,y:0});
  ok('doorCyan',door.length>=2&&
   layers[door[0].layer].color==='#00ffff'&&
   layers[door[0].layer].name==='门窗',
   door.map(e=>layers[e.layer].name+'/'+layers[e.layer].color).join(','));
  const win=stampEnts480('window',{x:0,y:2000});
  ok('windowCyan',layers[win[0].layer].color==='#00ffff');
  // ⑤ 设备白字名：离屏画布像素回读（白字落在框内）
  const off=document.createElement('canvas');
  off.width=900;off.height=500;
  const oc=off.getContext('2d');
  oc.fillStyle='#000';oc.fillRect(0,0,900,500);
  oc.save();oc.scale(0.45,0.45);
  const eq={type:'equip',kind:'cabinet',name:'吊柜',L:1800,W:900,
   x:0,y:0,layer:0,color:'#00ffff'};
  drawEquip(oc,eq);oc.restore();
  const img=oc.getImageData(300,180,300,140).data;
  let white=0;
  for(let i=0;i<img.length;i+=4)
   if(img[i]>235&&img[i+1]>235&&img[i+2]>235)white++;
  ok('equipWhiteName',white>80,'whitePx='+white);
  // 图纸旋转真生效
  ents=[{id:99522,type:'line',x1:0,y1:0,x2:4000,y2:0,layer:0}];
  rotateDrawing520();
  ok('rotateDrawing',Math.abs(ents[0].x2-ents[0].x1)<5&&
   Math.abs(Math.abs(ents[0].y2-ents[0].y1)-4000)<5,
   JSON.stringify(ents[0]));
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=saved.ents;layers=saved.layers;sel=saved.sel;selSet=saved.selSet;
 curLayer=saved.curLayer;view=saved.view;placing=saved.placing;
 pendingPts=saved.pendingPts||[];clipboard=saved.clipboard;
 setTool(saved.tool||'select');
 if(typeof syncLayerSel==='function')syncLayerSel();
 draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('5.1 r5 自测 '+R.pass+'/'+R.total);
 return R};
log('厨房画图 5.1.0 r5：顶部选项条/右键对齐迷你/小箭头/设备白字名/门窗青色');
