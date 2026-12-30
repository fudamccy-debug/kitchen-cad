// PDF 矢量导入端到端实测（沙箱 headless Chromium，加载 index.html+v440..v500 全链路）
// 用法: node test/pdf-import-cdp.js [样本...]  默认跑 samples/pdf-*.pdf 全部
// 真值见 samples/pdf-samples-manifest.json：1:20 房间3000x2000 设备1800x800
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROMIUM_PATH ||
  path.join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const files = process.argv.slice(2).length ? process.argv.slice(2)
    : fs.readdirSync(path.join(ROOT, 'samples')).filter(f => /^pdf-.*\.pdf$/.test(f)).sort()
        .map(f => path.join(ROOT, 'samples', f));
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '') || 'index.html';
    const full = path.join(ROOT, rel);
    if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404); return res.end('nf');
    }
    const type = full.endsWith('.html') ? 'text/html' : 'text/javascript';
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store' });
    fs.createReadStream(full).pipe(res);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const dbg = 19000 + Math.floor(Math.random() * 2000);
  const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu',
    '--remote-debugging-port=' + dbg,
    '--user-data-dir=' + fs.mkdtempSync('/tmp/kcad-pdf-cdp-'),
    'http://127.0.0.1:' + port + '/index.html'],
    { stdio: 'ignore', detached: true });
  try {
    let target = null;
    for (let i = 0; i < 60 && !target; i++) {
      try {
        const r = await fetch('http://127.0.0.1:' + dbg + '/json');
        target = (await r.json()).find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch (e) {}
      if (!target) await sleep(500);
    }
    if (!target) throw new Error('chrome CDP not up');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const pending = new Map(); const errs = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown')
        errs.push(String((m.params.exceptionDetails.exception || {}).description || '').slice(0, 200));
    };
    const send = (method, params) => new Promise(res => {
      const i = ++id; pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });
    const evl = async expr => {
      const r = await send('Runtime.evaluate',
        { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result && r.result.exceptionDetails)
        throw new Error('eval: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 600));
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    await send('Runtime.enable');
    // 等 v500 层加载完
    for (let i = 0; i < 40; i++) {
      if (await evl("typeof importPDFBuffer==='function' && !!window.__v500Test")) break;
      await sleep(500);
    }
    await sleep(1000);
    const results = {};
    for (const f of files) {
      const b64 = fs.readFileSync(f).toString('base64');
      const name = path.basename(f);
      const out = await evl(`(async()=>{
        document.querySelectorAll('div').forEach(d=>{if(d.textContent.startsWith('发现'))d.remove()});
        ents=[];sel=null;selSet=[];window.__pdfDims=null;
        const logEl=document.getElementById('cmdlog');const logBefore=logEl.textContent.length;
        const bin=atob(${JSON.stringify(b64)});const u8=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
        let n=null,err=null;
        try{n=await importPDFBuffer(u8.buffer,${JSON.stringify(name)})}catch(e){err=String(e&&e.message||e)}
        const modal=document.getElementById('modal');
        const modalText=modal&&modal.classList.contains('open')?modal.innerText.replace(/\\s+/g,' ').slice(0,400):null;
        if(typeof closeModal==='function')closeModal();
        const byType={};ents.forEach(e=>byType[e.type]=(byType[e.type]||0)+1);
        const lines=ents.filter(e=>e.type==='line');
        let bb=null;
        if(lines.length){let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
          lines.forEach(e=>{x0=Math.min(x0,e.x1,e.x2);x1=Math.max(x1,e.x1,e.x2);
            y0=Math.min(y0,e.y1,e.y2);y1=Math.max(y1,e.y1,e.y2)});
          bb={x0:Math.round(x0),y0:Math.round(y0),x1:Math.round(x1),y1:Math.round(y1),
              w:Math.round(x1-x0),h:Math.round(y1-y0)}}
        // 最长横线/竖线（房间边应为 3000/2000）
        let maxH=0,maxV=0;
        lines.forEach(e=>{const dx=Math.abs(e.x2-e.x1),dy=Math.abs(e.y2-e.y1);
          if(dy<1)maxH=Math.max(maxH,dx);if(dx<1)maxV=Math.max(maxV,dy)});
        return {n,err,total:ents.length,byType,lineBBox:bb,
          maxH:Math.round(maxH*10)/10,maxV:Math.round(maxV*10)/10,
          texts:ents.filter(e=>e.type==='text').map(e=>e.text),
          dimValues:ents.filter(e=>e.type==='dim').map(e=>e.value),
          pdfDims:window.__pdfDims||null,modalText,
          logTail:logEl.textContent.slice(logBefore).trim().split('\\n').slice(-3)};
      })()`);
      results[name] = out;
      console.log('== ' + name);
      console.log(JSON.stringify(out, null, 1));
    }
    if (errs.length) console.log('PAGE-EXCEPTIONS', errs);
    const outFile = process.env.PDF_CDP_OUT;
    if (outFile) fs.writeFileSync(outFile, JSON.stringify(results, null, 1));
    ws.close();
  } finally {
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch (e) { chrome.kill('SIGKILL'); }
    srv.close();
  }
}
main().catch(e => { console.error('HARNESS-FAIL', e); process.exit(1); });
