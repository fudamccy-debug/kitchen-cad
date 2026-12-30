// TaskC 2026-12-30: 快捷键/右键/线宽/轨迹/流畅延迟 CDP 真键鼠量测
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const shotDir = process.argv[2] || '/tmp/kcad-taskC-20261230';
fs.mkdirSync(shotDir, { recursive: true });
const CHROME = process.env.CHROMIUM_PATH || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, p === '/' ? 'index.html' : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port, dbg = 23000 + Math.floor(Math.random() * 2000);
const chrome = spawn(CHROME, ['--headless=new','--no-sandbox','--disable-gpu','--window-size=1500,920',
  '--remote-debugging-port=' + dbg, '--user-data-dir=/tmp/kcad-taskC-' + dbg, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl = null;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try { const r = await fetch(`http://127.0.0.1:${dbg}/json/new?http://127.0.0.1:${port}/index.html`, { method: 'PUT' });
    wsUrl = (await r.json()).webSocketDebuggerUrl; } catch { await sleep(250); }
}
const ws = new WebSocket(wsUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map(); const exceptions = [];
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') exceptions.push(m.params.exceptionDetails?.exception?.description || 'exc'); });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable'); await sleep(2600);
async function evl(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return r.result?.result?.value; }
const R = {}; const ok = (k, v, d) => { R[k] = !!v; if (d !== undefined) R[k + '_d'] = d; };
// modifiers: Alt=1 Ctrl=2 Meta=4 Shift=8
async function key(k, mods = 0, text = '') {
  const vk = { Enter:13, Tab:9, Escape:27, Delete:46, Backspace:8, ' ':32 }[k] ||
    (k.length === 1 ? k.toUpperCase().charCodeAt(0) : (/^F\d+$/.test(k) ? 111 + +k.slice(1) : 0));
  await send('Input.dispatchKeyEvent', { type:'keyDown', key:k, code:k.length===1?'Key'+k.toUpperCase():k,
    windowsVirtualKeyCode:vk, modifiers:mods, text });
  await send('Input.dispatchKeyEvent', { type:'keyUp', key:k, code:k.length===1?'Key'+k.toUpperCase():k,
    windowsVirtualKeyCode:vk, modifiers:mods });
  await sleep(140);
}
async function mouse(x, y, btn='none', type='mouseMoved', buttons=0) {
  await send('Input.dispatchMouseEvent', { type, x, y, button:btn, buttons, clickCount: type==='mousePressed'?1:0 }); }
async function click(x, y, btn='left') { await mouse(x,y); await sleep(40);
  await mouse(x,y,btn,'mousePressed', btn==='right'?2:1); await sleep(40);
  await mouse(x,y,btn,'mouseReleased',0); await sleep(180); }
async function shot(name){ const r=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(path.join(shotDir,name), Buffer.from(r.result.data,'base64')); }

await evl(`localStorage.clear();window.__calls=[];['saveDWG480','openAny480','closeDoc480','printDraw','newDoc','saveProj'].forEach(n=>{try{window[n]=()=>{window.__calls.push(n)}}catch(e){}});
  ents=[];selSet=[];sel=null;view={x:200,y:200,s:0.08};dynInput=true;polar=true;ortho=false;snap=false;setTool('select');drawNow();
  window.__rect=()=>{const r=cv.getBoundingClientRect();return{x:r.x,y:r.y}};1`);
let rect = await evl(`window.__rect()`);
const W2P = (x,y) => [rect.x+200+x*0.08, rect.y+200+y*0.08];
async function reset(toolName='select', withEnt=true) {
  await evl(`ents=${withEnt?"[{id:1,type:'line',x1:0,y1:0,x2:3000,y2:0,layer:0},{id:2,type:'rect',x:0,y:1000,w:2000,h:1000,layer:0}]":"[]"};
    nextId=10;selSet=[];sel=null;pendingPts=[];draft=null;placing=null;clipboard=null;
    view={x:200,y:200,s:0.08};document.activeElement?.blur();document.getElementById('cmd').value='';
    document.getElementById('popMenu').classList.remove('open');
    document.getElementById('modal').classList.remove('open');document.getElementById('layerMgr')?.classList.remove('open');setTool('${toolName}');drawNow();1`);
  await sleep(160); rect = await evl(`window.__rect()`);
}
const st = () => evl(`({tool,ents:ents.length,sel:selSet.length,pending:pendingPts.length,
  clip:(clipboard||[]).length,ortho,snap,polar,gridShow,gridSnap,tracking,dynInput,viewS:view.s,
  pop:document.getElementById('popMenu').classList.contains('open'),
  popItems:[...document.getElementById('popMenu').querySelectorAll('button')].map(b=>b.textContent.trim()),
  modal:document.getElementById('modal').classList.contains('open'),
  calls:window.__calls,log:(document.getElementById('cmdlog')?.textContent||'').slice(-200)})`);

// ---------- 快捷键 ----------
await reset(); await evl(`setSel(ents.slice());1`);
await key('a',2); let s=await st(); ok('ctrlA', s.sel===2, s.sel);
await key('c',2); s=await st(); ok('ctrlC', s.clip===2, s.clip);
await key('v',2); s=await st(); ok('ctrlV', s.ents===4, s.ents);
await key('z',2); s=await st(); ok('ctrlZ', s.ents===2, s.ents);
await key('y',2); s=await st(); ok('ctrlY', s.ents===4, s.ents);
await key('z',2); await evl(`setSel([ents[0]]);1`);
await key('x',2); s=await st(); ok('ctrlX', s.ents===1 && s.clip===1, s.ents+'/'+s.clip);
await reset(); await evl(`setSel([ents[0]]);1`);
await key('d',2); s=await st(); ok('ctrlD_delete', s.ents===1, s.ents);
await reset(); await key('t',2); s=await st(); ok('ctrlT_text', s.tool==='text', s.tool);
await reset(); const o0=(await st()).ortho; await key('l',2); s=await st(); ok('ctrlL_ortho', s.ortho!==o0, o0+'->'+s.ortho);
await reset(); await key('f',2); s=await st(); ok('ctrlF_find', s.modal===true, 'modal='+s.modal+' log='+s.log.slice(-80));
await evl(`document.getElementById('modal').classList.remove('open');document.activeElement?.blur();1`);
await reset(); await key('=',2); s=await st(); ok('ctrlPlus_zoom', Math.abs(s.viewS-0.1)<0.001, s.viewS);
await key('-',2); s=await st(); ok('ctrlMinus_zoom', Math.abs(s.viewS-0.08)<0.001, s.viewS);
await reset(); await evl(`setSel([ents[0]]);window.__calls=[];1`);
await key('C',10); s=await st(); ok('ctrlShiftC_copybase', s.tool==='copybase', s.tool);
await reset(); await evl(`window.__calls=[];1`);
await key('S',10); s=await st(); ok('ctrlShiftS_saveas', s.calls.includes('saveDWG480'), JSON.stringify(s.calls));
await key('s',2); s=await st(); ok('ctrlS_saveDWG', s.calls.filter(c=>c==='saveDWG480').length>=2, JSON.stringify(s.calls));
await key('o',2); s=await st(); ok('ctrlO', s.calls.includes('openAny480'), JSON.stringify(s.calls));
await key('n',2); s=await st(); ok('ctrlN', s.calls.includes('newDoc'), JSON.stringify(s.calls));
await key('p',2); s=await st(); ok('ctrlP', s.calls.includes('printDraw'), JSON.stringify(s.calls));
await key('w',2); s=await st(); ok('ctrlW', s.calls.includes('closeDoc480'), JSON.stringify(s.calls));
// F键
for (const [fk, field] of [['F3','snap'],['F7','gridShow'],['F8','ortho'],['F9','gridSnap'],['F10','polar'],['F11','tracking'],['F12','dynInput']]) {
  await reset(); const before=(await st())[field]; await key(fk); s=await st();
  ok(fk+'_'+field, s[field]!==before, before+'->'+s[field]);
}
await reset(); await key('F5'); s=await st(); ok('F5_refresh', /刷新/.test(s.log), s.log.slice(-60));
await key('F1'); s=await st(); ok('F1_help', s.modal===true, 'modal='+s.modal);
await evl(`document.getElementById('modal').classList.remove('open');document.activeElement?.blur();1`);
await reset(); await key('F2'); s=await st(); ok('F2_cmdHist', /命令历史 开/.test(s.log), s.log.slice(-60));
await key('F2'); await key('F6'); s=await st(); ok('F6_coord', /坐标显示 开/.test(s.log), s.log.slice(-60));
await key('F6');
await reset(); const b4=await st(); await key('F4'); s=await st();
R.F4_d='tool '+b4.tool+'->'+s.tool+' modal '+s.modal+' (迷你F4未确认,不判)';
// Delete/Backspace/Enter/Space重复/Esc
await reset(); await evl(`setSel([ents[0]]);1`); await key('Delete'); s=await st(); ok('Delete', s.ents===1, s.ents);
await reset(); await evl(`setSel([ents[0]]);1`); await key('Backspace'); s=await st(); ok('Backspace', s.ents===1, s.ents);
await reset(); await evl(`execCommand(COMMANDS.find(c=>c[0]==='L'));1`); await sleep(150); s=await st(); const toolAfterL=s.tool;
await key('Escape'); s=await st(); ok('Esc_cancelTool', s.tool==='select', toolAfterL+'->'+s.tool);
await key('Enter'); s=await st(); ok('Enter_repeatLast', s.tool===toolAfterL, s.tool);
await key('Escape'); await key(' '); s=await st(); ok('Space_repeatLast', s.tool===toolAfterL, s.tool);
await key('Escape');

// ---------- 右键 ----------
await reset(); let [x,y]=W2P(6000,3000); await click(x,y,'right'); s=await st();
ok('rightIdleEmpty_menu', s.pop===true, s.popItems.length+'项'); R.rightIdleItems=s.popItems; await shot('c-right-idle.png');
await key('Escape'); s=await st(); ok('escCloseMenu', s.pop===false);
await reset(); [x,y]=W2P(1500,0); await click(x,y,'right'); s=await st();
ok('rightIdleOnEnt_menuSel', s.pop===true && s.sel===1, s.popItems.length+'项 sel='+s.sel); R.rightSelItems=s.popItems; await shot('c-right-sel.png');
await key('Escape');
// 活动态: 直线预览
await reset('line',false); [x,y]=W2P(0,0); await click(x,y); [x,y]=W2P(3000,1000); await mouse(x,y); await sleep(200);
s=await st(); const pendBefore=s.pending;
[x,y]=W2P(3000,1000); await click(x,y,'right'); s=await st();
ok('rightLinePreview_cancelNoMenu', pendBefore===1 && s.pending===0 && s.tool==='select' && !s.pop && s.ents===0,
  'pend '+pendBefore+'->'+s.pending+' tool='+s.tool+' pop='+s.pop+' ents='+s.ents);
// 矩形起点态(无pending)右键
await reset('rect',false); [x,y]=W2P(1000,1000); await click(x,y,'right'); s=await st();
ok('rightRectStart_cancelNoMenu', s.tool==='select' && !s.pop, s.tool+' pop='+s.pop);
// 矩形预览右键
await reset('rect',false); [x,y]=W2P(0,0); await click(x,y); [x,y]=W2P(2000,1500); await mouse(x,y); await sleep(200);
await click(x,y,'right'); s=await st();
ok('rightRectPreview_cancel', s.pending===0 && s.tool==='select' && !s.pop && s.ents===0, JSON.stringify({p:s.pending,t:s.tool,pop:s.pop,e:s.ents}));
// 多段线已落点右键不提交
await reset('poly',false); [x,y]=W2P(0,0); await click(x,y); [x,y]=W2P(2000,0); await click(x,y); [x,y]=W2P(2000,1500); await mouse(x,y); await sleep(200);
s=await st(); const polyPend=s.pending; await click(x,y,'right'); s=await st();
ok('rightPoly_noCommit', polyPend>=2 && s.ents===0 && s.tool==='select' && !s.pop, 'pend='+polyPend+' ents='+s.ents);
// 直线已落一段后预览右键: 已落段保留
await reset('line',false); [x,y]=W2P(0,0); await click(x,y); [x,y]=W2P(2000,0); await click(x,y); [x,y]=W2P(2000,1500); await mouse(x,y); await sleep(200);
s=await st(); const segBefore=s.ents; await click(x,y,'right'); s=await st();
ok('rightLineSeg_kept', segBefore>=1 && s.ents===segBefore && s.tool==='select' && !s.pop, segBefore+'->'+s.ents);
// 选中态Esc清选中
await reset(); await evl(`setSel(ents.slice());1`); await key('Escape'); s=await st();
ok('escClearSel', s.sel===0, s.sel);

// ---------- 线宽/轨迹/延迟 (页内量测) ----------
const perf = await evl(`(async()=>{
 const R={}; const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
 const bench=(fn,n)=>{const ts=[];for(let i=0;i<n;i++){const t0=performance.now();fn(i);ts.push(performance.now()-t0)}
   const so=[...ts].sort((a,b)=>a-b);return{med:+med(ts).toFixed(3),p95:+so[Math.floor(so.length*.95)].toFixed(3),max:+Math.max(...ts).toFixed(3)}};
 // 线宽屏幕px各缩放
 R.lw={}; for(const sc of [0.005,0.02,0.08,0.28,0.5,1,2]){ view.s=sc;
   const e={type:'line',x1:0,y1:0,x2:1000,y2:0,layer:0};
   R.lw[sc]={def:+(lwOf(e)*sc).toFixed(2),w02:+(lwOf({...e,linewidth:'0.2'})*sc).toFixed(2),
     w05:+(lwOf({...e,linewidth:'0.5'})*sc).toFixed(2),w20:+(lwOf({...e,linewidth:'2.0'})*sc).toFixed(2),
     preview:+(1/sc*sc).toFixed(2)}; }
 // 像素实测: 画一条默认线+预览线, 读canvas列像素亮芯行数
 view={x:200,y:200,s:0.08}; ents=[{id:1,type:'line',x1:0,y1:0,x2:6000,y2:0,layer:0}];
 selSet=[];sel=null;setTool('select');drawNow();
 const c2=cv.getContext('2d'); const dpr=window.devicePixelRatio||1; R.dpr=dpr;
 const colPx=(sx)=>{const img=c2.getImageData(Math.round(sx*dpr),0,1,cv.height).data;const rows=[];
   for(let yy=0;yy<cv.height;yy++){const i=yy*4; if(img[i]+img[i+1]+img[i+2]>240) rows.push(yy)} return rows};
 R.landedLineRows=colPx(200+3000*0.08).filter(yy=>Math.abs(yy/dpr-200)<6);
 // 预览线
 setTool('line'); pendingPts=[{x:0,y:2000}]; updateDraft({x:6000,y:2000}); drawNow();
 R.previewColor=draft&&draft.color; R.previewRows=colPx(200+3000*0.08).filter(yy=>Math.abs(yy/dpr-(200+2000*0.08))<6);
 pendingPts=[];draft=null;setTool('select');
 // 命令延迟
 R.cmdMs={}; for(const c of ['L','REC','C','TR','LA','ZNBZ']){ const ts=[];
   for(let i=0;i<20;i++){const t0=performance.now();execCommand(COMMANDS.find(x=>x[0]===c));ts.push(performance.now()-t0);cancelCurrent()}
   R.cmdMs[c]=+med(ts).toFixed(3); }
 // 厨房图/5000线 drawNow + 橡皮筋整帧
 const mkKitchen=()=>{ents=[];let id=1;
   for(let i=0;i<40;i++)ents.push({id:id++,type:'line',x1:i*150,y1:0,x2:i*150,y2:4000,layer:0});
   for(let i=0;i<20;i++)ents.push({id:id++,type:'rect',x:i*300,y:500,w:800,h:600,layer:3});
   view={x:100,y:100,s:0.08}};
 mkKitchen(); drawNow(); R.kitchenDraw=bench(()=>drawNow(),60);
 setTool('line'); pendingPts=[{x:0,y:0}];
 R.rubberKitchen=bench(i=>{const p=snapPt({x:i*37%6000,y:i*53%4000});updateDraft(p);drawNow()},60);
 pendingPts=[];draft=null;setTool('select');
 ents=[];for(let i=0;i<5000;i++)ents.push({id:i+1,type:'line',x1:(i%100)*60,y1:Math.floor(i/100)*80,x2:(i%100)*60+50,y2:Math.floor(i/100)*80,layer:0});
 view={x:100,y:100,s:0.08}; drawNow();drawNow(); R.draw5000=bench(()=>drawNow(),40);
 R.snap5000=bench(i=>snapPt({x:i*97%6000,y:i*61%4000}),200);
 setTool('line');pendingPts=[{x:0,y:0}];
 R.rubber5000=bench(i=>{const p=snapPt({x:i*37%6000,y:i*53%4000});updateDraft(p);drawNow()},40);
 pendingPts=[];draft=null;setTool('select');ents=[];drawNow();
 // 空闲rAF空转
 R.idleDraws=await new Promise(res=>{let n=0;const od=drawNow;drawNow=()=>{n++;od()};
   setTimeout(()=>{drawNow=od;res(n)},600)});
 // pointermove合并统计
 R.moveStats={...window.__moveStats510};
 return R})()`);
R.perf = perf;
// 真鼠标轨迹: 120步移动画线预览, 量帧间隔与落点
await reset('line', false);
await evl(`dynInput=true;snap=false;polar=true;ortho=false;window.__pd=[];
 addEventListener('pointerdown',e=>window.__pd.push({t:e.target.id||e.target.tagName,b:e.button,x:e.clientX,y:e.clientY,tool,pend:pendingPts.length}),true);1`);
[x,y]=W2P(0,2000); await click(x,y);
R.trajStart={xy:[x,y],rect,pending:(await st()).pending,tool:(await st()).tool,
  pd:await evl(`window.__pd`),elAt:await evl(`(()=>{const e=document.elementFromPoint(247,460);return e?(e.id||e.tagName):null})()`)};
const traj = await evl(`window.__frames=[];window.__rafOn=true;(function loop(t){if(window.__rafOn){window.__frames.push(t);requestAnimationFrame(loop)}})(performance.now());1`);
const t0=Date.now();
for(let i=1;i<=120;i++){ const [mx,my]=W2P(i*40, Math.sin(i/8)*800+3000); await mouse(mx,my); await sleep(8); }
const trajMs=Date.now()-t0;
const frames=await evl(`window.__rafOn=false;window.__frames`);
const gaps=[]; for(let i=1;i<frames.length;i++) gaps.push(frames[i]-frames[i-1]);
gaps.sort((a,b)=>a-b);
R.traj={steps:120,wallMs:trajMs,frames:frames.length,
  gapMed:+gaps[gaps.length>>1].toFixed(2),gapP95:+gaps[Math.floor(gaps.length*.95)].toFixed(2),
  gapMax:+gaps[gaps.length-1].toFixed(2),over33:gaps.filter(g=>g>33).length,over50:gaps.filter(g=>g>50).length};
s=await st(); ok('trajPreviewAlive', s.pending===1, 'pending='+s.pending);
await shot('c-traj-line.png');
await key('Escape');
// 滚轮缩放延迟/步进
await reset(); const sBefore=(await st()).viewS;
await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:rect.x+500,y:rect.y+400,deltaX:0,deltaY:-120});
await sleep(200); s=await st(); ok('wheelZoomIn', s.viewS>sBefore, sBefore+'->'+s.viewS.toFixed(4)+' ratio='+(s.viewS/sBefore).toFixed(3));
R.exceptions=exceptions;
const boolKeys=Object.keys(R).filter(k=>typeof R[k]==='boolean');
R.summary={pass:boolKeys.filter(k=>R[k]).length,total:boolKeys.length,fails:boolKeys.filter(k=>!R[k])};
console.log(JSON.stringify(R,null,1));
fs.writeFileSync(path.join(shotDir,'taskC-20261230.json'), JSON.stringify(R,null,1));
chrome.kill(); srv.close(); process.exit(R.summary.fails.length?1:0);
