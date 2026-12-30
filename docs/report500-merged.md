# KitchenCAD 5.0.0 合并出包实装对比报告（2026-12-28）

## 合并
- 基线=残余线 kitchen-cad-500-residual（5.0.0，含 v490/v500），图库数据包线
  （kitchen-cad-470）手工合入，未整文件覆盖：gallery-pack.js 新增；
  main.js（require/packDir、findGalleryInfo 候选、stats.pack、mergePackItems+
  buildIndexAsync 尾部、/api/dxf|thumb2 包优先、4 个 pack IPC）；
  preload.js 5 个 pack 桥；package.json build.files 加 gallery-pack.js（版本保持
  5.0.0）；index.html（数据包按钮/主菜单/命令表 GALLERYPACK/帮助/pack UI，
  ?v= 全 5.0.0、零 4.x 残留）。合并脚本 merge500.py 逐锚点唯一断言。
- 沙箱：gallery-pack 单测 12/12、main-pack-smoke 过、语法全过。
- VM103 kcad-build：旧文件 *.bak490 备份后同步 7 文件，SHA256 沙箱=VM 全对。

## 实装发现并修复的真 bug：旧网页服务抢答 18770
- 桌面 `厨房画图\server.ps1`（v4 网页版，16:50 启动，pid 7780）占 127.0.0.1:18770
  （http.sys）。exe 固定绑 18770 时 Node 重复绑定不报错（exclusive 也挡不住
  http.sys），窗口加载出旧版页面（无 v440–v500 层、/api/stats 404）。
  首轮 CDP 因此 1/5 后中断、自测全 null——不是合并问题。
- 修复：main.js startServer 改随机端口 listen(0)（18770 无其他依赖）。
  重打包后在旧服务仍运行时 CDP 17/17、自测全绿，证明修复。
- 建议后续：旧 server.ps1/启动 bat 与 exe 二选一，避免用户开错旧版。

## 打包安装
- KitchenCAD-Setup-5.0.0.exe 92,050,068 B，未签名，覆盖安装 FileVersion=5.0.0。
- 桌面只留最新三版：4.8.0 / 4.9.0 / 5.0.0（4.7.0 已删）。

## 全量自测（实装 --selftest）229/229
uitest 37 + engine 22 + v460 18 + v470 27 + v480 27 + v490 53 + v500 45。
index 31,738，已转 DXF 条目 15,709，真预览 15,703；dxfTest 真几何 354 形。
console 1 条既有 LibreDWG code64。stats.dxf=12,126 为缓存计数口径，与
条目 withD 15,709 不一致（既有口径问题，未在本轮改）。

## CDP 真点击同任务 17/17（VM 实装，setup 摆场景披露）
版本 5.0.0 / 工具栏 67 / 窗口钮 / 直线 / 矩形 / 插设备×2（双眼炒灶+工作台）/
标注 / DXF GBK 中文（5998B，GBK 解码含双眼炒灶+ANSI_936、无 UTF-8 字节）/
DXF 结构（VPORT/HANDSEED/AcDbEntity）/ 矩形倒角 8 点 / v500 45/45 /
v490 53/53 / 数据包按钮 / packStatus IPC / 数据包弹窗（尚未导入、桌面回退提示）/
stats.pack / 控制台干净。截图 01–07。

## DXF 中文名迷你回读（借窗口）
STOP-CONVERT 停队列（QUEUE DONE）→ Interactive 任务开迷你画图读 e02-500.dxf
→ 另存 → 删 STOP 重启队列。结果：
- 前台截图：墙体矩形/两台设备框/「双眼炒灶 1800×1000」「工作台 1800×800」
  中文正确显示（4.9 乱码已修）。标注箭头/文字截图未清晰可见（同 4.9）。
- 迷你另存 e02-500-out.dxf 81,811 B（AC1032）：ENTITIES LINE1/LWPOLYLINE3/
  TEXT2/DIMENSION1 与导出一致，中文 UTF-8 保留。
- 另存落点为「文档」目录（dlgDir=文档），脚本按 fail-output 记录，文件实际
  在 Documents\e02-500(1).dxf，已拷回证据目录。

## 数据包小样本（VM 真机）
导出（2 条目/1 DXF/1 缩略图，cadblock 排除）→ verify 过 → 导入空目录
added=2 → 重复导入 added=0/updated=0 全跳过 → packStatus installed。
pack-small-500.json。真实 27,934 图库首包未导（转换队列在写 dxf-out，
按合并说明应停队列再导，未在本轮做）。

## 转换队列
测后 KcadDxfQueue=Running、STOP-CONVERT 已删。注意：17:05 起另有
C:\kcad2\tools\dxf-queue2.ps1 -Max 60 与主队列并发抢 DwgDraw 窗口，
主队列 17:03 起连续 fail-output（dlgDir=文档、输出被对方检走），
借窗口前已发生，非本轮造成；未动 queue2，需父代理协调停掉一条。

## 未过/残余（不称一模一样）
- 真实图库数据包首包导出/换机导入未做；长路径未验。
- 标注在迷你截图未清晰可见；SendKeys 全图缩放被拒（截图靠 VPORT 取景）。
- A11 与既有墙 T 形交接、A12 投影圆/弧边界等残余同 report500.md。
- 未测真打印机、用户实机验收未回。正式 NAS/打印机未碰。

证据：VM103 桌面 KitchenCAD-5.0.0-test-20261228\（截图 01–07、cdp-results-500.json、
selftest-500.json/png、e02-500.dxf/out.dxf/out.png、pack-small-500.json、日志）。
