# KitchenCAD DWG 标注文字迷你回读修复 r6（2026-12-29 15:30–15:52 CST，VM103）

结论：过。迷你模型页「8000.00」居中可见（r6-dwg-ze.png），
设备名后 ASCII 尺寸（2000x1111.11/1800x800/1500x700）同步恢复。
不报验收（用户实机未测）。

占用：开工 quser 双会话 Disc（muse 空闲 8:28、kcad2 22:40）无真人
才自动化；中途 muse 会话转 Active（空闲 2–12 分钟，疑观看），
收尾双 Disc。自建计划任务 KcadDrawCmp 已注销；KitchenCAD 已关；
迷你留原有标签+font-variants/新 DWG 标签（未保存改动，未动）。禁区未碰。

## 根因（实锤，非推测）
- buildDWG（v470）标注文字实体本身没丢：LibreDWG 回读 TEXT 在位。
  丢的是字形：文字样式 hztxt 的主字体写的是 hztxt.shx，迷你自带
  该 SHX 只有中文大字体字形、无 ASCII 字形——中文显、数字/字母全隐。
  r5 截图设备名「双眼炒灶」后无「1800x1000」即同一症状。
- 变体 DWG 实测（font-variants.dwg，8 种样式各一行
  「8000.00 ABC 双眼炒灶 1800x1000」，迷你模型页 ZE 目检
  r6-font-ze2.png）：hztxt.shx 两行只剩中文；Standard/simplex/
  txt/gbcbig/simhei/romans 六行 ASCII+中文全显。

## 修复（不放宽断言）
- v470 buildDWG：样式名保留 hztxt，主字体 hztxt.shx→simplex.shx，
  大字体 gbcbig.shx 不变（经典 ASCII+中文组合）。
- v470 标注文字改居中（halign=1+alignmentPoint 同插入点，
  同画布 textAlign=center / DXF DIMENSION 72=1；原左对齐从中点右伸）。
- index.html DXF STYLE（Standard/hztxt）同改 simplex.shx
  （DXF TEXT 的 ASCII 同根因会隐）；v510 断言 dxfHztxtStyle
  改查 simplex.shx 且禁 hztxt.shx（加严）。缓存串 v470/v510→5.1.0r6。
- 附带真 bug：openDWGBuffer 导入文字字高读 e.height（LibreDWG 字段
  是 textHeight），DWG 文字导入一律变 200；已改 textHeight 优先。
  新断言 dwgDimTextAscii 首跑因此红（27/28，size=200），修后 28/28。
- v470 自测新增 dwgDimTextAscii（回读「3000.00」字高 170/位置
  1500,1430）；test/dwg-r2000-roundtrip.test.mjs 同步新样式+
  居中，新增 src-dwg-font-simplex/dim-text-h260-pos/style-font-simplex。

## 回读实数（AC1015 写出→LibreDWG，kitchen-draw-default.dwg 6,228B）
- 实体 20：LWPOLYLINE×8、LINE×8、TEXT×4，无 code64。
- TEXT：双眼炒灶 2000x1111.11 / 工作台 1800x800 /
  商用水槽 1500x700（字高 180）；8000.00 字高 260、位置
  (4400,-6230)、halign=1、alignmentPoint 同点、样式 hztxt。
- STYLE 表：hztxt → font=simplex.shx、bigFont=gbcbig.shx。
- 沙箱 node test/dwg-r2000-roundtrip.test.mjs：22/22。

## 打包/自测/CDP（同名重打包两轮，终版为准）
- 5.1.0 92,071,472 B（r5 92,070,225，+1,247；
  sha256 471048ec…），覆盖安装 exit=0，FileVersion=5.1.0，未签名。
  桌面三版：5.0.0 92,052,865 / 5.0.1 92,052,973 / 5.1.0 92,071,472。
- --selftest 全套：uitest 37/37、engine 24/24、v460 18/18、
  v470 28/28、v480 27/27、v490 53/53、v500 51/51、v510 50/50、
  v520 19/19，consoleErrors=0。
- CDP 实画 57/57，consoleClean；DWG 默认落盘 6,228B AC1015。
  延迟：图库打开 1,855ms、捕捉 5000 线 0.44ms/次、厨房图绘制 0.03ms。

## 迷你回读
- 新 kitchen-draw-default.dwg 文件参数打开成功，切模型页 ZE：
  8000.00 居中在尺寸线上方可见，中文+设备尺寸 ASCII 全显，
  门窗青色、设备青框、墙体在位（r6-dwg-ze.png）——过。

## 逐项判定
- DWG 标注文字 8000.00 迷你可见：过（目检+回读实数）。
- 中文不回退：过（同图中文全显）。
- 全套自测+CDP57：过。桌面三版字节：已报。
- 未测：用户实机、真打印机、PDF OCR、AutoCAD 本体打开
  （simplex+gbcbig 为 AutoCAD 标准组合，未实测不冒充）。

证据：VM 桌面 KitchenCAD-draw-compare-20261229/（build-r6.log、
selftest-r6.json、cdp-draw-r6.out.log、mini-r6.log、
font-variants.dwg、r6-font-ze2.png、r6-dwg-ze.png、
kitchen-draw-default.dwg）；沙箱副本 kitchen-cad-510-audit/draw-compare/。
