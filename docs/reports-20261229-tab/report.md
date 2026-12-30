# KitchenCAD 子任务C：矩形 Tab 照抄迷你（不锁定）2026-12-29 晚

## 改动（app/ + 根目录副本逐字节同步）
- `app/v510.js` 横幅 bdA/bdB Tab：wh（矩形/圆角矩形）时离开字段恢复鼠标实时长/宽，切另一字段全选蓝底；点击字段不走此路、保留已填值。
- `app/v450.js` 动态框 dynA/dynB Tab：同上（镜像同步横幅字段）。
- `app/index.html` 命令栏 Tab：rect/rrect 时长度恢复鼠标实时值切宽度蓝选；直线仍锁定长度切角度。
- `app/v490.js` 矩形选项提示文案改「Tab 切宽度不锁定长度（同迷你），双定尺点宽度字段填数」。
- 根目录 `index.html/v450.js/v490.js/v510.js` 已 cp 同步，cmp 逐字节一致（v450/v490 根副本原滞后晚间改动，本次一并对齐）。
- 直线 Tab 未动（3000 Tab 45 仍锁定）；偏移量 v520 未动（改前/改后 sha256 dd73cea2… 不变，无并行覆盖）。

## 测试
- `test/evening540.test.mjs` 更新+新增真键鼠断言：rectTabNoLockRestore（bdA 8000→Tab→2000, active bdB）、rectTabWidthBlueSelect（bdB=1500 sel 0,4）、rectTabResultMouseLen（落图 2000x5000）、rectClickRetainsLen（点宽度 bdA=8000 保留）、rectClick8000x5000、rectCmdTabNoLock/Result、rectTabBackRestoresWidth（对称回切 bdB 恢复 1500）、squareEqual 改点击路径 2500x2500。
- evening540 **34/34**（原 27，净增 7），exceptions=[]，两轮一致（evening540.log / evening540-r2.log）。
- gallery-audit-fix **33/33**。

## 双开对比（VM103，21:02–21:09 CST）
迷你（offset 测试标签页，未保存；打 8000/Tab/5000/回车）：
- 预览 长度=3283.8982（蓝选）宽度=2552.82…（对角坐标）
- 打 8000 后长度=8000；Tab 后长度恢复 **3283.8982**、宽度 2552.82… 蓝选
- 打宽度 5000 后长度仍 3283.8982；回车落图（边 x=302/632px、底 y=482px，330px 宽，非 8000 长）
- 点击宽度字段：长度 **8000 保留**，宽度=-4430.39…
KitchenCAD（Electron CDP 真键鼠，鼠标 2000x1500，同任务）：
- 打 8000 后 bdA=8000；Tab 后 bdA 恢复 **2000**、bdB=1500 sel[0,4] 蓝选
- 打宽度 5000 回车落图 **2000x5000** pending=0 tool=rect errs=[]
- 点击宽度：bdA=8000 保留；打 5000 回车落图 **8000x5000**
- VM 补丁后 v450/v490/v510 sha256 与沙箱新版逐一相等（18dfc715/45901ec5/818d89bd）；VM index 为晚间快照仅补 Tab 锚点（993d258d），其余文件为晚间快照非沙箱最新（dxfgeom/v520 旧），Tab 路径不受影响，沙箱全树以 evening540 为准。
- 截图：mini-tab2-bar-*.png / mini-tab2-result.png / vm-tab-aftertab.png / vm-tab-clickwidth.png / vm-tab-result.png（本目录）。

## 边界/未一样项（如实）
- 字段语义仍不同：迷你显示对角坐标（3283.8982/2552.82…），我方显示真实长宽（2000/1500）。本任务只照抄 Tab 不锁定行为；若用户要连坐标显示一起照抄，需另行裁决。
- Tab 回切宽度→长度为对称实现（宽度恢复实时值），迷你未测此方向。
- Tab 后移动鼠标：我方字段停在 Tab 时刻实时值（编辑中停同步），迷你此情形未测。
- 根目录其余文件仍与 app 不一致（dxfgeom/v460/v500/v520 有差、v530 仅 app），为既有状态，本次触及文件已一致，gallery 33/33。
- 未打包、未覆盖安装、未叫用户测。迷你两矩形落在 offset 测试标签未保存图、未保存未关程序；Electron 测试进程已关，quser 双会话 Disc 无真人。
