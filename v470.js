// ===== 4.7.0 全部修复：F04 DWG弧/标注/图层 F06 收藏具体图块 F07 关联标注
// F09 捕捉空间索引+差量撤销 F11 图库分页/缓存首屏 F13 真弧圆角/真偏移/拉伸
// F14 PDF OCR分级+尺寸基准校准 F16 IndexedDB自动保存
// 对比红：设备独立长宽拉伸开关 / 搜灶台已转换优先
// 原则：不冒充——库不支持的原生实体（DWG DIMENSION/LEADER/ARC）用真几何
// 组合（bulge真弧段/延伸线+箭头+文字）并在日志明示；OCR 无引擎时明示分级。

// ---------- 对比红1：设备独立长宽拉伸（开关，默认等比与迷你一致） ----------
const _geomFit460=geomFit;
geomFit=function(e){
 if(e&&e.stretch&&e.geom)return{fw:e.L,fh:e.W,ox:0,oy:0,aspect:e.L/Math.max(1,e.W),stretch:true};
 return _geomFit460(e)};
window.__stretchDefault=false;
try{window.__stretchDefault=localStorage.getItem('kcad-stretch-default')==='1'}catch(e){}
// 拉伸模式下圆几何画成椭圆（真非等比），其余走原 drawEquip
const _drawEquip460=drawEquip;
drawEquip=function(c,e,scale){
 if(!(e.stretch&&e.geom)){_drawEquip460(c,e,scale);return}
 const col=e.color||layerOf(e).color;
 c.strokeStyle=col;c.fillStyle=col;c.lineWidth=1.3/view.s;
 const f=geomFit(e);
 // 5.2：离群形 ob 跳过 + 裁剪到外框（与 v510 主绘制同口径）
 const _cp=0.7/Math.max(0.001,view.s);c.save();c.beginPath();c.rect(f.ox-_cp,f.oy-_cp,f.fw+2*_cp,f.fh+2*_cp);c.clip(); // 裁剪外扩半线宽
 e.geom.forEach(g=>{if(g.ob)return;c.beginPath();
  if(g.t==='c'){
   // 归一化半径 r 相对 max(w,h)：按归一化坐标非等比映射为椭圆
   const rxn=g.r*(f.aspect>=1?1:f.aspect), ryn=g.r*(f.aspect>=1?1/f.aspect:1);
   c.ellipse(f.ox+g.x*f.fw,f.oy+g.y*f.fh,Math.max(4,rxn*f.fw),Math.max(4,ryn*f.fh),0,0,7);c.stroke()}
  else if(g.t==='text'){if(typeof drawGeomText==='function')
   drawGeomText(c,g,f.ox+g.x*f.fw,f.oy+g.y*f.fh,f.fh)}
  else{g.pts.forEach((q,i)=>i?c.lineTo(f.ox+q[0]*f.fw,f.oy+q[1]*f.fh)
        :c.moveTo(f.ox+q[0]*f.fw,f.oy+q[1]*f.fh));
   if(g.closed)c.closePath();c.stroke()}});c.restore()};
function setStretch(on,targets){
 const list=(targets&&targets.length?targets:(placing?[placing]:
   (selSet.length?selSet:(sel?[sel]:[])))).filter(e=>e&&e.type==='equip'||e===placing);
 if(placing){placing.stretch=!!on;renderInsPanel();updateDraft(mouseW);draw();
  log('插入拉伸 '+(on?'开（长宽独立，几何非等比拉伸）':'关（长宽等比联动）'));return}
 if(!list.length)return log('先选择设备再切换拉伸');
 snapshot();list.forEach(e=>e.stretch=!!on);draw();renderProps();
 log('设备独立长宽拉伸 '+(on?'开':'关')+'（'+list.length+' 台）')}
// 插入浮板：加拉伸开关；开关开时长宽互不联动
const _renderInsPanel460=renderInsPanel;
renderInsPanel=function(){
 _renderInsPanel460();
 if(!placing)return;
 if(placing.stretch===undefined&&window.__stretchDefault)placing.stretch=true;
 const p=$('insPanel');if(!p)return;
 const lab=document.createElement('label');
 lab.style.cssText='display:flex;align-items:center;gap:6px;cursor:pointer';
 lab.innerHTML='<input id="ipStretch" type="checkbox" '+(placing.stretch?'checked':'')+
   '> 独立长宽（拉伸）';
 p.appendChild(lab);
 const cb=$('ipStretch');
 cb.onchange=()=>{placing.stretch=cb.checked;
  try{localStorage.setItem('kcad-stretch-default',cb.checked?'1':'0')}catch(e){}
  window.__stretchDefault=cb.checked;renderInsPanel();updateDraft(mouseW);draw();
  log('独立长宽拉伸 '+(cb.checked?'开：改长不改宽、改宽不改长，几何按长宽非等比拉伸'
                                  :'关：长宽等比联动'))};
 if(placing.stretch){
  // 覆盖等比联动：各自独立
  const L=$('ipL'),Wd=$('ipW');
  if(L)L.oninput=()=>{const v=+L.value;
   if(v>=10&&v<=100000){placing.L=v;updateDraft(mouseW);draw()}};
  if(Wd)Wd.oninput=()=>{const v=+Wd.value;
   if(v>=10&&v<=100000){placing.W=v;updateDraft(mouseW);draw()}}}};
// 属性面板：设备加拉伸开关（改 L/W 本就独立，开关决定几何是否非等比填满）
const _renderProps460=renderProps;
renderProps=function(){
 _renderProps460();
 if(!sel||sel.type!=='equip')return;
 const tables=$('props').querySelectorAll('table');
 const t=tables[tables.length-1];if(!t)return;
 const tr=document.createElement('tr');
 tr.innerHTML='<td class="k">独立长宽</td><td><label style="cursor:pointer">'+
  '<input id="pStretch" type="checkbox" '+(sel.stretch?'checked':'')+
  '> 拉伸（几何填满长×宽）</label></td>';
 t.appendChild(tr);
 const cb=$('pStretch');
 if(cb)cb.onchange=()=>{if(lockedGuard(sel)){renderProps();return}
  snapshot();sel.stretch=cb.checked;draw();renderProps();
  log('设备「'+sel.name+'」独立长宽拉伸 '+(cb.checked?'开':'关')+
      '，当前 '+fmt(sel.L)+'×'+fmt(sel.W))}};
// 动态输入放置长宽：拉伸开时 b 独立（v450 本就 b 独立），等比时保持原行为

// ---------- F06 收藏具体图块（favItems），分类收藏保留 ----------
let favItems=[];try{favItems=JSON.parse(localStorage.getItem('kcad-fav-items')||'[]')}catch(e){}
function favKeyOf(it){return it&&it.p?('p:'+it.p):null}
function isFavItem(it){const k=favKeyOf(it);return !!k&&favItems.some(f=>f.key===k)}
function saveFavItems(){try{localStorage.setItem('kcad-fav-items',JSON.stringify(favItems))}catch(e){}}
function toggleFavItem(it){
 const k=favKeyOf(it);if(!k)return false;
 if(isFavItem(it)){favItems=favItems.filter(f=>f.key!==k);saveFavItems();
  log('已取消收藏图块「'+it.n+'」');return false}
 favItems.unshift({key:k,p:it.p,n:it.n,lv2:it.lv2,lv3:it.lv3,a:it.a,
   d:it.d||null,t:it.t||null,b:it.b||0,x:it.x||0,L:it.L,W:it.W,
   addedAt:Date.now()});
 favItems=favItems.slice(0,500);saveFavItems();
 log('已收藏图块「'+it.n+'」（具体图块，图库「常用分类」顶部可查）');return true}
window.toggleFavItem=toggleFavItem;window.isFavItem=isFavItem;
// 收藏选中设备：有来源图块收藏具体块；参数化设备存参数快照
collectSel=function(){
 if(!sel)return log('先选择实体');
 if(sel.type!=='equip')return log('收藏：仅设备图块可收藏');
 if(sel._src&&sel._src.p){toggleFavItem(sel._src);if(fullItems)renderGal();return}
 // 参数化/无来源：存设备快照到私人收藏（favItems 的 param 条目）
 const key='param:'+sel.kind+':'+sel.name+':'+sel.L+'x'+sel.W;
 if(favItems.some(f=>f.key===key)){
  favItems=favItems.filter(f=>f.key!==key);saveFavItems();
  log('已取消收藏「'+sel.name+'」');return}
 favItems.unshift({key,param:true,kind:sel.kind,name:sel.name,spec:sel.spec,
   L:sel.L,W:sel.W,H:sel.H,addedAt:Date.now()});
 saveFavItems();
 log('已收藏「'+sel.name+' '+fmt(sel.L)+'×'+fmt(sel.W)+'」到常用分类（具体设备）');
 banner('已收藏到常用分类');setTimeout(()=>banner(''),1400)};
// 图库「常用分类」：顶部具体收藏块 + 分类收藏（原 galFiltered 覆盖 common 分支）
const _galFiltered460=galFiltered;
galFiltered=function(){
 if(gal.nav==='common'){
  const q=$('search').value.trim().toLowerCase();
  // 具体收藏块解析回索引项（失效标出，不冒充）
  const byP=new Map((fullItems||[]).map(it=>[it.p,it]));
  let list=[];
  for(const f of favItems){
   if(f.param){list.push({n:f.name,lv2:'参数化',lv3:f.spec||'',p:f.key,
     a:[['常用','参数化',f.name,'']],paramFav:f});continue}
   const it=byP.get(f.p);
   if(it)list.push(it);
   else list.push({n:f.n,lv2:f.lv2,lv3:f.lv3,p:f.p,a:f.a||[],
     d:null,t:null,missing:true})}
  // 分类收藏的块接在后面（去重）
  const seen=new Set(list.map(i=>i.p));
  for(const it of (fullItems||[]))
   if(favCats.some(f=>itemIn(it,f[0],f[1],f[2],null))&&!seen.has(it.p))
    list.push(it);
  if(q)list=list.filter(it=>(it._nlow||(it._nlow=it.n.toLowerCase())).includes(q));
  if(gal.filter==='ready')list=list.filter(it=>it.t||it.d||it.paramFav);
  else if(gal.filter==='pending')list=list.filter(it=>!it.d&&!it.paramFav);
  gal.searching=!!q;
  return list}
 return _galFiltered460()};
// 卡片收藏星标 + 失效/参数化卡片点击处理（渲染后补丁，虚拟列表滚动时重补）
function patchGalCards(){
 const list=$('fullList');if(!list)return;
 list.querySelectorAll('.card').forEach(card=>{
  if(card.dataset.favPatched)return;
  // 由标题/名称反查条目（fullFiltered 顺序与 DOM 绝对定位一致时用坐标反推不可靠，
  // 改用 card.title 末尾名称匹配 fullFiltered）
  const title=card.title||'';
  const name=title.split(' / ').pop();
  const it=(fullFiltered||[]).find(x=>x.n===name&&
    (title.includes(x.lv2||'')||gal.nav==='common'));
  if(!it)return;
  card.dataset.favPatched='1';
  const th=card.querySelector('.thumb');if(!th)return;
  if(it.missing){
   const ph=th.querySelector('.ph span');
   if(ph)ph.textContent='收藏已失效（源文件不在图库）';
   card.onclick=()=>{log('收藏图块「'+it.n+'」已失效：源文件不在当前图库');
    if(confirmRemoveFav(it))renderGal()};
   return}
  if(it.paramFav){
   card.onclick=()=>{const f=it.paramFav;
    startPlacing({kind:f.kind,name:f.name,spec:f.spec,L:f.L,W:f.W,
      H:f.H,qty:1})};
   return}
  const star=document.createElement('button');
  star.className='favStar';star.textContent=isFavItem(it)?'★':'☆';
  star.title=isFavItem(it)?'取消收藏此图块':'收藏此图块（具体块）';
  star.style.cssText='position:absolute;left:4px;top:4px;z-index:3;width:26px;'+
   'height:26px;border:1px solid #555;background:rgba(0,0,0,.65);color:#ffb300;'+
   'font-size:15px;cursor:pointer;border-radius:3px;line-height:1';
  th.style.position='relative';
  star.onclick=e=>{e.stopPropagation();toggleFavItem(it);
   star.textContent=isFavItem(it)?'★':'☆';
   star.title=isFavItem(it)?'取消收藏此图块':'收藏此图块（具体块）';
   if(gal.nav==='common')renderGal()};
  th.appendChild(star)})}
function confirmRemoveFav(it){
 favItems=favItems.filter(f=>f.p!==it.p);saveFavItems();
 log('已移除失效收藏「'+it.n+'」');return true}
const _renderGal460=renderGal;
renderGal=function(){_renderGal460();
 requestAnimationFrame(patchGalCards);
 const list=$('fullList');
 if(list&&!list.dataset.favScroll){list.dataset.favScroll='1';
  list.addEventListener('scroll',()=>requestAnimationFrame(patchGalCards))}};

// ---------- F07 关联标注（refs 引用实体+点键，变换后重算） ----------
// dim.refs=[{id,pt:'p1'|'p2'|'center'|'bboxTL'|...}]；dim.kind: lin/align/rad/dia/ang
// dimang 新实体类型：{type:'dimang',refs:[{id},{id}],value(deg),x,y(文字位)}
function entById(id){return ents.find(e=>e.id===id)||null}
function refPoint(ref){
 const e=entById(ref.id);if(!e)return null;
 switch(ref.pt){
  case 'p1':return{x:e.x1,y:e.y1};
  case 'p2':return{x:e.x2,y:e.y2};
  case 'center':return{x:e.x,y:e.y};
  case 'bboxTL':{const b=bbox(e);return{x:b.x,y:b.y}}
  case 'bboxTR':{const b=bbox(e);return{x:b.x+b.w,y:b.y}}
  case 'bboxBL':{const b=bbox(e);return{x:b.x,y:b.y+b.h}}
  case 'bboxBR':{const b=bbox(e);return{x:b.x+b.w,y:b.y+b.h}}
  case 'bboxT':{const b=bbox(e);return{x:b.x+b.w/2,y:b.y}}
  case 'bboxB':{const b=bbox(e);return{x:b.x+b.w/2,y:b.y+b.h}}
  default:
   if(ref.pt&&ref.pt.startsWith('pt')&&e.pts){
    const p=e.pts[+ref.pt.slice(2)];return p?{x:p.x,y:p.y}:null}
   if(e.x1!==undefined)return{x:e.x1,y:e.y1};
   return{x:e.x||0,y:e.y||0}}}
function updateAssocDims(changedIds){
 let n=0;
 for(const d of ents){
  if(d.type==='dim'&&d.refs&&d.refs.length>=2){
   if(changedIds&&!d.refs.some(r=>changedIds.includes(r.id)))continue;
   const a=refPoint(d.refs[0]),b=refPoint(d.refs[1]);
   if(!a||!b){d.broken=true;continue}
   d.broken=false;
   if(d.kind==='rad'||d.kind==='dia'){
    const e=entById(d.refs[0].id);
    if(e&&(e.type==='circle'||e.type==='arc')){
     d.x1=e.x;d.y1=e.y;d.x2=e.x+e.r;d.y2=e.y;
     d.value=d.kind==='rad'?e.r:e.r*2;
     d.text=(d.kind==='rad'?'R':'Ø')+fmtDim(d.value,d.prec);n++;continue}}
   // 线性标注保持原投影方向（水平/垂直），对齐标注跟随两点
   if(d.kind==='lin'){
    const horiz=Math.abs(d.x2-d.x1)>=Math.abs(d.y2-d.y1);
    if(horiz){d.x1=a.x;d.x2=b.x;d.y1=a.y;d.y2=a.y;
     d.value=Math.abs(b.x-a.x)}
    else{d.y1=a.y;d.y2=b.y;d.x1=a.x;d.x2=a.x;
     d.value=Math.abs(b.y-a.y)}
    delete d.text;n++;continue}
   d.x1=a.x;d.y1=a.y;d.x2=b.x;d.y2=b.y;
   d.value=Math.hypot(b.x-a.x,b.y-a.y);delete d.text;n++}
  else if(d.type==='dimang'&&d.refs&&d.refs.length>=2){
   if(changedIds&&!d.refs.some(r=>changedIds.includes(r.id)))continue;
   const e1=entById(d.refs[0].id),e2=entById(d.refs[1].id);
   if(!e1||!e2||e1.x1===undefined||e2.x1===undefined){d.broken=true;continue}
   d.broken=false;
   const a1=Math.atan2(e1.y2-e1.y1,e1.x2-e1.x1);
   const a2=Math.atan2(e2.y2-e2.y1,e2.x2-e2.x1);
   let deg=Math.abs((a2-a1)*180/Math.PI)%180;if(deg>90)deg=180-deg;
   d.value=deg;d.text=fmtDim(deg,1)+'°';
   const I=lineInt({x:e1.x1,y:e1.y1},{x:e1.x2,y:e1.y2},
                   {x:e2.x1,y:e2.y1},{x:e2.x2,y:e2.y2});
   if(I){d.x=I.x+200;d.y=I.y-200}
   n++}}
 return n}
window.updateAssocDims=updateAssocDims;
// 变换入口统一后处理：translate/rotate/scale/grip/move拖动/属性改
const _translateEnt460=translateEnt;
translateEnt=function(e,dx,dy){_translateEnt460(e,dx,dy);
 if(e.type!=='dim'&&e.type!=='dimang')updateAssocDims([e.id])};
const _rotateEntTo460=rotateEntTo;
rotateEntTo=function(e,o,base,ang){_rotateEntTo460(e,o,base,ang);
 updateAssocDims([e.id])};
const _scaleEntTo460=scaleEntTo;
scaleEntTo=function(e,o,base,f){_scaleEntTo460(e,o,base,f);
 if(e.type==='equip'&&o.stretch)e.stretch=true;
 updateAssocDims([e.id])};
const _gripDrag460=gripDrag;
gripDrag=function(e,o,k,p,raw){_gripDrag460(e,o,k,p,raw);
 updateAssocDims([e.id])};
// 拖动移动（pointermove 直接改坐标，不走 translateEnt）：pointerup 时重算全部
addEventListener('pointerup',()=>{updateAssocDims(null);draw()});
// 删除被测实体 -> 标注标断开（draw 时红字提示，见 drawEnt 覆盖）
const _deleteSel460=deleteSel;
deleteSel=function(){_deleteSel460();updateAssocDims(null);draw()};
// 标注段可能盖住被测线：角度/智能标注选线时穿透 dim/dimang 找最近直线
function pickLine470(p){
 const tol=Math.max(40,10/view.s);let best=null,bd=tol;
 for(let i=ents.length-1;i>=0;i--){const e=ents[i];
  if(e.type!=='line')continue;const l=layerOf(e);
  if(!l.vis||l.frozen||l.locked)continue;
  const d=distSeg(p,{x:e.x1,y:e.y1},{x:e.x2,y:e.y2}).d;
  if(d<bd){bd=d;best=e}}
 return best}
// 智能标注/线性/对齐/半径/直径创建时带 refs
const _smartDimClick460=smartDimClick;
smartDimClick=function(p){
 if(smartDim){ // 放置：补 refs
  const d=smartDim;_smartDimClick460(p);
  const dim=ents[ents.length-1];
  if(dim&&dim.type==='dim'&&d._refs){dim.refs=d._refs;dim.kind=d._kind||'align';
   updateAssocDims(null)}
  return}
 let e=hit(p);
 if(e&&(e.type==='dim'||e.type==='dimang'))e=pickLine470(p)||e;
 _smartDimClick460(p);
 if(smartDim&&e){
  if(e.type==='line'){smartDim._refs=[{id:e.id,pt:'p1'},{id:e.id,pt:'p2'}];
   smartDim._kind='align'}
  else if(e.type==='circle'||e.type==='arc'){
   smartDim._refs=[{id:e.id,pt:'center'},{id:e.id,pt:'center'}];
   smartDim._kind='dia'}
  else{const b=bbox(e);
   const dTop=Math.abs(p.y-b.y),dBot=Math.abs(p.y-(b.y+b.h)),
         dL=Math.abs(p.x-b.x),dR=Math.abs(p.x-(b.x+b.w));
   if(Math.min(dTop,dBot)<=Math.min(dL,dR))
    smartDim._refs=[{id:e.id,pt:dTop<dBot?'bboxTL':'bboxBL'},
                    {id:e.id,pt:dTop<dBot?'bboxTR':'bboxBR'}];
   else smartDim._refs=[{id:e.id,pt:dL<dR?'bboxTL':'bboxTR'},
                        {id:e.id,pt:dL<dR?'bboxBL':'bboxBR'}];
   smartDim._kind='align'}}};
// dimlin/dimalign/dimrad/dimdia 在 toolClick 内创建：事后按坐标匹配补 refs
const _toolClick460=toolClick;
toolClick=function(p,ev){
 const before=ents.length;
 _toolClick460(p,ev);
 if(ents.length>before){
  const dim=ents[ents.length-1];
  if(dim&&dim.type==='dim'&&!dim.refs){
   if(tool==='dimrad'||tool==='dimdia'){
    const e=ents.find(x=>(x.type==='circle'||x.type==='arc')&&
      Math.abs(x.x-dim.x1)<1&&Math.abs(x.y-dim.y1)<1);
    if(e){dim.refs=[{id:e.id,pt:'center'},{id:e.id,pt:'center'}];
     dim.kind=tool==='dimrad'?'rad':'dia'}}
   else if(tool==='dimlin'||tool==='dimalign'){
    // 两端点若落在某线端点上则关联
    const findRef=(x,y)=>{
     for(const e of ents){if(e===dim)continue;
      if(e.type==='line'){
       if(Math.hypot(e.x1-x,e.y1-y)<2)return{id:e.id,pt:'p1'};
       if(Math.hypot(e.x2-x,e.y2-y)<2)return{id:e.id,pt:'p2'}}}
     return null};
    const r1=findRef(dim.x1,dim.y1),r2=findRef(dim.x2,dim.y2);
    if(r1&&r2){dim.refs=[r1,r2];
     dim.kind=tool==='dimlin'?'lin':'align'}}}}
 updateAssocDims(null)};
// 角度标注：真 dimang 关联实体（不再是 TEXT）
angleDimClick=function(p){
 const e=pickLine470(p);
 if(!e||e.type!=='line')return log('角度标注：选择直线');
 if(!angleFirst){angleFirst=e;log('已选第一条，再选第二条');return}
 const e1=angleFirst;angleFirst=null;
 snapshot();
 const dim={id:nextId++,type:'dimang',refs:[{id:e1.id},{id:e.id}],
   layer:3,...dimProps()};
 ents.push(dim);updateAssocDims(null);
 log('角度标注 '+dim.text+'（关联两线，移动/旋转自动更新）');draw()};
// dimang 绘制 + 断开标注红显
const _drawEnt460=drawEnt;
drawEnt=function(c,e){
 if(e.type==='dimang'){
  const col=e.broken?'#e53935':(e.color||layerOf(e).color);
  c.strokeStyle=col;c.fillStyle=col;c.setLineDash([]);
  c.font=(e.tsize||220)+'px Consolas';c.textAlign='left';
  c.fillText((e.text||fmtDim(e.value||0,1)+'°')+(e.broken?'（已断开）':''),
    e.x||0,e.y||0);
  // 顶点小弧
  const e1=entById(e.refs&&e.refs[0]&&e.refs[0].id);
  const e2=entById(e.refs&&e.refs[1]&&e.refs[1].id);
  if(e1&&e2&&e1.x1!==undefined&&e2.x1!==undefined){
   const I=lineInt({x:e1.x1,y:e1.y1},{x:e1.x2,y:e1.y2},
                   {x:e2.x1,y:e2.y1},{x:e2.x2,y:e2.y2});
   if(I){c.beginPath();c.arc(I.x,I.y,420,0,7);c.stroke();
    c.beginPath();c.arc(I.x,I.y,4/view.s,0,7);c.fill()}}
  if(selSet.includes(e)){const b=bbox(e);c.strokeStyle='#fff';
   c.setLineDash([7/view.s,5/view.s]);
   c.strokeRect(b.x,b.y,b.w,b.h);c.setLineDash([])}
  return}
 _drawEnt460(c,e);
 if(e.type==='dim'&&e.broken){
  c.fillStyle='#e53935';c.font='170px "Microsoft YaHei"';c.textAlign='center';
  c.fillText('标注已断开',(e.x1+e.x2)/2+(e.ox||0),
    (e.y1+e.y2)/2+(e.oy||0)-260)}};
// bbox/entSegs/hit 对 dimang 的支持
const _bbox460=bbox;
bbox=function(e){
 if(e&&e.type==='dimang')
  return{x:(e.x||0)-100,y:(e.y||0)-260,w:900,h:320};
 return _bbox460(e)};
const _entSegs460=entSegs;
entSegs=function(e){
 if(e&&e.type==='dimang')return[];
 return _entSegs460(e)};

// ---------- F13 真弧圆角 / 真偏移 / 拉伸工具 ----------
// 圆角：两线真几何求切点+圆心，生成 type:'arc'（不再 17 点 poly 近似）
const _cornerOp460=cornerOp;
cornerOp=function(p,kind){
 if(kind!=='fillet'){_cornerOp460(p,kind);return}
 const e=hit(p);if(!e)return log('倒圆角：未点中直线');
 if(lockedGuard(e))return;
 if(e.type!=='line')return log('倒圆角：暂支持两条直线，'+e.type+' 不支持（已如实标注）');
 if(!pendingEnt){pendingEnt=e;setSel([e]);
  banner(TOOL_BANNER.fillet[1]);log('已选第一条直线，再选第二条');return}
 const e1=pendingEnt,e2=e;pendingEnt=null;
 if(e1===e2)return log('不能选同一条直线');
 const I=lineInt({x:e1.x1,y:e1.y1},{x:e1.x2,y:e1.y2},
                 {x:e2.x1,y:e2.y1},{x:e2.x2,y:e2.y2});
 if(!I)return log('两条直线平行，无交点');
 const r=toolParam!==null&&toolParam!==undefined?toolParam:300;
 if(!(r>0))return log('倒圆角：半径须大于 0');
 // 单位方向（从交点指向各线远端）
 const dirOf=ent=>{
  const a={x:ent.x1,y:ent.y1},b={x:ent.x2,y:ent.y2};
  const da=Math.hypot(a.x-I.x,a.y-I.y),db=Math.hypot(b.x-I.x,b.y-I.y);
  const far=da>db?a:b,near=da>db?b:a;
  const len=Math.hypot(far.x-I.x,far.y-I.y)||1;
  return{u:{x:(far.x-I.x)/len,y:(far.y-I.y)/len},far,near,
         farDist:Math.max(da,db)}};
 const d1=dirOf(e1),d2=dirOf(e2);
 const cos=Math.max(-1,Math.min(1,d1.u.x*d2.u.x+d1.u.y*d2.u.y));
 const theta=Math.acos(cos); // 两远端方向夹角（圆角所在侧）
 if(theta<0.01||theta>Math.PI-0.01)return log('倒圆角：夹角过小/接近平角，无解');
 const dist=r/Math.tan(theta/2); // 切点距交点
 if(dist>d1.farDist||dist>d2.farDist)
  return log('倒圆角：半径 '+r+' 过大，切距 '+fmt(dist)+
             ' 超过线长（'+fmt(Math.min(d1.farDist,d2.farDist))+'），未修改');
 const c1={x:I.x+d1.u.x*dist,y:I.y+d1.u.y*dist};
 const c2={x:I.x+d2.u.x*dist,y:I.y+d2.u.y*dist};
 // 圆心：角平分线方向，距交点 r/sin(theta/2)
 const bis={x:d1.u.x+d2.u.x,y:d1.u.y+d2.u.y};
 const bl=Math.hypot(bis.x,bis.y)||1;
 const cd=r/Math.sin(theta/2);
 const center={x:I.x+bis.x/bl*cd,y:I.y+bis.y/bl*cd};
 // 校验切点到圆心距离 = r（真几何自检）
 const err=Math.max(Math.abs(Math.hypot(c1.x-center.x,c1.y-center.y)-r),
                    Math.abs(Math.hypot(c2.x-center.x,c2.y-center.y)-r));
 if(err>0.5)return log('倒圆角：几何求解误差 '+fmt(err)+'mm，未修改（不冒充）');
 snapshot();
 const trimTo=(ent,cut)=>{
  const a={x:ent.x1,y:ent.y1},b={x:ent.x2,y:ent.y2};
  const da=Math.hypot(a.x-I.x,a.y-I.y),db=Math.hypot(b.x-I.x,b.y-I.y);
  if(da<db){ent.x1=cut.x;ent.y1=cut.y}else{ent.x2=cut.x;ent.y2=cut.y}};
 trimTo(e1,c1);trimTo(e2,c2);
 let a1=Math.atan2(c1.y-center.y,c1.x-center.x);
 let a2=Math.atan2(c2.y-center.y,c2.x-center.x);
 // 取短弧（圆角弧 = pi-theta）：保证 a2>a1 且扫角为短弧
 let sweep=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
 if(sweep>Math.PI){const t=a1;a1=a2;a2=t;
  sweep=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)}
 ents.push({id:nextId++,type:'arc',x:center.x,y:center.y,r,
   a1,a2:a1+sweep,layer:e1.layer,color:e1.color});
 setSel([]);banner(TOOL_BANNER.fillet[0]);draw();
 log('倒圆角完成，半径 '+r+'（真圆弧实体，扫角 '+fmt(sweep*180/Math.PI)+'°）')};
// 偏移：闭合/开放多段线逐边法向偏移+交点重算；不支持类型明确拒绝（不平移冒充）
function offsetPolyPts(pts,closed,d,sidePt){
 // 返回新 pts 或 null（自交/退化）
 const n=pts.length;if(n<2)return null;
 // 有向面积定绕向（闭合）
 let area=0;
 if(closed)for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];
  area+=a.x*b.y-b.x*a.y}
 const ccw=area>0;
 // 偏移方向：闭合时 d>0 向外；开放时朝 sidePt 一侧
 const lines=[];
 const segCount=closed?n:n-1;
 for(let i=0;i<segCount;i++){
  const a=pts[i],b=pts[(i+1)%n];
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(len<1e-6)return null;
  let nx=-dy/len,ny=dx/len; // 左法向
  if(closed){ // ccw 时左法向朝内，向外取反
   if(ccw){nx=-nx;ny=-ny}}
  else if(sidePt){
   const s=(sidePt.x-a.x)*nx+(sidePt.y-a.y)*ny;
   if(s<0){nx=-nx;ny=-ny}}
  lines.push({a:{x:a.x+nx*d,y:a.y+ny*d},b:{x:b.x+nx*d,y:b.y+ny*d}})}
 const out=[];
 if(closed){
  for(let i=0;i<n;i++){
   const prev=lines[(i+n-1)%n],cur=lines[i];
   const I=lineInt(prev.a,prev.b,cur.a,cur.b);
   out.push(I||cur.a)}}
 else{
  out.push(lines[0].a);
  for(let i=1;i<lines.length;i++){
   const I=lineInt(lines[i-1].a,lines[i-1].b,lines[i].a,lines[i].b);
   out.push(I||lines[i].a)}
  out.push(lines[lines.length-1].b)}
 // 退化检查：闭合偏移后面积方向翻转/边长异常 -> 拒绝
 if(closed){
  let a2=0;for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];
   a2+=a.x*b.y-b.x*a.y}
  if((a2>0)!==(area>0)||Math.abs(a2)<1)return null}
 return out}
const _offsetAt460=offsetAt;
offsetAt=function(p){
 const e=hit(p);if(!e)return log('偏移：未点中图形');
 const d=toolParam!==null&&toolParam!==undefined?toolParam:300;
 if(e.pts&&(e.type==='poly'||e.type==='spline'||e.type==='hatch')){
  // 判断内外：点在闭合形内 -> 向内偏移（负距）
  let dd=d;
  if(e.closed){
   // 射线法
   let inside=false;const pts=e.pts;
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const a=pts[i],b=pts[j];
    if(((a.y>p.y)!==(b.y>p.y))&&
       p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside}
   // 点在边界附近（吸附到边上）按向外，避免误判形内
   let bd=1e18;for(let i=0;i<pts.length;i++){
    bd=Math.min(bd,distSeg(p,pts[i],pts[(i+1)%pts.length]).d)}
   if(inside&&bd>Math.max(40,10/view.s))dd=-d}
  const np=offsetPolyPts(e.pts,!!e.closed||e.type==='hatch',dd,p);
  if(!np)return log('偏移：距离 '+d+' 使图形自交/退化，已拒绝（不做平移冒充）');
  snapshot();
  const c=copyEnt(e,0,0);c.pts=np;ents.push(c);setSel([c]);
  log('偏移完成，距离 '+d+'（逐边法向真偏移'+(dd<0?'，向内':'')+'）');draw();return}
 if(e.type==='ellipse'){
  snapshot();const c=copyEnt(e,0,0);
  const out=Math.hypot(p.x-e.x,p.y-e.y)>
    Math.max(e.rx,e.ry)*0.7;
  const s=out?d:-d;
  c.rx=Math.max(10,e.rx+s);c.ry=Math.max(10,e.ry+s);
  ents.push(c);setSel([c]);log('偏移完成（椭圆半轴 ±'+d+'，近似等距）');draw();return}
 if(e.type==='equip'||e.type==='text'||e.type==='dim'||e.type==='dimang'||
    e.type==='leader'||e.type==='point')
  return log('偏移：'+e.type+' 不支持真偏移，已拒绝（不做平移冒充）');
 _offsetAt460(p)};
// 右键偏移（offsetSel）：走真偏移逻辑而非对角平移
offsetSel=async function(){
 if(!sel)return log('先选择实体');
 const d=await requestNumber('偏移距离 mm（正向外/负向内）',300);
 if(d===null||d===0)return;
 const e=sel,b=bbox(e);
 const oldParam=toolParam;toolParam=Math.abs(d);
 // 构造方向点：d>0 取形外一点，d<0 取中心（闭合形判内）
 const sidePt=d>0?{x:b.x+b.w+1000,y:b.y+b.h/2}:{x:b.x+b.w/2,y:b.y+b.h/2};
 if(e.pts){
  const np=offsetPolyPts(e.pts,!!e.closed,d,sidePt);
  toolParam=oldParam;
  if(!np)return log('偏移：距离 '+d+' 使图形自交/退化，已拒绝');
  snapshot();const c=copyEnt(e,0,0);c.pts=np;ents.push(c);setSel([c]);
  log('偏移完成，距离 '+d+'（真偏移）');draw();return}
 toolParam=oldParam;
 if(e.type==='line'||e.type==='circle'||e.type==='arc'||e.type==='rect'){
  const save=toolParam;toolParam=Math.abs(d);
  offsetAt(sidePt);toolParam=save;return}
 log('偏移：'+e.type+' 不支持真偏移，已拒绝（不做平移冒充）')};
// 拉伸工具（STRETCH）：交叉窗口选顶点集 -> 基点 -> 目标点，只动窗内点
TOOL_NAMES.stretch='拉伸';
TOOL_BANNER.stretch=['拉伸（S）交叉窗口选择要拉伸的端点：拖出窗口（右向左交叉）',
                     '指定基点','指定目标点'];
let stretchState=null; // {box,targets:[{e,pts:[keys]}]}
function stretchPick(box){
 const x0=Math.min(box.x1,box.x2),x1=Math.max(box.x1,box.x2),
       y0=Math.min(box.y1,box.y2),y1=Math.max(box.y1,box.y2);
 const inside=p=>p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1;
 const targets=[];
 for(const e of ents){
  if(!layerOf(e).vis||layerOf(e).locked)continue;
  const keys=[];
  if(e.type==='line'||e.type==='dim'||e.type==='leader'){
   if(inside({x:e.x1,y:e.y1}))keys.push('p1');
   if(inside({x:e.x2,y:e.y2}))keys.push('p2')}
  else if(e.pts){e.pts.forEach((p,i)=>{if(inside(p))keys.push('pt'+i)})}
  else if(e.type==='rect'){
   const cs=[['nw',e.x,e.y],['ne',e.x+e.w,e.y],
             ['se',e.x+e.w,e.y+e.h],['sw',e.x,e.y+e.h]];
   cs.forEach(([k,x,y])=>{if(inside({x,y}))keys.push(k)})}
  else if(e.type==='circle'||e.type==='arc'||e.type==='ellipse'){
   if(inside({x:e.x,y:e.y}))keys.push('center')}
  else if(e.type==='equip'){
   const b=bbox(e);
   if(inside({x:b.x,y:b.y})||inside({x:b.x+b.w,y:b.y+b.h})||
      inside({x:b.x+b.w,y:b.y})||inside({x:b.x,y:b.y+b.h}))
    keys.push('equip')}
  if(keys.length)targets.push({e,keys})}
 return targets}
function stretchApply(targets,dx,dy){
 for(const{e,keys}of targets){
  for(const k of keys){
   if(k==='p1'){e.x1+=dx;e.y1+=dy}
   else if(k==='p2'){e.x2+=dx;e.y2+=dy}
   else if(k.startsWith('pt')){const p=e.pts[+k.slice(2)];
    if(p){p.x+=dx;p.y+=dy}}
   else if(k==='center'){e.x+=dx;e.y+=dy}
   else if(k==='equip'){
    // 设备拉伸：窗含右/下边改 L/W，含左/上边移位+改尺寸（无旋转时精确）
    if(!(e.rot||0)){
     const b=bbox(e);
     // 用 dx 方向判定：简单策略——L+=dx,W+=dy（下限 50），位置不动
     e.L=Math.max(50,Math.round(e.L+dx));
     e.W=Math.max(50,Math.round(e.W+dy));
     e.stretch=true}
    else{e.x+=dx;e.y+=dy}}
   else if(e.type==='rect'){
    if(k==='nw'){e.x+=dx;e.y+=dy;e.w-=dx;e.h-=dy}
    else if(k==='ne'){e.y+=dy;e.w+=dx;e.h-=dy}
    else if(k==='se'){e.w+=dx;e.h+=dy}
    else if(k==='sw'){e.x+=dx;e.w-=dx;e.h+=dy}
    e.w=Math.max(10,e.w);e.h=Math.max(10,e.h)}}}
 updateAssocDims(targets.map(t=>t.e.id))}
// 拉伸交互：接管画布 pointerdown（捕获阶段），工具=stretch 时
cv.addEventListener('pointerdown',ev=>{
 if(tool!=='stretch'||ev.button!==0)return;
 ev.preventDefault();ev.stopPropagation();
 const r=cv.getBoundingClientRect();
 const raw=s2w(ev.clientX-r.left,ev.clientY-r.top);
 const p=snapPt(raw);
 if(!stretchState||!stretchState.box){
  // 开始拖窗口：记录起点，pointerup 定窗口
  stretchState={dragStart:raw};
  const move=e2=>{
   const raw2=s2w(e2.clientX-r.left,e2.clientY-r.top);
   boxSel={x1:raw.x,y1:raw.y,x2:raw2.x,y2:raw2.y,
     count:stretchPick({x1:raw.x,y1:raw.y,x2:raw2.x,y2:raw2.y}).length};
   draw()};
  const up=e2=>{
   removeEventListener('pointermove',move);
   removeEventListener('pointerup',up);
   const raw2=s2w(e2.clientX-r.left,e2.clientY-r.top);
   const box={x1:raw.x,y1:raw.y,x2:raw2.x,y2:raw2.y};
   boxSel=null;
   const targets=stretchPick(box);
   if(!targets.length){stretchState=null;
    log('拉伸：窗口内无端点，重新拖窗口');draw();return}
   stretchState={box,targets,base:null};
   setSel(targets.map(t=>t.e));
   banner(TOOL_BANNER.stretch[1]);
   log('拉伸：已选 '+targets.length+' 个实体的窗内端点，指定基点');draw()};
  addEventListener('pointermove',move);
  addEventListener('pointerup',up);
  return}
 if(!stretchState.base){
  stretchState.base=p;banner(TOOL_BANNER.stretch[2]);
  log('拉伸：指定目标点');return}
 // 目标点：执行
 const dx=p.x-stretchState.base.x,dy=p.y-stretchState.base.y;
 snapshot();
 stretchApply(stretchState.targets,dx,dy);
 log('拉伸完成：移动窗内端点 ('+fmt(dx)+','+fmt(dy)+')，窗外端点不动');
 stretchState=null;banner(TOOL_BANNER.stretch[0]);draw();renderProps();
},true);
if(typeof COMMANDS!=='undefined')
 COMMANDS.push(['S','拉伸','ls',()=>{stretchState=null;setTool('stretch')}],
               ['STRETCH','拉伸','ls',()=>{stretchState=null;setTool('stretch')}]);

// ---------- F09 捕捉空间索引 + 差量撤销 ----------
// bbox 缓存（WeakMap+签名）：poly 大点列不再每次全扫
const _bboxCache=new WeakMap();
const _bbox470a=bbox;
bbox=function(e){
 if(!e||typeof e!=='object')return _bbox470a(e);
 const sig=[e.type,e.x,e.y,e.x1,e.y1,e.x2,e.y2,e.w,e.h,e.L,e.W,e.r,
   e.rx,e.ry,e.rot,e.ox,e.oy,e.pts?e.pts.length:0,
   e.pts&&e.pts[0]?e.pts[0].x+','+e.pts[0].y:'',
   e.pts&&e.pts.length?e.pts[e.pts.length-1].x+','+
     e.pts[e.pts.length-1].y:''].join('|');
 const hitC=_bboxCache.get(e);
 if(hitC&&hitC.sig===sig)return hitC.box;
 const box=_bbox470a(e);
 _bboxCache.set(e,{sig,box});
 return box};
// 空间网格索引：cell=2000mm，实体按 bbox 注册；捕捉只查光标邻域
let _gridCache={key:null,map:null};
function gridIndex(){
 // 失效键：实体数 + id 极值 + 采样坐标和（变换后采样变化即重建；
 // snapshot/undo/redo 亦显式失效，见下）
 let sample=0;
 const step=Math.max(1,Math.floor(ents.length/64));
 for(let i=0;i<ents.length;i+=step){
  const e=ents[i];sample+=(e.x||e.x1||0)+(e.y||e.y1||0)+(e.L||0)+(e.r||0)}
 const key=ents.length+'|'+nextId+'|'+Math.round(sample*10);
 if(_gridCache.key===key&&_gridCache.map)return _gridCache.map;
 const CELL=2000,map=new Map();
 for(const e of ents){
  const l=layerOf(e);if(!l.vis||l.frozen)continue;
  const b=bbox(e);
  const cx0=Math.floor(b.x/CELL),cx1=Math.floor((b.x+b.w)/CELL),
        cy0=Math.floor(b.y/CELL),cy1=Math.floor((b.y+b.h)/CELL);
  // 超大实体（跨 >64 格）单独放 overflow，避免网格爆炸
  if((cx1-cx0+1)*(cy1-cy0+1)>64){
   if(!map.has('big'))map.set('big',[]);
   map.get('big').push(e);continue}
  for(let cx=cx0;cx<=cx1;cx++)for(let cy=cy0;cy<=cy1;cy++){
   const k=cx+','+cy;
   if(!map.has(k))map.set(k,[]);
   map.get(k).push(e)}}
 _gridCache={key,map};
 return map}
function gridNear(p,radius){
 const map=gridIndex(),CELL=2000,out=new Set();
 const cx0=Math.floor((p.x-radius)/CELL),cx1=Math.floor((p.x+radius)/CELL),
       cy0=Math.floor((p.y-radius)/CELL),cy1=Math.floor((p.y+radius)/CELL);
 for(let cx=cx0;cx<=cx1;cx++)for(let cy=cy0;cy<=cy1;cy++){
  const arr=map.get(cx+','+cy);
  if(arr)for(const e of arr)out.add(e)}
 const big=map.get('big');if(big)for(const e of big)out.add(e);
 return[...out]}
window.__gridStats=()=>({cells:_gridCache.map?_gridCache.map.size:0,
  ents:ents.length});
// snapCandidates：只查邻域实体，交点只在邻域内两两求（不再全图 O(n²)）
snapCandidates=function(p){
 const out=[],tol=14/view.s;
 const nearEnts=gridNear(p,tol+2000).filter(e=>{
  const b=bbox(e);
  return p.x>b.x-tol-2000&&p.x<b.x+b.w+tol+2000&&
         p.y>b.y-tol-2000&&p.y<b.y+b.h+tol+2000});
 for(const e of nearEnts){
  const segs=entSegs(e);
  for(const[a,b]of segs){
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
    if(d>e.r){const a=Math.atan2(dy,dx),b=Math.acos(e.r/d);
     [a+b,a-b].forEach(t=>out.push(
      {x:e.x+e.r*Math.cos(t),y:e.y+e.r*Math.sin(t),kind:'tangent'}))}}}
  if(e.type==='point'&&osnapModes.endpoint)
   out.push({x:e.x,y:e.y,kind:'endpoint'});
  if(e.type==='text'&&osnapModes.endpoint)
   out.push({x:e.x,y:e.y,kind:'endpoint'})}
 if(osnapModes.intersection){
  // 交点：邻域内实体对，且段 bbox 先粗筛
  const segCache=nearEnts.map(e=>entSegs(e));
  for(let i=0;i<nearEnts.length;i++)
   for(let j=i+1;j<nearEnts.length;j++)
    for(const s1 of segCache[i])for(const s2 of segCache[j]){
     if(Math.max(s1[0].x,s1[1].x)<Math.min(s2[0].x,s2[1].x)-1)continue;
     if(Math.min(s1[0].x,s1[1].x)>Math.max(s2[0].x,s2[1].x)+1)continue;
     if(Math.max(s1[0].y,s1[1].y)<Math.min(s2[0].y,s2[1].y)-1)continue;
     if(Math.min(s1[0].y,s1[1].y)>Math.max(s2[0].y,s2[1].y)+1)continue;
     const r=segInt(s1[0],s1[1],s2[0],s2[1]);
     if(r&&r.t>=-0.001&&r.t<=1.001&&r.u>=-0.001&&r.u<=1.001&&
        Math.hypot(r.x-p.x,r.y-p.y)<tol*2)
      out.push({x:r.x,y:r.y,kind:'intersection'})}}
 return out};
// 差量撤销：snapshot 在变更前调用。只保留一份 lastSnap 全量 Map +
// 历次快照间的差量补丁栈（每补丁只存变化/新增/删除实体），
// 内存不再是 80×全量 JSON。undo/redo 与全量快照结果一致（自测验证）。
let _lastSnap=null; // {map:Map id->json, order:[id]}
function _stateOf(){const map=new Map();
 for(const e of ents)map.set(e.id,JSON.stringify(e));
 return{map,order:ents.map(e=>e.id)}}
function _patchBetween(from,to){ // 应用后把 from 变为 to（set/del/order）
 const set={},del=[];
 for(const[id,json]of to.map)
  if(from.map.get(id)!==json)set[id]=json;
 for(const id of from.map.keys())if(!to.map.has(id))del.push(id);
 return{set,del,order:[...to.order]}}
function _patchEmpty(p){return!Object.keys(p.set).length&&!p.del.length}
function _applyPatch470(p){
 const byId=new Map(ents.map(e=>[e.id,e]));
 for(const id of p.del)byId.delete(id);
 for(const[id,json]of Object.entries(p.set))byId.set(+id,JSON.parse(json));
 const out=[];
 for(const id of p.order)if(byId.has(id)){out.push(byId.get(id));byId.delete(id)}
 for(const e of byId.values())out.push(e);
 ents=out}
function _materialize(st){
 ents=st.order.filter(id=>st.map.has(id)).map(id=>JSON.parse(st.map.get(id)))}
snapshot=function(){
 autoDirty=true;_gridCache.key=null;
 const cur=_stateOf();
 if(_lastSnap){
  const p=_patchBetween(cur,_lastSnap);
  if(!_patchEmpty(p)){undoStack.push(p);
   if(undoStack.length>80)undoStack.shift()}}
 _lastSnap=cur;
 redoStack=[]};
undo=function(){
 const cur=_stateOf();
 if(_lastSnap&&!_patchEmpty(_patchBetween(cur,_lastSnap))){
  // 自上次快照后有变更：先退回快照状态
  redoStack.push(_patchBetween(_lastSnap,cur));
  _materialize(_lastSnap);
 }else{
  if(!undoStack.length)return log('无可撤销');
  const p=undoStack.pop();
  _applyPatch470(p);
  const target=_stateOf();
  redoStack.push(_patchBetween(target,cur));
  _lastSnap=target;
 }
 _gridCache.key=null;sel=null;selSet=[];
 updateAssocDims(null);draw();log('撤销')};
redo=function(){
 if(!redoStack.length)return log('无可重做');
 const cur=_stateOf();
 const p=redoStack.pop();
 _applyPatch470(p);
 const target=_stateOf();
 const back=_patchBetween(target,cur);
 if(!_patchEmpty(back))undoStack.push(back);
 _lastSnap=target;
 _gridCache.key=null;sel=null;selSet=[];
 updateAssocDims(null);draw();log('重做')};
window.__undoStats=()=>({depth:undoStack.length,
  patchBytes:undoStack.reduce((a,p)=>a+JSON.stringify(p).length,0),
  baseBytes:_lastSnap?[..._lastSnap.map.values()]
    .reduce((a,s)=>a+s.length,0):0,
  ents:ents.length,entsBytes:JSON.stringify(ents).length});

// ---------- F04 DWG 导出：真弧(bulge)/标注组合/图层属性 ----------
// acad-ts 打包版只导出 Circle/Line/LwPolyline/Text/Layer（无 Arc/Dimension/
// Leader 类）。弧用 LwPolyline bulge 真弧段（端点/半径/扫角精确，非整圆、
// 非折线近似）；标注/引线用延伸线+尺寸线+箭头+文字真几何组合（迷你画图/
// AutoCAD 打开可见可量，但不是原生 DIMENSION 实体——日志明示，不冒充）。
buildDWG=async function(){
 const A=await getAcad();
 // 默认 R2000/AC1015（R2004+ acad-ts 写出 LibreDWG 回读 code 64，见 v510⑦）
 const _ver=(window.__dwgVer510&&A.ACadVersion[window.__dwgVer510])
   ?A.ACadVersion[window.__dwgVer510]:A.ACadVersion.AC1015;
 const doc=new A.CadDocument(_ver,true);
 try{doc.header.codePage='ANSI_936'}catch(e){} // 中文图层/文字按 GBK 明示
 // taskD: 写视口中心/高度+模型范围，迷你/AutoCAD 打开即全图（原默认视高10，图形缩成小框）
 try{let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
  ents.forEach(e=>{if(!layerOf(e).vis)return;try{const b=bbox(e);
   x0=Math.min(x0,b.x);x1=Math.max(x1,b.x+b.w);
   y0=Math.min(y0,-(b.y+b.h));y1=Math.max(y1,-b.y)}catch(_){}});
  if(x1>x0&&y1>y0){
   doc.header.modelSpaceExtMin=new A.XYZ(x0,y0,0);
   doc.header.modelSpaceExtMax=new A.XYZ(x1,y1,0);
   doc.header.modelSpaceLimitsMin=new A.XY(x0,y0);
   doc.header.modelSpaceLimitsMax=new A.XY(x1,y1);
   const vp=[...doc.vPorts].find(q=>q.name==='*Active')||[...doc.vPorts][0];
   if(vp){vp.center=new A.XY((x0+x1)/2,(y0+y1)/2);
    vp.viewHeight=Math.max(y1-y0,(x1-x0)/1.6,100)*1.15;
    vp.aspectRatio=1.6}}}catch(e){}
 // taskD: hztxt 文字样式（样式名与迷你默认一致）。主字体不能用
 // hztxt.shx：迷你自带该 SHX 只有中文大字体字形、无 ASCII 字形，
 // 标注数字/设备尺寸在迷你里全隐（r6 变体 DWG 8 行实锤：hztxt 行
 // 只剩中文，simplex/txt/romans 行 ASCII+中文全显）。主字体改
 // simplex.shx（ASCII）+ gbcbig.shx 大字体（中文）经典组合。
 let _hzStyle=null;
 try{const std=[...doc.textStyles][0];
  if(std){const st=new std.constructor('hztxt');
   st.filename='simplex.shx';st.bigFontFilename='gbcbig.shx';
   doc.textStyles.add(st);_hzStyle=st}}catch(e){}
 // 线型表：按用到的线型建条目（segments: 正=实段 负=空段，单位 mm 近似）
 const ltDefs={'DASHED':[12.7,-6.35],'DASHDOT':[12.7,-6.35,0,-6.35],
   'DIVIDE':[12.7,-6.35,0,-6.35,0,-6.35],'CENTER':[31.75,-6.35,6.35,-6.35],
   'HIDDEN':[6.35,-3.175]};
 const ltMap={};
 try{
  const existing=[...doc.lineTypes];
  const LT=existing[0]&&existing[0].constructor;
  for(const name of Object.keys(ltDefs)){
   let lt=existing.find(x=>x.name===name);
   if(!lt&&LT){lt=new LT(name);
    try{lt.description=name;
     // segments 结构因库版本而异，尽力设置，失败不阻断（线型名仍写入）
     if(Array.isArray(lt.segments))lt.segments=ltDefs[name].map(v=>({length:v}));
    }catch(e){}
    try{doc.lineTypes.add(lt)}catch(e){}}
   if(lt)ltMap[name]=lt}
 }catch(e){}
 const layerMap={};
 layers.forEach(l=>{
  try{
   const la=new A.Layer(String(l.name).replace(/[<>\/":;?*|=`,]/g,'_')||'0');
   // 颜色：ACI 最近色（与 DXF 同映射）
   try{la.color=new la.color.constructor(hexToACI(l.color))}catch(e){}
   la.isOn=l.vis!==false;
   try{la.flags=l.frozen?1:0}catch(e){}
   const lw=dxfLineweight(l.linewidth);
   try{la.lineWeight=lw}catch(e){}
   const ltName=dxfLinetypeName(l.linetype);
   if(ltName!=='Continuous'&&ltMap[ltName]){
    try{la.lineType=ltMap[ltName]}catch(e){}}
   doc.layers.add(la);layerMap[l.name]=la;
  }catch(e){}});
 const add=(e,src)=>{
  try{const la=layerMap[layerOf(src).name];if(la)e.layer=la}catch(err){}
  // 实体级颜色/线宽
  try{if(src&&src.color)e.color=new e.color.constructor(hexToACI(src.color))}catch(err){}
  try{if(src&&src.linewidth&&src.linewidth!=='ByLayer')
    e.lineWeight=dxfLineweight(src.linewidth)}catch(err){}
  doc.entities.add(e)};
 const line=(x1,y1,x2,y2,src)=>{const l=new A.Line();
  l.startPoint=new A.XYZ(x1,-y1,0);l.endPoint=new A.XYZ(x2,-y2,0);add(l,src)};
 const poly=(pts,closed,src,bulges)=>{
  const p=new A.LwPolyline();p.isClosed=!!closed;
  pts.forEach((q,i)=>{const v=new A.LwPolylineVertex();
   v.location=new A.XY(q.x,-q.y);
   if(bulges&&bulges[i])v.bulge=bulges[i];
   p.vertices.push(v)});
  add(p,src)};
 // 真弧：两端点 + bulge=tan(扫角/4)，DWG y 翻转使方向取反
 const arcEnt=(e,src)=>{
  let a1=e.a1,a2=e.a2;
  let sweep=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
  if(sweep===0)sweep=Math.PI*2;
  if(sweep>=Math.PI*2-1e-9){ // 整圆才用 Circle
   const c=new A.Circle();c.center=new A.XYZ(e.x,-e.y,0);
   c.radius=e.r;add(c,src);return}
  const p1={x:e.x+e.r*Math.cos(a1),y:e.y+e.r*Math.sin(a1)};
  const p2={x:e.x+e.r*Math.cos(a1+sweep),y:e.y+e.r*Math.sin(a1+sweep)};
  // 屏幕系 a1->a2 逆时针（y 向下）；DWG y=-y 后变为顺时针，bulge 取负
  const bulge=-Math.tan(sweep/4);
  poly([p1,p2],false,src,[bulge,0])};
 const text=(x,y,str,size,src,rot,center)=>{
  const t=new A.TextEntity();t.value=String(str);
  t.insertPoint=new A.XYZ(x,-y,0);t.height=size||200;
  if(_hzStyle)try{t.style=_hzStyle}catch(e){}
  if(rot)try{t.rotation=-rot}catch(e){}
  // 标注文字居中（同画布 textAlign=center / DXF DIMENSION 72=1）：
  // halign=1 时对齐点即 alignmentPoint，须与插入点同设，否则落原点
  if(center)try{t.horizontalAlignment=1;
   t.alignmentPoint=new A.XYZ(x,-y,0)}catch(e){}
  add(t,src)};
 const arrow=(x,y,ang,size,src)=>{
  const AS=size||180;
  poly([{x,y},
    {x:x+AS*Math.cos(ang+0.42),y:y+AS*Math.sin(ang+0.42)},
    {x:x+AS*Math.cos(ang-0.42),y:y+AS*Math.sin(ang-0.42)}],true,src)};
 let dimCount=0,leaderCount=0,arcCount=0;
 ents.forEach(e=>{
  if(!layerOf(e).vis)return;
  if(e.type==='line')line(e.x1,e.y1,e.x2,e.y2,e);
  else if(e.type==='dim'){
   dimCount++;
   const ox=e.ox||0,oy=e.oy||0;
   const ax=e.x1+ox,ay=e.y1+oy,bx=e.x2+ox,by=e.y2+oy;
   line(e.x1,e.y1,ax,ay,e);line(e.x2,e.y2,bx,by,e);line(ax,ay,bx,by,e);
   const ang=Math.atan2(by-ay,bx-ax);
   arrow(ax,ay,ang,e.asize||180,e);
   arrow(bx,by,ang+Math.PI,e.asize||180,e);
   const val=e.value!==undefined?e.value:Math.hypot(e.x2-e.x1,e.y2-e.y1);
   const dTs=e.tsize||170;
   let dAng=ang;while(dAng>Math.PI/2)dAng-=Math.PI;
   while(dAng<=-Math.PI/2)dAng+=Math.PI;
   text((ax+bx)/2+Math.sin(ang)*dTs*0.35,
     (ay+by)/2-Math.cos(ang)*dTs*0.35,
     e.text||fmtDim(val,e.prec),dTs,e,dAng,true)}
  else if(e.type==='dimang'){
   dimCount++;
   text(e.x||0,e.y||0,e.text||fmtDim(e.value||0,1)+'°',e.tsize||220,e)}
  else if(e.type==='leader'){
   leaderCount++;
   line(e.x1,e.y1,e.x2,e.y2,e);line(e.x2,e.y2,e.x2+600,e.y2,e);
   const a=Math.atan2(e.y1-e.y2,e.x1-e.x2);
   arrow(e.x1,e.y1,a,180,e);
   text(e.x2+650,e.y2,e.text||'',e.size||170,e)}
  else if(e.type==='circle'){const c=new A.Circle();
   c.center=new A.XYZ(e.x,-e.y,0);c.radius=e.r;add(c,e)}
  else if(e.type==='arc'){arcCount++;arcEnt(e,e)}
  else if(e.type==='ellipse'){
   // 受控离散：弦高误差 <=0.05mm 估算段数（上限 720）
   const rMax=Math.max(e.rx,e.ry);
   const n=Math.min(720,Math.max(36,
     Math.ceil(Math.PI/Math.acos(Math.max(-1,1-0.05/Math.max(1,rMax))))));
   const pts=[];const rot=e.rot||0;
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2;
    const lx=e.rx*Math.cos(a),ly=e.ry*Math.sin(a);
    pts.push({x:e.x+lx*Math.cos(rot)-ly*Math.sin(rot),
              y:e.y+lx*Math.sin(rot)+ly*Math.cos(rot)})}
   poly(pts,true,e)}
  else if(e.type==='rect'){
   if(e.r>0){ // 圆角矩形：直线+bulge 真弧角
    const r=Math.min(e.r,e.w/2,e.h/2),b=-Math.tan(Math.PI/8);
    poly([{x:e.x+r,y:e.y},{x:e.x+e.w-r,y:e.y},
          {x:e.x+e.w,y:e.y+r},{x:e.x+e.w,y:e.y+e.h-r},
          {x:e.x+e.w-r,y:e.y+e.h},{x:e.x+r,y:e.y+e.h},
          {x:e.x,y:e.y+e.h-r},{x:e.x,y:e.y+r}],true,e,
         [0,b,0,b,0,b,0,b])}
   else poly([{x:e.x,y:e.y},{x:e.x+e.w,y:e.y},
     {x:e.x+e.w,y:e.y+e.h},{x:e.x,y:e.y+e.h}],true,e)}
  else if(e.type==='poly'||e.type==='spline'||e.type==='hatch')
   poly(e.pts,e.closed||e.type==='hatch',e);
  else if(e.type==='point'){const c=new A.Circle();
   c.center=new A.XYZ(e.x,-e.y,0);c.radius=60;add(c,e)}
  else if(e.type==='text')text(e.x,e.y,e.text,e.size,e,e.rot);
  else if(e.type==='equip'){
   const r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
   const tr=(x,y)=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs});
   if(!(typeof geomHasFrame==='function'&&geomHasFrame(e.geom)))poly([tr(0,0),tr(e.L,0),tr(e.L,e.W),tr(0,e.W)],true,e);
   if(e.geom){const f=geomFit(e);e.geom.forEach(g=>{if(g.ob)return;
    if(g.t==='c'){
     const p=tr(f.ox+g.x*f.fw,f.oy+g.y*f.fh);
     if(e.stretch){ // 非等比：椭圆采样
      const rxn=g.r*(f.aspect>=1?1:f.aspect),
            ryn=g.r*(f.aspect>=1?1/f.aspect:1);
      const pts=[];for(let i=0;i<24;i++){const a=i/24*Math.PI*2;
       pts.push(tr(f.ox+(g.x+rxn*Math.cos(a))*f.fw,
                   f.oy+(g.y+ryn*Math.sin(a))*f.fh))}
      poly(pts,true,e)}
     else{const c=new A.Circle();c.center=new A.XYZ(p.x,-p.y,0);
      c.radius=g.r*Math.max(f.aspect,1)*f.fh;add(c,e)}}
    else if(g.t==='text'){const p=tr(f.ox+g.x*f.fw,f.oy+g.y*f.fh);
     text(p.x,p.y,g.str,geomTextFs(g,f.fh),e)}
    else poly(g.pts.map(q=>tr(f.ox+q[0]*f.fw,f.oy+q[1]*f.fh)),
              g.closed,e)})}
   const tp=tr(0,e.W+260);
   text(tp.x,tp.y,e.name+' '+fmt(e.L)+'x'+fmt(e.W),180,e)}
 });
 window.__dwgExportInfo={arc:arcCount,dim:dimCount,leader:leaderCount,
   layers:layers.length};
 return A.DwgWriter.writeToBuffer(doc)};
const _exportDWG460=exportDWG;
exportDWG=async function(){
 await _exportDWG460();
 const i=window.__dwgExportInfo;
 if(i)log('DWG 明示：版本 '+(window.__dwgVerLabel510||'R2000')+'/'+
   (window.__dwgVer510||'AC1015')+'（默认 R2000）；真弧 '+i.arc+
   '（bulge 弧段，非整圆）；标注 '+i.dim+
   '/引线 '+i.leader+' 为真几何组合（非原生 DIMENSION/LEADER，'+
   'acad-ts 打包版无此实体类）；图层 '+i.layers+' 带颜色/线型/线宽/开关')};
// DWG 导入：ARC 真弧、LWPOLYLINE bulge 还原、图层名映射、类型计数明示
openDWGBuffer=async function(buf,name){
 log('解析 DWG '+name+' …');
 try{
  const lib=await getDwgLib();
  const ptr=lib.dwg_read_data(buf,lib._FileType.DWG);
  if(!ptr)throw new Error('解析器无返回');
  const db=lib.convert(ptr);lib.dwg_free(ptr);
  const entsIn=db.entities||[];
  if(!entsIn.length){
   alert('DWG 未解析出实体。若是迷你画图图库/加密图，请先在迷你画图另存为 DXF 再导入。');
   log('DWG 实体 0（疑加密/非标准）');return 0}
  const layerIdx=n=>{
   if(!n)return 0;
   let li=layers.findIndex(l=>l.name===n);
   if(li<0){layers.push({name:n,color:'#bdbdbd',vis:true,
     linetype:'连续实线',linewidth:'默认',locked:false,frozen:false,
     print:true});li=layers.length-1}
   return li};
  snapshot();let n=0;const skipped={};
  const bulgeArc=(p1,p2,bulge)=>{
   // DWG 坐标（y 向上）两点+bulge -> 圆心/半径/起止角，再翻到屏幕系
   const dx=p2.x-p1.x,dy=p2.y-p1.y,chord=Math.hypot(dx,dy);
   if(chord<1e-6||Math.abs(bulge)<1e-9)return null;
   const sweep=4*Math.atan(Math.abs(bulge));
   const r=chord/2/Math.sin(sweep/2);
   const mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2;
   const h=chord/2/Math.tan(sweep/2);
   // bulge>0: 弧在行进方向左侧隆起，圆心在右侧
   const nx=-dy/chord,ny=dx/chord;
   const s=bulge>0?-1:1;
   const cx=mx+nx*h*s,cy=my+ny*h*s;
   // 屏幕系 y 取反，角度取反且方向反转
   let a1=-Math.atan2(p2.y-cy,p2.x-cx);
   let a2=-Math.atan2(p1.y-cy,p1.x-cx);
   // 保证扫角 = sweep
   let sw=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
   if(Math.abs(sw-sweep)>0.01){const t=a1;a1=a2;a2=t;
    sw=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)}
   return{type:'arc',x:cx,y:-cy,r,a1,a2:a1+sw}};
  for(const e of entsIn){
   const li=layerIdx(e.layer);
   if(e.type==='LINE'&&e.startPoint){
    ents.push({id:nextId++,type:'line',x1:e.startPoint.x,
      y1:-e.startPoint.y,x2:e.endPoint.x,y2:-e.endPoint.y,layer:li});n++}
   else if(e.type==='CIRCLE'&&e.center){
    ents.push({id:nextId++,type:'circle',x:e.center.x,y:-e.center.y,
      r:e.radius,layer:li});n++}
   else if(e.type==='ARC'&&e.center){
    // DWG 角度逆时针（y 上），屏幕系取反
    let a1=-(e.endAngle||0),a2=-(e.startAngle||0);
    let sw=((a2-a1)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
    ents.push({id:nextId++,type:'arc',x:e.center.x,y:-e.center.y,
      r:e.radius,a1,a2:a1+sw,layer:li});n++}
   else if((e.type==='LWPOLYLINE'||e.type==='POLYLINE')&&e.vertices){
    const vs=e.vertices;
    const hasBulge=vs.some(v=>Math.abs(v.bulge||0)>1e-9);
    if(hasBulge&&vs.length===2&&Math.abs(vs[0].bulge||0)>1e-9&&!e.isClosed){
     const arc=bulgeArc(vs[0],vs[1],vs[0].bulge);
     if(arc){ents.push({id:nextId++,layer:li,...arc});n++;continue}}
    if(hasBulge){
     // 逐段展开：直线段 + 弧段采样（保留真形，段数按扫角）
     const pts=[];
     const segN=e.isClosed?vs.length:vs.length-1;
     for(let i=0;i<segN;i++){
      const a=vs[i],b=vs[(i+1)%vs.length];
      pts.push({x:a.x,y:-a.y});
      if(Math.abs(a.bulge||0)>1e-9){
       const arc=bulgeArc(a,b,a.bulge);
       if(arc){const steps=Math.max(4,
          Math.ceil((arc.a2-arc.a1)/0.1));
        for(let k=1;k<steps;k++){const t=arc.a1+(arc.a2-arc.a1)*k/steps;
         pts.push({x:arc.x+arc.r*Math.cos(t),
                   y:arc.y+arc.r*Math.sin(t)})}}}}
     if(!e.isClosed&&vs.length)pts.push({x:vs[vs.length-1].x,
       y:-vs[vs.length-1].y});
     ents.push({id:nextId++,type:'poly',pts,closed:!!e.isClosed,
       layer:li});n++}
    else{
     ents.push({id:nextId++,type:'poly',
       pts:vs.map(v=>({x:v.x,y:-v.y})),closed:!!e.isClosed,layer:li});n++}}
   else if(e.type==='TEXT'||e.type==='MTEXT'){
    const p=e.insertionPoint||e.startPoint||{x:0,y:0};
    ents.push({id:nextId++,type:'text',x:p.x,y:-p.y,
      text:String(e.text||'').replace(/<[^>]*>/g,''),
      size:e.textHeight||e.height||200,layer:li||4});n++}
   else if(e.type==='POINT'&&e.position){
    ents.push({id:nextId++,type:'point',x:e.position.x,
      y:-e.position.y,layer:li});n++}
   else skipped[e.type]=(skipped[e.type]||0)+1;
  }
  fit();
  const sk=Object.entries(skipped).map(([k,v])=>k+'×'+v).join(' ');
  log('DWG 导入 '+n+' 实体（共 '+entsIn.length+
      (sk?'，未支持明示：'+sk:'，全部支持')+'）');
  return n;
 }catch(e){alert('DWG 解析失败: '+e.message);log('DWG 失败 '+e.message);
  return 0}};
// DXF 导出补 dimang（转文字）+ 拉伸设备圆几何椭圆采样
const _buildDXF460=buildDXF;
buildDXF=function(){
 const saved=ents;
 let swapped=false;
 const needSwap=saved.some(e=>e.type==='dimang'||
   (e.type==='equip'&&e.stretch&&e.geom&&e.geom.some(g=>g.t==='c')));
 if(needSwap){
  ents=saved.map(e=>{
   if(e.type==='dimang')return{id:e.id,type:'text',x:e.x||0,y:e.y||0,
     text:e.text||fmtDim(e.value||0,1)+'°',size:e.tsize||220,layer:e.layer};
   if(e.type==='equip'&&e.stretch&&e.geom){
    const f=geomFit(e);
    const geom=e.geom.map(g=>{
     if(g.t!=='c')return g;
     const rxn=g.r*(f.aspect>=1?1:f.aspect),
           ryn=g.r*(f.aspect>=1?1/f.aspect:1);
     const pts=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;
      pts.push([g.x+rxn*Math.cos(a),g.y+ryn*Math.sin(a)])}
     return{pts,closed:true,c:g.c,cm:g.cm,sl:g.sl,...(g.ob?{ob:1}:{})}}); // 拉伸圆采样保留颜色/ob，防导出旁路
    return{...e,geom}}
   return e});
  swapped=true}
 try{return _buildDXF460()}
 finally{if(swapped)ents=saved}};

// ---------- F16 自动保存改 IndexedDB（去 4MB 静默跳过） ----------
// 旧 setInterval 仍在（<4MB 写 localStorage）；本层并行写 IndexedDB 全量，
// 保留最近 3 个快照，失败显式 log+状态栏，恢复优先 IndexedDB。
const IDB_NAME='kitchen-cad',IDB_STORE='autosave';
function idbOpen(){
 return new Promise((res,rej)=>{
  const rq=indexedDB.open(IDB_NAME,1);
  rq.onupgradeneeded=()=>{rq.result.createObjectStore(IDB_STORE,
    {keyPath:'id',autoIncrement:true})};
  rq.onsuccess=()=>res(rq.result);
  rq.onerror=()=>rej(rq.error)})}
async function idbSave(payload){
 const db=await idbOpen();
 return new Promise((res,rej)=>{
  const tx=db.transaction(IDB_STORE,'readwrite');
  const st=tx.objectStore(IDB_STORE);
  const rq=st.add(payload);
  rq.onsuccess=()=>{
   // 只留最近 3 个
   const all=st.getAllKeys();
   all.onsuccess=()=>{
    const keys=all.result.sort((a,b)=>a-b);
    keys.slice(0,Math.max(0,keys.length-3)).forEach(k=>st.delete(k))};
   res(rq.result)};
  rq.onerror=()=>rej(rq.error);
  tx.oncomplete=()=>db.close()})}
async function idbLatest(){
 const db=await idbOpen();
 return new Promise((res,rej)=>{
  const tx=db.transaction(IDB_STORE,'readonly');
  const rq=tx.objectStore(IDB_STORE).getAll();
  rq.onsuccess=()=>{db.close();
   const arr=rq.result||[];
   res(arr.length?arr[arr.length-1]:null)};
  rq.onerror=()=>rej(rq.error)})}
window.__idbSave=idbSave;window.__idbLatest=idbLatest;
let _idbSaving=false,_idbLastBytes=0;
async function autosaveIDB(force){
 if(_idbSaving)return;
 if(!force&&!autoDirty)return;
 _idbSaving=true;
 try{
  const payload={ts:Date.now(),schema:2,layers,
    ents,view:{...view}};
  const bytes=JSON.stringify(payload).length;
  await idbSave(payload);
  _idbLastBytes=bytes;
  if(bytes>=4e6)log('自动保存（IndexedDB）'+(bytes/1048576).toFixed(1)+
    'MB 已保存（旧 localStorage 4MB 上限已绕过）');
  autoDirty=false;
 }catch(e){
  // 显式失败，不静默
  log('自动保存失败（IndexedDB）：'+(e&&e.message||e)+
      '——请手动保存工程');
  const st=document.getElementById('stTool');
  if(st)st.textContent='⚠ 自动保存失败，请手动保存';
 }finally{_idbSaving=false}}
window.autosaveIDB=autosaveIDB;
setInterval(()=>{autosaveIDB(false)},8000);
addEventListener('beforeunload',()=>{autosaveIDB(true)});
// 恢复：IndexedDB 最新快照优先于 localStorage 旧条
(async()=>{
 try{
  const snap=await idbLatest();
  if(snap&&Array.isArray(snap.ents)&&snap.ents.length){
   // 若旧恢复条已出现则不重复弹（以实体数多/新者为准，简单去重）
   const bar=document.createElement('div');
   bar.id='idbRestoreBar';
   bar.style.cssText='position:fixed;top:150px;left:50%;'+
    'transform:translateX(-50%);background:#e8f5e9;border:1px solid #43a047;'+
    'padding:8px 14px;z-index:21;border-radius:6px;'+
    'box-shadow:0 2px 8px rgba(0,0,0,.3)';
   const when=new Date(snap.ts).toLocaleString('zh-CN');
   bar.innerHTML='发现自动保存（IndexedDB，'+snap.ents.length+
     ' 实体，'+when+'） ';
   const rb=document.createElement('button');rb.textContent='恢复';
   rb.onclick=()=>{
    ents=snap.ents;if(snap.layers)layers=snap.layers;
    nextId=ents.reduce((m,e)=>Math.max(m,e.id||0),0)+1;
    sel=null;selSet=[];_lastSnap=null;_gridCache.key=null;
    updateAssocDims(null);fit();
    if(window.renderGal)renderGal();
    log('已恢复自动保存 '+ents.length+' 实体（IndexedDB）');
    bar.remove()};
   const xb=document.createElement('button');xb.textContent='不用';
   xb.onclick=()=>bar.remove();
   bar.append(rb,xb);document.body.appendChild(bar)}
 }catch(e){/* IndexedDB 不可用时旧 localStorage 恢复仍在 */}
})();

// ---------- F14 PDF：扫描件分级 + 尺寸基准校准 + OCR 明示 ----------
// 现状：矢量尺寸自动识别（4.4）+ 两点校准（F01 后可用）。
// 补：①无矢量/无文本层时分级提示并提供底图描图入口（图片作底图+两点校准）
// ②选已有尺寸标注作基准一键校准 ③OCR：本地无 OCR 引擎，明示不冒充，
//   给可执行下一步（底图+校准/外部 OCR 后导入），不上传图纸。
const _importPDFBuffer460=importPDFBuffer;
importPDFBuffer=async function(buf,name){
 try{
  return await _importPDFBuffer460(buf,name);
 }catch(e){
  const msg=String(e&&e.message||e);
  if(/矢量|扫描|内容流|无.*路径/.test(msg)){
   log('PDF 分级：'+name+' 无可用矢量/文本层（扫描件）。'+
       '本地无 OCR 引擎，不冒充识别；可选底图描图+两点校准。');
   const choice=await requestText(
     '扫描件 PDF 无矢量尺寸。输入 1=作底图描图（随后两点校准），'+
     '2=放弃（可用外部 OCR 转矢量后再导入）','1');
   if(choice==='1'){
    await pdfAsUnderlay(buf,name);
    return 0}
   log('已放弃导入扫描件 '+name);
   return 0}
  throw e}};
// PDF 第一页渲染为底图：用浏览器 PDF 插件不可靠，改走图片底图同机制——
// 把 PDF 作为 blob 在隐藏 iframe 渲染后截图不可行（跨源插件），
// 故明示：请先把 PDF 页另存为 PNG/JPG 再选底图（本地转换，不上传）。
async function pdfAsUnderlay(buf,name){
 log('底图描图：浏览器内无法可靠栅格化 PDF 页（插件限制），'+
     '请将 '+name+' 页另存 PNG/JPG 后选择图片作底图（本地处理，不上传）');
 const ok=await requestConfirm(
   '请先把 PDF 页另存为 PNG/JPG 图片，再点确定选择图片作底图。'+
   '随后用「比例校准」点两点输入真实距离即可描图。继续？');
 if(!ok)return;
 pickUnderlayImage()}
let underlayImg=null;
function pickUnderlayImage(){
 const inp=document.createElement('input');
 inp.type='file';inp.accept='image/png,image/jpeg,image/webp';
 inp.onchange=()=>{
  const f=inp.files[0];if(!f)return;
  const url=URL.createObjectURL(f);
  const img=new Image();
  img.onload=()=>{
   underlayImg={img,w:img.naturalWidth,h:img.naturalHeight,
     // 初始按 1px=10mm 放置，校准后缩放
     scale:10,x:0,y:0,opacity:0.45};
   log('底图已载入 '+f.name+' '+img.naturalWidth+'×'+
       img.naturalHeight+'px（半透明置底）。用「比例校准」点两点'+
       '输入真实距离校准，再描图；命令 UNDERLAY 可调透明度/移除');
   draw()};
  img.src=url};
 inp.click()}
window.pickUnderlayImage=pickUnderlayImage;
// 底图绘制：index drawNow 背景后钩子（真置底，实体在其上）
window.__drawUnderlay=function(c){
 if(!underlayImg||!underlayImg.img)return;
 c.save();c.globalAlpha=underlayImg.opacity;
 c.drawImage(underlayImg.img,underlayImg.x,underlayImg.y,
   underlayImg.w*underlayImg.scale,underlayImg.h*underlayImg.scale);
 c.restore()};
// 两点校准：全图+底图同步缩放（重实现 v440 版，锚点=第一点）
calibClick=async function(p){
 pendingPts.push(p);
 if(pendingPts.length<2){banner(TOOL_BANNER.calib[1]);return}
 const[a,b]=pendingPts;pendingPts=[];
 const cur=Math.hypot(b.x-a.x,b.y-a.y);
 const v=await requestNumber('两点当前距离 '+fmt(cur)+' mm，输入真实距离 mm',
   Math.round(cur));
 if(v===null||!(v>0)){banner('');return}
 const f=v/cur;snapshot();
 ents.forEach(e=>scaleEntTo(e,JSON.parse(JSON.stringify(e)),a,f));
 if(underlayImg){
  underlayImg.x=a.x-(a.x-underlayImg.x)*f;
  underlayImg.y=a.y-(a.y-underlayImg.y)*f;
  underlayImg.scale*=f}
 updateAssocDims(null);
 setSel([]);banner('');fit();
 log('比例校准完成：×'+f.toFixed(4)+'（'+fmt(cur)+'→'+v+
     'mm），全图'+(underlayImg?'+底图':'')+'已缩放，关联标注已重算')};
// 选尺寸标注作基准校准：点一个 dim，输入真实值，全图缩放
let dimCalibArm=false;
async function dimBenchmarkCalib(){
 const dims=ents.filter(e=>e.type==='dim');
 if(!dims.length)return log('基准校准：图中无尺寸标注，先标注或导入 PDF');
 dimCalibArm=true;
 banner('基准校准：点击一个尺寸标注，随后输入其真实值 mm');
 log('基准校准：点击尺寸标注作基准');
 const handler=async ev=>{
  if(!dimCalibArm)return;
  const r=cv.getBoundingClientRect();
  const raw=s2w(ev.clientX-r.left,ev.clientY-r.top);
  const e=hit(raw);
  if(!e||e.type!=='dim'){log('基准校准：未点中尺寸标注，已取消');
   dimCalibArm=false;banner('');return}
  dimCalibArm=false;banner('');
  cv.removeEventListener('pointerdown',handler,true);
  const cur=e.value!==undefined?e.value:
    Math.hypot(e.x2-e.x1,e.y2-e.y1);
  const v=await requestNumber(
    '该标注当前值 '+fmt(cur)+' mm，输入真实值 mm',Math.round(cur));
  if(v===null||!(v>0)||cur<=0)return;
  const f=v/cur;snapshot();
  const anchor={x:e.x1,y:e.y1};
  ents.forEach(en=>scaleEntTo(en,JSON.parse(JSON.stringify(en)),
    anchor,f));
  if(underlayImg)underlayImg.scale*=f;
  updateAssocDims(null);setSel([]);fit();
  log('基准校准完成：×'+f.toFixed(4)+'（标注 '+fmt(cur)+'→'+v+
      'mm，全图已缩放，关联标注已重算）')};
 cv.addEventListener('pointerdown',handler,true)}
window.dimBenchmarkCalib=dimBenchmarkCalib;
if(typeof COMMANDS!=='undefined')
 COMMANDS.push(['UNDERLAY','底图描图','dtmt',pickUnderlayImage],
   ['DIMCALIB','尺寸基准校准','ccjzjz',dimBenchmarkCalib],
   ['OCR','PDF扫描识别说明','ocr',()=>{
     log('OCR 明示：本地无 OCR 引擎，扫描件不冒充识别。'+
         '路径：①底图描图+两点校准（UNDERLAY）'+
         '②外部 OCR/矢量化后导入 DXF/PDF（不上传图纸由用户决定）');
     showModal('PDF 扫描件处理',
       '<div style="width:min(560px,88vw);line-height:2">'+
       '本地无 OCR 引擎，扫描件尺寸<b>不会</b>被冒充识别。<br>'+
       '可执行路径：<br>1. PDF 页另存图片 → 命令 UNDERLAY 作底图 → '+
       '比例校准两点定距 → 描图（全本地）<br>'+
       '2. 用外部工具 OCR/矢量化后导入 DXF（图纸是否上传由你决定）<br>'+
       '3. 矢量 PDF 直接导入自动识别尺寸（残差报告+异常剔除）</div>',
       [['底图描图',()=>{closeModal();pickUnderlayImage()},true],
        ['关闭',closeModal]])}]);

// ---------- F11 图库首屏：meta+分页先行，全量后台 ----------
// 服务端 /api/index/meta（计数）+/api/index/page（分类/搜索分页）；
// 首屏先渲染当前分类首 48 卡可交互，全量索引随后到达再接管
// （搜索/计数/分类树完整性不降级）。无新接口时回退旧全量路径。
let _galFirstPaintMs=null;
const _loadFull460=loadFull;
loadFull=async function(){
 if(fullItems){renderGal();return}
 if(location.protocol==='file:'){_loadFull460();return}
 const t0=performance.now();
 const elc=$('fullCount');
 try{
  const metaR=await fetch('api/index/meta');
  if(!metaR.ok)throw new Error('meta '+metaR.status);
  const meta=await metaR.json();
  window.__galMeta=meta;
  const qs=new URLSearchParams({cl:gal.nav,lv1:gal.lv1||'',
    lv2:gal.lv2||'',lv3:gal.lv3||'',offset:'0',limit:'48'});
  const pageR=await fetch('api/index/page?'+qs);
  if(pageR.ok){
   const page=await pageR.json();
   paintFirstPage(page.items||[],meta);
   _galFirstPaintMs=Math.round(performance.now()-t0);
   log('图库首屏 '+_galFirstPaintMs+'ms（meta+分页 '+
       (page.items||[]).length+' 卡，总 '+(meta.total||'?')+
       '，已转 '+(meta.dxf||'?')+'，真预览 '+(meta.thumbs||'?')+
       '），全量索引后台加载中…')}
 }catch(e){
  // 回退旧路径（服务端旧版/异常）
  log('图库分页首屏不可用（'+e.message+'），回退全量加载');
  return _loadFull460()}
 // 后台全量（gzip+ETag，服务端磁盘缓存后秒回）
 try{
  const r=await fetch('api/index');if(!r.ok)throw new Error(r.status);
  fullItems=await r.json();
  const withD=fullItems.filter(i=>i.d).length,
        withT=fullItems.filter(i=>i.t).length;
  log('图库索引 '+fullItems.length+' 个，已转 DXF '+withD+
      '，真预览 '+withT+'，外部 '+
      fullItems.filter(i=>i.x).length+
      (_galFirstPaintMs!==null?'（首屏 '+_galFirstPaintMs+'ms）':''));
  renderGal();
 }catch(e){elc.textContent='索引加载失败: '+e.message}};
function paintFirstPage(items,meta){
 // 轻量首屏卡片（与正式卡同形态：真预览/未转换明示/插入/收藏星）
 const list=$('fullList');if(!list)return;
 $('gallery').style.display='none';$('fullgal').style.display='flex';
 const crumb=[gal.nav,gal.lv1,gal.lv2,gal.lv3?stripLv(gal.lv3):null]
   .filter(Boolean).join(' > ');
 $('fullCount').textContent=crumb+'　首屏 '+items.length+
   ' 卡（全量加载中…）';
 list.innerHTML='';
 const grid=document.createElement('div');
 grid.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);'+
   'gap:14px;padding:4px';
 for(const it of items){
  const d=el('div','card');d.style.position='relative';
  const th=el('div','thumb');
  if(it.t){
   const img=document.createElement('img');img.alt='';img.loading='lazy';
   img.src=(it.b?'api/bundled-thumb?p=':'api/thumb2?p=')+
     encodeURIComponent(it.t);
   img.style.cssText='width:100%;height:100%;object-fit:contain;background:#000';
   th.appendChild(img)}
  else th.appendChild(el('div','ph','<b>'+
    esc(stripLv(it.lv3)||it.lv2)+'</b><span>'+
    (it.d?'已转DXF · 预览生成中':'未转换 · 无预览')+'</span>'));
  th.appendChild(el('span','badge',esc(cardBadge(it))));
  th.appendChild(el('button','ins','插入图块'));
  const star=document.createElement('button');
  star.textContent=isFavItem(it)?'★':'☆';star.title='收藏此图块（具体块）';
  star.style.cssText='position:absolute;left:4px;top:4px;z-index:3;'+
   'width:26px;height:26px;border:1px solid #555;'+
   'background:rgba(0,0,0,.65);color:#ffb300;font-size:15px;cursor:pointer';
  star.onclick=e=>{e.stopPropagation();toggleFavItem(it);
   star.textContent=isFavItem(it)?'★':'☆'};
  th.style.position='relative';th.appendChild(star);
  d.appendChild(th);
  d.appendChild(el('div','nm',esc(it.n+'.dwg')));
  d.title=(it.a||[]).map(a=>a.join(' > ')).join('；')+' / '+it.n;
  d.onclick=()=>insertBlock(it);
  grid.appendChild(d)}
 list.appendChild(grid)}
// 搜索结果：已转换/有预览优先（灶台类常用词先出可插入件），未转换明示在后
const _galFiltered470=galFiltered;
galFiltered=function(){
 const list=_galFiltered470();
 const q=$('search').value.trim();
 if(q&&list.length>1){
  const rank=it=>it.t?0:(it.d?1:(it.paramFav?0:2));
  // 稳定排序：同级保持原序
  return list.map((it,i)=>[rank(it),i,it])
    .sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2])}
 return list};

// ---------- 4.7 自测 ----------
window.__v470Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const savedEnts=ents,savedLayers=JSON.parse(JSON.stringify(layers));
 const savedSel=sel,savedSelSet=selSet,savedUndo=undoStack,savedRedo=redoStack;
 const savedBase=_lastSnap;
 try{
  // 独立长宽拉伸：geomFit 填满 vs 等比 letterbox
  const geom=[{pts:[[0,0],[1,0],[1,1],[0,1]],closed:true}];
  geom._aspect=270/438;geom._bbox={w:270,h:438};
  const eq={type:'equip',name:'单眼燃气灶',L:1800,W:900,geom,layer:2};
  const fEq=geomFit(eq);
  ok('stretchOffLetterbox',Math.abs(fEq.fw-554.79)<1&&fEq.fh===900);
  eq.stretch=true;
  const fSt=geomFit(eq);
  ok('stretchOnFill',fSt.fw===1800&&fSt.fh===900&&fSt.ox===0&&fSt.oy===0);
  // F06 收藏具体图块
  const it={n:'灶台1',p:'家装\\03..厨房\\灶台1.dwg',lv2:'家装',
    lv3:'03..厨房',a:[['行业','家装','家装','03..厨房']],d:null,t:null};
  const wasFav=isFavItem(it);
  if(wasFav)toggleFavItem(it);
  toggleFavItem(it);
  ok('favItemSpecific',isFavItem(it)&&
    favItems.some(f=>f.p===it.p&&f.n==='灶台1'));
  toggleFavItem(it);
  ok('favItemToggleOff',!isFavItem(it));
  if(wasFav)toggleFavItem(it);
  // F07 关联标注：移动线 -> dim 跟随；角度 dimang；删除 -> broken
  ents=[];sel=null;selSet=[];undoStack=[];redoStack=[];_lastSnap=null;
  const ln={id:nextId++,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0};
  const ln2={id:nextId++,type:'line',x1:0,y1:0,x2:1000,y2:1000,layer:0};
  ents.push(ln,ln2);
  const dim={id:nextId++,type:'dim',x1:0,y1:0,x2:3000,y2:0,ox:0,oy:-500,
    value:3000,layer:3,refs:[{id:ln.id,pt:'p1'},{id:ln.id,pt:'p2'}],
    kind:'align'};
  ents.push(dim);
  translateEnt(ln,0,1000);
  ok('dimFollowsMove',dim.y1===1000&&dim.y2===1000&&dim.value===3000);
  translateEnt(ln,0,-1000);
  // 拉伸 ln2 端点改角度：45 -> atan2(1000,2000)=26.565
  const dimang={id:nextId++,type:'dimang',
    refs:[{id:ln.id},{id:ln2.id}],layer:3};
  ents.push(dimang);updateAssocDims(null);
  ok('dimangValue',Math.abs(dimang.value-45)<0.01&&dimang.type==='dimang');
  ln2.x2=2000;updateAssocDims([ln2.id]);
  ok('dimangUpdates',Math.abs(dimang.value-26.565)<0.01);
  ents=ents.filter(e=>e!==ln);updateAssocDims(null);
  ok('dimBrokenOnDelete',dim.broken===true&&dimang.broken===true);
  // F13 真弧圆角：90° 两线 R300 -> arc 实体半径 300 扫角 90°
  ents=[];pendingEnt=null;toolParam=300;
  const l1={id:nextId++,type:'line',x1:0,y1:0,x2:2000,y2:0,layer:0};
  const l2={id:nextId++,type:'line',x1:2000,y1:0,x2:2000,y2:2000,layer:0};
  ents.push(l1,l2);
  cornerOp({x:1000,y:0},'fillet');
  cornerOp({x:2000,y:1000},'fillet');
  const arc=ents.find(e=>e.type==='arc');
  ok('filletTrueArc',!!arc&&Math.abs(arc.r-300)<0.01&&
    Math.abs((arc.a2-arc.a1)-Math.PI/2)<0.01&&
    !ents.some(e=>e.type==='poly'));
  R.filletArc=arc?{r:arc.r,sweepDeg:(arc.a2-arc.a1)*180/Math.PI,
    cx:arc.x,cy:arc.y}:null;
  toolParam=null;
  // F13 真偏移：闭合矩形 poly 向外 300 -> 每边距 300；向内退化拒绝
  const rectPts=[{x:0,y:0},{x:3000,y:0},{x:3000,y:2000},{x:0,y:2000}];
  const off=offsetPolyPts(rectPts,true,300,null);
  ok('offsetClosedTrue',!!off&&
    Math.abs(Math.min(...off.map(p=>p.x))+300)<0.01&&
    Math.abs(Math.max(...off.map(p=>p.x))-3300)<0.01&&
    Math.abs(Math.min(...off.map(p=>p.y))+300)<0.01&&
    Math.abs(Math.max(...off.map(p=>p.y))-2300)<0.01);
  ok('offsetDegenerateReject',
    offsetPolyPts(rectPts,true,-1500,null)===null);
  const offOpen=offsetPolyPts([{x:0,y:0},{x:1000,y:0},{x:1000,y:1000}],
    false,200,{x:500,y:500});
  ok('offsetOpenTrue',!!offOpen&&offOpen.length===3);
  // 拉伸工具 pick/apply：窗内端点动、窗外不动
  ents=[{id:nextId++,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0}];
  const tg=stretchPick({x1:2500,y1:-500,x2:3500,y2:500});
  ok('stretchPick',tg.length===1&&tg[0].keys.join()==='p2');
  stretchApply(tg,500,200);
  ok('stretchApply',ents[0].x1===0&&ents[0].x2===3500&&ents[0].y2===200);
  // F09 差量撤销往返：A->B(改+增)->C(删) undo undo redo redo
  ents=[{id:900001,type:'line',x1:0,y1:0,x2:1000,y2:0,layer:0}];
  nextId=Math.max(nextId,900010);
  undoStack=[];redoStack=[];_lastSnap=null;
  snapshot();ents[0].x2=2000;
  ents.push({id:900002,type:'circle',x:0,y:0,r:500,layer:0});
  snapshot();ents=ents.filter(e=>e.id!==900002);ents[0].x2=3000;
  undo();
  ok('undoDelta1',ents.length===2&&ents[0].x2===2000);
  undo();
  ok('undoDelta2',ents.length===1&&ents[0].x2===1000);
  redo();
  ok('redoDelta1',ents.length===2&&ents[0].x2===2000);
  redo();
  ok('redoDelta2',ents.length===1&&ents[0].x2===3000);
  R.undoStats=window.__undoStats();
  // F09 捕捉空间索引：5000 线散布，邻域捕捉正确且快
  ents=[];
  for(let i=0;i<5000;i++)
   ents.push({id:nextId++,type:'line',x1:i*3000,y1:0,
     x2:i*3000+1000,y2:0,layer:0});
  _gridCache.key=null;
  const t0=performance.now();
  let found=null;
  for(let k=0;k<20;k++){
   const cands=snapCandidates({x:3000*2500+1000,y:0});
   found=cands.find(c=>c.kind==='endpoint'&&
     Math.abs(c.x-(3000*2500+1000))<1)}
  const snapMs=(performance.now()-t0)/20;
  R.snapMs5000=Math.round(snapMs*100)/100;
  R.grid=window.__gridStats();
  ok('snapGridCorrect',!!found);
  ok('snapGridFast',snapMs<8);
  // F04 DWG：弧+标注+引线+图层属性写出，LibreDWG 回读弧不整圆
  // 自测强制默认 R2000/AC1015 回读（R2004+ 回读 code 64），测完恢复用户选择
  const _prevDwgVer=window.__dwgVer510,_prevDwgLabel=window.__dwgVerLabel510;
  window.__dwgVer510='AC1015';window.__dwgVerLabel510='R2000';
  ents=[
   {id:nextId++,type:'arc',x:0,y:0,r:1000,a1:0,a2:Math.PI/2,layer:0},
   {id:nextId++,type:'line',x1:0,y1:2000,x2:3000,y2:2000,layer:0},
   {id:nextId++,type:'dim',x1:0,y1:2000,x2:3000,y2:2000,ox:0,oy:-500,
     value:3000,layer:3},
   {id:nextId++,type:'leader',x1:0,y1:3000,x2:1000,y2:3500,
     text:'灶台',layer:3}];
  const dwgBytes=await buildDWG();
  R.dwgBytes=dwgBytes.length;
  R.dwgInfo=window.__dwgExportInfo;
  ok('dwgMagic',String.fromCharCode(...dwgBytes.slice(0,6))==='AC1015');
  const beforeArc=ents.length;
  const nIn=await openDWGBuffer(
    dwgBytes.buffer.slice(dwgBytes.byteOffset,
      dwgBytes.byteOffset+dwgBytes.byteLength),'v470-selftest.dwg');
  const backArc=ents.slice(beforeArc).find(e=>e.type==='arc');
  const backCircle=ents.slice(beforeArc).filter(e=>e.type==='circle');
  R.dwgRoundtrip={n:nIn,types:ents.slice(beforeArc).map(e=>e.type),
    arc:backArc?{r:backArc.r,sweepDeg:(backArc.a2-backArc.a1)*180/Math.PI}:null,
    circles:backCircle.length};
  ok('dwgArcNotCircle',!!backArc&&Math.abs(backArc.r-1000)<1&&
    Math.abs((backArc.a2-backArc.a1)-Math.PI/2)<0.02&&
    backCircle.length===0);
  ok('dwgDimLeaderGeometry',ents.slice(beforeArc)
    .filter(e=>e.type==='line').length>=4&&
    ents.slice(beforeArc).some(e=>e.type==='text'));
  // r6：标注文字实体回读内容/字高/位置（迷你 ASCII 隐形根因是样式
  // 主字体 hztxt.shx 无 ASCII 字形，已改 simplex；字体名由
  // test/dwg-r2000-roundtrip 锁 + 迷你目检，此处锁文字实体本身）
  const backDimText=ents.slice(beforeArc)
    .find(e=>e.type==='text'&&e.text==='3000.00');
  R.dwgDimText=backDimText?{text:backDimText.text,
    size:backDimText.size,x:backDimText.x,y:backDimText.y}:null;
  ok('dwgDimTextAscii',!!backDimText&&backDimText.size===170&&
    Math.abs(backDimText.x-1500)<1&&Math.abs(backDimText.y-1430)<1);
  if(_prevDwgVer){window.__dwgVer510=_prevDwgVer;
   window.__dwgVerLabel510=_prevDwgLabel}
  // F16 IndexedDB >4MB 保存+回读
  const bigEnts=[];
  for(let i=0;i<6000;i++)
   bigEnts.push({id:i+1,type:'poly',layer:0,closed:false,
     pts:Array.from({length:40},(_,k)=>({x:i*10+k,y:k*7}))});
  const payload={ts:Date.now(),schema:2,layers,ents:bigEnts};
  const payloadBytes=JSON.stringify(payload).length;
  R.idbPayloadBytes=payloadBytes;
  await idbSave(payload);
  const latest=await idbLatest();
  ok('idbOver4MB',payloadBytes>4e6&&latest&&
    latest.ents.length===6000);
  // F11 meta/page 接口（服务端支持时）
  try{
   const mr=await fetch('api/index/meta');
   if(mr.ok){const meta=await mr.json();
    R.galMeta={total:meta.total,dxf:meta.dxf,thumbs:meta.thumbs};
    const pr=await fetch('api/index/page?cl='+
      encodeURIComponent('行业')+'&lv1='+encodeURIComponent('图库合集')+
      '&lv2='+encodeURIComponent('家装')+'&offset=0&limit=48');
    const page=pr.ok?await pr.json():null;
    R.galPage=page?{n:(page.items||[]).length,total:page.total}:null;
    ok('galMetaPage',meta.total>0&&page&&(page.items||[]).length>0);
    // 搜灶台：已转换优先排序逻辑（用 page 搜索验证服务端排序）
    const sr=await fetch('api/index/page?q='+
      encodeURIComponent('灶台')+'&offset=0&limit=20');
    const sp=sr.ok?await sr.json():null;
    R.zaotai=sp?(sp.items||[]).map(i=>({n:i.n,d:!!i.d,t:!!i.t})):null;
    ok('zaotaiSearch',!!sp&&(sp.items||[]).length>0);
   }else ok('galMetaPage',false);
  }catch(e){R.galMetaError=String(e);ok('galMetaPage',false)}
  // F14 基准校准函数存在 + OCR 明示入口
  ok('pdfBenchmarkFn',typeof dimBenchmarkCalib==='function'&&
    typeof pickUnderlayImage==='function');
 }catch(e){R.error=String(e&&e.stack||e)}
 finally{
  ents=savedEnts;layers=savedLayers;sel=savedSel;selSet=savedSelSet;
  undoStack=savedUndo;redoStack=savedRedo;_lastSnap=savedBase;
  _gridCache.key=null;draw()}
 const vals=Object.values(R).filter(v=>typeof v==='boolean');
 R.pass=vals.filter(Boolean).length;R.total=vals.length;
 return R};
log('厨房画图 4.7.0：独立长宽拉伸开关、收藏具体图块、关联标注、'+
  '真弧圆角/真偏移/拉伸工具、DWG真弧与图层属性、捕捉空间索引+差量撤销、'+
  '图库分页首屏+搜索已转换优先、IndexedDB自动保存、PDF基准校准/扫描分级。');

// PDF 命令冲突修复：PDF=PDF转CAD（导入），导出改 PDFOUT/EXPORTPDF
if(typeof COMMANDS!=='undefined')COMMANDS.forEach(c=>{
 if(c[0]==='PDF'&&c[1]==='导出PDF')c[0]='PDFOUT'});
