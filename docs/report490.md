# KitchenCAD 4.9.0 代码线报告（沙箱，未碰 VM 桌面/转换队列）

改动：新增 `v490.js`（覆盖层，~1750 行）+ `index.html`（挂 v490、?v=4.9.0、启动日志）+
`main.js`（frame:false 单标题栏、kcad:winctl、kcad:openbackup、自测加 v490）+
`preload.js`（winCtl/openBackup）+ `package.json` 4.9.0。
同步 VM 时：index.html/v490.js → app/，main.js/preload.js/package.json → 根。

## 修了（任务清单 24 项全覆盖）
- A01 横幅「长度=[x] 角度=y（回车确认数值）」+沿线长度+光标角度，去画布重复框，dyn 标签 长度=/角度=。
- A04 矩形浮板/命令行 C/F/C300/F200：倒角 8 点多段线、圆角 rect.r。
- A05 三点弧（浮板/3P/ARC3，预览）；A06 圆两点/三点（2P/3P/CIR2/CIR3）。
- A09 多段线弧段 A/L 切换、与前段相切 bulge 真弧（绘制/求交/bbox/DXF/DWG 采样导出）。
- A11 双线封口（两端/起点/终点/无）+对齐（居中/左/右）+间距浮板，成组 groupId。
- A12 修剪/延伸先选边界（点选多条、右键/回车确认、全部作界），只认所选边界；延伸支持圆弧。
- A13 圆角直线-圆/圆-圆/弧相切真弧 + 多段线/矩形顶点圆角倒角；浮板半径、R300。
- A18 智能标注多段线段、交点识别角度、标注「更多设置」；A19 角度标注延伸线+弧+双箭头+弧外文字，半径随线长。
- A21 测量提示浮板（A 圆弧/Ctrl+Z/右键）+分段列示总计+测弧长（点弧/三点）+面积加/减（洞）累计+边界高亮。
- B01 无边框单标题栏（frame:false+蓝栏拖动+最小/最大/关闭 IPC）；B04 工具栏高 67（offsetHeight 实测 67）；
  B05 分组绘图/变换、去镜像阵列重复、测量组只留测量；B13 底栏图标钮、去日志行（命令历史浮层）、去坐标读数、加 logo。
- C03 角标只留「未转换」；C04 搜索默认云图库、去参数化范围、最近+热门下拉、过滤改「可插入」；
  C06 分类/导航去计数、去星、去三级全部/快捷入口行；C10 插入浮板宽 168、只留六项（高/标高/拉伸隐藏，属性面板仍可改）；
  C14 收藏进私人图库（src 真图块点开插入，取消同步移除）。
- E05 打印设置（纸张 A4/A3/A2/A1/Letter、方向、比例布满/1:20–1:200、区域全图/视图/选中/窗口、黑白、图框标题栏）；
  E06 图片导出（范围/宽 1280–3840/黑白透明底/PNG/JPG，不含选中框栅格）；
  E07 新建默认 0/Defpoints、当前 0、标注/文字落层随当前层；E11 备份目录入口（主菜单+BACKUPDIR，快照列表恢复/立即备份/打开 userData）。

## 自测（沙箱 chromium headless + 本地 http，consoleErrs=0）
- v490 45/45（逐项断言在 v490.js __v490Test）；engine 22/22；v480 27/27。
- v460 17/18（printPdfBridge 需 Electron 桥，沙箱无）；v470 20/20 后 acad-ts vendor 缺失中断
  （沙箱副本无 vendor/，4.8 树同样缺，非回归）；uitest 因沙箱无图库索引 fullItems 报错（同上）。
- CDP 真点击链抽测：直线横幅形态、矩形浮板倒角落图、修剪选边界右键确认后修剪、打印对话框、工具栏 67、窗口钮、日志行隐藏，全过；截图 /tmp/kcad490.png。

## 未做/残余（不冒充）
- A04 线宽/面积/旋转选项未做；A09 多段线线宽 W 未做；A11 双线连续链/墙交接自动修剪未做（单段成组）；
  A12 栏选/窗选边界、投影模式未做；A13 倒直角圆/弧明确拒绝（提示用圆角）；
  A18 坐标/间距链智能标注未做；E05 打印机列表为系统默认（打印窗内选）、非矢量打印；
  E06 窗口范围需先框选再导出（已实现两段式）。
- B01 无边框需 VM 实装验证拖动/最大化/关闭与自测截图；沙箱只验按钮与 IPC 代码路径（浏览器环境点按只报日志）。
- C01/C02 图库随包与转换覆盖、E02 DXF 迷你回读、E03/E04 保真等不在本轮清单，未动。
- 未打包、未装 VM、未碰转换队列；版本号 4.9.0 已改 package.json。

## 收口（2026-12-28 16:09–16:32，VM103 实装）
- E02 路线A落地：buildDXF（index.html）补句柄5/DIMSTYLE 105、子类100
  （AcDbEntity+具体类，ARC含AcDbArc、DIMENSION含AcDbAlignedDimension）、
  VPORT *Active表、$HANDSEED/$LIMMIN/$LIMMAX、owner330、*D标注块
  BLOCK_RECORD记录；dxfLtypeTable（v460.js）同步句柄/子类。
  v490自测新增E02断言8项（VPORT/HANDSEED>最大句柄/句柄唯一/子类齐/
  DIMSTYLE 105/*D记录/LIM/每实体5+330+AcDbEntity），53/53。
  v460 dxfLayerExport断言随新结构等效更新（旧裸结构正则）。
- 打包覆盖安装：KitchenCAD-Setup-4.9.0.exe 92,021,814 B，未签名，
  FileVersion=4.9.0；桌面只留4.7/4.8/4.9（4.6已删）；
  kcad-build已同步（index/v460/v490/main/preload/package，SHA256核对，
  旧文件*.bak480备份）。
- 全量自测184/184：uitest37+engine22+v460 18+v470 27+v480 27+v490 53；
  index 31,738（已转DXF 15,709）；console 1条LibreDWG code64既有日志。
- CDP真点击11/11（VM实装）：版本/工具栏67/窗口钮/同任务直线/矩形/
  插设备x2/标注8000.00/DXF结构/矩形倒角8点/自测53/控制台干净。
  证据桌面 KitchenCAD-4.9.0-test-20261228\（截图01–06、cdp-results-490.json、
  selftest-490.json、e02-490.dxf/out.dxf/out.png、日志）。
- DXF迷你回读双证：借窗口（STOP-CONVERT停队列QUEUE DONE→计划任务
  Interactive跑e02-490.ps1→删STOP重启队列，QUEUE START+OK恢复，
  测后队列Running持续推进）。
  ①另存实体计数一致：导出ENTITIES LINE1/LWPOLYLINE3/TEXT2/DIMENSION1，
  迷你另存81,839B（AC1032）同数全存活；
  ②前台截图几何可见：墙体矩形/两台设备框/1800x1000·1800x800文字可见
  （e02-490-out.png）。
- 未过/残余（不称一模一样）：设备名中文在迷你显示乱码（导出UTF-8字节
  声明ANSI_936，编码问题未在本轮修）；标注箭头/文字在迷你截图未清晰
  可见（实体另存存活）；SendKeys全图缩放被拒（截图靠VPORT取景）；
  其余残余同上节（A04线宽等、C01/C02图库、E03/E04等未动）；
  未测真打印机、用户实机验收未回。
