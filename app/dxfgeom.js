// DXF 文本 -> 归一化设备几何。UMD：浏览器全局 dxfToGeom / Node require。
// 形状：{pts:[[x,y]..],closed,c,cm,sl} | {t:'c',x,y,r,c,cm,sl}
//       | {t:'text',x,y,h,str,rot,c,cm,sl}
//   c = 解析后颜色 '#rrggbb' 或 null（随设备图层）；cm = explicit|bylayer|byblock；
//   sl = 源图层名。颜色优先级：420 真彩 > 62 显式 > ByBlock(0) 继承 INSERT
//   解析色 > ByLayer(256/缺省) 取图层表色（420>62，负 62=关层取绝对值）。
// 坐标 x/y 各归一化 0..1（y 已翻转）。geom._aspect/_bbox/_units/_dropped 为
// 数组附加属性，JSON 序列化会丢——持久化靠 equip.geomAspect/geomBbox（v510 落盘）。
// bbox 净化：文字/点/IMAGE 不撑 bbox；冻结/关闭/Defpoints/图纸空间实体不进几何；
// HATCH 只取边界路径（种子点/圆心不连线）；远离主簇的离群形不删形、只排除
// bbox 并标 ob:1（归一化坐标可落在 0..1 外，渲染端应跳过/裁剪）。
// 修复2：嵌套 INSERT 全程 2x3 仿射矩阵复合（镜像+旋转/非均匀+旋转不拆解）；
// ATTDEF 有同名 ATTRIB 时不双份（无 ATTRIB 保留默认值，ENTITIES 直属 ATTDEF
// 是定义不渲染）；WIPEOUT 是遮罩不画假框；ACI 7 是前景色、设备语境映射为
// c=null 随设备图层（青），真彩白/ACI 255 保留原色。
(function(root){
'use strict';
// ACI 1-9 基色 + 250-255 灰阶（标准值）+ 10-249 色相/明度布局
// 与 v460 aciToHex 同表，保证图库预览/画布/整图导入三处同色。
const ACI_BASE=[[255,0,0],[255,255,0],[0,255,0],[0,255,255],[0,0,255],
 [255,0,255],[255,255,255],[128,128,128],[192,192,192]];
const ACI_GRAY=[51,102,153,204,229,255];
function aciRGB(i){
 if(i>=1&&i<=9)return ACI_BASE[i-1];
 if(i>=250&&i<=255){const v=ACI_GRAY[i-250];return[v,v,v]}
 const idx=i-10,hue=Math.floor(idx/10)*15,sub=idx%10;
 const sat=sub<5?1:0.5,lig=[0.5,0.65,0.35,0.8,0.25][sub%5];
 const c=(1-Math.abs(2*lig-1))*sat,x=c*(1-Math.abs((hue/60)%2-1)),m=lig-c/2;
 let r=0,g=0,b=0;const h=hue/60;
 if(h<1){r=c;g=x}else if(h<2){r=x;g=c}else if(h<3){g=c;b=x}
 else if(h<4){g=x;b=c}else if(h<5){r=x;b=c}else{r=c;b=x}
 return[Math.round((r+m)*255),Math.round((g+m)*255),Math.round((b+m)*255)]}
function aciHex(i){
 i=Math.abs(parseInt(i)||0);
 if(i<1||i>255)return null;
 const c=aciRGB(i);
 return '#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')}
function trueHex(v){
 const n=parseInt(v);if(!isFinite(n))return null;
 return '#'+(n&0xffffff).toString(16).padStart(6,'0')}
// DXF 字节 -> 文本：迷你转换 DXF 实测为 UTF-8 字节却声明 ANSI_936
// （储物柜-吊柜1000x400x600.dxf「吊柜」按 GBK 解成乱码，2026-12-29
// 同件双开实锤），故先 UTF-8 严格解：成功且含 CJK 即 UTF-8；失败或
// 无 CJK 且声明 ANSI_936/GBK 才按 GBK 解（真 GBK 字节极少能通过
// UTF-8 严格解）。字符串直通。
function decodeDxfText(input){
 if(typeof input==='string')return input;
 const u8=input instanceof Uint8Array?input:new Uint8Array(input);
 const hasGbk=typeof TextDecoder!=='undefined';
 if(u8.length>=3&&u8[0]===0xef&&u8[1]===0xbb&&u8[2]===0xbf)
  return new TextDecoder('utf-8').decode(u8.subarray(3));
 let head='';
 for(let i=0;i<Math.min(u8.length,8192);i++)head+=String.fromCharCode(u8[i]);
 const declGbk=/ANSI_936|GBK|GB2312|CP936/i.test(head);
 let utf8=null;
 try{utf8=new TextDecoder('utf-8',{fatal:true}).decode(u8)}catch(e){}
 if(utf8!==null&&/[\u4e00-\u9fff]/.test(utf8))return utf8;
 if(hasGbk&&declGbk){
  try{return new TextDecoder('gbk').decode(u8)}catch(e){}}
 if(utf8!==null)return utf8;
 if(hasGbk){try{return new TextDecoder('gbk').decode(u8)}catch(e2){}}
 return new TextDecoder('utf-8').decode(u8)}

// bulge 弧段采样：b=tan(扫角/4)，正值弧在行进方向右侧（DXF y 向上）
function bulgePts(p1,p2,b){
 if(!b||!isFinite(b))return[];
 const dx=p2[0]-p1[0],dy=p2[1]-p1[1],L=Math.hypot(dx,dy);
 if(L<1e-9)return[];
 const s=b*L/2,R=((L/2)*(L/2)+s*s)/(2*Math.abs(s));
 const ux=dx/L,uy=dy/L,nx=-uy,ny=ux; // 左法向
 const off=Math.sign(b)*(R-Math.abs(s));
 const cx=(p1[0]+p2[0])/2+nx*off,cy=(p1[1]+p2[1])/2+ny*off;
 const a1=Math.atan2(p1[1]-cy,p1[0]-cx),sweep=4*Math.atan(b);
 let steps=Math.max(4,Math.min(64,Math.ceil(Math.abs(sweep)/0.15)));
 if(steps%2)steps++; // 保证弧顶采样点
 const out=[];
 for(let i=1;i<steps;i++){const a=a1+sweep*i/steps;
  out.push([cx+R*Math.cos(a),cy+R*Math.sin(a)])}
 return out}
function expandBulges(pts,bulges,closed){
 if(!bulges||!bulges.some(b=>b))return pts;
 const out=[],n=pts.length,segs=closed?n:n-1;
 for(let i=0;i<segs;i++){
  const p1=pts[i],p2=pts[(i+1)%n];
  out.push(p1);
  for(const q of bulgePts(p1,p2,bulges[i]||0))out.push(q)}
 if(!closed)out.push(pts[n-1]);
 return out}
// B 样条（de Boor，含权重）：ctrl 控制点，knots 节点，weights 可空
function bsplinePts(ctrl,degree,knots,weights,closed){
 const n=ctrl.length;
 if(n<2)return ctrl.slice();
 let deg=Math.max(1,Math.min(degree||3,n-1));
 let kn=(knots&&knots.length>=n+deg+1)?knots.slice(0,n+deg+1):null;
 if(!kn){kn=[];for(let i=0;i<=deg;i++)kn.push(0);
  for(let i=1;i<n-deg;i++)kn.push(i/(n-deg));
  for(let i=0;i<=deg;i++)kn.push(1)}
 const w=ctrl.map((p,i)=>{const wi=(weights&&weights[i]>0)?weights[i]:1;
  return[p[0]*wi,p[1]*wi,wi]});
 const u0=kn[deg],u1=kn[n];
 if(!(u1>u0))return ctrl.slice();
 const steps=Math.max(16,Math.min(160,n*10)),out=[];
 for(let s=0;s<=steps;s++){
  const u=u0+(u1-u0)*s/steps;
  let k=deg;while(k<n-1&&u>=kn[k+1])k++;
  if(u>=u1)k=n-1;
  const d=[];
  for(let j=0;j<=deg;j++)d.push(w[k-deg+j].slice());
  for(let r=1;r<=deg;r++)for(let j=deg;j>=r;j--){
   const i=k-deg+j,den=kn[i+deg-r+1]-kn[i];
   const a=den>0?(u-kn[i])/den:0;
   for(let m=0;m<3;m++)d[j][m]=(1-a)*d[j-1][m]+a*d[j][m]}
  const p=d[deg];
  out.push([p[0]/p[2],p[1]/p[2]])}
 if(closed&&out.length>2){
  const a=out[0],b=out[out.length-1];
  if(Math.hypot(a[0]-b[0],a[1]-b[1])>1e-6)out.push(a.slice())}
 return out}
function arcPts(cx,cy,r,a1,a2,ccw){
 let sweep;
 if(ccw===false){sweep=-(((a1-a2)%(2*Math.PI)+2*Math.PI)%(2*Math.PI));
  if(sweep===0)sweep=-2*Math.PI}
 else{sweep=((a2-a1)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  if(sweep===0)sweep=2*Math.PI}
 const steps=Math.max(4,Math.min(128,Math.ceil(Math.abs(sweep)/0.12)));
 const out=[];
 for(let i=0;i<=steps;i++){const a=a1+sweep*i/steps;
  out.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}
 return out}
function ellipsePts(cx,cy,mx,my,ratio,a1,a2,ccw){
 const rx=Math.hypot(mx,my),ry=rx*(ratio||0.5);
 const rot=Math.atan2(my,mx||1);
 let sweep;
 if(ccw===false){sweep=-(((a1-a2)%(2*Math.PI)+2*Math.PI)%(2*Math.PI));
  if(sweep===0)sweep=-2*Math.PI}
 else{sweep=((a2-a1)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  if(sweep===0)sweep=2*Math.PI}
 const steps=Math.max(8,Math.min(128,Math.ceil(Math.abs(sweep)/0.12)));
 const out=[];
 for(let i=0;i<=steps;i++){const a=a1+sweep*i/steps;
  const lx=rx*Math.cos(a),ly=ry*Math.sin(a);
  out.push([cx+lx*Math.cos(rot)-ly*Math.sin(rot),
            cy+lx*Math.sin(rot)+ly*Math.cos(rot)])}
 return{pts:out,full:Math.abs(Math.abs(sweep)-2*Math.PI)<1e-9}}

// HATCH 边界路径解析：入参实体组码对 [[code,val]...]，出参 [pts,...]（每环闭合）
// 只读 91 之后的边界定义；98 种子点与图案定义一律不读，杜绝星形乱线。
function hatchBoundaries(pairs){
 let i=pairs.findIndex(p=>p[0]==='91');
 if(i<0)return[];
 const nPaths=parseInt(pairs[i][1])||0;i++;
 const peek=()=>i<pairs.length?pairs[i][0]:null;
 const read=code=>{ // 跳过无关组码直到目标（边界定义内顺序固定）
  while(i<pairs.length&&pairs[i][0]!==code){
   if(pairs[i][0]==='98')return null;i++}
  if(i>=pairs.length)return null;
  return pairs[i++][1]};
 const num=code=>{const v=read(code);return v===null?0:parseFloat(v)};
 const rings=[];
 for(let pi=0;pi<nPaths;pi++){
  const flags=parseInt(read('92'))||0;
  let pts=[];
  if(flags&2){ // 多段线边界
   read('72');const closed=parseInt(read('73'))!==0;
   const nv=parseInt(read('93'))||0;
   const verts=[],bulges=[];
   for(let v=0;v<nv;v++){
    const x=num('10'),y=num('20');verts.push([x,y]);
    bulges.push(peek()==='42'?parseFloat(pairs[i++][1]):0)}
   pts=expandBulges(verts,bulges,closed);
  }else{
   const ne=parseInt(read('93'))||0;
   for(let ei=0;ei<ne;ei++){
    const et=parseInt(read('72'))||0;let seg=[];
    if(et===1){const x1=num('10'),y1=num('20'),x2=num('11'),y2=num('21');
     seg=[[x1,y1],[x2,y2]]}
    else if(et===2){const cx=num('10'),cy=num('20'),r=num('40');
     const s=num('50')*Math.PI/180,e=num('51')*Math.PI/180;
     const ccw=parseInt(read('73'))!==0;
     seg=arcPts(cx,cy,r,s,e,ccw)}
    else if(et===3){const cx=num('10'),cy=num('20');
     const mx=num('11'),my=num('21'),ratio=num('40');
     const s=num('50'),e=num('51');
     const ccw=parseInt(read('73'))!==0;
     seg=ellipsePts(cx,cy,mx,my,ratio,s,e,ccw).pts}
    else if(et===4){const deg=parseInt(read('94'))||3;
     const rational=parseInt(read('73'))!==0;
     const periodic=parseInt(read('74'))!==0;
     const nk=parseInt(read('95'))||0,knots=[];
     for(let k2=0;k2<nk;k2++)knots.push(num('40'));
     const nc=parseInt(read('96'))||0,ctrl=[],weights=[];
     for(let c2=0;c2<nc;c2++){ctrl.push([num('10'),num('20')]);
      weights.push(rational&&peek()==='42'?parseFloat(pairs[i++][1]):1)}
     const nf=parseInt(read('97'))||0;
     for(let f=0;f<nf;f++){read('11');read('21')}
     seg=bsplinePts(ctrl,deg,knots,weights,periodic)}
    for(const q of seg){
     const last=pts[pts.length-1];
     if(last&&Math.hypot(last[0]-q[0],last[1]-q[1])<1e-9)continue;
     pts.push(q)}}}
  // 路径后可选 97 源对象数 + 330 引用
  if(peek()==='97'){const ns=parseInt(pairs[i++][1])||0;
   for(let s2=0;s2<ns&&peek()==='330';s2++)i++}
  pts=pts.filter(p=>isFinite(p[0])&&isFinite(p[1]));
  if(pts.length>2)rings.push(pts)}
 return rings}

// HATCH 图案线：迷你置物架同件双开实测填充竖线可见（间距 47.24mm、
// 53=90°），只画边界会缺整排填充线。解析 78 图案族（53 角/43,44 基点/
// 45,46 线距向量，线距已是世界单位不乘 41 比例），直线族裁剪到边界环
// （奇偶配对交点）；实心填充（70=1/SOLID）不生成线。虚线族按实线近似。
function hatchPatternLines(pairs,rings){
 const get=(code,from)=>{for(let i=from;i<pairs.length;i++)
  if(pairs[i][0]===code)return[i,parseFloat(pairs[i][1])];return[-1,0]};
 const [,solid]=get('70',0);
 const [iName]=get('2',0);
 const name=iName>=0?String(pairs[iName][1]).trim().toUpperCase():'';
 if(solid===1||name==='SOLID')return[];
 const [i78,nFam]=get('78',0);
 if(i78<0||!nFam)return[];
 let i=i78+1;const out=[];
 // 边界包围盒（线数上限防爆）
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 for(const ring of rings)for(const q of ring){
  x0=Math.min(x0,q[0]);y0=Math.min(y0,q[1]);
  x1=Math.max(x1,q[0]);y1=Math.max(y1,q[1])}
 const diag=Math.hypot(x1-x0,y1-y0)||1;
 for(let f=0;f<nFam;f++){
  const vals={};
  for(const code of['53','43','44','45','46','79']){
   const [j,v]=get(code,i);if(j<0){vals[code]=0;continue}
   vals[code]=v;i=j+1}
  const nd=Math.max(0,Math.min(20,vals['79']|0));
  for(let d=0;d<nd;d++){const [j]=get('49',i);if(j>=0)i=j+1}
  const ang=vals['53']*Math.PI/180;
  const dir=[Math.cos(ang),Math.sin(ang)];
  let off=[vals['45'],vals['46']];
  const offLen=Math.hypot(off[0],off[1]);
  if(offLen<diag/2000)continue;
  if(offLen<diag/400){const k=(diag/400)/offLen;off=[off[0]*k,off[1]*k]}
  const base=[vals['43'],vals['44']];
  // k 范围：基点投影到法向，覆盖 bbox
  const nrm=[-dir[1],dir[0]];
  const proj=p=>(p[0]-base[0])*nrm[0]+(p[1]-base[1])*nrm[1];
  const offProj=off[0]*nrm[0]+off[1]*nrm[1];
  if(Math.abs(offProj)<1e-9)continue;
  const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(proj);
  let kMin=Math.ceil(Math.min(...corners)/offProj);
  let kMax=Math.floor(Math.max(...corners)/offProj);
  if(kMin>kMax)[kMin,kMax]=[kMax,kMin];
  if(kMax-kMin>400){const mid=(kMin+kMax)/2;kMin=mid-200;kMax=mid+200}
  for(let k=kMin;k<=kMax;k++){
   const p0=[base[0]+off[0]*k,base[1]+off[1]*k];
   // 与各环求交，参数 t 沿 dir 排序奇偶配对
   const ts=[];
   for(const ring of rings){
    for(let e=0;e<ring.length;e++){
     const a=ring[e],b=ring[(e+1)%ring.length];
     const ex=b[0]-a[0],ey=b[1]-a[1];
     const den=dir[0]*ey-dir[1]*ex;
     if(Math.abs(den)<1e-12)continue;
     const dx=a[0]-p0[0],dy=a[1]-p0[1];
     const t=(dx*ey-dy*ex)/den,u=(dx*dir[1]-dy*dir[0])/den;
     if(u>=0&&u<1)ts.push(t)}}
   ts.sort((a,b)=>a-b);
   for(let s=0;s+1<ts.length;s+=2){
    if(ts[s+1]-ts[s]<diag*1e-6)continue;
    out.push([[p0[0]+dir[0]*ts[s],p0[1]+dir[1]*ts[s]],
              [p0[0]+dir[0]*ts[s+1],p0[1]+dir[1]*ts[s+1]]]);
    if(out.length>2000)return out}}}
 return out}
function dxfToGeom(t){
 const rawLines=String(t).split(/\r?\n/);
 const pairs=[]; // [code, value]，容忍空行/错位行重同步
 for(let i=0;i<rawLines.length;i++){
  const code=rawLines[i].trim();
  if(!/^-?\d+$/.test(code))continue;
  pairs.push([code,(rawLines[i+1]||'').replace(/\r$/,'')]);i++}
 const layerDefs=new Map(); // UPPER name -> {name,color,off,frozen}
 const styleDefs=new Map(); // UPPER style -> {h,wf} 固定字高/宽度因子
 let insUnits=0;
 const dropped={};
 const drop=k=>{dropped[k]=(dropped[k]||0)+1};
 // 实体 -> 原始形状（带颜色规格，未解析 ByBlock/0 层继承）
 const specOf=e=>{
  const sl=e.layer||'0';
  if(e.trueColor)return{c:e.trueColor,cm:'explicit',sl};
  if(e.colorACI!==undefined&&e.colorACI!==256&&e.colorACI!==0)
   return{c:aciHex(e.colorACI),cm:'explicit',sl,
     aci:Math.abs(parseInt(e.colorACI)||0)};
  if(e.colorACI===0)return{c:null,cm:'byblock',sl};
  return{c:null,cm:'bylayer',sl}};
 const ocsApply=(e,shapes)=>{
  const nz=e.ocsZ===undefined?1:e.ocsZ,nx=e.ocsX||0,ny=e.ocsY||0;
  if(Math.abs(nx)<1e-9&&Math.abs(ny)<1e-9&&Math.abs(nz-1)<1e-9)return shapes;
  const nl=Math.hypot(nx,ny,nz)||1,N=[nx/nl,ny/nl,nz/nl];
  let Ax;
  if(Math.abs(N[0])<1/64&&Math.abs(N[1])<1/64)
   Ax=[N[2],0,-N[0]]; // (0,1,0)xN
  else Ax=[-N[1],N[0],0]; // (0,0,1)xN
  const al=Math.hypot(Ax[0],Ax[1],Ax[2])||1;Ax=Ax.map(v=>v/al);
  const Ay=[N[1]*Ax[2]-N[2]*Ax[1],N[2]*Ax[0]-N[0]*Ax[2],N[0]*Ax[1]-N[1]*Ax[0]];
  const T=q=>[q[0]*Ax[0]+q[1]*Ay[0],q[0]*Ax[1]+q[1]*Ay[1]];
  if(Math.abs(N[2])<0.999)drop('OCS非轴向法向按投影变换');
  return shapes.map(sh=>{
   if(sh.t==='c'){const q=T([sh.x,sh.y]);return{...sh,x:q[0],y:q[1]}}
   if(sh.t==='text'){const q=T([sh.x,sh.y]);
    const d=T([Math.cos(sh.rot||0),Math.sin(sh.rot||0)]);
    let rot=Math.atan2(d[1],d[0]);
    const mir=Ax[0]*Ay[1]-Ax[1]*Ay[0]<0;
    if(mir){while(rot>Math.PI/2)rot-=Math.PI;while(rot<=-Math.PI/2)rot+=Math.PI}
    return{...sh,x:q[0],y:q[1],rot,ha:mir?(sh.ha===1?3:sh.ha===3?1:sh.ha):sh.ha}}
   return{...sh,pts:sh.pts.map(T)}})};
 const entShapesRaw=e=>{
  const sp=specOf(e);
  const P=pts=>({pts,closed:false,...sp});
  switch(e._t){
   case 'LINE':
    if(e.x!==undefined&&e.x2!==undefined)
     return[P([[e.x,e.y],[e.x2,e.y2]])];
    return[];
   case 'CIRCLE':
    if(e.x!==undefined&&e.r)return[{t:'c',x:e.x,y:e.y,r:e.r,...sp}];
    return[];
   case 'ARC':
    if(e.x!==undefined&&e.r)return[P(arcPts(e.x,e.y,e.r,
     (e.a1||0)*Math.PI/180,(e.a2===undefined?360:e.a2)*Math.PI/180,true))];
    return[];
   case 'LWPOLYLINE':case 'POLYLINE':
    if(e.pts&&e.pts.length>1)
     return[{pts:expandBulges(e.pts,e.bulges,!!e.closed),
       closed:!!e.closed,...sp}];
    return[];
   case 'SPLINE':{
    const closed=!!(e.flags&1)||!!(e.flags&2);
    if(e.pts&&e.pts.length>1)
     return[{pts:bsplinePts(e.pts,e.degree,e.knots,e.weights,closed),
       closed,...sp}];
    if(e.fit&&e.fit.length>1)
     return[{pts:e.fit,closed,...sp}];
    return[]}
   case 'ELLIPSE':
    if(e.x!==undefined){
     const r=ellipsePts(e.x,e.y,e.x2||0,e.y2||0,e.ratio,
      e.p1||0,e.p2===undefined?2*Math.PI:e.p2,true);
     return[{pts:r.pts,closed:r.full,...sp}]}
    return[];
   case 'SOLID':case '3DFACE':case 'TRACE':
    if(e.x!==undefined&&e.x2!==undefined){
     const pts=[[e.x,e.y],[e.x2,e.y2]];
     if(e.x4!==undefined)pts.push([e.x4,e.y4]);
     if(e.x3!==undefined&&(e.x3!==e.x4||e.y3!==e.y4))pts.push([e.x3,e.y3]);
     return[{pts,closed:true,...sp}]}
    return[];
   case 'POINT':
    if(e.x!==undefined)return[{t:'c',x:e.x,y:e.y,r:1,nb:1,...sp}];
    return[];
   case 'TEXT':case 'MTEXT':case 'ATTRIB':case 'ATTDEF':{
    const clean=t=>String(t||'')
     .replace(/\\U\+([0-9A-Fa-f]{4})/g,(m,h)=>String.fromCharCode(parseInt(h,16)))
     .replace(/\{[^}]*\}/g,'')
     .replace(/\\[A-Za-z][^;]*;/g,'').replace(/<[^>]*>/g,'').trim();
    const lines=String(e.text||'').split(/\\P/).map(clean).filter(Boolean);
    const str=lines.join(' ');
    if(!str||e.x===undefined)return[];
    const sty=styleDefs.get(String(e.style||'').toUpperCase());
    const ax=((e.align||e.valign)&&e.x2!==undefined)?e.x2:e.x;
    const ay=((e.align||e.valign)&&e.y2!==undefined)?e.y2:e.y;
    const sh={t:'text',x:ax,y:ay,h:e.h||(sty&&sty.h)||0,str:str.slice(0,80),
      lines:lines.length>1?lines:undefined,
      ha:e.align||0,va:e.valign||0,attach:e.attach||0,
      boxW:e.boxW||0,wf:e.wf||(sty&&sty.wf)||1,
      rot:(e.a1||0)*Math.PI/180,nb:1,...sp};
    if(!sh.h)sh.hDef=1;
    if(e._t==='ATTDEF'){sh.attdef=1;sh.tag=e.tag||''}
    if(e._t==='ATTRIB')sh.tag=e.tag||'';
    return[sh]}
   case 'HATCH':{
    let rings=hatchBoundaries(e._pairs||[]);
    if(!rings.length&&(e._pts||[]).length>2)
     rings=[e._pts]; // 非标准HATCH无91边界定义:退回点列
    if(!rings.length){drop('HATCH无边界');return[]}
    const pat=hatchPatternLines(e._pairs||[],rings);
    return[...rings.map(pts=>({pts,closed:true,hatch:1,...sp})),
     ...pat.map(pts=>({pts,closed:false,hatch:2,...sp}))]}
   case 'DIMENSION':case 'LEADER':case 'MLEADER':
    drop(e._t+'不进设备几何');return[];
   case 'IMAGE':drop('IMAGE');return[];
   case 'WIPEOUT':drop('WIPEOUT遮罩不渲染');return[]; // 遮罩非设备线框，禁止假框
   case 'XLINE':case 'RAY':drop(e._t+'无限线');return[];
   default:{
    // 代理等不支持实体：有坐标点则给占位框并计数，禁止静默消失
    const pts=(e._pts||[]).filter(p=>isFinite(p[0])&&isFinite(p[1]));
    if(pts.length>=2){
     let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
     pts.forEach(p=>{x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);
      x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])});
     if(x1>x0||y1>y0){drop(e._t+'占位框');
      return[{pts:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],closed:true,...sp}]}}
    drop(e._t);return[]}}};
 const entShapes=e=>ocsApply(e,entShapesRaw(e));
 const blocks=new Map(); // UPPER -> {bx,by,items:[{sh}|{ins}]}
 const direct=[]; // {sh}|{ins}，ENTITIES 顺序
 let section=null,tableName=null,cur=null,curBlock=null,headerVar=null;
 let lastIns=null,lastInsSink=null; // INSERT 后紧跟的 ATTRIB 归属（SEQEND 止）
 const flush=()=>{
  if(!cur)return;const e=cur;cur=null;
  if(section==='TABLES'){
   if(e._t==='STYLE'&&e.name)
    styleDefs.set(e.name.toUpperCase(),{h:e.fixedH||0,wf:e.wf||1});
   if(e._t==='LAYER'&&e.name)
    layerDefs.set(e.name.toUpperCase(),{name:e.name,
     color:e.trueColor||aciHex(e.colorACI),
     aci:e.trueColor?null:Math.abs(parseInt(e.colorACI)||0),
     off:e.colorACI!==undefined&&e.colorACI<0,
     frozen:!!(e.flags&1)});
   return}
  if(e._t==='BLOCK'){
   lastIns=null;lastInsSink=null;
   curBlock={bx:e.x||0,by:e.y||0,items:[]};
   if(e.name)blocks.set(e.name.toUpperCase(),curBlock);
   return}
  if(e._t==='ENDBLK'){curBlock=null;lastIns=null;lastInsSink=null;return}
  const sink=section==='BLOCKS'&&curBlock?curBlock.items:
    section==='ENTITIES'?direct:null;
  if(!sink){lastIns=null;lastInsSink=null;return}
  if(e.paper){drop('图纸空间');lastIns=null;lastInsSink=null;return}
  if(e._t==='INSERT'&&e.name){
   const item={ins:{name:e.name,x:e.x||0,y:e.y||0,
    sx:e.sx===undefined?1:e.sx,
    sy:e.sy===undefined?(e.sx===undefined?1:e.sx):e.sy,
    rot:(e.a1||0)*Math.PI/180,
    cols:Math.max(1,e.cols||1),rows:Math.max(1,e.rows||1),
    colSp:e.colSp||0,rowSp:e.rowSp||0,attribTags:[],...specOf(e)}};
   sink.push(item);lastIns=item.ins;lastInsSink=sink;
   return}
  if(e._t==='ATTRIB'&&lastIns&&sink===lastInsSink){
   // 属性值实体本身照常进几何（坐标已在所属空间），同时登记 tag，
   // 展开块时同名 ATTDEF 默认值不再双份
   lastIns.attribTags.push(e.tag||'');
   for(const sh of entShapes(e))sink.push({sh});
   return}
  lastIns=null;lastInsSink=null;
  if(e._t==='ATTDEF'&&section==='ENTITIES'){
   drop('ATTDEF定义不渲染');return} // 定义只在块内，模型空间直属不显示
  for(const sh of entShapes(e))sink.push({sh})};
 for(const[code,valRaw]of pairs){
  const val=valRaw.trim();
  if(code==='0'&&val==='SECTION'){section='?';continue}
  if(code==='0'&&val==='ENDSEC'){flush();section=null;tableName=null;
   curBlock=null;lastIns=null;lastInsSink=null;continue}
  if(section==='?'&&code==='2'){section=val;continue}
  if(section==='HEADER'){
   if(code==='9')headerVar=val;
   else if(headerVar==='$INSUNITS'&&code==='70')insUnits=parseInt(val)||0;
   continue}
  if(section==='TABLES'){
   if(code==='0'&&val==='TABLE'){flush();tableName='?';continue}
   if(code==='0'&&val==='ENDTAB'){flush();tableName=null;continue}
   if(tableName==='?'&&code==='2'){tableName=val;continue}
   if(tableName!=='LAYER'&&tableName!=='STYLE')continue;
   if(code==='0'){flush();cur={_t:val};continue}
   if(!cur)continue;
   if(code==='2')cur.name=val;
   else if(code==='62')cur.colorACI=parseInt(val);
   else if(code==='420')cur.trueColor=trueHex(val);
   else if(code==='70')cur.flags=parseInt(val);
   else if(code==='40'&&cur._t==='STYLE')cur.fixedH=parseFloat(val);
   else if(code==='41'&&cur._t==='STYLE')cur.wf=parseFloat(val);
   continue}
  if(section!=='ENTITIES'&&section!=='BLOCKS')continue;
  if(code==='0'){
   if(val==='VERTEX'){if(cur&&cur._t==='POLYLINE')cur._v={};continue}
   if(val==='SEQEND'){flush();lastIns=null;lastInsSink=null;continue}
   flush();cur={_t:val,_pairs:[],_pts:[]};continue}
  if(!cur)continue;
  cur._pairs.push([code,valRaw]);
  const num=parseFloat(val),tgt=cur._v||cur;
  if(code==='8')tgt.layer=val;
  else if(code==='62')tgt.colorACI=parseInt(val);
  else if(code==='420')tgt.trueColor=trueHex(val);
  else if(code==='67')cur.paper=parseInt(val)===1;
  else if(code==='2'&&(cur._t==='INSERT'||cur._t==='BLOCK'))cur.name=val;
  else if(code==='2'&&(cur._t==='ATTDEF'||cur._t==='ATTRIB'))cur.tag=val;
  else if(code==='10'){tgt.x=num;
   if(['LWPOLYLINE','SPLINE'].includes(cur._t))
    (cur.pts=cur.pts||[]).push([num,0]);
   else if(cur._v)(cur.pts=cur.pts||[]).push([num,0]);
   cur._pts.push([num,0])}
  else if(code==='20'){tgt.y=num;
   if((['LWPOLYLINE','SPLINE'].includes(cur._t)||cur._v)&&
      cur.pts&&cur.pts.length)cur.pts[cur.pts.length-1][1]=num;
   if(cur._pts.length)cur._pts[cur._pts.length-1][1]=num}
  else if(code==='11'){cur.x2=num;
   if(cur._t==='SPLINE')(cur.fit=cur.fit||[]).push([num,0]);
   cur._pts.push([num,0])}
  else if(code==='21'){cur.y2=num;
   if(cur._t==='SPLINE'&&cur.fit&&cur.fit.length)
    cur.fit[cur.fit.length-1][1]=num;
   if(cur._pts.length)cur._pts[cur._pts.length-1][1]=num}
  else if(code==='12'){cur.x3=num;cur._pts.push([num,0])}
  else if(code==='22'){cur.y3=num;
   if(cur._pts.length)cur._pts[cur._pts.length-1][1]=num}
  else if(code==='13'){cur.x4=num;cur._pts.push([num,0])}
  else if(code==='23'){cur.y4=num;
   if(cur._pts.length)cur._pts[cur._pts.length-1][1]=num}
  else if(code==='14')cur.x4=num;
  else if(code==='24')cur.y4=num;
  else if(code==='44'&&cur._t==='INSERT')cur.colSp=num;
  else if(code==='45'&&cur._t==='INSERT')cur.rowSp=num;
  else if(code==='41'){
   if(cur._t==='INSERT')cur.sx=num;
   else if(cur._t==='ELLIPSE')cur.p1=num;
   else if(cur._t==='MTEXT')cur.boxW=num;
   else if(/TEXT|ATTRIB|ATTDEF/.test(cur._t))cur.wf=parseFloat(val);
   else if(cur._t==='SPLINE')(cur.weights=cur.weights||[]).push(num)}
  else if(code==='42'){
   if(cur._t==='INSERT')cur.sy=num;
   else if(cur._t==='ELLIPSE')cur.p2=num;
   else if(cur._t==='LWPOLYLINE'||cur._v){
    (cur.bulges=cur.bulges||[]);
    const idx=(cur.pts||[]).length-1;
    if(idx>=0)cur.bulges[idx]=num}}
  else if(code==='40'){
   if(cur._t==='ELLIPSE')cur.ratio=num;
   else if(cur._t==='SPLINE')(cur.knots=cur.knots||[]).push(num);
   else if(/TEXT|ATTRIB|ATTDEF/.test(cur._t))cur.h=num;
   else if(cur._t!=='LWPOLYLINE')cur.r=num}
  else if(code==='50')cur.a1=num;
  else if(code==='51')cur.a2=num;
  else if(code==='1')cur.text=(cur.text||'')+valRaw;
  else if(code==='3'&&/TEXT/.test(cur._t))cur.text=(cur.text||'')+valRaw;
  else if(code==='70'){
   cur.flags=parseInt(val);
   if(cur._t==='LWPOLYLINE'||cur._t==='POLYLINE')cur.closed=!!(cur.flags&1);
   if(cur._t==='INSERT')cur.cols=cur.flags}
  else if(code==='71'){
   if(cur._t==='SPLINE')cur.degree=parseInt(val);
   else if(cur._t==='INSERT')cur.rows=parseInt(val);
   else if(cur._t==='MTEXT')cur.attach=parseInt(val)}
  else if(code==='72'&&/^(TEXT|ATTRIB|ATTDEF)$/.test(cur._t))cur.align=parseInt(val); // MTEXT 72=书写方向，非对齐
  else if(code==='73'&&/^(TEXT|ATTRIB|ATTDEF)$/.test(cur._t))cur.valign=parseInt(val); // MTEXT 73=行距样式，非垂直对齐
  else if(code==='7')cur.style=val;
  else if(code==='210')cur.ocsX=num;
  else if(code==='220')cur.ocsY=num;
  else if(code==='230')cur.ocsZ=num;
 }
 flush();
 // 颜色/图层解析：ctx={layer,color} 为 INSERT 上下文（顶层 null）
 const layerHidden=name=>{
  if(!name)return false;
  if(name.toUpperCase()==='DEFPOINTS')return true;
  const d=layerDefs.get(name.toUpperCase());
  return !!(d&&(d.off||d.frozen))};
 const resolve=(sp,ctx)=>{
  let sl=sp.sl||'0';
  if(sl==='0'&&ctx&&ctx.layer)sl=ctx.layer;
  // ACI 7=前景色（黑/白随背景）：设备语境映射 null 随设备图层青，
  // 不画白线混墙线；420 真彩白与 ACI 255 不在此列
  // 真彩纯黑同前景色：黑底不可见，映射 null 随设备青（近黑深色保留）
  const fg=c=>(c&&c.toLowerCase()==='#000000')?null:c;
  if(sp.cm==='explicit')
   return{c:sp.aci===7?null:fg(sp.c),cm:'explicit',sl};
  if(sp.cm==='byblock')
   return{c:ctx?fg(ctx.color):null,cm:'byblock',sl};
  const d=layerDefs.get(sl.toUpperCase());
  return{c:d?(d.aci===7?null:fg(d.color)):null,cm:'bylayer',sl}};
 const shapes=[];
 // 2x3 仿射矩阵 [a,b,c,d,e,f]：x'=a·x+c·y+e，y'=b·x+d·y+f。
 // 嵌套 INSERT 全程矩阵复合，不拆缩放/旋转/镜像（拆解在镜像+旋转、
 // 非均匀+旋转下必然丢剪切分量）。
 const IDENT=[1,0,0,1,0,0];
 const matMul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],
  m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],
  m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]]; // m∘n
 const matPt=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
 const xfShape=(sh,m)=>{
  if(sh.t==='c'){
   const kx=Math.hypot(m[0],m[1]),ky=Math.hypot(m[2],m[3]);
   const dot=m[0]*m[2]+m[1]*m[3];
   const p=matPt(m,[sh.x,sh.y]);
   if(Math.abs(kx-ky)<=1e-9*Math.max(kx,ky,1e-12)&&
      Math.abs(dot)<=1e-9*kx*ky)
    return{t:'c',x:p[0],y:p[1],r:sh.r*kx};
   const pts=[]; // 非相似变换：圆变椭圆，采样变换
   for(let i=0;i<64;i++){const a=i/64*2*Math.PI;
    pts.push(matPt(m,[sh.x+sh.r*Math.cos(a),sh.y+sh.r*Math.sin(a)]))}
   return{pts,closed:true}}
  if(sh.t==='text'){
   const p=matPt(m,[sh.x,sh.y]),al=sh.rot||0;
   const ca=Math.cos(al),sa=Math.sin(al);
   const dir=[m[0]*ca+m[2]*sa,m[1]*ca+m[3]*sa];
   let rot=Math.atan2(dir[1],dir[0]);
   // 镜像（det<0）字形不可镜像绘制：方向归一到可读半圈，位置仍精确
   if(m[0]*m[3]-m[1]*m[2]<0){
    while(rot>Math.PI/2)rot-=Math.PI;
    while(rot<=-Math.PI/2)rot+=Math.PI}
   const k=Math.hypot(-m[0]*sa+m[2]*ca,-m[1]*sa+m[3]*ca);
   const mir=m[0]*m[3]-m[1]*m[2]<0;
   return{t:'text',x:p[0],y:p[1],h:(sh.h||0)*k,str:sh.str,rot,
    lines:sh.lines,ha:mir?(sh.ha===1?3:sh.ha===3?1:sh.ha||0):sh.ha||0,
    va:sh.va||0,attach:sh.attach||0,boxW:(sh.boxW||0)*k,
    wf:sh.wf||1,hDef:sh.hDef}}
  return{pts:sh.pts.map(p=>matPt(m,p)),closed:!!sh.closed}};
 const emitShape=(sh,m,ctx)=>{
  const r=resolve(sh,ctx);
  if(layerHidden(r.sl)){drop('隐藏/冻结/Defpoints层');return}
  const out=xfShape(sh,m);
  out.c=r.c;out.cm=r.cm;out.sl=r.sl;
  if(sh.nb)out.nb=1;
  if(sh.hatch)out.hatch=sh.hatch;
  shapes.push(out)};
 const expand=(ins,parentMat,ctx,depth,stack)=>{
  const r=resolve(ins,ctx);
  if(layerHidden(r.sl)){drop('INSERT在隐藏层');return}
  const blk=blocks.get(String(ins.name).toUpperCase());
  if(!blk){drop('INSERT未定义块');return}
  if(depth>16||stack.includes(ins.name.toUpperCase())){
   drop('INSERT嵌套截断');return}
  const c=Math.cos(ins.rot),sn=Math.sin(ins.rot);
  const childCtx={layer:r.sl,color:r.c};
  const tags=ins.attribTags||[];
  for(let row=0;row<ins.rows;row++)for(let col=0;col<ins.cols;col++){
   // MINSERT 格点偏移在父空间按本 INSERT 旋转（不缩放，DXF 语义）
   const ox=ins.x+(col*ins.colSp)*c-(row*ins.rowSp)*sn;
   const oy=ins.y+(col*ins.colSp)*sn+(row*ins.rowSp)*c;
   // local = T(ox,oy)·R(rot)·S(sx,sy)·T(-基点)
   const a=c*ins.sx,b=sn*ins.sx,cc=-sn*ins.sy,d=c*ins.sy;
   const local=[a,b,cc,d,ox-(a*blk.bx+cc*blk.by),oy-(b*blk.bx+d*blk.by)];
   const total=matMul(parentMat,local);
   for(const item of blk.items){
    if(item.sh){
     if(item.sh.attdef&&tags.length&&
        (tags.includes(item.sh.tag||'')||tags.includes(''))){
      drop('ATTDEF被ATTRIB替代');continue}
     emitShape(item.sh,total,childCtx)}
    else expand(item.ins,total,childCtx,depth+1,
     [...stack,ins.name.toUpperCase()])}}};
 let items=direct;
 if(!items.length){
  const ms=blocks.get('*MODEL_SPACE');
  if(ms&&ms.items.length)items=ms.items}
 for(const item of items){
  if(item.sh){
   if(item.sh.attdef){drop('ATTDEF定义不渲染');continue}
   emitShape(item.sh,IDENT,null)}
  else expand(item.ins,IDENT,null,0,[])}
 if(!shapes.length)return null;
 // 去重：同位重复形只画一遍（HATCH边界环与原边界、重复LINE、双外框）。
 // 量化步长取全形包围盒对角 1e-4；闭合环按旋转/反向规范化，HATCH环让位于原边界。
 {let a=1e18,b=1e18,c2=-1e18,d2=-1e18;
  for(const g of shapes){const pts=g.pts||[[g.x||0,g.y||0]];
   for(const q of pts){a=Math.min(a,q[0]);b=Math.min(b,q[1]);
    c2=Math.max(c2,q[0]);d2=Math.max(d2,q[1])}}
  const diag=Math.hypot(c2-a,d2-b)||1,step=diag*1e-4;
  const Q=v=>Math.round(v/step);
  const keyOf=g=>{
   if(g.t==='c')return'c|'+Q(g.x)+'|'+Q(g.y)+'|'+Q(g.r);
   if(g.t==='text')return't|'+Q(g.x)+'|'+Q(g.y)+'|'+g.str;
   let pts=g.pts.map(q=>Q(q[0])+','+Q(q[1]));
   // 去掉闭合重复尾点
   if(pts.length>1&&pts[0]===pts[pts.length-1])pts=pts.slice(0,-1);
   const rev=pts.slice().reverse();
   let best=null;
   const rots=arr=>{const out=[];for(let i=0;i<arr.length;i++)
    out.push(arr.slice(i).concat(arr.slice(0,i)).join(';'));return out};
   const cands=g.closed?[...rots(pts),...rots(rev)]
    :[pts.join(';'),rev.join(';')];
   best=cands.sort()[0];
   return'p|'+(g.closed?1:0)+'|'+best};
  const seen=new Map();let dupN=0;
  for(let i=0;i<shapes.length;i++){
   const g=shapes[i],k=keyOf(g);
   if(seen.has(k)){dupN++;
    const prev=shapes[seen.get(k)];
    if(prev&&prev.hatch&&!g.hatch)shapes[seen.get(k)]=g;
    shapes[i]=null}
   else seen.set(k,i)}
  if(dupN){dropped['重复形去重']=dupN;
   for(let i=shapes.length-1;i>=0;i--)if(!shapes[i])shapes.splice(i,1)}}
 // bbox 净化：文字/点不撑；离群形不删形、只排除 bbox 并标 ob
 const shapeBox=g=>{
  if(g.t==='c')return[g.x-g.r,g.y-g.r,g.x+g.r,g.y+g.r];
  if(g.t==='text')return[g.x,g.y,g.x+(g.h||100),g.y+(g.h||100)];
  let a=1e18,b=1e18,c2=-1e18,d=-1e18;
  for(const p of g.pts){a=Math.min(a,p[0]);b=Math.min(b,p[1]);
   c2=Math.max(c2,p[0]);d=Math.max(d,p[1])}
  return[a,b,c2,d]};
 let solid=shapes.filter(g=>!g.nb);
 if(!solid.length)solid=shapes.slice();
 const allSolid=solid.slice();
 const median=a=>{const s=a.slice().sort((x,y)=>x-y);
  return s.length?s[Math.floor(s.length/2)]:0};
 for(let iter=0;iter<2&&solid.length>=4;iter++){
  const boxes=solid.map(shapeBox);
  const centers=boxes.map(b=>[(b[0]+b[2])/2,(b[1]+b[3])/2]);
  const mx=median(centers.map(c=>c[0])),my=median(centers.map(c=>c[1]));
  const dists=centers.map(c=>Math.hypot(c[0]-mx,c[1]-my));
  const diags=boxes.map(b=>Math.hypot(b[2]-b[0],b[3]-b[1]));
  const scale=Math.max(median(dists),median(diags)*0.5,1e-9);
  const thr=Math.max(12*scale,median(diags)*8);
  const keep=solid.filter((g,i)=>{
   const b=boxes[i];
   const containsMedian=b[0]<=mx&&mx<=b[2]&&b[1]<=my&&my<=b[3];
   return dists[i]<=thr||containsMedian});
  if(keep.length===solid.length||!keep.length)break;
  const keepSet=new Set(keep);
  let nOut=0;
  for(const g2 of solid)if(!keepSet.has(g2)){g2.ob=1;nOut++}
  dropped['离群形排除bbox']=(dropped['离群形排除bbox']||0)+nOut;
  solid=keep}
 // 多视图保护：ob 形若成簇（>=20 形且占 solid>=2% 且自身包围盒对角
 // >=主簇 1/4），是平立剖等第二视图而非残留线——全量审计实锤单件
 // ob 达 21,543/68,621 形，跳过即整视图缺线。成簇则撤销 ob、bbox
 // 含全部视图（同迷你插入所见）；零星远线仍 ob。
 {const obList=allSolid.filter(g=>g.ob);
  if(obList.length>=20&&obList.length>=allSolid.length*0.02){
   const boxOf=list=>{let a=1e18,b2=1e18,c2=-1e18,d2=-1e18;
    for(const g of list){const bb=shapeBox(g);
     if(!bb.every(isFinite))continue;
     a=Math.min(a,bb[0]);b2=Math.min(b2,bb[1]);
     c2=Math.max(c2,bb[2]);d2=Math.max(d2,bb[3])}
    return[a,b2,c2,d2]};
   const mb=boxOf(solid),ob2=boxOf(obList);
   const mDiag=Math.hypot(mb[2]-mb[0],mb[3]-mb[1]);
   const oDiag=Math.hypot(ob2[2]-ob2[0],ob2[3]-ob2[1]);
   if(oDiag>=mDiag*0.25){
    for(const g of obList)delete g.ob;
    if(dropped['离群形排除bbox']){
     dropped['离群形排除bbox']-=obList.length;
     if(dropped['离群形排除bbox']<=0)delete dropped['离群形排除bbox']}
    dropped['多视图成簇撤销ob']=obList.length;
    solid=allSolid}}}
 let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
 for(const g of solid){const b=shapeBox(g);
  if(!b.every(isFinite))continue;
  x0=Math.min(x0,b[0]);y0=Math.min(y0,b[1]);
  x1=Math.max(x1,b[2]);y1=Math.max(y1,b[3])}
 if(x1<x0||y1<y0)return null;
 let w=x1-x0,h=y1-y0;
 if(w<=0&&h<=0)return null;
 // 退化维：微小正值（如线符号 h~1e-13）会让 aspect 天文数字、框高~0
 // 不可见（审计实锤 0x7390 类）；相对长边 <1e-6 按退化扩成方形框
 if(w<h*1e-6){const cx=(x0+x1)/2;x0=cx-h/2;x1=cx+h/2;w=h}
 else if(h<w*1e-6){const cy=(y0+y1)/2;y0=cy-w/2;y1=cy+w/2;h=w}
 // 文字/点不撑 bbox：远离主体一倍框宽以上的标 ob（同离群形口径，
 // 渲染跳过、打散/导出不带出框外）；贴框标签保留
 for(const g of shapes){
  if(g.nb&&!g.ob&&(g.x<x0-w||g.x>x1+w||g.y<y0-h||g.y>y1+h)){
   g.ob=1;dropped['远文字/点标ob']=(dropped['远文字/点标ob']||0)+1}}
 const geom=shapes.map(g=>{
  const base={c:g.c||null,cm:g.cm||'bylayer',sl:g.sl||'0'};
  if(g.ob)base.ob=1;
  if(g.hatch)base.hatch=g.hatch;
  if(g.t==='c')return{t:'c',x:(g.x-x0)/w,y:1-(g.y-y0)/h,
    r:g.r/Math.max(w,h),...base};
  if(g.t==='text'){const hh=g.hDef?0.05:(g.h||0)/h;
   return{t:'text',x:(g.x-x0)/w,y:1-(g.y-y0)/h,
    h:hh,str:g.str,rot:-(g.rot||0),lines:g.lines,
    ha:g.ha||0,va:g.va||0,attach:g.attach||0,
    boxW:g.boxW?g.boxW/w:0,wf:g.wf||1,
    big:hh>0.35?1:undefined,...base}}
  return{pts:g.pts.map(p=>[(p[0]-x0)/w,1-(p[1]-y0)/h]),
    closed:!!g.closed,...base}});
 geom._bbox={w:Math.round(w),h:Math.round(h)};
 geom._aspect=w/h;
 geom._units=insUnits;
 geom._dropped=dropped;
 return geom;
}
if(typeof module!=='undefined'&&module.exports)
 module.exports={dxfToGeom,dxfHatchBoundaries:hatchBoundaries,
  aciToHex:aciHex,decodeDxfText};
root.dxfToGeom=dxfToGeom;
root.dxfHatchBoundaries=hatchBoundaries;
root.decodeDxfText=decodeDxfText;
})(typeof window!=='undefined'?window:globalThis);
