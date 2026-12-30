// 程序化延迟/帧率基准：无头 Chromium 真加载 app/index.html，
// 量 drawNow/snapPt/图库扫描/线宽屏幕像素。不抢 VM 屏幕。
// 用法: node test/line-perf-bench.mjs [label]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const CHROME = process.env.CHROMIUM_PATH ||
  '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const label = process.argv[2] || 'run';

const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, p === '/' ? 'index.html' : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); res.end('nf'); return;
  }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const dbg = 19000 + Math.floor(Math.random() * 2000);
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--window-size=1500,920', '--remote-debugging-port=' + dbg,
  '--user-data-dir=/tmp/kcad-lineperf-' + dbg, 'about:blank'],
  { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl = null;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${dbg}/json/new?http://127.0.0.1:${port}/index.html`,
      { method: 'PUT' });
    const j = await r.json(); wsUrl = j.webSocketDebuggerUrl;
  } catch { await sleep(250); }
}
if (!wsUrl) { console.error('chrome CDP not up'); process.exit(2); }
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); const exceptions = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown')
    exceptions.push(m.params.exceptionDetails?.exception?.description || 'exc');
});
const send = (method, params = {}) => new Promise(r => {
  const i = ++id; pend.set(i, r);
  ws.send(JSON.stringify({ id: i, method, params }));
});
await send('Runtime.enable'); await send('Page.enable');
await sleep(2500);
async function evl(expr) {
  const r = await send('Runtime.evaluate',
    { expression: expr, awaitPromise: true, returnByValue: true });
  const res = r.result?.result;
  if (r.result?.exceptionDetails)
    throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return res?.value;
}

const bench = await evl(`(async()=>{
 const R={};
 const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
 const bench=(fn,n)=>{const ts=[];for(let i=0;i<n;i++){const t0=performance.now();
   fn(i);ts.push(performance.now()-t0)}return{argmax:ts.indexOf(Math.max(...ts)),med:+med(ts).toFixed(3),
   p95:+ts.sort((a,b)=>a-b)[Math.floor(ts.length*.95)].toFixed(3),
   max:+Math.max(...ts).toFixed(3)}};
 // ---- 线宽屏幕像素（世界线宽 × view.s）各缩放 ----
 R.lwScreenPx={};
 for(const s of [0.005,0.02,0.05,0.1,0.28,0.5,1,2]){
   view.s=s;
   const e={type:'line',x1:0,y1:0,x2:1000,y2:0,layer:0};
   R.lwScreenPx[s]={
     default:+(lwOf(e)*s).toFixed(2),
     lw0_5:+(lwOf({...e,linewidth:'0.5'})*s).toFixed(2),
     lw2_0:+(lwOf({...e,linewidth:'2.0'})*s).toFixed(2),
     dash:+(dashOf({...e,linetype:'虚线'})[0]*s).toFixed(1)};
 }
 view={x:80,y:80,s:0.1};
 // ---- 场景：厨房图（4 设备 geom1058形 + 墙/标注）与 5000 线 ----
 const geom=[];for(let i=0;i<1058;i++)geom.push({t:'l',pts:[[Math.random(),Math.random()],[Math.random(),Math.random()]],c:'#00ffff'});
 const mkKitchen=()=>{ents=[];
   for(let k=0;k<4;k++)ents.push({id:100+k,type:'equip',kind:'block',name:'置物架'+k,
     L:1580,W:558,x:k*2200,y:0,rot:0,layer:0,geom,geomAspect:2.83,color:'#00ffff'});
   for(let i=0;i<40;i++)ents.push({id:200+i,type:'line',x1:i*200,y1:1000,x2:i*200+150,y2:1600,layer:0});
   ents.push({id:300,type:'dim',x1:0,y1:2000,x2:8000,y2:2000,ox:0,oy:600,layer:3});
   selSet=[];sel=null;};
 mkKitchen(); drawNow();
 R.kitchenDrawMs=bench(()=>drawNow(),60);
 // 画线中一帧：snapPt+updateDraft+drawNow（橡皮筋全链）
 setTool('line');pendingPts=[{x:0,y:0}];
 R.rubberFrameMs=bench(i=>{const p=snapPt({x:1000+i*37,y:500+((i*53)%400)});
   mouseW=p;updateDraft(p);drawNow()},60);
 pendingPts=[];draft=null;setTool('select');
 // 5000 线
 ents=[];for(let i=0;i<5000;i++)ents.push({id:i+1,type:'line',
   x1:(i%100)*300,y1:Math.floor(i/100)*300,x2:(i%100)*300+200,y2:Math.floor(i/100)*300+120,layer:0});
 selSet=[];sel=null;drawNow();
 R.draw5000Ms=bench(()=>drawNow(),30);
 setTool('line');pendingPts=[{x:0,y:0}];
 R.snap5000Ms=bench(i=>{snapPt({x:5000+(i*97)%9000,y:4000+(i*61)%6000})},60);
 R.rubber5000Ms=bench(i=>{const p=snapPt({x:5000+(i*97)%9000,y:4000+(i*61)%6000});
   mouseW=p;updateDraft(p);drawNow()},30);
 pendingPts=[];draft=null;setTool('select');
 // 空闲移动（select 无捕捉命中）：整链
 R.idleMoveMs=bench(i=>{snapPt({x:99999+i,y:99999})},60);
 // ---- 图库索引扫描：31747 合成项（同真实量级/结构） ----
 const cats=[['行业','工装','商用厨房设备','47..置物架'],['行业','图库合集','家装','01..客厅'],
   ['场景','场景','厨房','x'],['品牌','品牌','某牌','y'],['国标','国标','图集','z']];
 fullItems=[];for(let i=0;i<31747;i++)fullItems.push({n:'置物架储物柜'+i+'x500x1800',
   p:'p'+i,d:1,t:1,a:[cats[i%cats.length]],lv2:cats[i%cats.length][2],lv3:cats[i%cats.length][3]});
 if(window.__galInvalidate530)window.__galInvalidate530();
 gal={nav:'行业',lv1:'工装',lv2:'商用厨房设备',lv3:null,filter:'all',searching:false};
 document.getElementById('search').value='';
 R.galRenderMs=bench(()=>renderGal(),10);
 document.getElementById('search').value='置物架';
 const scope=document.getElementById('galScope'); if(scope)scope.value='all';
 R.galSearchMs=bench(()=>renderGal(),10);
 document.getElementById('search').value='';
 // 极轴/正交/捕捉轨迹正确性快查
 mkKitchen();view={x:80,y:80,s:0.1};polar=true;ortho=false;snap=false;
 setTool('line');pendingPts=[{x:0,y:0}];
 const pNear=snapPt({x:3000,y:120}); // 2.29° 应吸附 0°
 R.polarSnap={x:Math.round(pNear.x),y:Math.round(pNear.y)};
 const pFar=snapPt({x:3000,y:900}); // 16.7° 吸附 15°
 R.polar15={ang:+(Math.atan2(-pFar.y,pFar.x)*180/Math.PI).toFixed(2)};
 ortho=true;polar=false;
 const pOrtho=snapPt({x:3000,y:900});
 R.ortho={x:pOrtho.x,y:pOrtho.y};
 ortho=false;polar=true;snap=true;
 pendingPts=[];draft=null;setTool('select');
 R.v530=window.__v530||null;
 // 空闲 rAF 自激检查：一次 pointermove 后静置 600ms 数 rAF 回调
 let rafN=0;const _raf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=cb=>_raf(t=>{rafN++;cb(t)});
 const rect=cv.getBoundingClientRect();
 cv.dispatchEvent(new PointerEvent('pointermove',
   {clientX:rect.left+400,clientY:rect.top+300,bubbles:true}));
 await new Promise(r=>setTimeout(r,150));
 rafN=0;const dc0=window.__drawCount510||0;
 await new Promise(r=>setTimeout(r,600));
 R.idleRaf600ms=rafN;R.idleDraws600ms=(window.__drawCount510||0)-dc0;
 window.requestAnimationFrame=_raf;
 return R})()`);

const selftests = await evl(`(async()=>{const out={};
 for(const n of ['__v530Test','__v520Test','__v500Test','__v490Test','__v480Test','__engineTest']){
  try{const r=await window[n]();out[n]=r.pass+'/'+r.total+(r.error?' ERR '+r.error.slice(0,200):'');
   const bad=Object.entries(r).filter(([k,v])=>v===false).map(([k])=>k);
   if(bad.length)out[n]+=' bad:'+bad.join(',')}
  catch(e){out[n]='THROW '+String(e).slice(0,200)}}
 return out})()`);
console.log(JSON.stringify({ label, exceptions: exceptions.slice(0, 5), selftests, ...bench }, null, 1));
ws.close(); chrome.kill(); srv.close();
process.exit(0);
