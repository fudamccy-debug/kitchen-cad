// ---- v4.4: PDF尺寸识别A档 / 校准 / 水电点位 / 沿墙排布 / 通道校验 / 清单编号定位 ----
TOOL_NAMES.calib='比例校准';TOOL_NAMES.water='水电点位';
TOOL_BANNER.calib=['比例校准：点选第一个已知点','点选第二个已知点（随后输入真实距离mm）'];
function parsePdfFull(content){
 const segs=[],texts=[];let cur=[],pt=null,cm=[1,0,0,1,0,0],stack=[];
 let tm=[1,0,0,1,0,0],tline=[1,0,0,1,0,0],fsize=10;
 // mul(m,n)：先作用 n、再作用 m（PDF 行向量约定 p'=p·M，cm 新矩阵先作用于坐标）
 const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
 const tr=(x,y)=>({x:cm[0]*x+cm[2]*y+cm[4],y:-(cm[1]*x+cm[3]*y+cm[5])});
 const toks=content.match(/\((?:\\.|[^()\\])*\)|\[[^\]]*\]|<([0-9A-Fa-f\s]+)>|-?\d*\.?\d+|[A-Za-z'"*]+|\S/g)||[];
 let nums=[],strs=[],pending=[];
 // 当前路径先入 pending，描边/填充才提交；W n 裁剪、n 丢弃（裁剪框不是几何）
 const flushSub=close=>{for(let i=1;i<cur.length;i++)pending.push([cur[i-1],cur[i]]);
   if(close&&cur.length>2)pending.push([cur[cur.length-1],cur[0]]);cur=[]};
 const commit=close=>{flushSub(close);for(const s of pending)segs.push(s);pending=[]};
 const unesc=s=>s.replace(/\\([()\\])/g,'$1').replace(/\\n/g,' ').replace(/\\r/g,' ');
 const unhex=h=>{const c=h.replace(/\s/g,'');let s='';
   for(let i=0;i+1<c.length;i+=2)s+=String.fromCharCode(parseInt(c.substr(i,2),16));
   return s};
 for(const tk of toks){
  if(/^-?\d*\.?\d+$/.test(tk)){nums.push(parseFloat(tk));continue}
  if(tk.startsWith('(')){strs.push(unesc(tk.slice(1,-1)));continue}
  if(tk.startsWith('[')){const m=tk.match(/\((?:\\.|[^()\\])*\)|<([0-9A-Fa-f\s]+)>/g);
   if(m)strs.push(m.map(s=>s.startsWith('<')?unhex(s.slice(1,-1))
     :unesc(s.slice(1,-1))).join(''));continue}
  if(tk.startsWith('<')){strs.push(unhex(tk.slice(1,-1)));continue}
  const op=tk,N=n=>nums.slice(-n);
  if(op==='m'&&nums.length>=2){flushSub();pt=tr(...N(2));cur=[pt]}
  else if(op==='l'&&nums.length>=2){pt=tr(...N(2));cur.push(pt)}
  else if(op==='c'&&nums.length>=6){const p0=pt||{x:0,y:0},v=N(6);
   const p1=tr(v[0],v[1]),p2=tr(v[2],v[3]),p3=tr(v[4],v[5]);
   for(let i=1;i<=12;i++){const t=i/12,u=1-t;
    cur.push({x:u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x,
              y:u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y})}pt=p3}
  else if((op==='v'||op==='y')&&nums.length>=4){pt=tr(...N(2));cur.push(pt)}
  else if(op==='re'&&nums.length>=4){flushSub();const[x,y,w,h]=N(4);
   const a=tr(x,y),b=tr(x+w,y+h),c=tr(x+w,y),d=tr(x,y+h);
   pending.push([a,c],[c,b],[b,d],[d,a])}
  else if(op==='h'){if(cur.length)cur.push({...cur[0]})}
  else if(op==='S'||op==='s')commit(op==='s');
  else if(op==='f'||op==='f*'||op==='B'||op==='b'||op==='B*'||op==='b*')commit(true);
  else if(op==='n'){cur=[];pending=[]}
  else if(op==='cm'&&nums.length>=6)cm=mul(cm,N(6));
  else if(op==='q')stack.push([...cm]);
  else if(op==='Q'){if(stack.length)cm=stack.pop()}
  else if(op==='BT'){tm=[1,0,0,1,0,0];tline=[1,0,0,1,0,0];strs=[]}
  else if(op==='BDC'||op==='BMC'||op==='EMC')strs=[];
  else if(op==='Tf'&&nums.length>=1)fsize=Math.abs(nums[nums.length-1])||10;
  else if(op==='Tm'&&nums.length>=6){tm=N(6);tline=[...tm]}
  else if((op==='Td'||op==='TD')&&nums.length>=2){const[tx,ty]=N(2);
   tline=mul(tline,[1,0,0,1,tx,ty]);tm=[...tline]}
  else if((op==='Tj'||op==='TJ'||op==="'"||op==='"')&&strs.length){
   const m=mul(cm,tm);const p={x:m[4],y:-m[5]};
   const ang=Math.atan2(-m[1],m[0]);
   const txt=strs.join('').trim();
   if(txt)texts.push({x:p.x,y:p.y,text:txt,size:fsize*Math.hypot(m[0],m[1]),ang});
   strs=[]}
  nums=[]}
 commit();return{segs,texts}}
function solvePdfScale(segs,texts){
 // 尺寸数字 -> 最近平行长线段 -> k=标注mm/页面mm, 中位数+RANSAC离群剔除
 const ptmm=25.4/72,cands=[];
 for(const t of texts){
  const m=t.text.replace(/\s/g,'')
   .match(/^[ΦRØ]?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:mm)?$/i);
  if(!m)continue;const val=parseFloat(m[1].replace(/,/g,''));
  if(val<30||val>200000)continue;
  let best=null;
  for(const[a,b]of segs){
   const len=Math.hypot(b.x-a.x,b.y-a.y);if(len<15)continue;
   const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
   const d=Math.hypot(mx-t.x,my-t.y);if(d>60)continue;
   const la=Math.atan2(b.y-a.y,b.x-a.x);
   let da=Math.abs(((la-t.ang)%Math.PI+Math.PI)%Math.PI);
   if(da>Math.PI/2)da=Math.PI-da;
   if(da>0.35)continue;
   const score=d+da*80;
   if(!best||score<best.score)best={score,a,b,len,val,text:t,k:val/(len*ptmm)}}
  if(best)cands.push(best)}
 if(!cands.length)return{cands,inliers:[],k:null,resid:null};
 const ks=cands.map(c=>c.k).sort((a,b)=>a-b);
 const med=ks[Math.floor(ks.length/2)];
 let inliers=cands.filter(c=>Math.abs(c.k-med)/med<0.02);
 if(!inliers.length)inliers=[cands.reduce((p,c)=>Math.abs(c.k-med)<Math.abs(p.k-med)?c:p)];
 const ik=inliers.map(c=>c.k).sort((a,b)=>a-b);
 const k=ik[Math.floor(ik.length/2)];
 const res=inliers.map(c=>Math.abs(c.k-k)/k).sort((a,b)=>a-b);
 const resid=res[Math.floor(res.length/2)];
 inliers.forEach(c=>c.resid=Math.abs(c.k-k)/k);
 cands.forEach(c=>{if(!inliers.includes(c))c.outlier=true});
 return{cands,inliers,k,resid}}
// 多页：解析 /Type /Page + /Contents（明文对象）。可解析则按页偏移并排，
// 防各页同坐标叠放导致尺寸文字串页误关联；压缩对象流/Form XObject(Do)
// 不可解析时返回 list=null，调用方合并叠放并明示警告，不冒充分页。
async function pdfPageContents(buf){
 const u8all=new Uint8Array(buf);
 const txt=new TextDecoder('latin1').decode(u8all);
 const objs=new Map(),objOff=new Map();let m;
 const re=/(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;
 while((m=re.exec(txt))){objs.set(+m[1],m[2]);
  objOff.set(+m[1],m.index+m[0].length-m[2].length-6)}
 const pageIds=[...objs.entries()]
  .filter(([,b])=>/\/Type\s*\/Page(?![a-zA-Z])/.test(b)).map(([id])=>id);
 if(pageIds.length<2)return{pages:pageIds.length||null,list:null};
 // 页序以 /Pages 的 /Kids 为准
 let ordered=pageIds;
 for(const[,b]of objs)if(/\/Type\s*\/Pages\b/.test(b)){
  const kids=b.match(/\/Kids\s*\[([^\]]*)\]/);
  if(kids){const ids=[...kids[1].matchAll(/(\d+)\s+\d+\s+R/g)].map(x=>+x[1])
    .filter(id=>pageIds.includes(id));
   if(ids.length===pageIds.length)ordered=ids}
  break}
 const decodeStream=async(id,body)=>{
  const si=body.indexOf('stream');if(si<0)return null;
  let start=si+6;if(body[start]==='\r')start++;if(body[start]==='\n')start++;
  const ei=body.indexOf('endstream',start);if(ei<0)return null;
  let end=ei;while(end>start&&(body[end-1]==='\n'||body[end-1]==='\r'))end--;
  if(!/\/FlateDecode/.test(body.slice(0,si)))return body.slice(start,end);
  // 必须切原始字节：浏览器 'latin1' 实为 windows-1252，charCode 回转会损坏 0x80-0x9F
  const off=objOff.get(id)||0;
  const u8=u8all.slice(off+start,off+end);
  const ds=new DecompressionStream('deflate');
  const data=await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
  return new TextDecoder('latin1').decode(data)};
 const list=[];
 for(const id of ordered){
  const body=objs.get(id);
  const cm=body.match(/\/Contents\s*\[([^\]]*)\]/);
  const refs=cm?[...cm[1].matchAll(/(\d+)\s+\d+\s+R/g)].map(x=>+x[1])
   :(()=>{const s=body.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
     return s?[+s[1]]:[]})();
  if(!refs.length)return{pages:pageIds.length,list:null,why:'no-contents-ref'};
  const streams=[];
  for(const r of refs){
   if(!objs.has(r))return{pages:pageIds.length,list:null,why:'missing-obj-'+r};
   const s=await decodeStream(r,objs.get(r)).catch(()=>null);
   if(s===null||/(?:^|\s)Do(?:\s|$)/.test(s))
    return{pages:pageIds.length,list:null,why:s===null?'decode-fail':'form-Do'};
   streams.push(s)}
  const mb=body.match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/)
   ||txt.match(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/);
  list.push({streams,w:mb?parseFloat(mb[3])-parseFloat(mb[1]):595})}
 return{pages:pageIds.length,list}}
const _oldImportPDF=importPDFBuffer;
importPDFBuffer=async function(buf,name){
 const pageInfo=await pdfPageContents(buf).catch(()=>({pages:null,list:null}));
 let segs=[],texts=[],pageNote='';
 if(pageInfo.list){
  pageInfo.list.forEach((pg,i)=>{
   const dx=i*((pg.w||595)+100);
   for(const s of pg.streams){const r=parsePdfFull(s);
    const seen=new Set(); // segs 共享点对象，逐段平移会把内点移多次
    r.segs.forEach(([a,b])=>{if(!seen.has(a)){seen.add(a);a.x+=dx}
     if(!seen.has(b)){seen.add(b);b.x+=dx}});
    r.texts.forEach(t=>t.x+=dx);
    segs=segs.concat(r.segs);texts=texts.concat(r.texts)}});
  pageNote='多页 PDF '+pageInfo.pages+' 页：已按页横向偏移并排导入（非合并叠放）';
 }else{
  const streams=await pdfStreams(buf);
  if(!streams.length)throw new Error('未找到矢量内容流（扫描图 PDF 需校准描图：先转图片作底图或用比例校准）');
  for(const s of streams){const r=parsePdfFull(s);segs=segs.concat(r.segs);texts=texts.concat(r.texts)}
  if(pageInfo.pages>1)pageNote='多页 PDF '+pageInfo.pages+
   ' 页：页结构不可解析（压缩对象流/Form XObject），各页已合并叠放导入，'+
   '尺寸关联可能串页，建议拆单页导入核对';
 }
 if(!segs.length)throw new Error('内容流无矢量路径（可能是扫描图，无文本层）');
 const sol=solvePdfScale(segs,texts);
 const ptmm=25.4/72;let scale,grade;
 if(sol.k&&sol.inliers.length>=2){scale=ptmm*sol.k;
  grade=sol.resid<0.002?'精准（残差中位 '+(sol.resid*100).toFixed(2)+'%）':'参考比例（残差中位 '+(sol.resid*100).toFixed(2)+'%，建议校准核对）'}
 else if(sol.k){scale=ptmm*sol.k;grade='单尺寸参考（仅1个尺寸样本，建议校准核对）'}
 else{const tm=texts.map(t=>t.text).join(' ').match(/1\s*[:：]\s*(\d+)/);
  if(tm){scale=ptmm*parseFloat(tm[1]);grade='标题栏比例 1:'+tm[1]+'（无尺寸样本校验，须校准）'}
  else{scale=ptmm*10;grade='未识别尺寸，按 pt→mm×10 导入，须用「比例校准」两点校准'}}
 if(pageNote)grade+='；'+pageNote;
 snapshot();
 const base=ents.length;
 for(const[a,b]of segs.slice(0,100000))
  ents.push({id:nextId++,type:'line',x1:a.x*scale,y1:a.y*scale,x2:b.x*scale,y2:b.y*scale,layer:0});
 for(const t of texts.slice(0,5000))
  ents.push({id:nextId++,type:'text',x:t.x*scale,y:t.y*scale,text:t.text,
    size:Math.max(60,t.size*scale),layer:4});
 // 重建可编辑尺寸标注（内点）
 for(const c of sol.inliers)
  ents.push({id:nextId++,type:'dim',x1:c.a.x*scale,y1:c.a.y*scale,
    x2:c.b.x*scale,y2:c.b.y*scale,ox:0,oy:-250,value:c.val,layer:3,...dimProps()});
 window.__pdfDims={name,grade,k:sol.k,resid:sol.resid,
   pages:pageInfo.pages,pageNote,
   dims:sol.cands.map(c=>({value:c.val,k:c.k,resid:c.resid,outlier:!!c.outlier}))};
 fit();
 log('PDF尺寸识别 '+name+'：'+grade+'；尺寸样本 '+sol.cands.length+
   '，内点 '+sol.inliers.length+'，异常 '+(sol.cands.length-sol.inliers.length)+
   '，导入实体 '+(ents.length-base));
 if(sol.cands.length)showPdfDimReport();
 return ents.length-base};
function showPdfDimReport(){
 const d=window.__pdfDims;if(!d)return;
 const rows=d.dims.map((r,i)=>'<tr'+(r.outlier?' style="color:#e53935"':'')+'><td>'+(i+1)+
  '</td><td>'+r.value+'</td><td>'+(r.k?r.k.toFixed(3):'-')+'</td><td>'+
  (r.resid!==undefined?(r.resid*100).toFixed(2)+'%':'-')+'</td><td>'+
  (r.outlier?'异常（手改标注/误关联，已剔除）':'参与求解')+'</td></tr>').join('');
 showModal('PDF 尺寸识别报告',
  '<div style="width:min(680px,88vw)"><p>'+esc(d.name)+'：<b>'+esc(d.grade)+'</b></p>'+
  '<table><thead><tr><th>#</th><th>标注值mm</th><th>比例k</th><th>残差</th><th>状态</th></tr></thead><tbody>'+
  rows+'</tbody></table>'+(d.pageNote?'<p>'+esc(d.pageNote)+'</p>':'')+
  '<p style="color:#888">红色异常不参与比例求解；不对用「比例校准」点两点输真实距离修正全图。</p></div>',
  [['导出尺寸清单CSV',()=>{
     const csv='\ufeff标注值mm,比例k,残差%,状态\n'+d.dims.map(r=>
       [r.value,r.k?r.k.toFixed(4):'',r.resid!==undefined?(r.resid*100).toFixed(3):'',
        r.outlier?'异常':'参与求解'].join(',')).join('\n');
     download('PDF尺寸清单.csv',csv,'text/csv')},true],
   ['比例校准',()=>{closeModal();setTool('calib')}],
   ['关闭',closeModal]])}
async function calibClick(p){
 pendingPts.push(p);
 if(pendingPts.length<2){banner(TOOL_BANNER.calib[1]);return}
 const[a,b]=pendingPts;pendingPts=[];
 const cur=Math.hypot(b.x-a.x,b.y-a.y);
 const v=await requestNumber('两点当前距离 '+fmt(cur)+' mm，输入真实距离 mm',Math.round(cur));
 if(v===null||!(v>0)){banner('');return}
 const f=v/cur;snapshot();
 ents.forEach(e=>scaleEntTo(e,JSON.parse(JSON.stringify(e)),a,f));
 setSel([]);banner('');fit();
 log('比例校准完成：×'+f.toFixed(4)+'（'+fmt(cur)+'→'+v+'mm），全图已缩放')}
function ensureLayer(name,color){
 let i=layers.findIndex(l=>l.name===name);
 if(i<0){layers.push({name,color:color||'#ff9800',vis:true,linetype:'连续实线',
   linewidth:'默认',locked:false,frozen:false,print:true});i=layers.length-1;syncLayerSel()}
 return i}
function genWaterPoints(){
 const eqs=ents.filter(e=>e.type==='equip');
 if(!eqs.length)return log('水电点位：图中无设备，先插入设备');
 const li=ensureLayer('水电点位','#00bcd4');snapshot();let n=0;
 const rules=[[/灶|炉|烤|炸|蒸|煲|煮面/,['燃气','电源']],
   [/水池|水槽|洗碗|拖布|星盆/,['给水','排水']],
   [/冰箱|冷柜|冰柜|制冰|消毒|烤箱|发酵/,['电源']],
   [/油烟|烟罩/,['电源','排烟']],[/售卖|售饭|汤池|暖碟/,['电源']]];
 for(const e of eqs){
  const r=e.rot||0,cs=Math.cos(r),sn=Math.sin(r);
  const tr=(x,y)=>({x:e.x+x*cs-y*sn,y:e.y+x*sn+y*cs});
  let pts=null;
  for(const[re,list]of rules)if(re.test(e.name)){pts=list;break}
  if(!pts)continue;
  pts.forEach((label,i)=>{
   const p=tr(e.L*(i+1)/(pts.length+1),e.W+120);
   ents.push({id:nextId++,type:'point',x:p.x,y:p.y,layer:li});
   ents.push({id:nextId++,type:'text',x:p.x+80,y:p.y,text:label+'·'+e.name,size:150,layer:li});
   n++})}
 draw();log('水电点位已生成 '+n+' 个（图层「水电点位」），按设备类型自动落点，施工前请核对位置')}
async function arrangeAlongWall(){
 const list=(selSet.length?selSet:ents.filter(e=>e.type==='equip')).filter(e=>e.type==='equip');
 if(list.length<2)return log('沿墙排布：先框选至少2台设备（或图中至少2台）');
 const gap=await requestNumber('设备间距 mm',0);if(gap===null)return;
 const y0=Math.min(...list.map(e=>bbox(e).y));
 const x0=Math.min(...list.map(e=>bbox(e).x));
 snapshot();let x=x0;
 [...list].sort((a,b)=>bbox(a).x-bbox(b).x).forEach(e=>{
   const b=bbox(e);translateEnt(e,x-b.x,y0-b.y);x+=b.w+gap});
 draw();log('沿墙排布完成 '+list.length+' 台，间距 '+gap+'mm，总长 '+fmt(x-gap-x0)+'mm')}
function aisleCheck(){
 const eqs=ents.filter(e=>e.type==='equip');
 if(eqs.length<2)return log('通道校验：设备不足2台');
 const issues=[];
 for(let i=0;i<eqs.length;i++)for(let j=i+1;j<eqs.length;j++){
  const a=bbox(eqs[i]),b=bbox(eqs[j]);
  const ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
  const oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  if(ox>10&&oy>10)issues.push('重叠：'+eqs[i].name+' × '+eqs[j].name);
  else if(ox>200){const gap=Math.max(b.y-(a.y+a.h),a.y-(b.y+b.h));
   if(gap>0&&gap<900)issues.push('通道过窄 '+Math.round(gap)+'mm：'+eqs[i].name+' ↔ '+eqs[j].name+'（建议≥900）')}
  else if(oy>200){const gap=Math.max(b.x-(a.x+a.w),a.x-(b.x+b.w));
   if(gap>0&&gap<600)issues.push('间距过小 '+Math.round(gap)+'mm：'+eqs[i].name+' ↔ '+eqs[j].name)}}
 if(!issues.length)log('通道校验通过：'+eqs.length+' 台无重叠、通道≥900mm');
 else{log('通道校验发现 '+issues.length+' 项：'+issues.slice(0,8).join('；'));
  showModal('通道/碰撞校验','<div style="width:min(640px,88vw);line-height:2">'+
   issues.map(s=>esc(s)).join('<br>')+'</div>',[['关闭',closeModal,true]])}
 return issues}
// 清单编号 + 点行定位（覆盖 openListModal）
const _oldList=openListModal;
openListModal=function(){
 const rows=equipList();
 if(!rows.length)return log('图中无设备，先从图库插入');
 rows.forEach((r,i)=>r.no='EQ-'+String(i+1).padStart(2,'0'));
 const body=showModal('设备清单',
  '<table><thead><tr><th>编号</th><th>设备名称</th><th>规格型号</th><th>长度mm</th><th>宽度mm</th><th>数量</th><th>定位</th></tr></thead><tbody>'+
  rows.map((r,i)=>'<tr><td>'+r.no+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.spec)+'</td><td>'+fmt(r.L)+
   '</td><td>'+fmt(r.W)+'</td><td><input type="number" min="1" data-row="'+i+'" value="'+r.qty+'"></td>'+
   '<td><button data-loc="'+i+'">定位</button></td></tr>').join('')+
  '</tbody></table><p style="color:#888;padding-top:8px">点「定位」高亮图上设备；改数量后点「应用数量」；导出 CSV/Excel 供开单软件导入（含编号）。</p>',
  [['应用数量',()=>{
     snapshot();
     body.querySelectorAll('[data-row]').forEach(inp=>{
      const r=rows[+inp.dataset.row];
      const want=Math.max(1,Math.min(9999,Math.round(+inp.value)||1));
      const group=ents.filter(e=>e.type==='equip'&&e.name===r.name&&
        (e.spec||'')===r.spec&&e.L===r.L&&e.W===r.W);
      if(group.length){group.forEach((e,i)=>e.qty=i===0?want:1);
       if(group.length>1)group[0].qty=Math.max(1,want-(group.length-1))}});
     closeModal();log('设备清单数量已应用');draw()},true],
   ['导出 CSV',()=>exportList('csv')],['导出 Excel',()=>exportList('xls')],['关闭',closeModal]]);
 body.querySelectorAll('[data-loc]').forEach(b=>b.onclick=()=>{
  const r=rows[+b.dataset.loc];
  const group=ents.filter(e=>e.type==='equip'&&e.name===r.name&&(e.spec||'')===r.spec&&e.L===r.L&&e.W===r.W);
  closeModal();setSel(group);if(group.length){sel=group[0];zoomToSel()}
  log('定位 '+r.no+' '+r.name+' ×'+group.length)})};
// 导出带编号
const _oldExportList=exportList;
exportList=async function(kind){
 const rows=equipList();if(!rows.length)return log('图中无设备，先从图库插入');
 rows.forEach((r,i)=>r.no='EQ-'+String(i+1).padStart(2,'0'));
 if(kind==='csv'){const csv='\ufeff编号,设备名称,规格型号,长度mm,宽度mm,尺寸,数量\n'+
   rows.map(r=>[r.no,r.name,r.spec,r.L,r.W,r.L+'×'+r.W,r.qty].map(csvCell).join(',')).join('\n');
  if(!await download('设备清单.csv',csv,'text/csv'))return}
 else{const html='<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1">'+
   '<tr><th>编号</th><th>设备名称</th><th>规格型号</th><th>长度mm</th><th>宽度mm</th><th>尺寸</th><th>数量</th></tr>'+
   rows.map(r=>'<tr><td>'+r.no+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.spec)+'</td><td>'+r.L+'</td><td>'+r.W+'</td><td>'+r.L+'×'+r.W+'</td><td>'+r.qty+'</td></tr>').join('')+
   '</table></body></html>';
  if(!await download('设备清单.xls',html,'application/vnd.ms-excel'))return}
 log('设备清单已导出 '+rows.length+' 类（含编号）')};
// 命令与工具面板入口
COMMANDS.push(
 ['CALIB','比例校准','bljz',()=>setTool('calib')],
 ['PDFDIM','PDF尺寸报告','pdfcc',showPdfDimReport],
 ['WATER','水电点位','sddw',genWaterPoints],
 ['WALL','沿墙排布','yqpb',arrangeAlongWall],
 ['AISLE','通道校验','tdjy',aisleCheck]);
if(LP_ITEMS['工具'])LP_ITEMS['工具'].push('水电点位','沿墙排布','通道校验','比例校准');
const _oldLeft=leftPanelAction;
leftPanelAction=function(t){
 const m={'水电点位':genWaterPoints,'沿墙排布':arrangeAlongWall,
   '通道校验':aisleCheck,'比例校准':()=>setTool('calib')};
 if(m[t]){m[t]();return}_oldLeft(t)};
