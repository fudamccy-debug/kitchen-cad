#!/usr/bin/env python3
# 生成 PDF 矢量导入真值样本（stdlib only）。真值：比例 1:20 (k=20)，
# 房间 3000x2000mm、设备 1800x800mm、圆直径 600mm。
# pt/mm(真实) = 72/(20*25.4) = 0.141732283
import zlib, os, json

HERE = os.path.dirname(os.path.abspath(__file__))
PT = 72.0 / (20 * 25.4)          # pt per real-mm at 1:20
def mm(v): return round(v * PT, 3)

# 房间左下 (120,180)pt，3000x2000；设备左下 (170,230)，1800x800
RX, RY, RW, RH = 120, 180, mm(3000), mm(2000)      # 425.197 x 283.465
EX, EY, EW, EH = 170, 230, mm(1800), mm(800)       # 255.118 x 113.386
CX, CY, CR = 470, 390, mm(300)                     # 圆 r=300mm
K = 0.5522847498

def circle(cx, cy, r):
    d = round(r * K, 3)
    return (f"{cx+r} {cy} m {cx+r} {cy+d} {cx+d} {cy+r} {cx} {cy+r} c "
            f"{cx-d} {cy+r} {cx-r} {cy+d} {cx-r} {cy} c "
            f"{cx-r} {cy-d} {cx-d} {cy-r} {cx} {cy-r} c "
            f"{cx+d} {cy-r} {cx+r} {cy-d} {cx+r} {cy} c h S\n")

def dim_h(x1, x2, y, label, ty=None, tj=None):
    ty = y + 6 if ty is None else ty
    cx = (x1 + x2) / 2
    s = (f"{x1} {y-8} m {x1} {y+8} l S {x2} {y-8} m {x2} {y+8} l S "
         f"{x1} {y} m {x2} {y} l S\n")
    show = tj if tj else f"({label}) Tj"
    s += f"BT /F1 12 Tf 1 0 0 1 {cx-18:.1f} {ty} Tm {show} ET\n"
    return s

def dim_v(x, y1, y2, label):
    cy = (y1 + y2) / 2
    s = (f"{x-8} {y1} m {x+8} {y1} l S {x-8} {y2} m {x+8} {y2} l S "
         f"{x} {y1} m {x} {y2} l S\n")
    s += f"BT /F1 12 Tf 0 1 -1 0 {x-8} {cy-18:.1f} Tm ({label}) Tj ET\n"
    return s

def room_content(hex_text=False, clip=False):
    s = ""
    if clip:  # 真实生成器常见：整页裁剪矩形 + 路径裁剪，均不应成为几何
        s += "q 0 0 841.89 595.28 re W n\n"
        s += "100 100 m 700 100 l 700 500 l 100 500 l h W n\n"
    s += f"{RX} {RY} {RW} {RH} re S\n"                       # 房间
    s += f"{EX} {EY} {EW} {EH} re S\n"                       # 设备
    s += circle(CX, CY, CR)                                   # 圆
    if hex_text:  # 简单字体 hex 字符串（WinAnsi 字节 = ASCII 数字）
        s += dim_h(RX, RX+RW, 140, None, tj="<33303030> Tj")          # 3000
        s += dim_v(80, RY, RY+RH, "2000").replace("(2000) Tj", "<32303030> Tj")
        s += dim_h(EX, EX+EW, 205, None, tj="[<3138> 20 <3030>] TJ")  # 1800
        s += dim_v(455, EY, EY+EH, "800").replace("(800) Tj", "<383030> Tj")
    else:
        s += dim_h(RX, RX+RW, 140, "3000")
        s += dim_v(80, RY, RY+RH, "2000")
        s += dim_h(EX, EX+EW, 205, None, tj="[(18) 20 (00)] TJ")      # 1800 TJ 数组
        s += dim_v(455, EY, EY+EH, "800")
    s += "BT /F1 14 Tf 1 0 0 1 120 90 Tm (KITCHEN 1:20) Tj ET\n"
    if clip:
        s += "Q\n"
    return s

def build_pdf(pages, compress=False, extra_objs=""):
    """pages: list of content strings。对象: 1 Catalog 2 Pages 3 Font, 每页 Page+Contents。"""
    objs = []
    page_ids = [4 + i * 2 for i in range(len(pages))]
    kids = " ".join(f"{i} 0 R" for i in page_ids)
    objs.append("<< /Type /Catalog /Pages 2 0 R >>")
    objs.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>")
    objs.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica "
                "/Encoding /WinAnsiEncoding >>")
    for i, content in enumerate(pages):
        data = content.encode("latin1")
        if compress:
            raw = zlib.compress(data)
            stream = (f"<< /Length {len(raw)} /Filter /FlateDecode >>\nstream\n"
                      .encode() + raw + b"\nendstream")
        else:
            stream = (f"<< /Length {len(data)} >>\nstream\n".encode()
                      + data + b"endstream")
        objs.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] "
                    f"/Resources << /Font << /F1 3 0 R >> >> "
                    f"/Contents {page_ids[i]+1} 0 R >>")
        objs.append(stream)
    if extra_objs:
        objs.append(extra_objs)
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objs):
        offsets.append(len(out))
        out += f"{i+1} 0 obj\n".encode()
        out += body if isinstance(body, bytes) else body.encode("latin1")
        out += b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += (f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\n"
            f"startxref\n{xref}\n%%EOF\n").encode()
    return bytes(out)

def page2_content():
    # 第二页：2400x1600 房间，同 1:20，位置与第一页重叠（验多页合并/偏移）
    w, h = mm(2400), mm(1600)
    s = f"{RX} {RY} {w} {h} re S\n"
    s += dim_h(RX, RX+w, 140, "2400")
    s += dim_v(80, RY, RY+h, "1600")
    s += "BT /F1 14 Tf 1 0 0 1 120 90 Tm (PAGE2 1:20) Tj ET\n"
    return s

samples = {}
samples["pdf-room-3000x2000-plain.pdf"] = build_pdf([room_content()])
samples["pdf-room-3000x2000-flate.pdf"] = build_pdf([room_content()], compress=True)
# 嵌套 cm：先平移(40,30) 再缩放 0.5（PDF 语义：后写的矩阵先作用于坐标）
# 真值：坐标 x'=0.5x+40, y'=0.5y+30，线长减半 => k=40
cm_content = "q 1 0 0 1 40 30 cm 0.5 0 0 0.5 0 0 cm\n" + room_content() + "Q\n"
samples["pdf-room-cm-nested.pdf"] = build_pdf([cm_content], compress=True)
samples["pdf-room-hex-text.pdf"] = build_pdf([room_content(hex_text=True)], compress=True)
samples["pdf-room-clip.pdf"] = build_pdf([room_content(clip=True)], compress=True)
samples["pdf-2pages.pdf"] = build_pdf([room_content(), page2_content()], compress=True)
# 尺寸文字格式：千分位逗号 + mm 后缀
fmt = room_content().replace("(3000) Tj", "(3,000) Tj").replace("(2000) Tj", "(2000mm) Tj")
samples["pdf-room-dim-format.pdf"] = build_pdf([fmt], compress=True)

manifest = {
  "truth": {"k": 20, "room_mm": [3000, 2000], "equip_mm": [1800, 800],
            "circle_d_mm": 600, "dims": [3000, 2000, 1800, 800],
            "cm_nested_k": 40, "page2_room_mm": [2400, 1600],
            "page2_dims": [2400, 1600]},
  "files": {}}
for name, data in samples.items():
    with open(os.path.join(HERE, name), "wb") as f:
        f.write(data)
    manifest["files"][name] = len(data)
    print(name, len(data))
with open(os.path.join(HERE, "pdf-samples-manifest.json"), "w") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=1)
print("PT per real-mm:", PT, "room pt:", RW, RH)
