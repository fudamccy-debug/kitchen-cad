# KitchenCAD 子任务D收尾：双开复核8项 + 打包5.4.0（2026-12-29 晚）

判定口径：8项按操作行为+落图实数+预览/模型/标注/文字量测判定；字段显示语义单列残余差异（见末）。

## 逐项（迷你今晚实测 vs KitchenCAD 最终代码 VM Electron 真键鼠 21:56）
| # | 项 | 迷你 | KitchenCAD | 判定 |
|---|---|---|---|---|
|1|矩形尺寸|打8000 Tab→恢复3283.8982蓝选宽度；打5000回车落鼠标长；点宽度8000保留落8000长（reports-20261229-tab）|鼠标2000x1500，打8000 Tab→A恢复2000 B1500，打5000回车落2000x5000；点宽度A8000保留，落8000x5000|一样|
|2|正方形等值|无独立正方形命令，靠长宽标签对齐（mini-spec §3）|点字段2500/2500落2500x2500，Shift锁正方形为额外|一样（等值落图精确）|
|3|直线长度角度|3000 Tab 45回车落段回指定起点连画（mini-spec §4）|3000 Tab（A锁定3000）45回车 len=3000 ang=45.0 pending=0回起点|一样|
|4|右键/Esc/连画|预览右键直接结束不弹菜单已落保留；Esc取消不落图；落图后连画（mini-spec a18-a21）|右键 tool=select pending=0 ents=1 menu=false；Esc tool=select pending=0 ents不变；矩形/直线回车后连画|一样|
|5|预览轨迹线宽流畅|灰191 1px芯，长上宽右标签；斜线沿线长度+角度弧+水平点线（mini-spec §5）|灰1px（lwScreenPx default1.4含抗锯齿），长:2000.00上/宽:1500.00右，斜线沿线长度+角度；60次移动1003ms含CDP往返，rubber med1.1ms p95 2.3ms，idle零重绘|一样|
|6|模型错位多线|置物架青框720x355，HATCH竖线距34-35px；吊柜730x293（calib）|置物架720x360，竖线距34px，HATCH20条间距47.24mm，无第三框；吊柜724x292|一样（框差≤6px为缩放取整）|
|7|标注遮图|新建恒约10物理px，绿，线内断线居中（calib三档4712/15708/47124）|三档缩放 glyphPx 10.00/9.99/10.04，#00bf00，线内断线居中，短标注外置|一样|
|8|插图文字过大|吊柜字75/292=25.7%框高|源103.309/400=25.83%，geom文字h=0.258，名牌上限25.83%|一样|

偏移量（附带）：P=S+unit(M-S)*n，evening540含偏移8项全过（offset报告）。
今晚迷你新标签复核尝试：cmdEdit未定位、命令未送达，图纸未改动（mini-final.log）；迷你侧证据用今晚21:02 Tab双开+calib+mini-spec，未冒充新测。

## 全量自测（本机最终代码）
- evening540 37/37 exceptions=[]（含5.4.0版本号改后复跑37/37）
- dxfgeom-fix2 39/39；gallery-audit-fix 33/33；frame-pos510 23/23；gallery-color 28/28；gallery-pack pass12 fail0；dwg-r2000 22/22
- 应用内：v530 6/6 v520 19/19 v500 51/51 v490 53/53 v480 27/27 engine 24/24，exceptions=[]
- perf：kitchenDraw med0.9ms，snap5000 med0.1ms，idleMove med0（rubber5000首帧max4122ms为预热离群，med2.5ms）

## 打包安装
- 版本 5.3.0→5.4.0（package.json + index.html ?v=5.4.0，根/app index逐字节一致）
- VM kcad-build 同步最终 app（index/dxfgeom/v520 sha256与沙箱一致，v450/v490/v510/v530同）；app内bak-*三目录移出至kcad-build/bak-archive后重打（首打92,399,684含备份目录已弃）
- KitchenCAD-Setup-5.4.0.exe **92,089,260 B，未签名**（signExecutable=false，builder日志file signing skipped）
- 桌面只留最新三版：5.2.0(92,075,621)/5.3.0(92,081,665)/5.4.0(92,089,260)，5.1.0已删
- 静默安装 exit=0，已装版 FileVersion=5.4.0，进程已启动（主窗「厨房画图 - 新文件1」），界面已释放；计划任务KcadEvening已注销
- 证据：本目录 logs/shots/vm（vm-final.json、f1/f5/f7截图、mini-final截图、installed540-screen）

## 残余差异（如实，不属8项落图/操作判定）
- 矩形字段语义：迷你显示对角坐标（3283.8982/2552.82），我方显示真实长宽（2000/1500）。Tab不锁定行为已照抄；连坐标显示一起照抄需用户另行裁决。
- Tab回切宽度→长度对称恢复、Tab后移鼠标字段停留：迷你未测。
- 未测：用户真机手感、真打印机、PDF OCR、图库全量缩略图重渲（既有项）。
