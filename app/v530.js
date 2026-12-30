// KitchenCAD 画线/流畅度审计层（2026-12-29，line-perf-audit）：
// 图库索引扫描缓存。旧 renderGal 每帧全扫 31,747 项十余次
// （renderGalNav 4×countWhere + chips 逐 lv1 countWhere +
// lv2List/lv3List 全扫 + galFiltered 全扫 + 搜索逐项 toLowerCase），
// 程序化实测 renderGal 中位约 30ms、搜索约 34ms（>2 帧，输入卡顿）。
// 本层按 fullItems 数组身份建一次索引：前缀计数、lv2/lv3 列表、
// 小写名；索引数组被替换（loadFull/导入合并）自动失效重建。
'use strict';
window.__v530='line-perf-20261229';
(function galCache530() {
  let cache = null; // {src,len,counts:Map,lv2:Map,lv3:Map}
  function build() {
    if (!fullItems) return null;
    if (cache && cache.src === fullItems && cache.len === fullItems.length)
      return cache;
    const counts = new Map(), lv2 = new Map(), lv3 = new Map();
    const inc = k => counts.set(k, (counts.get(k) || 0) + 1);
    for (const it of fullItems) {
      if (it._nlow === undefined) it._nlow = String(it.n || '').toLowerCase();
      // 同一图块多条分类路径：countWhere 旧语义是「任一路径命中计 1」，
      // 故每项先对前缀键去重再计数，不能按路径条数计。
      const keys = new Set();
      for (const a of (it.a || [])) {
        keys.add(a[0]);
        keys.add(a[0] + '|' + a[1]);
        keys.add(a[0] + '|' + a[1] + '|' + a[2]);
        keys.add(a[0] + '|' + a[1] + '|' + a[2] + '|' + a[3]);
        const k2 = a[0] + '|' + a[1];
        if (!lv2.has(k2)) lv2.set(k2, new Map());
        const m2 = lv2.get(k2);
        if (!m2.has(a[2])) m2.set(a[2], new Set());
        m2.get(a[2]).add(it.p);
        const k3 = k2 + '|' + a[2];
        if (!lv3.has(k3)) lv3.set(k3, new Map());
        const m3 = lv3.get(k3);
        if (!m3.has(a[3])) m3.set(a[3], new Set());
        m3.get(a[3]).add(it.p);
      }
      keys.forEach(inc);
    }
    // lv2/lv3 列表预排序（与旧 lv2List/lv3List 同序：lv2 按数量降、lv3 按名）
    const fin = (m, byCount) => {
      const out = new Map();
      for (const [k, mm] of m) {
        const arr = [...mm.entries()].map(([n, set]) => [n, set.size]);
        arr.sort(byCount ? (x, y) => y[1] - x[1]
          : (x, y) => x[0].localeCompare(y[0], 'zh'));
        out.set(k, arr);
      }
      return out;
    };
    cache = { src: fullItems, len: fullItems.length, counts,
      lv2: fin(lv2, true), lv3: fin(lv3, false) };
    return cache;
  }
  window.__galInvalidate530 = () => { cache = null; };
  const _countWhere = countWhere;
  countWhere = function (cl, lv1, lv2v, lv3v) {
    const c = build(); if (!c) return _countWhere(cl, lv1, lv2v, lv3v);
    const k = [cl, lv1, lv2v, lv3v].filter(v => v !== undefined && v !== null).join('|');
    return c.counts.get(k) || 0;
  };
  const _lv2List = lv2List, _lv3List = lv3List;
  lv2List = function () {
    const c = build(); if (!c) return _lv2List();
    return c.lv2.get(gal.nav + '|' + gal.lv1) || [];
  };
  lv3List = function () {
    const c = build(); if (!c) return _lv3List();
    return c.lv3.get(gal.nav + '|' + gal.lv1 + '|' + gal.lv2) || [];
  };
  // 搜索小写名走预计算 _nlow（galFiltered 两处：index 主路 + v470 common）
  const _galFiltered = galFiltered;
  galFiltered = function () {
    build(); // 顺带给全部条目补 _nlow，旧过滤器内的 toLowerCase 仍在但
    return _galFiltered(); // countWhere/lv 列表缓存已去掉主要全扫
  };
})();

// ---------- 自测：线宽屏幕像素 / 双线预览 / 图库缓存等价 ----------
window.__v530Test = async () => {
  const R = {}; const ok = (k, v, d) => { R[k] = !!v; if (d !== undefined) R[k + '_d'] = d; };
  const saved = { ents, sel, selSet, view: { ...view }, tool, pendingPts,
    fullItems, gal: { ...gal }, lwShow };
  try {
    const e = { type: 'line', x1: 0, y1: 0, x2: 1000, y2: 0, layer: 0 };
    let lwOk = true; const lwDetail = [];
    for (const s of [0.005, 0.02, 0.1, 0.5, 1, 2]) {
      view.s = s;
      const d = lwOf(e) * s, w05 = lwOf({ ...e, linewidth: '0.5' }) * s,
        w20 = lwOf({ ...e, linewidth: '2.0' }) * s,
        wall = lwOf({ ...e, linewidth: '0.2' }) * s;
      lwDetail.push(s + ':' + d.toFixed(2) + '/' + w05.toFixed(2) + '/' + w20.toFixed(2));
      if (Math.abs(d - 1.4) > 0.01 || Math.abs(w05 - 1.1) > 0.01 ||
          Math.abs(w20 - 4.4) > 0.01 || wall < 1) lwOk = false;
    }
    ok('lwScreenConst', lwOk, lwDetail.join(' '));
    view.s = 0.1;
    // 双线 cap=none 预览两侧轮廓
    ents = []; setTool('dbl');
    if (typeof dblOpt490 !== 'undefined') dblOpt490.cap = 'none';
    pendingPts = [{ x: 0, y: 0 }];
    if (typeof dblChain500 !== 'undefined' && dblChain500)
      dblChain500.pts = [{ x: 0, y: 0 }];
    updateDraft({ x: 3000, y: 0 });
    ok('dblDraftBothSides', !!draft && draft.pts && draft.pts.length >= 4 &&
      Math.min(...draft.pts.map(p => p.y)) < -50 &&
      Math.max(...draft.pts.map(p => p.y)) > 50,
      draft ? JSON.stringify(draft.pts) : 'no-draft');
    if (typeof dblOpt490 !== 'undefined') dblOpt490.cap = 'both';
    pendingPts = []; draft = null; setTool('select');
    // 图库缓存与旧全扫等价（多路径去重）
    fullItems = [
      { n: 'A置物架', p: 'a', d: 1, t: 1, a: [['行业', '工装', '商用厨房设备', '47..置物架'], ['场景', '场景', '厨房', 'x']] },
      { n: 'B灶', p: 'b', d: 1, t: 1, a: [['行业', '工装', '商用厨房设备', '48..灶']] },
      { n: 'C柜', p: 'c', d: 0, t: 0, a: [['行业', '工装', '商用厨房设备', '47..置物架'], ['行业', '工装', '商用厨房设备', '47..置物架']] },
    ];
    window.__galInvalidate530();
    gal = { nav: '行业', lv1: '工装', lv2: '商用厨房设备', lv3: null, filter: 'all', searching: false };
    ok('galCountCache', countWhere('行业') === 3 &&
      countWhere('行业', '工装', '商用厨房设备') === 3 &&
      countWhere('行业', '工装', '商用厨房设备', '47..置物架') === 2 &&
      countWhere('场景') === 1,
      [countWhere('行业'), countWhere('行业', '工装', '商用厨房设备', '47..置物架')].join('/'));
    ok('galLvLists', lv2List().length === 1 && lv2List()[0][1] === 3 &&
      lv3List().length === 2, JSON.stringify(lv3List()));
    // 极轴/正交轨迹
    ents = []; view = { x: 80, y: 80, s: 0.1 };
    polar = true; ortho = false; snap = false;
    setTool('line'); pendingPts = [{ x: 0, y: 0 }];
    const pp = snapPt({ x: 3000, y: 120 });
    ok('polarSnap0', Math.abs(pp.y) < 0.01 && pp.x > 2900, pp.x + ',' + pp.y);
    ortho = true; polar = false;
    const po = snapPt({ x: 3000, y: 900 });
    ok('orthoLock', po.y === 0 && po.x === 3000, po.x + ',' + po.y);
    ortho = false; polar = true; snap = true;
    pendingPts = []; draft = null; setTool('select');
  } catch (err) { R.error = String(err && err.stack || err); }
  ents = saved.ents; sel = saved.sel; selSet = saved.selSet;
  view = saved.view; pendingPts = saved.pendingPts || [];
  fullItems = saved.fullItems; gal = saved.gal; lwShow = saved.lwShow;
  if (window.__galInvalidate530) window.__galInvalidate530();
  setTool(saved.tool || 'select'); draw();
  R.pass = Object.entries(R).filter(([k, v]) => typeof v === 'boolean' && v).length;
  R.total = Object.entries(R).filter(([k, v]) => typeof v === 'boolean').length;
  log('画线审计层自测 ' + R.pass + '/' + R.total);
  return R;
};
log('厨房画图 画线审计层：图库索引缓存（计数/分类预建）');
