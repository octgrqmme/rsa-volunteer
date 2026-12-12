# -*- coding: utf-8 -*-
"""สร้างแผนภูมิผลการประเมิน (สไตล์เดียวกับเล่มต้นฉบับ) ด้วย matplotlib + ฟอนต์ TH SarabunPSK"""
import io
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager

# ลงทะเบียนฟอนต์ไทย
_FONT_CANDIDATES = [
    os.path.expanduser("~/Library/Fonts/THSarabunPSK Regular.ttf"),
    os.path.expanduser("~/Library/Fonts/THSarabunPSK Bold.ttf"),
]
for _f in _FONT_CANDIDATES:
    if os.path.exists(_f):
        font_manager.fontManager.addfont(_f)
plt.rcParams["font.family"] = ["TH SarabunPSK", "Tahoma"]
plt.rcParams["axes.unicode_minus"] = False

# สีระดับ 5→1 ตามต้นฉบับ (น้ำเงินเข้ม→ฟ้า→เทา→ชมพู→แดง)
LEVEL_COLORS = ["#1657B8", "#6FA8DC", "#E3E3DB", "#F1A9A9", "#DD3E3E"]
LEVEL_LABELS = ["มากที่สุด (5)", "มาก (4)", "ปานกลาง (3)", "น้อย (2)", "ควรปรับปรุง (1)"]
BASE_FS = 15


def _truncate(s, n=34):
    s = str(s).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def _fig_png(fig):
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    return buf.getvalue()


def dist_chart(items, dists):
    """items: รายการประเมิน; dists: [[p5,p4,p3,p2,p1] ร้อยละต่อแถว] → PNG"""
    n = len(items)
    fig_h = max(1.6, 0.62 * n + 1.1)
    fig, ax = plt.subplots(figsize=(8.6, fig_h))
    ys = list(range(n))[::-1]
    left = [0.0] * n
    for li in range(5):
        vals = [float(d[li] or 0) for d in dists]
        ax.barh(ys, vals, left=left, height=0.42, color=LEVEL_COLORS[li],
                label=LEVEL_LABELS[li], edgecolor="white", linewidth=0.4)
        left = [a + b for a, b in zip(left, vals)]
    ax.set_yticks(ys)
    ax.set_yticklabels([_truncate(t) for t in items], fontsize=BASE_FS)
    ax.set_xlim(0, 100)
    ax.set_xticks(range(0, 101, 10))
    ax.set_xticklabels([f"{x}%" for x in range(0, 101, 10)], fontsize=BASE_FS - 2, color="#666")
    ax.tick_params(length=0)
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.spines["bottom"].set_color("#cccccc")
    ax.grid(axis="x", color="#e6e6e6", linewidth=0.8)
    ax.set_axisbelow(True)
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.16 - 0.05 * (3 - min(n, 3))),
              ncol=5, frameon=False, fontsize=BASE_FS - 2, handlelength=1.1,
              handletextpad=0.4, columnspacing=1.2)
    return _fig_png(fig)


def mean_chart(labels, means):
    """แผนภูมิเปรียบเทียบค่าเฉลี่ยรายด้าน (แนวนอน)"""
    n = len(labels)
    fig, ax = plt.subplots(figsize=(7.2, max(2.2, 0.42 * n + 0.9)))
    ys = list(range(n))[::-1]
    vals = [float(m) for m in means]
    ax.barh(ys, vals, height=0.55, color="#1657B8")
    for y, v in zip(ys, vals):
        ax.text(v + 0.05, y, f"{v:.2f}", va="center", fontsize=BASE_FS - 2, color="#1657B8")
    ax.set_yticks(ys)
    ax.set_yticklabels([_truncate(t, 40) for t in labels], fontsize=BASE_FS - 1)
    ax.set_xlim(0, 5.35)
    ax.set_xticks(range(0, 6))
    ax.tick_params(length=0, labelsize=BASE_FS - 2)
    for s in ("top", "right", "left"):
        ax.spines[s].set_visible(False)
    ax.spines["bottom"].set_color("#cccccc")
    ax.grid(axis="x", color="#e6e6e6", linewidth=0.8)
    ax.set_axisbelow(True)
    return _fig_png(fig)


def sdg_chart(labels, percents):
    """ร้อยละความสอดคล้อง SDG (แท่งแนวตั้ง)"""
    n = len(labels)
    fig, ax = plt.subplots(figsize=(7.6, 2.9))
    xs = list(range(n))
    vals = [float(v) for v in percents]
    ax.bar(xs, vals, width=0.55, color="#1657B8")
    for x, v in zip(xs, vals):
        ax.text(x, v + 2, f"{v:.1f}%", ha="center", fontsize=BASE_FS - 2, color="#1657B8")
    ax.set_xticks(xs)
    ax.set_xticklabels(labels, fontsize=BASE_FS - 1)
    ax.set_ylim(0, 112)
    ax.set_yticks(range(0, 101, 20))
    ax.set_yticklabels([f"{v}%" for v in range(0, 101, 20)], fontsize=BASE_FS - 2, color="#666")
    ax.tick_params(length=0)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.spines["left"].set_color("#cccccc")
    ax.spines["bottom"].set_color("#cccccc")
    ax.grid(axis="y", color="#e6e6e6", linewidth=0.8)
    ax.set_axisbelow(True)
    return _fig_png(fig)
