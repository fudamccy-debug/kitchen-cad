// 离线批量预渲染缩略图：DXF -> 512x300 黑底等比 PNG，存 dxf-out\thumbs\ 同构目录。
// 5.1.0：用新 dxfgeom（bbox 净化/HATCH 边界/颜色解析），按形颜色绘制
// （explicit 原色、bylayer/byblock/ACI7 随设备青 #00ffff，与画布
// resolveColor510 一致），先画 LxW 外框（青）再画内部几何，contain 不裁框。
// 修复2：不截断形状数（原 6000 上限会丢内部细节）；DXF 按 codepage 解码
// （ANSI_936/GBK 中文图层与文字不乱码）；离群形 ob 跳过并裁剪到外框。
// 用法（Electron 运行）：electron tools/render-thumbs.js [dxfDir] [--limit=N] [--force]
//   [--filter=子串] [--list=清单文件 每行一个相对路径]
// 例：node_modules\electron\dist\electron.exe tools\render-thumbs.js C:\Users\Muse\Desktop\dxf-out --force --filter=47..置物架储物柜
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const geomPath = [path.join(__dirname, '..', 'app', 'dxfgeom.js'),
  path.join(__dirname, '..', 'dxfgeom.js')].find(p => fs.existsSync(p));
const { dxfToGeom, decodeDxfText } = require(geomPath);

const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const dxfDir = args[0] || path.join(app.getPath('desktop'), 'dxf-out');
const opt = n => { const a = process.argv.find(x => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : null; };
const limit = parseInt(opt('limit') || '0') || 0;
const force = process.argv.includes('--force');
const stale = process.argv.includes('--stale'); // 缩略图旧于 DXF 或 dxfgeom 时重渲（旧白线版清仓）
const filter = opt('filter');
const listFile = opt('list');
const thumbDir = path.join(dxfDir, 'thumbs');

function scan(dir, base, out) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'thumbs') scan(full, base, out); }
    else if (/\.dxf$/i.test(e.name)) out.push(path.relative(base, full));
  }
  return out;
}

const HTML = `<!doctype html><meta charset="utf-8"><canvas id="c" width="512" height="300"></canvas><script>
window.renderBatch=function(items){
 const cv=document.getElementById('c'),c=cv.getContext('2d');
 return items.map(it=>{
  c.fillStyle='#000';c.fillRect(0,0,512,300);
  const aspect=it.aspect||1.33;
  let fw=488,fh=fw/aspect; if(fh>276){fh=276;fw=fh*aspect}
  const ox=(512-fw)/2,oy=(300-fh)/2;
  c.lineWidth=1.3;c.lineJoin='round';
  // 外框（设备占地，与画布 drawEquip510 一致）
  c.strokeStyle='#00ffff';c.strokeRect(ox,oy,fw,fh);
  c.save();c.beginPath();c.rect(ox-1,oy-1,fw+2,fh+2);c.clip(); // 外扩1px，框边/角落线不被切半
  for(const g of it.geom){
   if(g.ob)continue; // 离群形只排除bbox不删形，缩略图不画
   const col=g.c||'#00ffff';
   c.strokeStyle=col;c.fillStyle=col;
   if(g.t==='c'){c.beginPath();c.arc(ox+g.x*fw,oy+g.y*fh,Math.max(0.8,g.r*Math.max(aspect,1)*fh),0,7);c.stroke()}
   else if(g.t==='text'){
     const fs2=Math.max(6,Math.min(30,(g.h||0.05)*fh));
     c.save();c.translate(ox+g.x*fw,oy+g.y*fh);c.rotate(g.rot||0);
     c.font=fs2+'px "Microsoft YaHei",sans-serif';c.textAlign='left';c.textBaseline='alphabetic';
     c.fillText(g.str,0,0);c.restore()}
   else{c.beginPath();g.pts.forEach((q,i)=>i?c.lineTo(ox+q[0]*fw,oy+q[1]*fh):c.moveTo(ox+q[0]*fw,oy+q[1]*fh));
     if(g.closed)c.closePath();c.stroke()}
  }
  c.restore();
  return {id:it.id,png:cv.toDataURL('image/png').split(',')[1]};
 });
};
</` + 'script>';

app.whenReady().then(async () => {
  const t0 = Date.now();
  let rels;
  if (listFile) {
    rels = fs.readFileSync(listFile, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  } else {
    rels = scan(dxfDir, dxfDir, []).sort();
    if (filter) rels = rels.filter(r => r.includes(filter));
  }
  const geomMtime = (() => { try { return fs.statSync(geomPath).mtimeMs; } catch { return 0; } })();
  const todo = rels.filter(rel => {
    const out = path.join(thumbDir, rel.replace(/\.dxf$/i, '.png'));
    if (force || !fs.existsSync(out) || fs.statSync(out).size < 200) return true;
    if (!stale) return false;
    try {
      const tm = fs.statSync(out).mtimeMs;
      return tm < geomMtime || tm < fs.statSync(path.join(dxfDir, rel)).mtimeMs;
    } catch { return true; }
  });
  console.log('THUMBS total=' + rels.length + ' todo=' + todo.length + ' dir=' + dxfDir +
    (filter ? ' filter=' + filter : '') + (listFile ? ' list=' + listFile : ''));
  const win = new BrowserWindow({ show: false, width: 560, height: 360,
    webPreferences: { contextIsolation: false, nodeIntegration: false } });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(HTML));
  let done = 0, fail = 0, skipGeom = 0;
  const failures = [], stats = [];
  let batch = [], batchShapes = 0;
  const flush = async () => {
    if (!batch.length) return;
    const res = await win.webContents.executeJavaScript(
      'window.renderBatch(' + JSON.stringify(batch.map(b => ({ id: b.rel, geom: b.geom, aspect: b.aspect }))) + ')');
    for (const r of res) {
      const out = path.join(thumbDir, r.id.replace(/\.dxf$/i, '.png'));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(r.png, 'base64'));
      done++;
    }
    batch = []; batchShapes = 0;
    console.log('THUMBS progress done=' + done + ' fail=' + fail +
      ' elapsed_s=' + Math.round((Date.now() - t0) / 1000));
  };
  for (const rel of todo) {
    if (limit && done + batch.length >= limit) break;
    try {
      const txt = decodeDxfText(fs.readFileSync(path.join(dxfDir, rel)));
      const geom = dxfToGeom(txt);
      if (!geom || !geom.length) { skipGeom++; failures.push(rel + ' :: 无几何'); continue; }
      const g = geom; // 不截断：内部细节全画（批大小由 flush 阈值控制）
      const colored = g.filter(x => x.c).length;
      stats.push(rel + ' shapes=' + geom.length + ' colored=' + colored +
        ' aspect=' + (geom._aspect ? geom._aspect.toFixed(3) : '?') +
        ' dropped=' + JSON.stringify(geom._dropped || 0));
      batch.push({ rel, geom: g, aspect: geom._aspect || 1.33 });
      batchShapes += g.length;
      if (batch.length >= 25 || batchShapes > 20000) await flush();
    } catch (e) { fail++; failures.push(rel + ' :: ' + e.message); }
  }
  await flush();
  const logPath = path.join(dxfDir, 'thumbs-render-510.log');
  fs.writeFileSync(logPath, 'total=' + rels.length + ' todo=' + todo.length + ' done=' + done +
    ' fail=' + fail + ' noGeom=' + skipGeom + ' elapsed_s=' + Math.round((Date.now() - t0) / 1000) +
    '\n--stats--\n' + stats.join('\n') + '\n--failures--\n' + failures.join('\n') + '\n');
  console.log('THUMBS DONE done=' + done + ' fail=' + fail + ' noGeom=' + skipGeom +
    ' elapsed_s=' + Math.round((Date.now() - t0) / 1000) + ' log=' + logPath);
  app.exit(0); // quit 曾残留进程（5.1 实锤 3 个），exit 强退
});
