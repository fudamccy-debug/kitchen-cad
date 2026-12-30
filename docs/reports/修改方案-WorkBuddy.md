# KitchenCAD 4.3.1 修改方案（WorkBuddy）

配套 `检测报告-WorkBuddy.md`。目标代码库：`C:\Users\Muse\kcad-build`（main.js / app/index.html / app/dxfgeom.js）。
**版本前提**：安装版 4.3.1 asar 落后于源码（81 行差异）。本方案以"让发布版达到源码已有能力+补齐源码仍缺项"为目标；凡源码已实现者标注【源码已有，需发布】。行号为源码 approx，函数名为准。
优先级 P0>P1>P2；工作量为人日估算。

---
## F01 【P0】window.prompt() 在 Electron 全链路抛错
- 现象：文字T/多行文本、引线LE、阵列AR、新建图层、私人图库文件夹、WebDAV、右键偏移/缩放/全部缩放/旋转/对齐，点击后无输入框、命令中断；控制台 `Uncaught Error: prompt() is not supported.`
- 复现：画布按 `T` 点一点→抛错；图层管理器点"新建图层"→抛错且 layers 数不变；选中实体右键→偏移→抛错。
- 证据：测试结果-phase1b(textToolPrompt/arrayPrompt)、phase3(layerNew errs)、phase3b(leaderPrompt)；截图 33/38。
- 根因：Electron 不实现 `window.prompt`。index.html 直接调用点：1007(文字/mtext)、1109(引线)、1720(阵列)、2028-2031(WebDAV)、2147(offsetSel)、2154(scaleSel)、2161(scaleAll)、2169(rotateSel)、2187(alignSel)、2283(lmAction new)、3016(私人文件夹)。
- 怎么改：新增统一异步模态 `askInput(title, def, {multiline})→Promise<string|null>`，复用现有 `#modal` 组件加 `<input>`+确定/取消，取消 resolve(null) 保持 prompt 语义。将上述调用点改 `await askInput(...)`；所在 handler（toolClick/case 分支/lmAction/右键菜单回调）改 async 并在调用链 await。右键命令菜单回调已是函数闭包，改 async 即可。
- 工作量：0.5~1 人日（1 模态组件+约12调用点 async 化+回归）。

## F02 【P0】parseDXF2 不支持旧式 POLYLINE/VERTEX/SEQEND/SPLINE，真实DXF导入丢99.9%几何
- 现象：导入转换所得真实 DXF（74 POLYLINE+4708 VERTEX+3 SPLINE+1 LINE）仅得 1 条 LINE；日志 `DXF 未完全支持实体: POLYLINE×74 VERTEX×4708 SEQEND×74 SPLINE×3`。
- 复现：导入DXF 选 `dxf-out\精品卫浴全套-含平立剖面图\07..水嘴花洒\单柄双控净身器水嘴.dxf`→画布近空、实体1。
- 证据：phase4b realDXF_fullLog/state；截图 45/48/50；对照同文件走插入路径 dxfToGeom=78 形。
- 根因：index.html `parseDXF2`(~2039) 仅识别 LINE/CIRCLE/ARC/ELLIPSE/POINT/LWPOLYLINE/TEXT/MTEXT/INSERT/代理；不识别旧式 POLYLINE(+VERTEX+SEQEND) 与 SPLINE。而 app/dxfgeom.js(17,86-96) 已支持。
- 怎么改：在 parseDXF2 移植 dxfgeom.js 的 VERTEX 状态机：遇 `0=POLYLINE` 建 `cur{_t:'POLYLINE',pts:[]}` 并读 70&1 得 closed；`0=VERTEX` 置 `cur._v={}`，其后 10/20 追加到 `cur.pts`；`0=SEQEND` 清 `_v` 并在下一 `0` 时 push 为 `{type:'poly',pts,closed}`。SPLINE 读拟合点(10/20)或控制点(11/21)近似为 poly。保留图层映射。或直接复用 dxfgeom 的解析段（勿用其归一化输出，需绝对坐标）。
- 工作量：0.5 人日（移植+用真实 DXF 回归）。

## F03 【P1】buildDXF 图层表全白/Continuous，丢颜色线型线宽
- 现象：导出 DXF 所有 LAYER `62=7`(白)、`6=Continuous`。
- 证据：phase4 dxfContent layerColors 全 `62\n7`。
- 根因：`buildDXF`(~1505) LAYER 表硬编码 `'\n70\n0\n62\n7\n6\nContinuous\n'`。
- 怎么改：加 `hexToACI(hex)` 最近色号映射；LTYPE 表按用到的线型写 DASHED/DASHDOT/DOT 条目(72/73/49 dash)；LAYER 写 `62=ACI`、`6=线型名`、`370=线宽`(0.25→25,0.5→50,1.0→100, 默认=-1)。
- 工作量：0.5 人日。

## F04 【P1】buildDWG 标注/引线→LINE、弧→整圆、图层仅名
- 现象：导出 DWG 回读 dim/leader 变 LINE、arc 变 Circle、图层无颜色线型。
- 证据：phase4 importOwnDWG types；源码 buildDWG 1838-1843。
- 根因：`buildDWG`(1832) `if(line||dim||leader)line(...)`；`circle||arc→new Circle`；`new Layer(name)` 仅名。
- 怎么改：arc→`A.Arc`(center,radius,start/endAngle，注意 y 翻转角度取反)；dim→acad-ts Dimension（若支持）否则 line+双箭头+text(测量值)；leader→line+text；Layer 设 color/linetype/lineweight。
- 工作量：0.5~1 人日（视 acad-ts 能力）。

## F05 【P1】导入 INSERT/DIMENSION/HATCH/LEADER/PROXY 生成假占位框，设备语义丢失
- 现象：含 INSERT/DIMENSION 的 DXF/DWG 导入变 1200×800/1000×600 假 equip；设备 name/spec/qty 丢，回读清单空。
- 证据：phase4 importOwnDXF dims:1(占位)；parseDXF2 2055-2065、openDWGBuffer。
- 根因：parseDXF2 INSERT 不展开块几何直接造占位 equip；DIMENSION/HATCH/LEADER/PROXY 造占位。
- 怎么改：INSERT→复用 dxfgeom.js blocks+expand 展开真实几何（保留插入点/缩放/旋转），生成带 geom 的 equip(kind:'block',L/W=块bbox) 或 poly/circle/text 组；DIMENSION→还原 dim(13/23,14/24,10/20,42)；HATCH→边界 poly；LEADER→line+text；PROXY 保留占位但文案改"天正代理需原软件炸开"。对能匹配图库名的 INSERT 恢复 name/spec/qty。
- 工作量：1~2 人日。

## F06 【P1】安装版收藏=假收藏（仅log不入库）【源码已有，需发布】
- 现象：点收藏仅 log"已收藏"，favCats 不变、localStorage 不写，常用分类空。
- 证据：phase5 favBefore/After=[]、persist=null、log"（分类 FH）"。
- 根因：安装版 asar collectSel(3075-3080) 只 log；源码 collectSel(3120-3128) 已 push+persist。
- 怎么改：发布源码版 collectSel；增强为收藏"具体图块"(favItems 存 it.p) 而非仅二级分类，常用分类列具体块。
- 工作量：0.2~0.5 人日。

## F07 【P1】标注不随对象移动；角度标注=TEXT非关联
- 现象：移动被标注线段后标注不更新(dimFollows=false)；角度标注是 TEXT。
- 证据：phase3 dimAssociativity。
- 根因：dim 存固定 x1/y1/x2/y2/value，无 refId；translateEnt 不更新 dim。
- 怎么改：dim 增 `ref:{id1,id2}`；translate/scale/rotate 后按 ref 重算端点与 value；角度改 type:'dimang' 关联两线 id 重算夹角；无 ref 旧 dim 保持静态。
- 工作量：0.5~1 人日。

## F08 【P1】无GPU/VM 启动 GPU FATAL 退出；productName/exe/快捷方式乱码
- 现象：VM103 正常双击启动 GPU 进程 exit5 FATAL 退出；标题/exe=鍘ㄦ埧鐢诲浘。
- 证据：前轮启动日志（需 --disable-gpu 才可运行）；package.json productName 乱码。
- 根因：main.js 无 GPU 降级；build productName 编码错误(GBK→UTF8 mojibake)。
- 怎么改：main.js 监听 child-process-gone/gpu-process-crashed(reason=crashed,exitCode5)→relaunch 加 --disable-gpu；或检测无GPU环境默认 appendSwitch('disable-gpu')。electron-builder productName/executableName/shortcutName 用正确 UTF-8"厨房画图"重打包。
- 工作量：0.5 人日。

## F09 【P1】snapPt 每 mousemove O(n²) 求交；undo 全量JSON×80 内存高
- 现象：100设备 snap 2.88ms/次（千级会卡）；JS堆~1GB。
- 证据：phase4 perf100 snapMs/heapMB；snapshot(349)。
- 根因：snapPt(718)→allIntersections(686) 无缓存/空间索引；snapshot 全量深拷贝×80。
- 怎么改：交点缓存——仅 ents 变更时重算 allIntersections 缓存，mousemove 读缓存；或网格空间哈希。undo 改增量命令栈或限快照+压缩。
- 工作量：1 人日。

## F10 【P1】设备清单 XLS 实为 HTML 假扩展名
- 现象：设备清单.xls 内容 `<html xmlns:x=...>`，开单软件/严格解析拒收。
- 证据：phase4 xlsContent isHtml:true；exportList(1584) xls 分支。
- 怎么改：引 SheetJS(xlsx) 写真 .xlsx；或提供真 xlsx + 保留 CSV。替换 HTML 拼表分支。
- 工作量：0.3 人日。

## F11 【P1】图库索引全量拉取 5.3MB/28153，首屏 8.7s
- 现象：galleryLoad 8.7s、indexFetch 2.5~4.8s。
- 证据：phase2 galleryLoad、phase3 indexFetchMs。
- 根因：main.js /api/index 返回全数组；前端一次全量+前端计数/搜索。
- 怎么改：服务端分页/按分类懒加载+预计算计数(/api/stats)+服务端搜索或前端倒排只拉当前分类；首屏只拉当前分类；索引 gzip。虚拟列表已具备。
- 工作量：1 人日。

## F12 【P2】属性/图层改名/清单数量 Enter 不提交需失焦
- 现象：输入后 Enter 不生效，点别处失焦(onchange)才提交。
- 证据：phase3 propsEnterCommit/blur、phase3b renameEnter/Blur。
- 根因：输入仅绑 onchange，keydown Enter 未 commit。
- 怎么改：属性/图层/数量输入加 keydown Enter→blur() 或直接 commit；onchange 兜底。
- 工作量：0.2 人日。

## F13 【P2】圆角=多段线近似、闭合多段线偏移=假偏移、安装版曲线不可修剪【trimCurve源码已有】
- 现象：圆角生成 poly 近似非真弧；闭合 poly 偏移=对角平移；圆/弧/椭圆安装版不可修剪。
- 证据：phase1c fillet arcPoly:1；offsetSel(2147)；安装版无 trimCurve。
- 怎么改：fillet 生成 type:'arc' 真弧；offset 闭合逐边法向偏移+交点重算；**曲线修剪发布源码 trimCurve(830-862)+entSegs 曲线段(673-680)**。
- 工作量：0.5~1 人日（trimCurve 发布≈0）。

## F14 【P2】PDF 导入固定 1:10 比例
- 现象：非1:10图纸导入尺寸错，需手动 scaleAll。
- 证据：phase4 importPDF；importPDFBuffer(1983) scale=25.4/72*10。
- 怎么改：读 MediaBox/标题栏比例或 askInput 选比例(1:10/1:50/1:100/自定义)；或按已知图框自动校准(calib 源码已有)。
- 工作量：0.3~0.5 人日。

## F15 【P2】800px 屏图库分类区挤压卡片列表
- 现象：1280x800 首卡中心落面板外，悬停/放大镜难点中。
- 证据：phase3 cardLayout listH31/cardTop605；截图23。
- 根因：catbox 固定高+列表 flex 余量小。
- 怎么改：分类区可折叠/限高+内滚，列表 flex:1 min-height；矮屏自动收起分类树。
- 工作量：0.3 人日。

## F16 【P2】自动保存 >4MB 静默跳过
- 现象：大图崩溃后无自动恢复。
- 证据：setInterval `s.length<4e6` 跳过。
- 怎么改：autosave 改 IndexedDB（无5MB限）或分块；超阈值 log+状态栏警告。
- 工作量：0.3~0.5 人日。

## F17 【P2】无直接 PDF 导出，依赖系统打印对话框
- 现象：导出PDF 只能打印 window.open+系统对话框另存。
- 证据：printDraw(1751)/batchFrames(1900)；截图41 新窗渲染正确。
- 怎么改：main.js 增 ipc 'kcad:pdf'→webContents.printToPDF(A4/landscape)→writeFile；前端"导出PDF"直调；保留打印。
- 工作量：0.5 人日。

---
## 实施顺序建议
先 F01+F02（P0，阻断摆图）→ F05/F04/F03（交付保真）→ F10/F06/F07（对接/复用/标注）→ F08/F09/F11（启动/性能）→ P2 批量。其中 F06/F13(trimCurve) 源码已修，**重新打包发布即可消除**，建议优先出一次新构建。