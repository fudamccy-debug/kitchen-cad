# KitchenCAD DWG code64 清零（2026-12-29，沙箱，未占 VM103）

结论：默认降 R2000/AC1015 后 console code64 清零、多实体回读不丢；
R2004–R2019 仍可另存选择，UI 明示回读 code 64 警告（实体不丢）。
未重打包、未上 VM 实测，不报验收。

## patch vendor 尝试（未定位根因，未改 vendor）
- vendor 不在本树：index.html 引用 `./vendor/acad-ts.js`，沙箱副本在
  kitchen-cad-v3 / kitchen-cad-electron（sha256 14942799…，三处一致）；
  LibreDWG 在 kitchen-cad/vendor（dist+wasm）。全程沙箱 node/headless。
- 复现：裸 CadDocument+1 线，AC1015 干净，AC1018/1021/1024/1027/1032
  全 `Open dwg file with error code: 64`，实体均回读完整。
- 二分/假设实测均未清零：header 颜色（CECOLOR/DIMCLx/INTERFERE 改
  7/256）、CMC method 194/195 交换（acad-ts indexed=195/true=194 与
  LibreDWG 枚举 Entities=194/TrueColor=195 相反，属实但非 code64 根因，
  未擅自改 vendor）、文件头 maint/codepage/dwg-version 字节、
  XCLIPFRAME/DIMASSOC/SORTENTS 等 R2004+ 字节字段、逐个/全部跳过
  Summary/Preview/AppInfo/FileDepList/RevHistory/ObjFreeSpace/Template
  section、去空 descriptor、descriptor 顺序、压缩页只压实际字节
  （原补零到 0x7400）、AppInfo 单页+FileDep 跳过+CMC 交换组合。
  AC1021 独立 writer 同样触发，共同因素在 header/objects 内容层，未定位。
- 附带发现（未修）：FileDepList descriptor size=8 但 0 页（全零 spear
  被跳过）；AppInfo 476B 分 4 页未压缩（LibreDWG 多页未压缩 page_size
  已知问题面）。两者单独/组合处理均不清零，非唯一根因。

## 改动（降默认 AC1015，同步文案/断言）
- v510.js：默认 `__dwgVer510='AC1015'`/R2000；版本表 R2000 置首标
  （默认）；另存弹窗明示默认 R2000 回读干净、R2004–R2019 回读 code 64
  警告实体不丢；菜单/启动日志文案同步；自测 dwgVersAll 后恢复默认
  R2000 再回读，新增断言 dwgDefaultMagicR2000（v510 自测 49→50 项）。
- v470.js：buildDWG 回退默认 AC1032→AC1015；header.codePage='ANSI_936'；
  导出日志明示版本；自测 DWG 段强制 R2000 回读、测完恢复用户选择，
  dwgMagic 断言 AC1032→AC1015。
- v480.js：保存日志动态版本；转换工具版本页、主菜单文案改默认 R2000
  明示（文件内已无 AC1032 字面）。
- index.html：基础 buildDWG 默认 AC1015+codePage 936；exportDWG 日志
  R2000/AC1015；v470/v480/v510 查询串改 ?v=5.1.0r3 防缓存。
- 新增 test/dwg-r2000-roundtrip.test.mjs（见下）。

## 实测（沙箱）
- node test/dwg-r2000-roundtrip.test.mjs：20/20。
  多实体图 15 个（LINE×6 含标注/引线几何、LWPOLYLINE×5 含弧 bulge
  -0.41421356 与圆角矩形 4 bulge、CIRCLE r500、TEXT×3 含中文
  「双眼炒灶 1800x1000」/「8000」/「灶台」；图层 墙 ACI8/设备-灶台
  ACI4/标注 ACI1）：AC1015 写出 4078B，LibreDWG 回读 15/15 类型计数
  一致、线长 8000、圆心/半径、bulge、字高 170、图层颜色全对，
  console warns=[]（无 code64）。对照 AC1032 同图 7117B 回读同为
  15/15 同类型（降版不丢实体），warns 含 code 64（已知，未掩盖）。
- headless Chromium（Playwright 缓存 chromium-1255，静态服务 /tmp 副本
  + vendor 副本，图库 API 桩）：默认版本 AC1015/R2000；
  __v510Test 50/50（dwgDefaultMagicR2000=true，dwgVers 七版本头全对，
  R2000=AC1015/4781B）；__v470Test 25/27，dwgMagic=true，两红
  galMetaPage/zaotaiSearch 为沙箱无图库数据（api 桩 total=0），与本次无关；
  console 无 code64（仅 1 条资源 404）。
- node --check v470/v480/v510 过。

## 未测/残余
- 未上 VM103：未重打包安装、未跑 Electron --selftest 全套（uitest/
  engine/v460/v480/v490/v500）、未迷你画图回读 AC1015 新文件、
  未真机/真打印机。同步到 VM 后须重跑全套自测确认 consoleErrors=0
  （原 2 条 code64 应清零）并迷你打开默认保存的 DWG 核中文/尺寸。
- 用户另存选 R2004–R2019 时 LibreDWG 回读仍报 code 64（UI 已明示，
  实体不丢、迷你可开为上轮证据）；vendor 根因未定位，如需高版本干净
  回读须继续上游排查或升级 acad-ts 后复测。
- DWGCODEPAGE 回读为空（writer 未落该字段，codePage 设置仅文件头层），
  中文靠字节回读验证通过，迷你端中文显示待 VM 实测。
