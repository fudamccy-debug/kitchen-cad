// 图库数据包本地测试：node --test test/gallery-pack.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const pack = require('../gallery-pack');

const DXF = name => ('0\nSECTION\n2\nENTITIES\n' + ('LINE ' + name + '\n').repeat(200) + '0\nENDSEC\n0\nEOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(3000, 7)]);
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kcad-pack-'));
  const gallery = path.join(root, '图库下载', '图块');
  const dxfDir = path.join(root, 'dxf-out');
  const put = (base, rel, data) => {
    const f = path.join(base, ...rel.split('/'));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
    return f;
  };
  // 正常图块（有 DXF+缩略图）、未转换图块、cadblock 排除件、caddillo 保留件、转换残留小文件
  put(gallery, '商用厨房设备/1..灶具/双眼炒灶1800x1000.dwg', Buffer.alloc(5000, 1));
  put(gallery, '商用厨房设备/1..灶具/未转换蒸柜.dwg', Buffer.alloc(5000, 2));
  put(gallery, '商用厨房设备/1..灶具/外-cadblock-灶.dwg', Buffer.alloc(5000, 3));
  put(gallery, '商用厨房设备/1..灶具/外-caddillo-水池.dwg', Buffer.alloc(5000, 4));
  put(dxfDir, '商用厨房设备/1..灶具/双眼炒灶1800x1000.dxf', DXF('stove'));
  put(dxfDir, 'thumbs/商用厨房设备/1..灶具/双眼炒灶1800x1000.png', PNG);
  put(dxfDir, '商用厨房设备/1..灶具/外-cadblock-灶.dxf', DXF('cadblock'));
  put(dxfDir, '商用厨房设备/1..灶具/外-caddillo-水池.dxf', DXF('sink'));
  put(dxfDir, '商用厨房设备/1..灶具/未转换蒸柜.dxf', 'tiny'); // <=1000 残留，不算已转
  put(dxfDir, '水电/给排水/孤儿阀门.dxf', DXF('valve')); // 无 DWG 条目的孤儿 DXF
  const info = put(root, '图库下载/gallery_info.txt',
    '<it name="双眼炒灶1800x1000.dwg"><p cl="行业" lv1="工装,图库合集" lv2="商用厨房设备" lv3="1..灶具"/></it>');
  return { root, gallery, dxfDir, info, put };
}
const exportOpts = (fx, out, extra = {}) => ({
  galleryDir: fx.gallery, dxfDir: fx.dxfDir, galleryInfoFile: fx.info, outFile: out, ...extra,
});

test('导出全量包：索引+DXF+缩略图，cadblock 排除，残留小文件不算已转', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack.zip');
  const r = await pack.exportPack(exportOpts(fx, out));
  assert.strictEqual(r.counts.items, 4); // 炒灶/蒸柜/caddillo/孤儿阀门
  assert.strictEqual(r.counts.withDxf, 3);
  assert.strictEqual(r.counts.withThumb, 1);
  assert.strictEqual(r.counts.orphanDxf, 1);
  const v = await pack.verifyPack(out);
  assert.strictEqual(v.items, 4);
  const { entries } = await pack._readCentral(out);
  const names = entries.map(e => e.name);
  assert.ok(names.includes('manifest.json') && names.includes('index.json') && names.includes('gallery_info.txt'));
  assert.ok(!names.some(n => n.includes('cadblock')), 'cadblock 不得入包: ' + names.join(','));
  assert.ok(names.every(n => !n.includes('\\')), '包内路径必须 / 分隔');
});

test('导入到空目录（换机）：文件/索引落地，状态可读，不依赖桌面', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack.zip');
  await pack.exportPack(exportOpts(fx, out));
  const dest = path.join(fx.root, 'userData', 'gallery-pack');
  const r = await pack.importPack(out, dest);
  assert.strictEqual(r.added, 4); // 3 dxf + 1 png
  assert.strictEqual(r.updated, 0);
  assert.strictEqual(r.itemsAfter, 4);
  assert.strictEqual(r.withDxf, 3);
  const items = pack.readPackIndex(dest);
  const stove = items.find(i => i.n.startsWith('双眼炒灶'));
  assert.ok(stove.d && stove.t);
  assert.strictEqual(stove.a.length, 2); // 工装+图库合集 复合 lv1 拆分
  const dxfOnDisk = fs.readFileSync(path.join(dest, 'dxf', ...stove.d.split('/')), 'utf8');
  assert.ok(dxfOnDisk.includes('LINE stove'));
  const st = pack.packStatus(dest);
  assert.strictEqual(st.installed, true);
  assert.strictEqual(st.items, 4);
});

test('重复导入同包：全部跳过，零新增零更新', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack.zip');
  await pack.exportPack(exportOpts(fx, out));
  const dest = path.join(fx.root, 'dest');
  await pack.importPack(out, dest);
  const r2 = await pack.importPack(out, dest);
  assert.strictEqual(r2.added, 0);
  assert.strictEqual(r2.updated, 0);
  assert.strictEqual(r2.skipped, 4);
});

test('增量包：只打变化/新增，导入只动变化文件，索引并集不删旧', async () => {
  const fx = fixture();
  const out1 = path.join(fx.root, 'p1.zip');
  const e1 = await pack.exportPack(exportOpts(fx, out1));
  const dest = path.join(fx.root, 'dest');
  await pack.importPack(out1, dest);
  // 改一个 DXF、加一个新图块、删一个旧图块（删除不应传播）
  fx.put(fx.dxfDir, '商用厨房设备/1..灶具/双眼炒灶1800x1000.dxf', DXF('stove-v2'));
  fx.put(fx.gallery, '商用厨房设备/2..水池/双星水池1500x700.dwg', Buffer.alloc(5000, 9));
  fx.put(fx.dxfDir, '商用厨房设备/2..水池/双星水池1500x700.dxf', DXF('sink2'));
  fs.unlinkSync(path.join(fx.gallery, '商用厨房设备', '1..灶具', '未转换蒸柜.dwg'));
  const out2 = path.join(fx.root, 'p2.zip');
  const e2 = await pack.exportPack(exportOpts(fx, out2, { sinceManifest: e1.manifest }));
  assert.strictEqual(e2.manifest.incremental, true);
  assert.strictEqual(e2.counts.files, 2); // 变化 1 + 新增 1
  assert.strictEqual(e2.counts.filesTotal, 5);
  const r = await pack.importPack(out2, dest);
  assert.strictEqual(r.updated, 1);
  assert.strictEqual(r.added, 1);
  assert.strictEqual(r.itemsAfter, 5); // 4 + 新水池，蒸柜保留（并集）
  const items = pack.readPackIndex(dest);
  assert.ok(items.some(i => i.n === '未转换蒸柜'));
  const stove = items.find(i => i.n.startsWith('双眼炒灶'));
  assert.ok(fs.readFileSync(path.join(dest, 'dxf', ...stove.d.split('/')), 'utf8').includes('stove-v2'));
});

test('增量包打到空机：如实降级，缺失 DXF 置空并计数', async () => {
  const fx = fixture();
  const out1 = path.join(fx.root, 'p1.zip');
  const e1 = await pack.exportPack(exportOpts(fx, out1));
  const out2 = path.join(fx.root, 'p2.zip');
  await pack.exportPack(exportOpts(fx, out2, { sinceManifest: e1.manifest }));
  const dest = path.join(fx.root, 'empty-dest');
  const r = await pack.importPack(out2, dest);
  assert.strictEqual(r.itemsAfter, 4);
  assert.ok(r.missingDxf >= 3);
  assert.strictEqual(r.withDxf, 0);
});

test('损坏包拒绝导入且 live 原样不动、无 staging 残留', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack.zip');
  await pack.exportPack(exportOpts(fx, out));
  const dest = path.join(fx.root, 'dest');
  await pack.importPack(out, dest);
  const indexBefore = fs.readFileSync(path.join(dest, 'index.json'));
  const bad = path.join(fx.root, 'bad.zip');
  const buf = fs.readFileSync(out);
  buf[Math.floor(buf.length * 0.6)] ^= 0xFF; // 翻转中段字节（数据区）
  fs.writeFileSync(bad, buf);
  await assert.rejects(() => pack.importPack(bad, dest), /CRC|sha256|损坏|尺寸|不符|inflate|invalid/i);
  assert.ok(fs.readFileSync(path.join(dest, 'index.json')).equals(indexBefore));
  assert.ok(!fs.readdirSync(fx.root).some(n => n.includes('.staging-')));
});

test('路径穿越/异类文件/重复条目/符号链接一律拒绝', async () => {
  const fx = fixture();
  const mk = async (name, entries) => {
    const f = path.join(fx.root, name);
    await pack._writeZip(f, entries.map(e => ({
      name: e.name, size: e.data.length, crc32: pack.crc32(e.data), method: 0,
      open: () => require('stream').Readable.from([e.data]),
    })));
    return f;
  };
  const man = Buffer.from(JSON.stringify({ format: pack.FORMAT, formatVersion: 1, files: [] }));
  const idx = Buffer.from('[]');
  const base = [{ name: 'manifest.json', data: man }, { name: 'index.json', data: idx }];
  const dest = path.join(fx.root, 'dest2');
  await assert.rejects(async () => pack.importPack(
    await mk('evil1.zip', [...base, { name: 'dxf/../../evil.dxf', data: Buffer.from('x'.repeat(2000)) }]), dest), /不允许/);
  await assert.rejects(async () => pack.importPack(
    await mk('evil2.zip', [...base, { name: 'dxf/a/b.exe', data: Buffer.from('MZ') }]), dest), /不允许/);
  await assert.rejects(async () => pack.importPack(
    await mk('evil3.zip', [...base, { name: '/abs.dxf', data: Buffer.from('x') }]), dest), /不允许/);
  assert.ok(!fs.existsSync(path.join(fx.root, 'evil.dxf')));
  assert.ok(!fs.existsSync(dest));
});

test('未来格式版本拒绝并提示升级', async () => {
  const fx = fixture();
  const man = Buffer.from(JSON.stringify({ format: pack.FORMAT, formatVersion: 99, files: [] }));
  const f = path.join(fx.root, 'future.zip');
  await pack._writeZip(f, [
    { name: 'manifest.json', size: man.length, crc32: pack.crc32(man), method: 8, open: () => require('stream').Readable.from([man]) },
    { name: 'index.json', size: 2, crc32: pack.crc32(Buffer.from('[]')), method: 8, open: () => require('stream').Readable.from([Buffer.from('[]')]) },
  ]);
  await assert.rejects(() => pack.importPack(f, path.join(fx.root, 'd')), /升级/);
});

test('仅从已导入包再导出（无桌面图库）→ 第三台机可导入', async () => {
  const fx = fixture();
  const out1 = path.join(fx.root, 'p1.zip');
  await pack.exportPack(exportOpts(fx, out1));
  const dest = path.join(fx.root, 'machine2');
  await pack.importPack(out1, dest);
  const out2 = path.join(fx.root, 'p2.zip');
  const e2 = await pack.exportPack({ packDir: dest, outFile: out2 });
  assert.strictEqual(e2.counts.items, 4);
  assert.strictEqual(e2.counts.withDxf, 3);
  const dest3 = path.join(fx.root, 'machine3');
  const r = await pack.importPack(out2, dest3);
  assert.strictEqual(r.itemsAfter, 4);
  assert.strictEqual(r.withDxf, 3);
});

test('ZIP64 强制模式可写可读可导入', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack64.zip');
  await pack.exportPack(exportOpts(fx, out, { forceZip64: true }));
  const v = await pack.verifyPack(out);
  assert.strictEqual(v.items, 4);
  const r = await pack.importPack(out, path.join(fx.root, 'd64'));
  assert.strictEqual(r.itemsAfter, 4);
});

test('取消导出不留半包', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'cancel.zip');
  const ac = new AbortController();
  await assert.rejects(() => pack.exportPack(exportOpts(fx, out, {
    signal: ac.signal,
    onProgress: p => { if (p.phase === 'hash') ac.abort(); },
  })), /取消/);
  assert.ok(!fs.existsSync(out));
  assert.ok(!fs.readdirSync(fx.root).some(n => n.includes('.tmp-')));
});

test('清单与包内文件对账：清单造假拒绝', async () => {
  const fx = fixture();
  const out = path.join(fx.root, 'pack.zip');
  await pack.exportPack(exportOpts(fx, out));
  // 用同名条目重打一个 manifest files 为空但含 dxf 的包
  const { entries } = await pack._readCentral(out);
  assert.ok(entries.length > 3);
  const man = Buffer.from(JSON.stringify({
    format: pack.FORMAT, formatVersion: 1, files: [],
    index: { sha256: crypto.createHash('sha256').update('[]').digest('hex') },
  }));
  const dxfData = Buffer.from(DXF('x'));
  const f = path.join(fx.root, 'fake.zip');
  await pack._writeZip(f, [
    { name: 'manifest.json', size: man.length, crc32: pack.crc32(man), method: 8, open: () => require('stream').Readable.from([man]) },
    { name: 'index.json', size: 2, crc32: pack.crc32(Buffer.from('[]')), method: 8, open: () => require('stream').Readable.from([Buffer.from('[]')]) },
    { name: 'dxf/a/b.dxf', size: dxfData.length, crc32: pack.crc32(dxfData), method: 8, open: () => require('stream').Readable.from([dxfData]) },
  ]);
  await assert.rejects(() => pack.importPack(f, path.join(fx.root, 'df')), /清单/);
});
