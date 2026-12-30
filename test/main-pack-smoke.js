// 主进程集成冒烟：假 electron 桩跑真实 main.js，验证
// 1) 无桌面图库、只有已导入数据包时 /api/index、/api/dxf、/api/thumb2 可用（换机场景）
// 2) IPC 导入后索引刷新、IPC 导出产出可校验的包
// 运行：node test/main-pack-smoke.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { spawn } = require('child_process');
const pack = require('../gallery-pack');

const DXF = '0\nSECTION\n' + 'LINE a\n'.repeat(300) + '0\nENDSEC\n';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(3000, 7)]);

async function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kcad-main-'));
  const src = path.join(__dirname, '..');
  // 组装 VM 结构：main.js/preload.js/gallery-pack.js + app/index.html
  for (const f of ['main.js', 'preload.js', 'gallery-pack.js', 'package.json'])
    fs.copyFileSync(path.join(src, f), path.join(root, f));
  fs.mkdirSync(path.join(root, 'app'), { recursive: true });
  fs.copyFileSync(path.join(src, 'index.html'), path.join(root, 'app', 'index.html'));
  if (fs.existsSync(path.join(src, 'dxfgeom.js')))
    fs.copyFileSync(path.join(src, 'dxfgeom.js'), path.join(root, 'app', 'dxfgeom.js'));

  const desktop = path.join(root, 'Desktop'); // 空桌面：无图库目录、无 dxf-out
  const userData = path.join(root, 'userData');
  fs.mkdirSync(desktop, { recursive: true });
  fs.mkdirSync(userData, { recursive: true });

  // 先造一个数据包并导入到 userData/gallery-pack（模拟换机已导入）
  const gallery = path.join(root, 'src-gallery');
  const dxfDir = path.join(root, 'src-dxf');
  const put = (base, rel, data) => {
    const f = path.join(base, ...rel.split('/'));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
  };
  put(gallery, '商用厨房设备/灶具/双眼炒灶.dwg', Buffer.alloc(5000, 1));
  put(dxfDir, '商用厨房设备/灶具/双眼炒灶.dxf', DXF);
  put(dxfDir, 'thumbs/商用厨房设备/灶具/双眼炒灶.png', PNG);
  const zip1 = path.join(root, 'pack1.zip');
  await pack.exportPack({ galleryDir: gallery, dxfDir, outFile: zip1 });
  const packDir = path.join(userData, 'gallery-pack');
  await pack.importPack(zip1, packDir);

  // 第二个包（增量场景经 IPC 导入）：多一个水池
  put(gallery, '商用厨房设备/水池/双星水池.dwg', Buffer.alloc(5000, 2));
  put(dxfDir, '商用厨房设备/水池/双星水池.dxf', DXF);
  const zip2 = path.join(root, 'pack2.zip');
  await pack.exportPack({ galleryDir: gallery, dxfDir, outFile: zip2 });
  const exportOut = path.join(root, 'exported.zip');

  // electron 桩
  const stubDir = path.join(root, 'node_modules', 'electron');
  fs.mkdirSync(stubDir, { recursive: true });
  fs.writeFileSync(path.join(stubDir, 'index.js'), `
    const handlers = {};
    global.__handlers = handlers;
    class BrowserWindow {
      constructor(opts) { global.__winOpts = opts;
        this.webContents = { on() {}, once() {}, executeJavaScript: async () => null }; }
      once() {} loadURL(u) { global.__loadUrl = u; } show() {} focus() {} isVisible() { return true; }
      isMinimized() { return false; } restore() {} isDestroyed() { return false; } destroy() {}
    }
    module.exports = {
      app: {
        getPath: n => n === 'desktop' ? ${JSON.stringify(desktop)} : ${JSON.stringify(userData)},
        getVersion: () => '9.9.9-test',
        requestSingleInstanceLock: () => true,
        on() {}, quit() {},
        whenReady: () => Promise.resolve(),
      },
      BrowserWindow,
      // 5.2 窗口钳制：小屏工作区 1280×720（任务栏后），默认窗不得超出
      screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1280, height: 720 } }) },
      dialog: {
        showOpenDialog: async () => ({ canceled: false, filePaths: [${JSON.stringify(zip2)}] }),
        showSaveDialog: async () => ({ canceled: false, filePath: ${JSON.stringify(exportOut)} }),
      },
      ipcMain: { handle: (name, fn) => { handlers[name] = fn; } },
    };`);
  // 子进程驱动：require main.js 后轮询 HTTP，再调 IPC handler
  const driver = path.join(root, 'driver.js');
  fs.writeFileSync(driver, `
    require('./main.js');
    const assert = require('assert');
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    (async () => {
      // 主进程随机端口：从 loadURL 捕获真实 origin（旧版写死 18770 已失效）
      let base = null;
      for (let i = 0; i < 50 && !base; i++) {
        if (global.__loadUrl) base = new URL(global.__loadUrl).origin;
        else await sleep(200);
      }
      assert.ok(base, 'loadURL 未捕获');
      const wo = global.__winOpts;
      assert.ok(wo.width <= 1280 && wo.height <= 720 &&
        wo.x >= 0 && wo.y >= 0 && wo.x + wo.width <= 1280 &&
        wo.y + wo.height <= 720, '默认窗口超出工作区: ' + JSON.stringify(wo));
      console.log('winOpts', JSON.stringify({ width: wo.width, height: wo.height, x: wo.x, y: wo.y }));
      let stats = null;
      for (let i = 0; i < 50 && !stats; i++) {
        try { const r = await fetch(base + '/api/stats'); if (r.ok) stats = await r.json(); } catch {}
        if (!stats) await sleep(200);
      }
      assert.ok(stats, 'stats 无响应');
      console.log('stats', JSON.stringify({ total: stats.total, dxf: stats.dxf, thumbs: stats.thumbs, pack: stats.pack }));
      assert.strictEqual(stats.total, 1, '纯数据包索引应有 1 个图块');
      assert.strictEqual(stats.pack.installed, true);
      const idx = await (await fetch(base + '/api/index')).json();
      assert.strictEqual(idx.length, 1);
      assert.ok(idx[0].d && idx[0].t, '条目应带 d/t: ' + JSON.stringify(idx[0]));
      const dxf = await fetch(base + '/api/dxf?p=' + encodeURIComponent(idx[0].d));
      assert.strictEqual(dxf.status, 200, '包内 DXF 应可服务');
      assert.ok((await dxf.text()).includes('LINE a'));
      const th = await fetch(base + '/api/thumb2?p=' + encodeURIComponent(idx[0].t));
      assert.strictEqual(th.status, 200, '包内缩略图应可服务');
      const bad = await fetch(base + '/api/dxf?p=' + encodeURIComponent('../index.json'));
      assert.ok(bad.status >= 400, '穿越路径应拒绝, got ' + bad.status);
      // IPC 状态/导入/导出
      const ev = { sender: { send() {} } };
      const st = await global.__handlers['kcad:pack-status'](ev);
      assert.strictEqual(st.ok, true); assert.strictEqual(st.pack.items, 1);
      assert.strictEqual(st.hasDesktopGallery, false);
      const imp = await global.__handlers['kcad:pack-import'](ev);
      console.log('ipc import', JSON.stringify(imp));
      assert.strictEqual(imp.ok, true, imp.error);
      assert.strictEqual(imp.itemsAfter, 2);
      const idx2 = await (await fetch(base + '/api/index')).json();
      assert.strictEqual(idx2.length, 2, '导入后索引应刷新为 2');
      const exp = await global.__handlers['kcad:pack-export'](ev);
      console.log('ipc export', JSON.stringify(exp));
      assert.strictEqual(exp.ok, true, exp.error);
      assert.strictEqual(exp.counts.items, 2);
      console.log('MAIN-PACK-SMOKE-OK');
      process.exit(0);
    })().catch(e => { console.error('SMOKE-FAIL', e); process.exit(1); });`);
  const child = spawn(process.execPath, [driver], {
    cwd: root,
    env: { ...process.env, KITCHEN_CAD_PACK: packDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '', err = '';
  child.stdout.on('data', d => { out += d; });
  child.stderr.on('data', d => { err += d; });
  const code = await new Promise(res => {
    const t = setTimeout(() => { child.kill(); res(-1); }, 60000);
    child.on('exit', c => { clearTimeout(t); res(c); });
  });
  process.stdout.write(out);
  if (err) process.stderr.write(err);
  assert.strictEqual(code, 0, 'driver exit ' + code);
  const v = await pack.verifyPack(exportOut);
  assert.strictEqual(v.items, 2);
  console.log('exported pack verify OK, items=' + v.items + ' withDxf=' + v.withDxf);
  fs.rmSync(root, { recursive: true, force: true });
}
main().catch(e => { console.error(e); process.exit(1); });
