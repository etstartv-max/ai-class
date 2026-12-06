"""쇼츠 화면(카드)을 그린다 — 사이트와 같은 '칠판과 공책' 꼴.

색·꼴은 `public/style.css` 의 변수와 맞춘다. 화면은 1350x2400 으로 그려 두고
build.py 가 1080x1920 으로 줄이면서 아주 천천히 밀어 넣는다(글자가 흐려지지 않게 1.25배로 크게 그린다).

카드 종류
  hook   칠판 — 첫 화면. 제목과 걸고 들어가는 한마디.
  step   공책 — 방법 한 가지. 번호를 자동으로 붙인다.
  quote  형광 노랑 — 그대로 따라 칠 말.
  note   공책 — 조심할 것(빨간 펜 쪽 색).
  end    칠판 — 주소와 맺음.
"""
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent
FONTS = ROOT / "fonts"
W, H = 1350, 2400
PAD = 96

BG = (250, 248, 242)          # --bg
INK = (28, 35, 32)            # --ink
INK2 = (82, 94, 87)           # --ink2
BOARD = (23, 120, 74)         # --board
BOARD_DEEP = (14, 92, 55)     # --green-deep
CHALK = (255, 253, 242)       # --chalk
CHALK_Y = (255, 226, 122)     # --chalk-y
NOTE = (255, 246, 216)        # --note
NOTE_LINE = (235, 203, 85)    # --note-line
WARM = (217, 113, 63)         # --warm
WARM_SOFT = (251, 235, 221)   # --warm-soft
WARM_INK = (141, 63, 31)      # --warm-ink
GREEN_SOFT = (226, 241, 230)  # --green-soft
LINE = (231, 227, 215)        # --line


def font(size, weight="eb"):
    f = {"black": "Pretendard-Black.otf", "eb": "Pretendard-ExtraBold.otf", "sb": "Pretendard-SemiBold.otf"}[weight]
    p = FONTS / f
    if p.exists():
        return ImageFont.truetype(str(p), size)
    return ImageFont.truetype("C:/Windows/Fonts/malgunbd.ttf", size)


def wrap(d, text, fnt, max_w):
    """한국어는 낱말 사이에서 끊는다. 한 낱말이 칸보다 길면 글자 단위로 끊는다."""
    lines = []
    for para in text.split("\n"):
        cur = ""
        for word in para.split(" "):
            cand = f"{cur} {word}".strip()
            if cur and d.textlength(cand, font=fnt) > max_w:
                lines.append(cur)
                cur = word
            else:
                cur = cand
            while d.textlength(cur, font=fnt) > max_w:      # 낱말 하나가 너무 길 때
                cut = len(cur)
                while cut > 1 and d.textlength(cur[:cut], font=fnt) > max_w:
                    cut -= 1
                lines.append(cur[:cut])
                cur = cur[cut:]
        lines.append(cur)
    return [ln for ln in lines if ln != ""] or [""]


def fit(d, text, max_w, max_h, sizes, weight="eb", gap=1.32):
    """칸에 들어가는 가장 큰 크기를 고른다. (글꼴, 줄목록, 줄높이) 반환.

    대본에서 줄을 나눠 적었으면(`\\n`) 그 줄이 또 꺾이지 않는 크기를 먼저 찾는다.
    적어 둔 대로 끊겨야 읽기 좋다 — 한 줄이 두 줄로 꺾이면 뜻이 흩어진다."""
    want = len([p for p in text.split("\n") if p.strip()])
    best = None
    for s in sizes:
        fnt = font(s, weight)
        lines = wrap(d, text, fnt, max_w)
        lh = int(s * gap)
        if len(lines) * lh > max_h:
            continue
        orphan = len(lines) > 1 and len(lines[-1].strip()) <= 3      # 끝에 두세 글자만 남으면 보기 싫다
        if best is None and not orphan:
            best = (fnt, lines, lh)
        if len(lines) == want and not orphan:
            return fnt, lines, lh
    if best:
        return best
    fnt = font(sizes[-1], weight)
    return fnt, wrap(d, text, fnt, max_w), int(sizes[-1] * gap)


def draw_lines(d, lines, x, y, fnt, lh, fill, center=False, max_w=None):
    for i, ln in enumerate(lines):
        if center:
            d.text((x + max_w / 2, y + i * lh), ln, font=fnt, fill=fill, anchor="ma")
        else:
            d.text((x, y + i * lh), ln, font=fnt, fill=fill)
    return y + len(lines) * lh


def board_logo(d, x, y, size, on_board):
    """칠판 쪽지. 사이트 머리의 칠판 그림을 아주 단순하게 옮긴 것."""
    c = CHALK if on_board else BOARD
    d.rounded_rectangle((x, y, x + size, y + size * 0.75), radius=size * 0.11,
                        fill=None if on_board else BOARD, outline=c, width=max(3, size // 22))
    k = size * 0.04
    d.line((x + size * 0.34, y + size * 0.56, x + size * 0.5, y + size * 0.2,
            x + size * 0.66, y + size * 0.56), fill=CHALK if on_board else CHALK, width=int(k * 2), joint="curve")
    d.line((x + size * 0.41, y + size * 0.42, x + size * 0.59, y + size * 0.42), fill=CHALK, width=int(k * 2))


def header(d, label, on_board):
    """맨 위 띠 — 칠판 그림 + 'AI 클래스' + 라벨."""
    ink = CHALK if on_board else INK
    sub = (255, 253, 242, 200) if on_board else INK2
    board_logo(d, PAD, PAD, 86, on_board)
    d.text((PAD + 112, PAD + 6), "AI 클래스", font=font(50, "black"), fill=ink)
    if label:
        d.text((PAD + 112, PAD + 62), label, font=font(38, "sb"), fill=sub)


def footer(d, text, on_board):
    d.text((W / 2, H - PAD - 10), text, font=font(42, "sb"),
           fill=CHALK_Y if on_board else INK2, anchor="md")


def card(kind, text, out, title=None, label=None, step=None, foot=None, head=None):
    """카드 한 장을 그려 out(png)으로 저장한다. 글은 늘 화면 가운데에 놓는다."""
    on_board = kind in ("hook", "end")
    img = Image.new("RGB", (W, H), BOARD if on_board else BG)
    d = ImageDraw.Draw(img)

    if on_board:                                                 # 칠판 테두리(나무 틀 느낌)
        d.rectangle((0, 0, W, H), fill=BOARD)
        d.rounded_rectangle((44, 44, W - 44, H - 44), radius=40, outline=(255, 253, 242, 40), width=4)
    header(d, label, on_board)

    top = PAD + 300                                              # 글이 놓일 수 있는 띠
    bottom = H - PAD - 170
    mid = (top + bottom) / 2
    box_w = W - PAD * 2

    def centered(h):
        """높이 h 짜리 덩어리를 띠 가운데에 놓을 때의 윗자리."""
        return max(top, mid - h / 2)

    if kind == "hook":
        fnt, lines, lh = fit(d, title or text, box_w, 820, [132, 120, 108, 96, 86], "black", 1.22)
        sub = None
        if text and title:
            sub = fit(d, text, box_w, 620, [84, 76, 68, 60], "eb", 1.4)
        h = len(lines) * lh + (56 + 74 + len(sub[1]) * sub[2] if sub else 0)
        y = draw_lines(d, lines, PAD, centered(h), fnt, lh, CHALK)
        d.line((PAD, y + 56, PAD + 260, y + 56), fill=CHALK_Y, width=10)
        if sub:
            draw_lines(d, sub[1], PAD, y + 130, sub[0], sub[2], (226, 241, 230))
        footer(d, foot or "60초만 보고 가세요", True)

    elif kind == "step":
        fnt, lines, lh = fit(d, text, box_w, bottom - top - 160, [116, 104, 92, 82, 72, 64], "eb", 1.36)
        h = len(lines) * lh + (150 if step else 0)
        y = centered(h)
        if step:
            d.rounded_rectangle((PAD, y, PAD + 150, y + 100), radius=50, fill=BOARD)
            d.text((PAD + 75, y + 50), str(step), font=font(62, "black"), fill=CHALK, anchor="mm")
            y += 150
        draw_lines(d, lines, PAD, y, fnt, lh, INK)
        footer(d, foot or "aiclass.ai.kr", False)

    elif kind == "quote":
        fnt, lines, lh = fit(d, text, box_w - 160, bottom - top - 240, [94, 84, 76, 68, 60, 54], "sb", 1.46)
        box_h = len(lines) * lh + 130
        y = centered(box_h + 96)
        d.text((PAD + 6, y), head or "이렇게 물어보세요", font=font(46, "black"), fill=BOARD)
        y += 96
        d.rounded_rectangle((PAD, y, W - PAD, y + box_h), radius=36, fill=NOTE, outline=NOTE_LINE, width=5)
        d.line((PAD + 36, y + 36, PAD + 36, y + box_h - 36), fill=NOTE_LINE, width=8)
        draw_lines(d, lines, PAD + 76, y + 62, fnt, lh, INK)
        footer(d, foot or "그대로 붙여 넣어도 됩니다", False)

    elif kind == "note":
        fnt, lines, lh = fit(d, text, box_w - 120, bottom - top - 260, [100, 90, 80, 72, 64, 56], "eb", 1.4)
        box_h = len(lines) * lh + 250
        y = centered(box_h)
        d.rounded_rectangle((PAD, y, W - PAD, y + box_h), radius=36, fill=WARM_SOFT)
        d.rounded_rectangle((PAD, y, PAD + 14, y + box_h), radius=7, fill=WARM)
        d.text((PAD + 60, y + 54), head or "조심할 것", font=font(50, "black"), fill=WARM_INK)
        draw_lines(d, lines, PAD + 60, y + 170, fnt, lh, INK)
        footer(d, foot or "aiclass.ai.kr", False)

    elif kind == "end":
        fnt, lines, lh = fit(d, text, box_w, 700, [108, 96, 86, 76], "black", 1.26)
        h = len(lines) * lh + 300
        y = draw_lines(d, lines, PAD, centered(h), fnt, lh, CHALK, center=True, max_w=box_w)
        d.rounded_rectangle((PAD + 120, y + 120, W - PAD - 120, y + 300), radius=34, fill=CHALK_Y)
        d.text((W / 2, y + 210), "aiclass.ai.kr", font=font(76, "black"), fill=(59, 48, 0), anchor="mm")
        footer(d, foot or "글로 더 자세히 읽을 수 있습니다", True)

    else:
        raise ValueError(f"모르는 카드 종류: {kind}")

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, quality=95)
    return out
