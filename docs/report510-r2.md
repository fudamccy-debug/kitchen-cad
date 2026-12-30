# KitchenCAD 5.1 红项清零报告（2026-12-29 10:15–12:12 CST，VM103）

结论：4 项中 3 项清零/定位、1 项定位未修。未全过，不报验收。
占用：全程 quser 双会话 Disc（muse 空闲 3:11→5:08、kcad2 16:48→19:20），无真人操作后才自动化；测完 KitchenCAD 已关、迷你留新文件1图纸（未保存）、本轮新建 36 个计划任务已全部注销。禁区未碰：正式 NAS/打印机/真实数据均未接触。

## 1) 缩略图全量重渲 ✅
- KcadThumbsFull 10:19:18 启动，912s，exit=0。
- total=28106 todo=28106 done=28028 fail=0 noGeom=78 elapsed_s=910。
- thumbs PNG 总数 28,043，min 3,713 B，max 172,285 B，<200 B 为 0。
- 78 件全「无几何」（非渲染失败）：机械3D 51、医院医疗设施 8、火灾自动报警系统 5、精品风口大全 3、弱电 3、空调设备 2、切割 2、音响配件及舞台 1、精品弱电工程 1、家装立面 1、停车场 1。完整清单：VM 测试目录 `thumbs-render-full.log` 的 --failures-- 段。
- colored=0 共 320 件。
- 附带修复：tools/render-thumbs.js 改 app.exit(0)（原 app.quit 不退出，残留 3 个 electron 已杀）。

## 2) 房间矩形吸附偏差 170/283mm ✅ 根因+修复+实测
- 根因：极轴吸附。8000×5000 对角角 32.005°，距 15° 增量 30° 差 2° < 3.5° 容差，被旋转到 30° 且保长 9433.98，恰得 8170.07×4716.99，与实测 8170×4717 吻合。非容差过大，是矩形对角点不该吃角度吸附。
- 修复：v450.js snapPt 加 tool!=='rect'&&tool!=='rrect' 跳过锁角/正交/极轴（对象捕捉仍生效）；引擎自测加 rectCornerNoPolar/rectCornerNoOrtho 两项；index.html 中 v450.js 查询串改 ?v=5.1.0r2。node --check 过，沙箱=VM SHA256 一致（v450.js 7caf9192…、index.html 7c76cf9e…）。
- 重打覆盖安装：新 5.1.0 安装包 92,067,625 B（旧 92,067,487 B，+138 B，同名不同内容），sha256 b6f2d2db…，install exit=0，FileVersion=5.1.0。桌面只留 5.0.0（92,052,865）/5.0.1（92,052,973）/5.1.0（92,067,625）。
- CDP 真点击验证（极轴开）：REC 点 (0,0)→(8000,5000) 回读 rect w=8000 h=5000 精确；DLI 8000 精确。
- --selftest 全过：uitest 37/37、engine 24/24（原 22，+2 新项）、v460 18/18、v470 27/27、v480 27/27、v490 53/53、v500 51/51、v510 49/49。consoleErrors 仍 2 条 code 64（见第 3 项）。

## 3) console DWG code 64 ⚠️ 已定位，未修（待裁决）
- 64=0x40，LibreDWG DWG_ERR_VALUEOUTOFBOUNDS 位。
- CDP 变体隔离：empty/rect/line/arc-dim-leader 全触发，实体回读完整（rect n=1、line n=1、arc 组 n=11 类型齐）。
- 二分：裸 new A.CadDocument(AC1032,true) 无任何图层/线型/样式/视口改动即触发；layers-all/layer-one-new/layer-zero-dup/lineWeight=-3/linetypes/hztxt-style/viewport-header/line-only 全触发。
- 版本：AC1015 干净无 console；AC1018/1021/1024/1027/1032 全 code 64。CadDocument(ver,false) 写出直接抛 TypeError（_version null）。
- header 微调（maintenanceVersion=0/maxViewportCount=16/handleSeed=9999/codePage ANSI_936/insUnits=4/dimensionAssociativity=1 及全组合）字节不变、全仍触发——writer 忽略这些字段。
- 结论：acad-ts（vendor/acad-ts.js，ACadSharp 移植）R2004+ 写出与 LibreDWG 回读不兼容，非本 app 实体/图层代码；console 2 条来源为 v470+v510 自测 DWG 回读各 1。实体不丢、迷你能开（上轮证据）。
- 修法选项（未执行，待父代理/用户裁决）：降默认版本到 AC1015（违 R2018 承诺）、patch vendor、或接受 warning 明示。未靠吞 console 掩盖。

## 4) 迷你 REC/DLI/选中菜单同尺寸回读 ✅
- 上轮失败真因：510 轮遗留模态对话框未关（「参数错误。」+「打开」文件框），主窗 IsWindowEnabled=False，所有命令无效。清掉后重启迷你（pid 12468），首页「新建图纸」按钮须 BM_CLICK（RealClick/MainClick 在断开会话无效）。
- REC：点起点后在选项条长度/宽度 Edit 填 8000/5000（WM_CHAR/EM_REPLACESEL，GetWindowText 跨进程读 Edit 恒空、不可作判据），点「(回车确认数值)」完成。坐标键入（CanvasKeys/cmdEdit 输入 0,0 / 8000,5000）迷你不接受，DLI 亦然，只能点选+捕捉。
- DLI：点选矩形底边两角（捕捉），标注回读 8000.00（截图 m17-08-final.png / m21-02-zoom.png 目检确认）。
- 选中菜单：点选矩形上边（蓝色夹点出现，m22-01-selected.png）后右键，菜单 #32768 820,335-1026,853 弹出，内容：删除/复制/基点复制/剪切/粘贴（灰）/移动/缩放/旋转/镜像/阵列/打散/偏移/图形统计/关闭当前图层/关闭其他图层/选中该图层所有对象/图形次序/格式刷/取消选择(Esc)/属性（m22-menu-selected.png）。
- 空闲右键菜单亦已抓（m19-menu-idle.png）：重复上次操作/复制/基点复制/剪切/粘贴/删除/图形编辑/图块操作/图片工具/表格工具/统计工具/文字工具/查找图块/刷新(F5)/拆图浏览\打印/图纸旋转/创建底图/3D浏览/生成3D户型图/打开所在文件夹（灰）/关闭快捷编辑按钮/设置。
- 未做：保存 DXF 解析坐标回读（工具栏保存点击无对话框弹出，未深挖）；同尺寸证据为 DLI 8000.00 截图+矩形比例。迷你图纸未保存，留新文件1。

## 剩余红项
1. DWG code 64 未修（上游 acad-ts R2004+ 写出问题，选项见上，待裁决）。
2. 缩略图 78 件无几何（源 DXF 无几何，非渲染失败；是否需回源处理未确认）。
3. 未测：真打印机、PDF OCR、用户实机验收、60 件未转重试（不在本任务）。

证据位置：VM `C:\Users\Muse\Desktop\KitchenCAD-5.1.0-test-20261229\`（mini-r2 子目录含 mini-r9~r22 日志与 m17/m19/m21/m22 截图；thumbs-render-full.log）。本报告同步该目录。
