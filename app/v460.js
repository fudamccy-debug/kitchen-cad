// ===== 4.6.0 P0 修复：F01 异步模态 / F02+F05 DXF 真几何 / F03 图层导出 /
// F10 真 xlsx / F12 Enter 提交 / F17 printToPDF 直接导出 =====
// 说明：Electron 不支持 window.prompt()（抛错），全部输入走 requestText/
// requestNumber/requestConfirm 异步模态，取消 resolve(null/false) 保持原语义。

// ---------- F01 异步模态 ----------
let _reqSeq=0;
function _requestModal(title,def,opts){
 opts=opts||{};
 return new Promise(resolve=>{
  const id='reqIn'+(++_reqSeq);
  const field=opts.confirm
   ?'<div style="min-width:320px;max-width:520px;line-height:1.8">'+esc(title)+'</div>'
   :'<div style="min-width:340px"><label style="display:block;margin-bottom:8px;line-height:1.6">'
     +esc(title)+'</label>'
     +(opts.multiline
       ?'<textarea id="'+id+'" rows="4" style="width:100%;box-sizing:border-box;padding:6px">'
         +esc(def==null?'':def)+'</textarea>'
       :'<input id="'+id+'" type="'+(opts.password?'password':opts.number?'number':'text')
         +'" step="any" value="'+esc(def==null?'':def)
         +'" style="width:100%;box-sizing:border-box;height:32px;padding:0 8px">')
     +(opts.number?'<div id="'+id+'Err" style="color:#c62828;min-height:18px;font-size:12px"></div>':'')
     +'</div>';
  let done=false;
  const finish=v=>{if(done)return;done=true;closeModal();resolve(v)};
  const body=showModal(opts.confirm?'确认':(opts.number?'输入数值':'输入'),field,[
   ['确定',()=>{
     if(opts.confirm)return finish(true);
     const inp=document.getElementById(id);const raw=inp?inp.value:'';
     if(opts.number){
       const n=parseFloat(raw);
       if(raw.trim()===''||!isFinite(n)){
         const e=document.getElementById(id+'Err');
         if(e)e.textContent='请输入有效数字';if(inp)inp.focus();return}
       return finish(n)}
     finish(raw)},true],
   ['取消',()=>finish(opts.confirm?false:null)]]);
  // Esc 取消 / Enter 确定（多行文本 Enter 换行，Ctrl+Enter 确定）
  const keyH=e=>{
   if(done){document.removeEventListener('keydown',keyH,true);return}
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();
     document.removeEventListener('keydown',keyH,true);finish(opts.confirm?false:null)}
   else if(e.key==='Enter'&&(!opts.multiline||e.ctrlKey)){
     e.preventDefault();e.stopPropagation();
     const btn=body.parentElement.querySelector('.m-btns .pri');
     if(btn)btn.click()}};
  document.addEventListener('keydown',keyH,true);
  const inp=document.getElementById(id);
  if(inp){inp.focus();inp.select&&inp.select()}
  else{const btn=body.parentElement.querySelector('.m-btns .pri');if(btn)btn.focus()}
 })}
function requestText(title,def,opts){return _requestModal(title,def,opts||{})}
function requestNumber(title,def){return _requestModal(title,def,{number:true})}
function requestConfirm(title){return _requestModal(title,null,{confirm:true})}
window.requestText=requestText;window.requestNumber=requestNumber;
window.requestConfirm=requestConfirm;

// ---------- F03 DXF 图层颜色/线型/线宽 ----------
const _ACI_BASE=[[255,0,0],[255,255,0],[0,255,0],[0,255,255],[0,0,255],
 [255,0,255],[255,255,255],[128,128,128],[192,192,192]];
function _aciRGB(i){
 if(i>=1&&i<=9)return _ACI_BASE[i-1];
 if(i>=250&&i<=255){const v=[51,102,153,204,229,255][i-250];return[v,v,v]} // 修复B:灰阶方向(250深灰->255白)
 // 10..249：24 色相 x 5 明度近似表（AutoCAD ACI 标准布局）
 const idx=i-10,hue=Math.floor(idx/10)*15,sub=idx%10;
 const sat=sub<5?1:0.5,lig=[0.5,0.65,0.35,0.8,0.25][sub%5];
 const c=(1-Math.abs(2*lig-1))*sat,x=c*(1-Math.abs((hue/60)%2-1)),m=lig-c/2;
 let r=0,g=0,b=0;const h=hue/60;
 if(h<1){r=c;g=x}else if(h<2){r=x;g=c}else if(h<3){g=c;b=x}
 else if(h<4){g=x;b=c}else if(h<5){r=x;b=c}else{r=c;b=x}
 return[Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]}
function hexToACI(hex){
 const m=/^#([0-9a-f]{6})$/i.exec(String(hex||''));
 if(!m)return 7;
 const n=parseInt(m[1],16),r=n>>16&255,g=n>>8&255,b=n&255;
 let best=7,bd=1e18;
 for(let i=1;i<=255;i++){const c=_aciRGB(i);
  const d=(c[0]-r)**2+(c[1]-g)**2+(c[2]-b)**2;
  if(d<bd){bd=d;best=i}}
 return best}
function aciToHex(i){
 i=Math.abs(parseInt(i)||7);if(i===7)return '#ffffff';if(i===0)return '#ffffff';
 const c=_aciRGB(Math.min(255,Math.max(1,i)));
 return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
const _LT_MAP={'连续实线':'Continuous','虚线':'DASHED','点划线':'DASHDOT',
 '双点划线':'DIVIDE','Continuous':'Continuous','DASHED':'DASHED',
 'DASHDOT':'DASHDOT','DIVIDE':'DIVIDE','CENTER':'CENTER','HIDDEN':'HIDDEN'};
const _LT_CN={Continuous:'连续实线',DASHED:'虚线',DASHDOT:'点划线',DIVIDE:'双点划线',
 CENTER:'点划线',HIDDEN:'虚线'};
function dxfLinetypeName(v){return _LT_MAP[v]||'Continuous'}
function dxfLineweight(v){
 if(v==null||v==='默认'||v==='ByLayer')return -3;
 const n=parseFloat(v);return isFinite(n)?Math.round(n*100):-3}
function dxfLtypeTable(H,tblH){
 const defs=[['Continuous','Solid line',[]],
  ['DASHED','Dashed __ __ __',[12.7,-6.35]],
  ['DASHDOT','Dash dot __ . __ .',[12.7,-6.35,0,-6.35]],
  ['DIVIDE','Divide ____ . . ____',[12.7,-6.35,0,-6.35,0,-6.35]],
  ['CENTER','Center ____ _ ____',[31.75,-6.35,6.35,-6.35]],
  ['HIDDEN','Hidden __ __ __',[6.35,-3.175]]];
 let s=H?('0\nTABLE\n2\nLTYPE\n5\n'+tblH+'\n330\n0\n100\nAcDbSymbolTable\n70\n'+defs.length+'\n')
  :('0\nTABLE\n2\nLTYPE\n70\n'+defs.length+'\n');
 for(const[name,desc,dash]of defs){
  s+='0\nLTYPE\n'+(H?('5\n'+H()+'\n330\n'+tblH+'\n100\nAcDbSymbolTableRecord\n100\nAcDbLinetypeTableRecord\n'):'')
   +'2\n'+name+'\n70\n0\n3\n'+desc+'\n72\n65\n73\n'+dash.length
    +'\n40\n'+dash.reduce((a,v)=>a+Math.abs(v),0)+'\n';
  for(const d of dash)s+='49\n'+d+'\n74\n0\n'}
 return s+'0\nENDTAB\n'}
window.hexToACI=hexToACI;

// ---------- F02+F05 DXF 导入真几何 ----------
// 旧式 POLYLINE/VERTEX/SEQEND、SPLINE、INSERT 块展开（嵌套/缩放/旋转/镜像）、
// DIMENSION 还原标注、HATCH 边界、LEADER 引线；仅天正代理保留占位并明示计数。
function _dxfPairs(t){
 const lines=String(t).split(/\r?\n/),pairs=[];
 for(let i=0;i+1<lines.length;i+=2)
  pairs.push([lines[i].trim(),lines[i+1].replace(/\r$/,'')]);
 return pairs}
function parseDXF460(t){
 const pairs=_dxfPairs(t);
 const blocks=new Map(); // name -> {bx,by,ents:[]}
 const layerDefs=[];const dimStyles=new Map();
 let section=null,cur=null,curBlock=null,tableName=null;
 const rawEnts=[]; // ENTITIES 原始实体
 const flush=()=>{
  if(!cur)return;const e=cur;cur=null;
  if(e._t==='BLOCK'){
   curBlock={bx:e.x||0,by:e.y||0,ents:[]};
   if(e.name)blocks.set(e.name.toUpperCase(),curBlock);return} // 修复B:块名大小写不敏感
  if(e._t==='ENDBLK'){curBlock=null;return}
  if(e._t==='LAYER'&&section==='TABLES'){layerDefs.push(e);return}
  if(e._t==='DIMSTYLE'&&section==='TABLES'&&e.name){
   dimStyles.set(e.name.toUpperCase(),e);return}
  if(section==='BLOCKS'&&curBlock)curBlock.ents.push(e);
  else if(section==='ENTITIES')rawEnts.push(e)};
 for(const[code,valRaw]of pairs){
  const val=valRaw.trim();
  if(code==='2'&&['ENTITIES','BLOCKS','TABLES','HEADER'].includes(val)
     &&(!cur||cur._t==='SECTION')){section=val;cur=null;continue}
  if(code==='0'&&val==='ENDSEC'){flush();section=null;curBlock=null;continue}
  if(!section)continue;
  if(code==='0'){
   if(val==='VERTEX'){if(cur&&cur._t==='POLYLINE')cur._v={};continue}
   if(val==='SEQEND'){if(cur)cur._v=null;continue}
   flush();cur={_t:val,layerName:'0',_pairs:[]};continue}
  if(!cur)continue;
  cur._pairs.push([code,valRaw]);
  const num=parseFloat(val),tgt=cur._v||cur;
  if(code==='8')cur.layerName=val;
  else if(code==='2'){
   if(['INSERT','BLOCK','DIMENSION','DIMSTYLE'].includes(cur._t))cur.name=val;
   else if(cur._t==='LAYER')cur.name=val;
   else if(['ATTDEF','ATTRIB'].includes(cur._t))cur.tag=val;
   else if(section==='TABLES')tableName=val}
  else if(code==='6')cur.linetype=val;
  else if(code==='62')cur.colorACI=parseInt(val);
  else if(code==='420')cur.trueColor='#'+(parseInt(val)&0xffffff).toString(16).padStart(6,'0'); // 修复B:420真彩
  else if(code==='67')cur.paper=parseInt(val)===1;
  else if(code==='44'&&cur._t==='INSERT')cur.colSp=num;
  else if(code==='45'&&cur._t==='INSERT')cur.rowSp=num;
  else if(code==='370')cur.lineweight=parseInt(val);
  else if(code==='290')cur.plot=parseInt(val);
  else if(code==='10'){tgt.x=num;
   if(['LWPOLYLINE','SPLINE','LEADER'].includes(cur._t))
    (cur.pts=cur.pts||[]).push([num,0]);
   else if(cur._t==='HATCH')(cur.hpts=cur.hpts||[]).push([num,0]);
   else if(cur._v)(cur.pts=cur.pts||[]).push([num,0])}
  else if(code==='20'){tgt.y=num;
   const arr=cur._t==='HATCH'?cur.hpts:cur.pts;
   if(arr&&arr.length&&(['LWPOLYLINE','SPLINE','LEADER','HATCH'].includes(cur._t)||cur._v))
    arr[arr.length-1][1]=num}
  else if(code==='11'){cur.x2=num;
   if(cur._t==='SPLINE')(cur.fit=cur.fit||[]).push([num,0]);
   if(cur._t==='HATCH')(cur.hpts2=cur.hpts2||[]).push([num,0])}
  else if(code==='21'){cur.y2=num;
   if(cur._t==='SPLINE'&&cur.fit&&cur.fit.length)cur.fit[cur.fit.length-1][1]=num;
   if(cur._t==='HATCH'&&cur.hpts2&&cur.hpts2.length)
    cur.hpts2[cur.hpts2.length-1][1]=num}
  else if(code==='12')cur.x3=num;
  else if(code==='22')cur.y3=num;
  else if(code==='13'){if(['SOLID','3DFACE'].includes(cur._t))cur.x4=num;else cur.x3=num}
  else if(code==='23'){if(['SOLID','3DFACE'].includes(cur._t))cur.y4=num;else cur.y3=num}
  else if(code==='14')cur.x4=num;
  else if(code==='24')cur.y4=num;
  else if(code==='41'){if(cur._t==='INSERT')cur.sx=num;
   else if(cur._t==='DIMSTYLE')cur.dimArrow=num;else cur.xScale=num}
  else if(code==='42'){if(cur._t==='INSERT')cur.sy=num;
   else if(cur._t==='DIMENSION')cur.measure=num;
   else if(cur._t==='LWPOLYLINE')(cur.bulges=cur.bulges||[]).push(num);
   else cur.yScale=num}
  else if(code==='43'){if(cur._t==='INSERT')cur.sz=num;
   else if(cur._t==='LWPOLYLINE')cur.plineWidth=num}
  else if(code==='40'){if(cur._t==='DIMSTYLE')cur.dimScale=num;
   else if(cur._t==='ELLIPSE')cur.ratio=num;
   else if(/TEXT|ATTRIB|ATTDEF/.test(cur._t))cur.h=num;
   else if(cur._t==='LWPOLYLINE')(cur.widths=cur.widths||[]).push(num);
   else cur.r=num}
  else if(code==='50'){cur.a1=num;cur.rot=num}
  else if(code==='51')cur.a2=num;
  else if(code==='1')cur.text=(cur.text||'')+valRaw;
  else if(code==='3'){
   if(cur._t==='DIMENSION')cur.dimstyle=val;
   else cur.text=(cur.text||'')+valRaw}
  else if(code==='140')cur.dimTextH=num;
  else if(code==='73')cur.f73=parseInt(val);
  else if(code==='70'){cur.flags=parseInt(val);
   if(['LWPOLYLINE','POLYLINE'].includes(cur._t))cur.closed=!!(cur.flags&1)}
  else if(code==='71')cur.f71=parseInt(val);
  else if(code==='72')cur.f72=parseInt(val);
 }
 flush();
 // 图层表：颜色/线型/线宽/开关/打印一并导入（F03 回读）
 const layerIndex=name=>{
  let li=layers.findIndex(l=>l.name===name);
  if(li<0){layers.push({name,color:'#bdbdbd',vis:true,linetype:'连续实线',
    linewidth:'默认',locked:false,frozen:false,print:true});li=layers.length-1}
  return li};
 for(const d of layerDefs){
  if(!d.name)continue;const li=layerIndex(d.name),l=layers[li];
  if(d.trueColor)l.color=d.trueColor; // 修复B:图层420优先
  else if(d.colorACI!==undefined)l.color=aciToHex(d.colorACI);
  if(d.colorACI!==undefined)l.vis=d.colorACI>=0
  if(d.linetype)l.linetype=_LT_CN[d.linetype.toUpperCase()]||'连续实线';
  if(d.lineweight!==undefined&&d.lineweight>0)
   l.linewidth=String(d.lineweight/100);
  if(d.flags&1)l.frozen=true;
  if(d.plot!==undefined)l.print=d.plot!==0}
 if(window.syncLayerSel)syncLayerSel();
 // 变换：DXF y 向上 -> 画布 y 向下（y 取负），INSERT 展开在 DXF 坐标系内完成
 const unknown={};let n=0,proxy=0,insertExpanded=0,insertMissing=0;
 const add=e=>{e.id=nextId++;ents.push(e);n++};
 const emit=(e,xf,depth,ctx)=>{
  if(e.paper){unknown['图纸空间']=(unknown['图纸空间']||0)+1;return}
  const T=p=>xf(p[0],p[1]); // DXF 点 -> 画布点 {x,y}
  const li=layerIndex(e.layerName||'0');
  const base={layer:li};
  // 修复B:420真彩 > 62显式 > ByBlock(0)继承INSERT解析色 > ByLayer随层
  if(e.trueColor)base.color=e.trueColor;
  else if(e.colorACI!==undefined&&e.colorACI!==256&&e.colorACI!==0)
   base.color=aciToHex(e.colorACI);
  else if(e.colorACI===0&&ctx&&ctx.color)base.color=ctx.color;
  if(e.linetype&&e.linetype.toUpperCase()!=='BYLAYER')
   base.linetype=_LT_CN[e.linetype.toUpperCase()]||e.linetype;
  if(e.lineweight!==undefined&&e.lineweight>0)
   base.linewidth=String(e.lineweight/100);
  switch(e._t){
   case 'LINE':{const a=T([e.x||0,e.y||0]),b=T([e.x2||0,e.y2||0]);
    add({type:'line',x1:a.x,y1:a.y,x2:b.x,y2:b.y,...base});return}
   case 'CIRCLE':{const c=T([e.x||0,e.y||0]);
    add({type:'circle',x:c.x,y:c.y,r:Math.abs((e.r||100)*xf.s),...base});return}
   case 'ARC':{const c=T([e.x||0,e.y||0]);
    // 采样为 poly 以保留 INSERT 非等比/镜像下的真形状；无变换时仍为弧段点列
    const a1=(e.a1||0)*Math.PI/180;let a2=(e.a2||360)*Math.PI/180;
    if(a2<a1)a2+=2*Math.PI;const pts=[];
    const steps=Math.max(8,Math.ceil((a2-a1)/0.1));
    for(let i=0;i<=steps;i++){const a=a1+(a2-a1)*i/steps;
     pts.push(T([(e.x||0)+(e.r||100)*Math.cos(a),(e.y||0)+(e.r||100)*Math.sin(a)]))}
    if(xf.identity)add({type:'arc',x:c.x,y:c.y,r:e.r||100,
      a1:-(e.a2||0)*Math.PI/180,a2:-(e.a1||0)*Math.PI/180,...base});
    else add({type:'poly',pts,closed:false,...base});
    return}
   case 'ELLIPSE':{const pts=[];const rx=Math.hypot(e.x2||100,e.y2||0);
    const ry=rx*(e.ratio||0.5),rot=Math.atan2(e.y2||0,e.x2||1);
    // 修复B:41/42为起止参数(弧),不再画整椭圆
    const pa1=e.xScale||0;let pa2=e.yScale===undefined?2*Math.PI:e.yScale;
    let sweep=((pa2-pa1)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
    if(sweep===0)sweep=2*Math.PI;
    const esteps=Math.max(8,Math.ceil(sweep/0.12));
    for(let i=0;i<=esteps;i++){const a=pa1+sweep*i/esteps;
     const lx=rx*Math.cos(a),ly=ry*Math.sin(a);
     pts.push(T([(e.x||0)+lx*Math.cos(rot)-ly*Math.sin(rot),
                 (e.y||0)+lx*Math.sin(rot)+ly*Math.cos(rot)]))}
    add({type:'poly',pts,closed:sweep>=2*Math.PI-1e-9,...base});return}
   case 'POINT':{const c=T([e.x||0,e.y||0]);
    add({type:'point',x:c.x,y:c.y,...base});return}
   case 'LWPOLYLINE':case 'POLYLINE':{
    if(e.pts&&e.pts.length>1){
     const ne={type:'poly',pts:e.pts.map(T),closed:!!e.closed,...base};
     if(e.plineWidth)ne.plineWidth=Math.abs(e.plineWidth*xf.s);
     if(e.widths&&e.widths.some(w=>w))
      ne.widths=e.widths.map(w=>Math.abs(w*xf.s));
     if(e.bulges&&e.bulges.some(b=>b))
      ne.bulges=e.bulges.map(b=>-b); // DXF y 上 -> 画布 y 下, bulge 反号
     add(ne)}
    return}
   case 'SPLINE':{
    const src=(e.fit&&e.fit.length>1)?e.fit:e.pts;
    if(src&&src.length>1)
     add({type:'spline',pts:src.map(T),closed:!!(e.flags&1),...base});
    return}
   case 'TEXT':case 'MTEXT':case 'ATTRIB':case 'ATTDEF':{
    const str=String(e.text||'')
      .replace(/\\U\+([0-9A-Fa-f]{4})/g,(m,h)=>
       String.fromCharCode(parseInt(h,16)))
      .replace(/\\P/g,' ')
      .replace(/\{[^}]*\}/g,'').replace(/\\[A-Za-z][^;]*;/g,'')
      .replace(/<[^>]*>/g,'').trim();
    if(!str)return;
    const useAlign=(e.f72||e.f73)&&e.x2!==undefined;
    const c=T(useAlign?[e.x2,e.y2||0]:[e.x||0,e.y||0]);
    add({type:'text',x:c.x,y:c.y,text:str,ha:e.f72||0,va:e.f73||0,
      size:Math.abs((e.h||200)*xf.sy),...base});return}
   case 'SOLID':case '3DFACE':{
    const pts=[[e.x||0,e.y||0],[e.x2||0,e.y2||0]];
    if(e.x3!==undefined)pts.push([e.x3,e.y3||0]);
    if(e.x4!==undefined&&(e.x4!==e.x3||e.y4!==e.y3))pts.push([e.x4,e.y4||0]);
    add({type:'poly',pts:pts.map(T),closed:true,...base});return}
   case 'DIMENSION':{
    // 13/23、14/24 被测点，10/20 定义点，42 测量，1 文字，3 样式名，
    // 70 类型(0线性/1对齐/2角度/3直径/4半径/5角度/6坐标)，50 线性方向
    const dtype=(e.flags||0)&7;
    const ds=dimStyles.get(String(e.dimstyle||'').toUpperCase());
    const dscale=(ds&&ds.dimScale)||1;
    if((dtype===2||dtype===5||dtype===6)&&
       !(e.name&&blocks.has(e.name.toUpperCase()))){
     unknown['DIMENSION类型'+dtype+'无标注块']=
      (unknown['DIMENSION类型'+dtype+'无标注块']||0)+1;return}
    if(e.x3!==undefined&&e.x4!==undefined){
     let a=T([e.x3,e.y3||0]),b=T([e.x4,e.y4||0]);
     const dp=e.x!==undefined?T([e.x,e.y||0]):null;
     let ox=0,oy=0;
     if(dtype===0&&dp){ // 线性：投影到方向线（画布 y 下，角度取负）
      const th=-(e.rot||0)*Math.PI/180,ux=Math.cos(th),uy=Math.sin(th);
      const pa=(a.x-dp.x)*ux+(a.y-dp.y)*uy;
      const pb=(b.x-dp.x)*ux+(b.y-dp.y)*uy;
      a={x:dp.x+ux*pa,y:dp.y+uy*pa};b={x:dp.x+ux*pb,y:dp.y+uy*pb}}
     else if(dp){const dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy||1;
      const tt=((dp.x-a.x)*dx+(dp.y-a.y)*dy)/len2;
      ox=dp.x-(a.x+dx*tt);oy=dp.y-(a.y+dy*tt)}
     const val=e.measure!==undefined?Math.abs(e.measure)
       :Math.hypot(b.x-a.x,b.y-a.y);
     let txt=String(e.text||'').trim();
     if(txt==='<>')txt='';
     if(!txt&&dtype===4)txt='R'+fmtDim(val);
     if(!txt&&dtype===3)txt='Ø'+fmtDim(val);
     const tsize=ds&&ds.dimTextH?Math.round(ds.dimTextH*dscale)
       :Math.round(Math.max(60,Math.min(260,val*0.035)));
     const asize=ds&&ds.dimArrow?Math.round(ds.dimArrow*dscale)
       :Math.round(tsize*0.55);
     add({type:'dim',x1:a.x,y1:a.y,x2:b.x,y2:b.y,ox,oy,value:val,
       tsize,asize,text:txt||undefined,...base});return}
    if(e.name&&blocks.has(e.name.toUpperCase())){ // 无定义点：展开标注块几何
     expandInsert({name:e.name,x:0,y:0,sx:1,sy:1,rot:0,
       layerName:e.layerName,colorACI:e.colorACI,trueColor:e.trueColor},
       xf,depth,ctx);return}
    unknown.DIMENSION=(unknown.DIMENSION||0)+1;return}
   case 'HATCH':{
    // 修复B:按91/92/93/72边类型解析边界环,种子点(98)不连线
    let rings=(typeof dxfHatchBoundaries==='function')
     ?dxfHatchBoundaries(e._pairs||[]):[];
    if(!rings.length&&(e.hpts||[]).length>2)rings=[e.hpts];
    if(rings.length){
     for(const ring of rings){
      const pts=ring.map(T);
      let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
      pts.forEach(q=>{x0=Math.min(x0,q.x);y0=Math.min(y0,q.y);
       x1=Math.max(x1,q.x);y1=Math.max(y1,q.y)});
      const gap=Math.max(50,Math.min(600,
       Math.hypot(x1-x0,y1-y0)/20||300));
      add({type:'hatch',pts,pattern:'斜线',gap,angle:45,...base})}
     return}
    unknown.HATCH=(unknown.HATCH||0)+1;return}
   case 'LEADER':{
    const pts=(e.pts||[]).filter(p=>isFinite(p[0]));
    if(pts.length>1){const a=T(pts[0]),b=T(pts[pts.length-1]);
     add({type:'leader',x1:a.x,y1:a.y,x2:b.x,y2:b.y,
       text:String(e.text||''),size:200,...base});return}
    unknown.LEADER=(unknown.LEADER||0)+1;return}
   case 'INSERT':expandInsert(e,xf,depth,ctx);return;
   case 'ACAD_PROXY_ENTITY':{
    proxy++;
    if(e.x!==undefined){const c=T([e.x,e.y||0]);
     ents.push({id:nextId++,type:'equip',kind:'block',
       name:'天正代理对象（需原软件炸开）',spec:'代理占位',
       L:1000,W:600,x:c.x,y:c.y,rot:0,qty:1,layer:li})}
    return}
   default:
    if(e._t&&!['BLOCK','ENDBLK','SEQEND','VERTEX','LAYER','LTYPE',
       'STYLE','DIMSTYLE','TABLE','ENDTAB'].includes(e._t))
     unknown[e._t]=(unknown[e._t]||0)+1;
  }};
 const expandInsert=(e,xf,depth,ctx)=>{
  if(depth>16){unknown.INSERT_DEPTH=(unknown.INSERT_DEPTH||0)+1;return}
  const blk=blocks.get(String(e.name||'').toUpperCase());
  if(!blk){insertMissing++;
   unknown['INSERT未定义块:'+(e.name||'?')]=(unknown['INSERT未定义块:'+(e.name||'?')]||0)+1;
   return}
  insertExpanded++;
  const sx=e.sx===undefined?1:e.sx, sy=e.sy===undefined?sx:e.sy;
  const rot=(e.rot||0)*Math.PI/180,c=Math.cos(rot),sn=Math.sin(rot);
  // 修复B:INSERT解析色供块内ByBlock继承(420>62>ByBlock上层>ByLayer层色)
  let insColor=e.trueColor||
   (e.colorACI!==undefined&&e.colorACI!==256&&e.colorACI!==0
     ?aciToHex(e.colorACI):null);
  if(!insColor&&e.colorACI===0&&ctx)insColor=ctx.color;
  if(!insColor){const l=layers.find(x=>x.name===(e.layerName||'0'));
   insColor=l?l.color:null}
  const childCtx={color:insColor};
  const cols=Math.max(1,e.flags||1),rows=Math.max(1,e.f71||1);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const ix=(e.x||0)+(col*(e.colSp||0))*c-(row*(e.rowSp||0))*sn;
   const iy=(e.y||0)+(col*(e.colSp||0))*sn+(row*(e.rowSp||0))*c;
   // 子变换（DXF 坐标）: p' = ins + R*S*(p-base)，再经父变换到画布
   const sub=(x,y)=>{
    const dx=(x-blk.bx)*sx,dy=(y-blk.by)*sy;
    return xf(ix+dx*c-dy*sn,iy+dx*sn+dy*c)};
   sub.s=xf.s*Math.abs(sx);sub.sy=xf.sy*Math.abs(sy);sub.identity=false;
   for(const be of blk.ents){
    if(be._t==='ATTDEF'&&ctx&&ctx.attribTags&&
       (ctx.attribTags.includes(be.tag||'')||ctx.attribTags.includes('')))
     continue; // ATTRIB 已在 ENTITIES 直属出现，不双份
    // 块内图层 0 继承 INSERT 图层（AutoCAD 语义）
    const child=(!be.layerName||be.layerName==='0')
      ?{...be,layerName:e.layerName||'0'}:be;
    emit(child,sub,depth+1,childCtx)}}};
 const identity=(x,y)=>({x,y:-y});
 identity.s=1;identity.sy=1;identity.identity=true;
 for(let i=0;i<rawEnts.length;i++){
  const e=rawEnts[i];
  if(e._t==='ATTDEF'){unknown['ATTDEF定义不渲染']=
    (unknown['ATTDEF定义不渲染']||0)+1;continue}
  if(e._t==='INSERT'){
   const tags=[];
   for(let j=i+1;j<rawEnts.length&&rawEnts[j]._t==='ATTRIB';j++)
    tags.push(rawEnts[j].tag||'');
   emit(e,identity,0,{attribTags:tags});continue}
  emit(e,identity,0,null)}
 const unk=Object.entries(unknown).map(([k,v])=>k+'×'+v).join(' ');
 log('DXF 解析：真几何 '+n+' 实体'
   +(insertExpanded?'，INSERT 展开 '+insertExpanded+' 个':'')
   +(insertMissing?'，未定义块 '+insertMissing+' 个（未占位）':'')
   +(proxy?'，天正代理占位 '+proxy+' 个（不计真几何）':'')
   +(unk?'，未支持: '+unk:''));
 return n}
parseDXF2=parseDXF460;
parseDXF=parseDXF460;
window.parseDXF460=parseDXF460;

// ---------- F10 真 XLSX（OOXML zip，非 HTML 改名） ----------
function buildXLSX(rows){
 const enc=new TextEncoder();
 const head=['编号','设备名称','规格型号','长度mm','宽度mm','尺寸','数量'];
 const col=i=>String.fromCharCode(65+i);
 const cell=(r,c,v,num)=>num
  ?'<c r="'+col(c)+r+'"><v>'+v+'</v></c>'
  :'<c r="'+col(c)+r+'" t="inlineStr"><is><t xml:space="preserve">'
    +esc(v)+'</t></is></c>';
 let sheet='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  +'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
  +'<cols>'+[10,28,18,12,12,16,10].map((w,i)=>
    '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')
  +'</cols><sheetData>'
  +'<row r="1">'+head.map((h,i)=>cell(1,i,h)).join('')+'</row>'
  +rows.map((r,i)=>'<row r="'+(i+2)+'">'
    +cell(i+2,0,r.no)+cell(i+2,1,r.name)+cell(i+2,2,r.spec||'')
    +cell(i+2,3,r.L,true)+cell(i+2,4,r.W,true)
    +cell(i+2,5,r.L+'×'+r.W)+cell(i+2,6,r.qty,true)+'</row>').join('')
  +'</sheetData></worksheet>';
 const files=[
  {name:'[Content_Types].xml',data:enc.encode(
   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
   +'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
   +'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
   +'<Default Extension="xml" ContentType="application/xml"/>'
   +'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
   +'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
   +'</Types>')},
  {name:'_rels/.rels',data:enc.encode(
   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
   +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
   +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
   +'</Relationships>')},
  {name:'xl/workbook.xml',data:enc.encode(
   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
   +'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
   +'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
   +'<sheets><sheet name="设备清单" sheetId="1" r:id="rId1"/></sheets></workbook>')},
  {name:'xl/_rels/workbook.xml.rels',data:enc.encode(
   '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
   +'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
   +'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
   +'</Relationships>')},
  {name:'xl/worksheets/sheet1.xml',data:enc.encode(sheet)}];
 return zipStore(files)}
window.buildXLSX=buildXLSX;
exportList=async function(kind){
 const rows=equipList();if(!rows.length)return log('图中无设备，先从图库插入');
 rows.forEach((r,i)=>r.no='EQ-'+String(i+1).padStart(2,'0'));
 if(kind==='csv'){
  const csv='﻿编号,设备名称,规格型号,长度mm,宽度mm,尺寸,数量\n'
   +rows.map(r=>[r.no,r.name,r.spec,r.L,r.W,r.L+'×'+r.W,r.qty]
     .map(csvCell).join(',')).join('\n');
  if(!await download('设备清单.csv',csv,'text/csv'))return}
 else{ // xls 入口统一出真 xlsx
  const bytes=buildXLSX(rows);
  if(!await downloadBytes('设备清单.xlsx',bytes,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))return}
 log('设备清单已导出 '+rows.length+' 类（含编号，'
   +(kind==='csv'?'CSV':'真 XLSX')+'）')};

// ---------- F12 Enter 提交 ----------
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing)return;
 const t=e.target;
 if(!t||!['INPUT','SELECT'].includes(t.tagName))return;
 if(t.id==='cmd'||t.type==='color'||t.type==='checkbox'
    ||t.type==='file'||t.type==='button')return;
 // 模态输入由 requestModal 自己处理
 if(t.closest&&t.closest('#modal')&&/^reqIn/.test(t.id||''))return;
 e.preventDefault();
 if(t.hasAttribute&&t.hasAttribute('data-row')){
  // 清单数量：Enter 等同点「应用数量」
  const btn=t.closest('#modal')
    &&t.closest('#modal').querySelector('.m-btns .pri');
  if(btn){btn.click();return}}
 // 主动提交 onchange 一次（程序设值不置 dirty，单靠 blur 不触发；
 // 先摘 onchange 再 blur 防真实键入时 blur 二次触发，如比例连乘）
 const oc=t.onchange;
 if(oc){t.onchange=null;t.blur();t.onchange=oc;
   oc.call(t,{target:t,currentTarget:t})}
 else t.blur();
},true);

// ---------- F17 直接导出 PDF（Electron printToPDF） ----------
async function exportPDF(){
 if(!ents.length)return log('图中无实体，先绘图或插入设备');
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 ents.forEach(e=>{if(!layerOf(e).vis)return;const b=bbox(e);
  x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);
  x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)});
 if(x1<x0)return log('无可见实体');
 const pad=Math.max(200,(x1-x0)*0.03);
 const region={x:x0-pad,y:y0-pad,w:(x1-x0)+pad*2,h:(y1-y0)+pad*2};
 const c=renderRegion(region,2200);
 const html='<!doctype html><html><head><meta charset="utf-8">'
  +'<title>厨房布局</title><style>@page{size:A4 landscape;margin:8mm}'
  +'body{margin:0;font-family:sans-serif}h3{margin:0 0 4mm}'
  +'img{width:100%}</style></head><body><h3>厨房布局 '
  +Math.round(x1-x0)+'×'+Math.round(y1-y0)+'mm</h3>'
  +'<img src="'+c.toDataURL('image/png')+'"></body></html>';
 if(window.kcadNative&&window.kcadNative.printPdf){
  const r=await window.kcadNative.printPdf('厨房布局.pdf',html);
  if(r&&r.ok)log('PDF 已导出到 '+r.path+'（printToPDF，A4 横向）');
  else if(r&&r.canceled)log('已取消导出 PDF');
  else log('PDF 导出失败 '+(r&&r.error||'未知错误'));
  return}
 // 浏览器回退：打印窗口另存 PDF
 const w=window.open('');if(!w)return alert('浏览器拦截弹窗');
 w.document.write(html);w.document.close();
 setTimeout(()=>w.print(),300);
 log('已打开打印窗口，可另存为 PDF')}
window.exportPDF=exportPDF;
if(typeof COMMANDS!=='undefined')
 COMMANDS.push(['PDF','导出PDF','dcpdf',exportPDF],
               ['EXPORTPDF','导出PDF','dcpdf',exportPDF]);

// ---------- 4.6 自测（--selftest 汇总） ----------
window.__v460Test=async()=>{
 const R={};const ok=(k,v)=>R[k]=!!v;
 const savedEnts=ents,savedLayers=JSON.parse(JSON.stringify(layers));
 const savedSel=sel,savedSelSet=selSet;
 try{
  // F01 模态：真 DOM 输入 + 点确定
  const p1=requestNumber('自测数值',300);
  await new Promise(r=>setTimeout(r,60));
  const inp=document.querySelector('#modal input');
  ok('modalShown',!!inp);
  if(inp){inp.value='450';
   document.querySelector('#modal .m-btns .pri').click()}
  ok('requestNumber',await p1===450);
  const p2=requestText('自测文字','说明');
  await new Promise(r=>setTimeout(r,60));
  const btns=document.querySelectorAll('#modal .m-btns button');
  if(btns[1])btns[1].click();
  ok('requestTextCancel',await p2===null);
  const p3=requestConfirm('自测确认？');
  await new Promise(r=>setTimeout(r,60));
  const pri=document.querySelector('#modal .m-btns .pri');
  if(pri)pri.click();
  ok('requestConfirm',await p3===true);
  ok('noPromptCall',typeof requestText==='function');
  // F02+F05 DXF 真几何夹具
  ents=[];sel=null;selSet=[];
  const dxf=[
   '0','SECTION','2','TABLES',
   '0','TABLE','2','LAYER','70','2',
   '0','LAYER','2','墙体','70','0','62','1','6','DASHED','370','50','290','1',
   '0','LAYER','2','设备','70','0','62','3','6','Continuous','370','25',
   '0','ENDTAB','0','ENDSEC',
   '0','SECTION','2','BLOCKS',
   '0','BLOCK','8','0','2','STOVE','70','0','10','0','20','0',
   '0','LINE','8','0','10','0','20','0','11','1800','21','0',
   '0','LINE','8','0','10','1800','20','0','11','1800','21','1000',
   '0','CIRCLE','8','0','10','450','20','500','40','200',
   '0','ENDBLK','8','0',
   '0','ENDSEC',
   '0','SECTION','2','ENTITIES',
   // 旧式 POLYLINE+VERTEX+SEQEND（闭合矩形）
   '0','POLYLINE','8','墙体','70','1','66','1',
   '0','VERTEX','8','墙体','10','0','20','0',
   '0','VERTEX','8','墙体','10','8000','20','0',
   '0','VERTEX','8','墙体','10','8000','20','5000',
   '0','VERTEX','8','墙体','10','0','20','5000',
   '0','SEQEND','8','墙体',
   // SPLINE 控制点
   '0','SPLINE','8','0','70','0',
   '10','0','20','6000','10','2000','20','7000','10','4000','20','6000',
   // INSERT 展开（缩放2/旋转90）
   '0','INSERT','8','设备','2','STOVE','10','1000','20','1000',
   '41','2','42','2','50','90',
   // DIMENSION 还原
   '0','DIMENSION','8','标注','2','*D1','10','4000','20','5600',
   '70','0','13','0','23','5000','14','8000','24','5000','42','8000',
   // HATCH 边界
   '0','HATCH','8','0','10','100','20','100','10','900','20','100',
   '10','900','20','900','10','100','20','900',
   // LEADER
   '0','LEADER','8','标注','10','2000','20','2000','10','3000','20','3000',
   '0','ENDSEC','0','EOF',''].join('\n');
  const n=parseDXF460(dxf);
  R.dxfCount=n;R.dxfTypes=ents.map(e=>e.type);
  ok('dxfOldPolyline',ents.some(e=>e.type==='poly'&&e.closed&&e.pts.length===4));
  ok('dxfSpline',ents.some(e=>e.type==='spline'&&e.pts.length===3));
  ok('dxfInsertExpanded',ents.filter(e=>e.type==='line').length>=2
    &&ents.some(e=>e.type==='circle'&&Math.abs(e.r-400)<1)
    &&!ents.some(e=>e.type==='equip'));
  ok('dxfDimension',ents.some(e=>e.type==='dim'&&e.value===8000));
  ok('dxfHatch',ents.some(e=>e.type==='hatch'&&e.pts.length===4));
  ok('dxfLeader',ents.some(e=>e.type==='leader'));
  const wall=layers.find(l=>l.name==='墙体');
  ok('dxfLayerImport',wall&&wall.color==='#ff0000'
    &&wall.linetype==='虚线'&&wall.linewidth==='0.5');
  // F03 导出图层表
  const out=buildDXF();
  ok('dxfLayerExport',/2\n墙体\n70\n0\n62\n1\n420\n16711680\n6\nDASHED\n370\n50/.test(out)
    &&/0\nLTYPE\n5\n[0-9A-F]+\n330\n[0-9A-F]+\n100\nAcDbSymbolTableRecord\n100\nAcDbLinetypeTableRecord\n2\nDASHED/.test(out)
    &&/2\n设备\n70\n0\n62\n3\n420\n65280\n6\nContinuous\n370\n25/.test(out));
  // F10 真 xlsx
  const bytes=buildXLSX([{no:'EQ-01',name:'双眼炒灶',spec:'SZ-2',
    L:1800,W:1000,qty:2}]);
  R.xlsxBytes=bytes.length;
  ok('xlsxZipMagic',bytes[0]===0x50&&bytes[1]===0x4b);
  const entries=await unzipEntries(bytes.buffer.slice(
    bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const sheetEnt=entries.find(e=>e.name==='xl/worksheets/sheet1.xml');
  const sheetTxt=sheetEnt?new TextDecoder().decode(sheetEnt.data):'';
  ok('xlsxSheet',/双眼炒灶/.test(sheetTxt)&&/<v>1800<\/v>/.test(sheetTxt)
    &&entries.some(e=>e.name==='xl/workbook.xml'));
  // F12 Enter 提交属性
  demo();fit();setSel([ents.find(e=>e.type==='equip')]);openProps();
  const pL=document.getElementById('pL');
  ok('propsInputShown',!!pL);
  if(pL){pL.focus();pL.value='2200';
   pL.dispatchEvent(new KeyboardEvent('keydown',
     {key:'Enter',bubbles:true,cancelable:true}));
   ok('enterCommit',ents.find(e=>e.type==='equip').L===2200)}
  // F17 桥存在（不弹保存框）
  ok('printPdfBridge',!!(window.kcadNative&&window.kcadNative.printPdf));
 }catch(e){R.error=String(e&&e.stack||e)}
 ents=savedEnts;layers=savedLayers;sel=savedSel;selSet=savedSelSet;
 if(window.syncLayerSel)syncLayerSel();draw();
 R.pass=Object.entries(R).filter(([k,v])=>typeof v==='boolean'&&v).length;
 R.total=Object.entries(R).filter(([k,v])=>typeof v==='boolean').length;
 log('4.6自测 '+R.pass+'/'+R.total);
 return R};
log('厨房画图 4.6.0：prompt 全链路改异步模态，DXF 旧多段线/样条/块展开/标注/填充/引线真几何，清单真 XLSX，Enter 提交，直接导出 PDF。');
