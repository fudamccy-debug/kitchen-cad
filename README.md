# KitchenCAD（厨房画图）

商用厨房布局绘图 Electron 应用，当前版本 5.4.0。与开单软件为两个独立软件，仅通过设备名称/规格/尺寸/数量表格导出导入对接。

## 结构
- `main.js` / `preload.js` / `gallery-pack.js` — Electron 主进程与图库数据包导入导出
- `app/` — 渲染层（index.html + v440–v530 增量模块 + dxfgeom.js）
- 根目录 `index.html` / `v*.js` / `dxfgeom.js` — 开发副本
- `test/` — 测试；`tools/` — 图库审计/缩略图工具；`samples/` — 小型 PDF/DXF 测试样本
- `docs/` — 审计与阶段报告（Markdown）

## 运行 / 打包
```bash
npm install
npm run dist   # electron-builder 打 Windows NSIS 安装包
```

## 说明
本仓库只含源码与文档，不含图库资产（DWG/DXF 图库、缩略图、gallery 数据包）、用户 data 与任何密钥。图库在运行时从本机导入的数据包或桌面图库目录读取。
