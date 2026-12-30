# KitchenCAD 5.2.0 整合打包（2026-12-29 17:05–17:20 CST）

结论：包已出、桌面只留最新三版；**未覆盖安装**——用户会话 muse
Active（空闲约 22–27 分钟）、5.1 已装版 4 进程在跑，未抢屏、
未关用户软件。等用户测完 5.1 自行装 5.2.0 或另令覆盖安装。

## 产物
- `KitchenCAD-Setup-5.2.0.exe` 92,075,621 B，未签名，
  FileVersion=5.2.0，sha256 5a564f54…f126065（dist 与桌面一致）。
- 桌面三版：5.0.1 92,052,973 / 5.1.0 92,071,472 / 5.2.0 92,075,621
  （5.0.0 已删）。asar 27,781,519 B，内含 obSkip/clip/缓存串
  5.2.0/窗口钳制/galScrollFix 全部 True。
- 构建：VM kcad-build `npm.cmd run dist`，日志 build520.log 完整到
  blockmap（ssh 中途 broken pipe，exit code 未捕获，产物+日志为准）。

## 本次补两项
1. drawEquip 跳 ob 形 + 裁剪到外框：v510 主绘制、index 回退、
   v470 拉伸分支三处同口径（同 render-thumbs 缩略图口径）。
   自测新增 obShapeSkipped/geomClipFrame 两断言。
2. 窗口默认不超出屏宽：main.js 按主屏 workArea 钳制
   1500×920 并居中，min 900×600 同步钳制，取不到回退原尺寸。
- bump 5.2.0：package.json + index 全部脚本缓存串统一 5.2.0；
  沙箱 app/ 已同步（index/dxfgeom/v440–v520）。
- VM 同步 7 文件（package.json/main.js/app index/dxfgeom/v470/
  v510/tools render-thumbs，旧版 .bak520 备份），SHA256 沙箱=VM。
  其中 index/dxfgeom/v510/render-thumbs 是此前已修三项
  （图库滑动/几何/框位）尚未同步到 VM 的部分，本次一并带上。

## 沙箱全自测实数
- Node：dxfgeom-fix2 35/35、frame-pos510 23/23、
  gallery-color 28/28、gallery-pack 12/12、DWG 回读 22/22、
  main-pack-smoke 过（窗口钳制 1280×720 工作区实证
  winOpts 1280×720 x0 y0）。
  注：main-pack-smoke 改前基线红（主进程改随机端口后测试仍打
  写死 18770），本次修测试桩捕获 loadURL 真实端口后转绿，
  非产品改动。
- 无头 Chromium UI（1500×920）：engine 24/24、v480 27/27、
  v490 53/53、v500 51/51、v510Gallery 29/29（含新增 ob/clip）、
  v520 19/19，page exceptions=0。
- 沙箱环境缺项红（非产品）：uiTest 需 /api/index（静态服务无）、
  v460 printPdfBridge 17/18 需 Electron 桥、v470 20/20 与
  v510 47/47 在 vendor/acad-ts.js 缺失处中止（沙箱无 vendor，
  VM 有；5.1 VM 实测 v470 28/28、v510 50/50）。
- 1280×800 窄窗 v520 topBarShort 红：顶部选项条高 104px>断言
  100（CSS max-height 本就是 104，1500 宽 19/19），既有问题，
  非本次引入，未放宽断言。
- PDF 样本 7/7：maxH=3000/maxV=2000 全对。

## 缩略图旧图评估
- VM 无已导入 gallery-pack，图库预览直读桌面 dxf-out/thumbs
  （28,044 张 PNG）。置物架类（47..58 + 48..43）5.1 已重渲
  新样式；其余绝大多数仍是旧 dxfgeom 白线无框版，混排。
- 后台重渲验证（临时目录，不动正式 thumbs）：ssh 会话隐藏
  Electron 跑 render-thumbs，置物架 5/5 fail=0，PNG 512×300
  约 10–11KB，青框像素 1,448、非黑 5.19%——能后台跑、
  不抢屏。试渲目录已清。
- 未全量重渲：用户正在测 5.1，此时改 dxf-out/thumbs 会直接
  变他眼前的预览。建议用户测完后另令全量重渲（28k 件，
  按 245 件约 5s 渲染速率估算纯渲染约 10 分钟量级，未实测
  全量不承诺）。

## 未验证
- 5.2.0 未安装、未实机打开（用户占用中）；窗口钳制只在
  测试桩 1280×720 工作区实证，真机小屏/缩放未测。
- uiTest/v460 桥/v470/v510 DWG 段沙箱缺 api/vendor 未跑满，
  需装后 --selftest 复跑。
- ob 跳过只改绘制；打散/导出仍含 ob 形（同类旁路，未动，
  列后续）。真打印机、PDF OCR、用户验收未测。不报验收。
