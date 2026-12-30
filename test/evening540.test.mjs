// 2026-12-29 晚逐项对齐回归：CDP 真键鼠（Input.dispatch*）
// 覆盖 B1-B9 + 8 项清单。用法: node test/evening540.test.mjs [shotDir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const shotDir = process.argv[2] || '/tmp/kcad-evening-shots';
fs.mkdirSync(shotDir, { recursive: true });
const CHROME = process.env.CHROMIUM_PATH ||
  '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const srv = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, p === '/' ? 'index.html' : p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
const dbg = 21000 + Math.floor(Math.random() * 2000);
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--window-size=1500,920', '--remote-debugging-port=' + dbg,
  '--user-data-dir=/tmp/kcad-evening-' + dbg, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let wsUrl = null;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${dbg}/json/new?http://127.0.0.1:${port}/index.html`, { method: 'PUT' });
    wsUrl = (await r.json()).webSocketDebuggerUrl;
  } catch { await sleep(250); }
}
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
  const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
await sleep(2600);
async function evl(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
}
const R = {}; const ok = (k, v, d) => { R[k] = !!v; if (d !== undefined) R[k + '_d'] = d; };
// 真键鼠 helpers（页面坐标：canvas 偏移在页内算）
async function mouse(x, y, btn = 'none', type = 'mouseMoved') {
  await send('Input.dispatchMouseEvent', { type, x, y, button: btn,
    clickCount: type === 'mousePressed' ? 1 : 0 }); await sleep(90); }
async function click(x, y, btn = 'left') {
  await mouse(x, y, 'none', 'mouseMoved');
  await mouse(x, y, btn, 'mousePressed'); await mouse(x, y, btn, 'mouseReleased'); await sleep(160); }
async function key(k, text) {
  const vk = { Enter: 13, Tab: 9, Escape: 27 }[k];
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, windowsVirtualKeyCode: vk, text: text || '' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, windowsVirtualKeyCode: vk });
  await sleep(110); }
async function type(s) { for (const ch of s) await key(ch, ch); }
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(shotDir, name), Buffer.from(r.result.data, 'base64')); }
// 画布世界->页面坐标（view 固定）
await evl(`localStorage.clear();ents=[];selSet=[];sel=null;view={x:200,y:200,s:0.08};
  dynInput=true;polar=true;ortho=false;snap=false;setTool('select');drawNow();
  window.__cvRect=()=>{const r=cv.getBoundingClientRect();return{x:r.x,y:r.y}};1`);
const rect = await evl(`window.__cvRect()`);
const W2P = (x, y) => [rect.x + 200 + x * 0.08, rect.y + 200 + y * 0.08];
async function reset(toolName) {
  await evl(`ents=[];selSet=[];sel=null;pendingPts=[];draft=null;placing=null;
    view={x:200,y:200,s:0.08};dynInput=true;document.activeElement?.blur();document.getElementById('cmd').value='';setTool('${toolName}');drawNow();1`);
  await sleep(200); }
const state = () => evl(`({ents:ents.map(e=>({t:e.type,w:e.w,h:e.h,x:e.x,y:e.y,
  x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,value:e.value,tsize:e.tsize,asize:e.asize})),
  pending:pendingPts.length,tool,
  bdA:document.getElementById('bdA')?.value,bdB:document.getElementById('bdB')?.value,bdL1:document.getElementById('bdL1')?.textContent,bdL2Show:document.getElementById('bdL2')?.style.display,bdBShow:document.getElementById('bdB')?.style.display,offset:window.__offset520?{...window.__offset520}:null,
  bdShow:document.getElementById('bannerDyn510')?.style.display,
  banner:document.getElementById('insBanner')?.textContent,
  bdASel:[document.getElementById('bdA')?.selectionStart,document.getElementById('bdA')?.selectionEnd],
  bdBSel:[document.getElementById('bdB')?.selectionStart,document.getElementById('bdB')?.selectionEnd],
  active:document.activeElement?.id,cmd:document.getElementById('cmd')?.value,dynA:document.getElementById('dynA')?.value,dynShow:document.getElementById('dynBox')?.style.display})`);

// 1 矩形 Tab 照抄迷你（2026-12-29 用户裁决）：打长度 Tab 不锁定，
// 长度恢复鼠标实时值（2000）、宽度蓝选；打宽度回车落 2000x5000
await reset('rect');
let [x, y] = W2P(0, 0); await click(x, y);
[x, y] = W2P(2000, 1500); await mouse(x, y);
await shot('k1-rect-preview.png');
let bd = await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await type('8000'); await key('Tab'); await sleep(200);
let st = await state();
ok('rectTabNoLockRestore', st.bdA === '2000' && st.active === 'bdB',
  'bdA=' + st.bdA + ' active=' + st.active);
ok('rectTabWidthBlueSelect', st.bdBSel[0] === 0 &&
  st.bdBSel[1] === String(st.bdB).length && st.bdB === '1500',
  'bdB=' + st.bdB + ' sel=' + st.bdBSel);
await shot('k1-rect-aftertab.png');
await type('5000');
await shot('k1-rect-banner-typed.png');
await key('Enter'); await sleep(300);
st = await state();
ok('rectTabResultMouseLen', st.ents.length === 1 && st.ents[0].w === 2000 && st.ents[0].h === 5000, JSON.stringify(st.ents));
ok('rectKeepCommand', st.tool === 'rect' && st.pending === 0, st.tool + '/' + st.pending);
await shot('k1-rect-result.png');
// 1b 矩形点击字段保留（迷你式）：打长度后鼠标点宽度，长度不恢复，
// 双定尺 8000x5000 靠点击路径
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y);
[x, y] = W2P(2000, 1500); await mouse(x, y);
bd = await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x, bd.y); await type('8000');
const bdBxy = await evl(`(()=>{const a=document.getElementById('bdB').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bdBxy.x, bdBxy.y); await sleep(200); st = await state();
ok('rectClickRetainsLen', st.bdA === '8000' && st.active === 'bdB',
  'bdA=' + st.bdA + ' active=' + st.active);
await shot('k1b-rect-clickwidth.png');
await type('5000'); await key('Enter'); await sleep(300); st = await state();
ok('rectClick8000x5000', st.ents.length === 1 && st.ents[0].w === 8000 && st.ents[0].h === 5000, JSON.stringify(st.ents));
// 1c 命令栏打长度 Tab 同样不锁定（矩形）；直线命令栏 Tab 仍锁定（B4 段）
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y);
[x, y] = W2P(2000, 1500); await mouse(x, y);
await evl(`document.getElementById('cmd').focus();1`);
await type('8000'); await key('Tab'); await sleep(200); st = await state();
ok('rectCmdTabNoLock', st.bdA === '2000' && st.active === 'bdB' && st.ents.length === 0,
  'bdA=' + st.bdA + ' active=' + st.active + ' ents=' + st.ents.length);
await type('5000'); await key('Enter'); await sleep(300); st = await state();
ok('rectCmdTabResult', st.ents.length === 1 && st.ents[0].w === 2000 && st.ents[0].h === 5000, JSON.stringify(st.ents));
// 1d Tab 回切长度：宽度同样恢复鼠标实时值（对称不锁定）
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y);
[x, y] = W2P(2000, 1500); await mouse(x, y);
await type('8000'); await key('Tab'); await type('5000'); await key('Tab');
await sleep(200); st = await state();
ok('rectTabBackRestoresWidth', st.bdB === '1500' && st.active === 'bdA' &&
  st.bdASel[0] === 0 && st.bdASel[1] === String(st.bdA).length,
  'bdB=' + st.bdB + ' active=' + st.active + ' bdASel=' + st.bdASel);
await key('Escape');
// 连画第二个（只打长度回车，宽取鼠标；先落第一个保持连画态）
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y);
[x, y] = W2P(2000, 1500); await mouse(x, y);
await type('8000x5000'); await key('Enter'); await sleep(300);
[x, y] = W2P(8500, 0); await click(x, y);
[x, y] = W2P(9500, 1000); await mouse(x, y);
await type('3000'); await key('Enter'); await sleep(300);
st = await state();
ok('rectLenOnlyEnter', st.ents.length === 2 && st.ents[1].w === 3000 && st.ents[1].h === 1000, JSON.stringify(st.ents[1]));
// 2 正方形等值（横幅点击路径；Tab 不锁定走不通双定尺，同迷你）
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 1500); await mouse(x, y);
bd = await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x, bd.y); await type('2500');
const bdBxy2 = await evl(`(()=>{const a=document.getElementById('bdB').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bdBxy2.x, bdBxy2.y); await type('2500'); await key('Enter');
await sleep(300); st = await state();
ok('squareEqual', st.ents.length === 1 && st.ents[0].w === 2500 && st.ents[0].h === 2500, JSON.stringify(st.ents));
// 3 直线长度角度（画布敲数 Tab）+ 回车回指定起点
await reset('line');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 0); await mouse(x, y);
await shot('k3-line-preview.png');
await type('3000'); await key('Tab'); await type('45'); await key('Enter'); await sleep(300);
st = await state();
const le = st.ents[0] || {};
ok('line3000at45', st.ents.length === 1 &&
  Math.abs(Math.hypot(le.x2 - le.x1, le.y2 - le.y1) - 3000) < 1 &&
  Math.abs(Math.atan2(-(le.y2 - le.y1), le.x2 - le.x1) * 180 / Math.PI - 45) < 0.1,
  JSON.stringify(le));
ok('lineEnterBackToStart', st.pending === 0 && st.tool === 'line', st.pending + '/' + st.tool);
await shot('k3-line-result.png');
// 直线横幅填数
await reset('line');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 0); await mouse(x, y);
bd = await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x, bd.y); await type('3000'); await key('Tab'); await type('45'); await key('Enter');
await sleep(300); st = await state();
ok('lineBanner3000at45', st.ents.length === 1 &&
  Math.abs(Math.hypot(st.ents[0].x2 - st.ents[0].x1, st.ents[0].y2 - st.ents[0].y1) - 3000) < 1,
  JSON.stringify(st.ents));
// 全角 3000＜45（B5）
await reset('line');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 0); await mouse(x, y);
await evl(`document.getElementById('cmd').focus();1`);
ok('fullwidthPolar', st.ents.length === 1 &&
  Math.abs(Math.atan2(-(st.ents[0].y2 - st.ents[0].y1), st.ents[0].x2 - st.ents[0].x1) * 180 / Math.PI - 45) < 0.1,
  JSON.stringify(st.ents));
// 4 右键/Esc：预览中右键结束不弹菜单、已落保留；Esc 取消
await reset('line');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 0); await click(x, y);
[x, y] = W2P(3000, -1000); await mouse(x, y);
await click(x, y, 'right'); await sleep(300); st = await state();
const menuOpen = await evl(`document.getElementById('popMenu').classList.contains('open')`);
ok('rightEndNoMenu', st.ents.length === 1 && st.pending === 0 && !menuOpen,
  st.ents.length + '/' + st.pending + '/menu=' + menuOpen);
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 1500); await mouse(x, y);
await key('Escape'); await sleep(300); st = await state();
ok('escCancel', st.ents.length === 0 && st.pending === 0, JSON.stringify(st.ents));
// B2 首点前敲数不丢失
await reset('rect');
await type('8000x5000'); await sleep(200);
st = await state();
const cmdVal = await evl(`document.getElementById('cmd').value`);
ok('prePointDigitsKept', cmdVal === '8000x5000', cmdVal);
[x, y] = W2P(0, 0); await click(x, y); await key('Enter'); await sleep(300); st = await state();
ok('prePointThenClickEnter', st.ents.length === 1 && st.ents[0].w === 8000, JSON.stringify(st.ents));
// B3 点字段全选不拼接
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 1500); await mouse(x, y);
bd = await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
  return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x, bd.y); await type('8000');
const bdVal = await evl(`document.getElementById('bdA').value`);
ok('clickFieldSelectAll', bdVal === '8000', bdVal);
await key('Escape');
// B4 命令栏 Tab 切角度不提交
await reset('line');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 0); await mouse(x, y);
await evl(`document.getElementById('cmd').focus();1`);
await type('3000'); await key('Tab'); await sleep(200); st = await state();
ok('cmdTabNoSubmit', st.ents.length === 0 && (st.active === 'bdB' || st.active === 'dynB'),
  st.ents.length + '/' + st.active);
await type('45'); await key('Enter'); await sleep(300); st = await state();
ok('cmdTabThenAngle', st.ents.length === 1 &&
  Math.abs(Math.atan2(-(st.ents[0].y2 - st.ents[0].y1), st.ents[0].x2 - st.ents[0].x1) * 180 / Math.PI - 45) < 0.1,
  JSON.stringify(st.ents));
// B6 落图后框不残留旧值
await reset('rect');
[x, y] = W2P(0, 0); await click(x, y); [x, y] = W2P(2000, 1500); await mouse(x, y);
await type('8000x5000'); await key('Enter'); await sleep(400); st = await state();
ok('noStaleDynAfterRect', st.bdShow === 'none', 'bdShow=' + st.bdShow);
// 6/8 模型去重/文字对齐/字高（dxfToGeom 合成）
const model = await evl(`(()=>{
 const dxf=['0','SECTION','2','ENTITIES',
 '0','LWPOLYLINE','90','4','70','1','10','0','20','0','10','1800','20','0','10','1800','20','800','10','0','20','800',
 '0','LWPOLYLINE','90','4','70','1','10','1800','20','800','10','0','20','800','10','0','20','0','10','1800','20','0',
 '0','LINE','10','0','20','0','11','1800','21','0','0','LINE','10','1800','20','0','11','0','21','0',
 '0','TEXT','10','900','20','400','40','200','1','吊柜','72','1','73','2','11','900','21','400','41','0.5',
 '0','TEXT','10','100','20','100','40','2000','1','大字',
 '0','ENDSEC','0','EOF'].join('\\n');
 const g=dxfToGeom(dxf);
 const tx=g.find(q=>q.t==='text'&&q.str==='吊柜');
 const big=g.find(q=>q.t==='text'&&q.str==='大字');
 return{n:g.length,dropped:g._dropped,tx,bigH:big&&big.h,big:big&&big.big,
  frame:geomHasFrame(g),fs:big?geomTextFs(big,800):0}})()`);
ok('modelDedupe', model.dropped['重复形去重'] === 2, JSON.stringify(model.dropped));
ok('textAlignWf', model.tx && model.tx.ha === 1 && model.tx.va === 2 && model.tx.wf === 0.5,
  JSON.stringify(model.tx));
ok('textCap35', model.fs <= 280 && model.big === 1, 'fs=' + model.fs);
ok('geomHasFrame', model.frame === true);
// 7 标注：创建时校准三档缩放 + 同缩放三值 + 缩放后同比
const dims = await evl(`(async()=>{const out=[];
 for(const sc of [0.02,0.08,0.32]){ents=[];view={x:200,y:200,s:sc};
  setTool('dimlin');pendingPts=[];
  toolClick({x:0,y:0});toolClick({x:8000,y:0});toolClick({x:0,y:600});
  const d=ents.find(e=>e.type==='dim');
  out.push({sc,tsize:d&&d.tsize,asize:d&&d.asize,
   glyphPx:d&&d.tsize*sc*devicePixelRatio*0.73,
   arrowPx:d&&d.asize*sc*devicePixelRatio})}
 for(const v of [300,1000,8000]){ents=[];view={x:200,y:200,s:0.08};
  setTool('dimlin');pendingPts=[];
  toolClick({x:0,y:0});toolClick({x:v,y:0});toolClick({x:0,y:600});
  const d=ents.find(e=>e.type==='dim');
  out.push({v,tsize:d&&d.tsize,asize:d&&d.asize})}
 return out})()`);
ok('dimCalibThreeScales', dims.slice(0,3).every(d=>
  Math.abs(d.glyphPx-10)<0.6&&Math.abs(d.arrowPx-9)<0.6),
  JSON.stringify(dims.slice(0,3)));
ok('dimCalibSameScaleValues', dims.slice(3).every(d=>
  d.tsize===dims[3].tsize&&d.asize===dims[3].asize),
  JSON.stringify(dims.slice(3)));
// 标注截图：三档缩放各一（创建后同屏）+ 短标注
await evl(`ents=[
 {id:1,type:'dim',x1:0,y1:0,x2:8000,y2:0,ox:0,oy:600,value:8000,tsize:171,asize:113,layer:3,color:'#00bf00'},
 {id:2,type:'dim',x1:0,y1:1800,x2:300,y2:1800,ox:0,oy:600,value:300,tsize:171,asize:113,layer:3,color:'#00bf00'}];
 view={x:200,y:300,s:0.08};setTool('select');drawNow();1`);
await sleep(400); await shot('k7-dims.png');
// 7b 偏移量单字段：捕捉触发+粘性+输入落点（真键鼠）。
// 方向语义=迷你 DXF 实测 14 例：P=捕捉点S+unit(鼠标M-S)*n，
// 下一点态基准也是 S 不是线段起点，负值反向。
await evl(`ents=[{id:1,type:'line',x1:0,y1:0,x2:8000,y2:0,layer:0}];
 view={x:200,y:200,s:0.08};snap=true;dynInput=true;polar=false;ortho=false;setTool('line');drawNow();1`);
await sleep(250);
[x,y]=W2P(0,2000); await click(x,y);
[x,y]=W2P(4000,0); await mouse(x,y); await sleep(350); st=await state();
ok('offsetNextTrigger', st.bdL1==='偏移量='&&st.bdBShow==='none'&&st.offset?.active,
  JSON.stringify({bdL1:st.bdL1,bdBShow:st.bdBShow,offset:st.offset,bdA:st.bdA}));
await shot('k7b-offset-next.png');
[x,y]=W2P(7000,3000); await mouse(x,y); await sleep(350); st=await state();
ok('offsetSticky', st.bdL1==='偏移量='&&st.bdBShow==='none',
  JSON.stringify({bdL1:st.bdL1,bdA:st.bdA,offset:st.offset}));
bd=await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
 return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x,bd.y); await type('500'); await key('Enter'); await sleep(400); st=await state();
const offLine=st.ents.find(e=>e.t==='line'&&e.y1===2000);
// S=(4000,0) M=(7000,3000) n=500 => P=S+unit(M-S)*500=(4353.6,353.6)
ok('offsetNextInput500', !!offLine&&
 Math.abs(offLine.x2-4353.6)<2&&Math.abs(offLine.y2-353.6)<2&&
 st.pending===0, JSON.stringify({offLine,pending:st.pending,banner:st.banner}));
// 起点态：重新进直线，悬停中点触发，移开后输入500落起点后双字段
await evl(`setTool('line');drawNow();1`); await sleep(200);
[x,y]=W2P(4000,0); await mouse(x,y); await sleep(350); st=await state();
ok('offsetStartTrigger', st.bdL1==='偏移量='&&st.bdBShow==='none'&&st.offset?.phase==='start',
  JSON.stringify({bdL1:st.bdL1,offset:st.offset,bdA:st.bdA}));
[x,y]=W2P(7000,3000); await mouse(x,y); await sleep(350);
bd=await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
 return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x,bd.y); await type('500'); await key('Enter'); await sleep(400); st=await state();
const startPt=await evl(`pendingPts.length?{x:pendingPts[0].x,y:pendingPts[0].y}:null`);
ok('offsetStartInput500', st.pending===1&&st.bdL1==='长度='&&st.bdBShow!=='none'&&
 startPt&&Math.abs(startPt.x-4353.6)<2&&Math.abs(startPt.y-353.6)<2,
  JSON.stringify({pending:st.pending,bdL1:st.bdL1,bdBShow:st.bdBShow,startPt}));
// 普通最近点不触发（迷你扫描：四分点/距中点300mm 均不触发）
await evl(`setTool('line');pendingPts=[];drawNow();1`); await sleep(200);
[x,y]=W2P(2000,0); await mouse(x,y); await sleep(350); st=await state();
ok('offsetNearestNoTrigger', !st.offset?.active&&st.bdL1!=='偏移量=',
  JSON.stringify({bdL1:st.bdL1,offset:st.offset}));
// 端点触发+负值反向：S=(0,0) M=(1000,1000) n=-500 => P=(-353.6,-353.6)
await evl(`setTool('line');drawNow();1`); await sleep(200);
[x,y]=W2P(0,0); await mouse(x,y); await sleep(350); st=await state();
ok('offsetEndpointTrigger', st.bdL1==='偏移量='&&st.offset?.active,
  JSON.stringify({bdL1:st.bdL1,offset:st.offset}));
[x,y]=W2P(1000,1000); await mouse(x,y); await sleep(350);
bd=await evl(`(()=>{const a=document.getElementById('bdA').getBoundingClientRect();
 return{x:a.x+a.width/2,y:a.y+a.height/2}})()`);
await click(bd.x,bd.y); await type('-500'); await key('Enter'); await sleep(400); st=await state();
const negPt=await evl(`pendingPts.length?{x:pendingPts[0].x,y:pendingPts[0].y}:null`);
ok('offsetNegativeReverse', st.pending===1&&negPt&&
 Math.abs(negPt.x+353.6)<2&&Math.abs(negPt.y+353.6)<2,
  JSON.stringify({pending:st.pending,negPt,bdL1:st.bdL1}));
await shot('k7b-offset-start.png');
await evl(`snap=false;setTool('select');pendingPts=[];drawNow();1`);
// 8 设备名牌/geom文字截图
await evl(`ents=[
 {id:1,type:'equip',kind:'block',name:'吊柜',L:1000,W:400,x:0,y:0,rot:0,layer:0,color:'#00ffff',
  geom:[{pts:[[0,0],[1,0],[1,1],[0,1]],closed:true,c:'#00ffff'},
        {pts:[[0,0],[1,1]],closed:false,c:'#00ffff'}],geomAspect:2.5},
 {id:2,type:'equip',kind:'block',name:'置物架',L:1800,W:800,x:0,y:1200,rot:0,layer:0,color:'#00ffff',
  geom:[{pts:[[0,0],[1,0],[1,1],[0,1]],closed:true,c:'#00ffff'},
        {t:'text',x:0.5,y:0.5,h:0.25,str:'置物架',ha:1,va:2,wf:1,c:'#ffffff'}],geomAspect:2.25}];
 view={x:200,y:200,s:0.25};setTool('select');drawNow();1`);
await sleep(400); await shot('k8-equip-text.png');
const pass = Object.entries(R).filter(([k, v]) => !k.endsWith('_d') && v === true).length;
const total = Object.entries(R).filter(([k]) => !k.endsWith('_d')).length;
console.log(JSON.stringify({ pass, total, exceptions, R }, null, 1));
ws.close(); chrome.kill(); srv.close();
process.exit(pass === total && !exceptions.length ? 0 : 1);
