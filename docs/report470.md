# KitchenCAD 4.7.0 修复与实机测试报告（2026-12-28）

## 结论
- 新版 `KitchenCAD-Setup-4.7.0.exe` 91,978,544 B，未签名，已覆盖安装，FileVersion=4.7.0。
  - 桌面：`C:\Users\Muse\Desktop\KitchenCAD-Setup-4.7.0.exe`
  - 已安装：`C:\Users\Muse\AppData\Local\Programs\kitchen-cad\厨房画图.exe`
- 自测：uitest 37/37、engine 22/22、v460 18/18、v470 27/27，index 31,738。
  - console 1 条：`Open dwg file with error code: 64`（LibreDWG 回读自产 DWG 时日志，实体仍解析 17 个，弧 r1000/90°）。
- CDP 真点击 36/36，consoleErrs=0。证据：本目录截图 01–21、`cdp-results-470.json`、`selftest-470.json`。
- 未碰正式 NAS、打印机、真实数据。

## 逐项
| 项 | 结果 | 证据 |
|---|---|---|
| 对比红1 独立长宽拉伸 | PASS：插入浮板+属性面板开关；开后设 1800×900 互不联动，放置 bbox 1800×900 | CDP insert-independentLW/placed1800x900，截图 08–10 |
| 对比红2 搜灶台无预览 | PASS：灶台1/2/3 已转换（625,147/688,999/768,074 B）+真预览（25,923/17,815/10,730 B）；搜索 4 个全 d+t=true，已转换优先 | selftest zaotai；dxf-out\家装\03..厨房 |
| F04 DWG 标注/弧/图层 | PASS（几何级）：ARC bulge 真弧回读 r1000 扫角90°无整圆；DIM/LEADER 几何+文字；图层颜色/线型/线宽/开关写入。非原生 DIMENSION/LEADER 实体（acad-ts 打包版无此类），不冒充 | CDP io-dwgArcRoundtrip；mini-roundtrip-dwg.dxf（迷你另存 78,855 B，8 LWPOLYLINE/6 TEXT/7 LAYER） |
| F06 收藏具体图块 | PASS：卡片星标收藏具体块，常用分类顶部显示，失效明示 | CDP fav-*，截图 05–06 |
| F07 关联标注 | PASS：智能标注带 refs，移动被测线标注跟随（y 0→1000）；角度标注 dimang 45.0° 关联两线；删除后断开红显（自测） | CDP dim-*，截图 11–12 |
| F09 捕捉/撤销性能 | PASS：5000 线捕捉 0.42–0.49 ms/次（空间网格）；差量撤销 A→B→C undo/redo 往返 | selftest snapMs5000；CDP undo-redoKeys |
| F11 图库首屏 | PASS：meta+分页首屏（实测日志首屏 204 ms/45 卡），后台全量接管；搜索已转换优先 | CDP gallery-*；cmdlog |
| F13 圆角/偏移/拉伸 | PASS：真弧圆角 r300 扫角90°；闭合形真偏移 +300（bbox -300,-300,3600×2600），退化拒绝；STRETCH 窗内端点动、窗外不动 | CDP fillet/offset/stretch，截图 13–15 |
| F14 PDF | PASS/部分：矢量 PDF 尺寸识别 k=10.00000003、残差中位 0.00%；两点校准+尺寸基准校准 DIMCALIB；扫描件分级+底图描图。本地无 OCR 引擎，不冒充 OCR | CDP io-pdfVector，截图 20 |
| F16 自动保存 >4MB | PASS：IndexedDB 保存 5,007,507 B 载荷并回读，保留 3 快照，失败显式警告 | selftest idbOver4MB=true |
| F17 保存框全链路 | PASS 真点：命令 EXPORTPDF→原生保存框→BM_CLICK 保存，PDF 66,719 B（%PDF-1.4）；DXF 保存框 3,114 B；取消保存日志「已取消导出 PDF」不报成功 | uia-save.log，截图 31/31b/32，厨房布局-4.7.0.pdf、保存框-4.7.0.dxf |
| DXF 迷你画图回读 | 部分：DXF 页签在迷你画图打开无报错，但画布黑、几何未显（R12 LINE 最小样本可见，完整 DXF 未定位）；DWG 在迷你打开并另存 DXF 成功（见 F04）。DXF 可见回读未验证，不冒充 | 截图 42*；mini-roundtrip-dwg.dxf |
| 转换队列 | 已修复并恢复：根因队列点「保存」(119,52) 而非「另存」(149,52)，自 08:26 起 saveas-dialog 全失败；改坐标后灶台 3 件 3 秒/件转换成功，队列恢复后连续 OK（约 3 秒/件，todo 16,485）；13:52 队列进程被终止（0xC000013A，原因未确认），13:57 重启后继续 OK，偶发 fail-dialog 靠 3 连败重启自愈 | convert-queue.log 13:51 起 OK；原脚本备份 dxf-queue.ps1.bak470 |

## 全部项目实机清单（CDP 真点击，setup 摆场景已披露）
- 绘图引擎：极轴动态输入 2500 Tab 30°（len2500/ang30）、矩形动态 3000×2000 PASS。
- 图库：分类打开 31,738、搜索灶台/燃气灶、真预览卡、收藏、插入跟随、浮板改尺寸、独立拉伸、连放右键完成 PASS。
- 图层/标注：图层管理、可见切换、智能/角度关联标注 PASS。
- 导入导出：DXF（含 ARC/DIMENSION）导出+回读 12 实体、DWG 导出+LibreDWG 回读 17 实体、PDF 矢量导入 9 实体、工程 JSON 往返、XLSX 清单 4,597 B PASS。
- 设备清单：4 行、EQ-01 编号 PASS。 水电：WATER 生成 5 点位 PASS。 3D：一键预览 PASS。
- 保存/打开：原生保存框 PDF/DXF 真点、取消、IndexedDB 自动保存 PASS。

## 本轮实测发现并已修的 bug
1. 偏移点击吸附到边上误判形内→向内偏：边界附近按向外。
2. 标注段盖住被测线，DAN 点线先命中 dim：选线穿透标注找最近直线。
3. PDF 命令冲突（PDF=导入，导出同名）：导出改 PDFOUT/EXPORTPDF。
4. 保存框被遮挡挂起：弹框前 show+focus。
5. DXF $EXTMIN/MAX 写死 ±100000：改真实范围；BLOCKS 顺序/BLOCK_RECORD 补齐。
6. 转换队列另存按钮坐标错位（见上）。

## 没测/未验证
- DXF 在迷你画图画布可见回读（页签打开无报错，几何未显）。
- PDF 扫描件 OCR（本地无引擎，只有分级+底图描图）。
- DWG 原生 DIMENSION/LEADER 实体（几何+文字替代）。
- 真机触摸、真打印机出纸、iOS/安卓（本软件为桌面版）。
- 图库冷首屏（无磁盘缓存）未单独计时；热首屏 204 ms。

## 现场
- 转换队列 Running，已恢复转换；STOP-CONVERT 已删。
- VM 空闲内存：清理前 2,089 MB → 关 WindowsTerminal/测试实例后 2,313 MB（队列+DwgDraw 保留工作）。
- 测试产物：`Desktop\KitchenCAD-4.7.0-test-20261228\`（截图、日志、样本、cdp470.js、uia-save.ps1 等）。
- 源码：`C:\Users\Muse\kcad-build`（4.6 备份 *.bak460 在同目录）。
