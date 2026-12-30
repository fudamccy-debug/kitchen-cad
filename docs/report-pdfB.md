# KitchenCAD PDF 单页矢量导入验证与修复（残余 B，2026-12-28）

## 样本与真值
- 生成器 `samples/make-pdf-samples.py`（stdlib），7 份样本在 `samples/pdf-*.pdf`，
  真值清单 `samples/pdf-samples-manifest.json`。经 pdfinfo/pdftotext 核实有效。
- 真值：1:20（k=20），房间 3000×2000mm、设备 1800×800mm、圆 Ø600，
  尺寸标注 3000/2000/1800/800（横+竖旋转文字+TJ 数组）。
- 变体：明文 / FlateDecode / 嵌套 cm（平移+0.5 缩放，真值 k=40）/
  hex 文字 / 整页裁剪路径 / 尺寸格式（3,000、2000mm）/ 双页（第2页 2400×1600）。
- 跑法：沙箱 headless Chromium 159 加载 index.html+v440..v500 全链路，
  `node test/pdf-import-cdp.js` 走 importPDFBuffer 真入口；
  结果 `report-pdfB-results.json`。未碰正式 NAS/打印机，未借 DwgDraw/转换队列。

## 修复前实测（4 个真 bug）
| 样本 | 结果 |
|---|---|
| plain / flate | ✅ 78 实体（line69/text5/dim4），k=19.999993，残差中位 0.000118%，最长横/竖线 3000/2000 |
| clip | ❌ 裁剪框成几何：86 实体，bbox 5940×4200（整页框），fit 被撑大 |
| cm-nested | ❌ 尺寸样本 0，靠标题栏 1:20 兜底，房间变 1500×1000（真值一半），无重建标注 |
| hex-text | ❌ 尺寸文字全丢（只剩标题），样本 0，靠标题栏兜底蒙对几何 |
| dim-format | ❌ 3,000 / 2000mm 不识别，样本只剩 2 |
| 2pages | ❌ 两页同坐标合并叠放无任何提示；2000 串页误关联第2页 1600 线（k=25）被当「手改异常」剔除，重建标注缺 2000 |

根因：v440 parsePdfFull 矩阵复合顺序反（cm/Td/文字位置，单 cm/无 cm 时不暴露）；
hex 字符串直接 continue 丢弃；路径不分描边/裁剪一律成段；
多页把所有内容流无条件合并；求解器只认纯数字。

## 修复（kitchen-cad-500-merged）
- `v440.js` parsePdfFull：cm/Td/文字矩阵复合顺序改正；hex 字符串与 TJ 数组内
  hex 解码（简单字体）；路径先入 pending，S/f/B 提交、W n/n 丢弃裁剪；
  BDC/BMC/EMC/BT 清残留字符串。
- `v440.js` solvePdfScale：尺寸文字接受千分位逗号与 mm 后缀。
- `v440.js` 新增 pdfPageContents：多页可解析（/Type /Page+/Contents 明文对象）
  时按页横向偏移并排导入（页宽+100pt 间隔，防串页关联），报告/log 明示；
  不可解析（压缩对象流/Form XObject Do）时合并叠放但 grade/log/报告明示警告。
  解压切原始字节（浏览器 latin1 实为 windows-1252，charCode 回转损坏 0x80–0x9F）。
  segs 共享点对象，偏移用 Set 去重（否则内点双重平移）。
- `index.html` pdfStreams：跳过字体流（/FontFile、/Length1）、/Type /Metadata、
  CMap 流（实测埋假路径+假尺寸 9999 的字体流不再污染，仍 78 实体 k=20）。
- `v500.js` __v500Test 新增 6 条 PDF 真值断言（plain/cm/clip/hex/格式/双页），
  内联生成同真值 PDF。

## 修复后实测（7/7）
全部 78 实体（双页 93：line79/text8/dim6），dims 全对，
k=19.999993（cm 样本 39.999986），残差中位 0.000118%，
最长横/竖线 3000/2000，bbox 3339×2339（双页并排 9384×2339，
2000 不再串页、6 标注全内点）。报告弹窗含页数说明，log 同步。
- 自测：__v500Test 51/51（原 45+PDF 6）；__v480Test 27/27、__v490Test 53/53；
  __v460Test 17/18（printPdfBridge 需 Electron 桥，纯浏览器无，环境项）；
  __v470Test 沙箱缺 vendor/acad-ts.js 在 DWG 段中断（20/20 已过部分），与本改无关。

## VM 同步（未装包）
- VM103 kcad-build\app 基线哈希与沙箱改前逐字节一致；已备份 *.bak-pdfB 后
  同步 index.html / v440.js / v500.js，VM 回读 SHA256 与沙箱一致：
  index 6abaa74b…、v440 e75d8f93…、v500 940e41c4…。
- **装包需覆盖安装（同版本 5.0.0 重打包+覆盖装），本轮未做**，等父代理与 A 线协调；
  现装 exe 仍是旧代码。装后 --selftest 预期总数 229→235（v500 45→51）。
- 转换队列 KcadDxfQueue=Ready，未动；DwgDraw 未借。

## 残余（如实标注，未做）
- CID Identity-H 双字节码 + ToUnicode 映射未实现：此类 PDF 尺寸数字可能解不出，
  走标题栏/×10 兜底+校准提示（简单字体 hex 已修）。
- Form XObject 的 Do 矩阵不应用：单页靠全流合并能拿到几何但位置可能偏；
  多页含 Do 时合并叠放+警告。
- 页对象在压缩对象流（ObjStm）时页数可能测不出，多页合并且可能无警告。
- 内联图片 BI/EI 二进制未跳过；逐字拆分 Tj 的尺寸文字未合并。
- 求解器关联窗口固定 60pt 未改。
