"""강의 화면(가로 16:9)을 그린다 — 쇼츠와 같은 '칠판과 공책' 꼴.

쇼츠(cards.py)는 세로 1350x2400 이다. 강의는 책상에서 보는 것이라 가로가 맞다.
2400x1350 으로 그려 두고 lecture.py 가 1920x1080 으로 줄인다(1.25배로 크게 그려야
글자가 안 흐려진다).

색·글꼴·칠판 그림은 cards.py 에서 그대로 가져다 쓴다. 두 벌로 두면 사이트와 쇼츠와
강의의 모양이 따로 놀게 된다.

화면 종류
  cover   칠판 — 강의 표지. 반 이름·강 번호·제목.
  agenda  공책 — 오늘 배울 것 차례(items).
  point   공책 — 한 가지 이야기. 번호를 자동으로 붙인다.
  quote   노란 쪽지 — 그대로 따라 칠 말.
  note    주황 띠 — 조심할 것.
  recap   공책 — 정리(items).
  end     칠판 — 맺음과 주소.
"""
import pathlib

from PIL import Image, ImageDraw

from cards import (BG, BOARD, CHALK, CHALK_Y, GREEN_SOFT, INK, INK2, LINE, NOTE,
                   NOTE_LINE, WARM, WARM_INK, WARM_SOFT, board_logo, draw_lines, fit, font)

ROOT = pathlib.Path(__file__).resolve().parent
W, H = 2400, 1350
PAD = 150
KINDS = ("cover", "agenda", "point", "quote", "note", "recap", "end")


def header(d, label, right, on_board):
    """맨 위 띠 — 칠판 그림 + 'AI 클래스' + 반 이름, 오른쪽에 강 번호."""
    ink = CHALK if on_board else INK
    sub = GREEN_SOFT if on_board else INK2
    board_logo(d, PAD, PAD - 24, 76, on_board)
    d.text((PAD + 100, PAD - 20), "AI 클래스", font=font(44, "black"), fill=ink)
    if label:
        d.text((PAD + 100, PAD + 28), label, font=font(32, "sb"), fill=sub)
    if right:
        d.text((W - PAD, PAD - 10), right, font=font(34, "sb"), fill=sub, anchor="ra")


def footer(d, text, on_board):
    d.text((W / 2, H - PAD + 46), text, font=font(34, "sb"),
           fill=CHALK_Y if on_board else INK2, anchor="md")


def bullets(d, items, x, y, box_w, max_h, mark_fill, ink):
    """차례·정리 칸. 항목마다 작은 점을 찍고 글을 건다."""
    sizes = [72, 64, 58, 52, 46, 42, 38]
    for s in sizes:
        fnt = font(s, "eb")
        lh = int(s * 1.34)
        gap = int(s * 0.62)
        rows, total = [], 0
        for it in items:
            _, lines, _ = fit(d, it, box_w - 86, max_h, [s], "eb", 1.34)
            rows.append(lines)
            total += len(lines) * lh + gap
        if total - gap <= max_h:
            # 항목이 적으면 아래가 휑하다. 칸 가운데에 놓는다.
            cur = y + max(0, (max_h - (total - gap)) / 2)
            for lines in rows:
                d.ellipse((x, cur + lh * 0.32, x + 18, cur + lh * 0.32 + 18), fill=mark_fill)
                draw_lines(d, lines, x + 52, cur, fnt, lh, ink)
                cur += len(lines) * lh + gap
            return cur
    return y


def card(kind, text, out, title=None, label=None, right=None, step=None,
         foot=None, head=None, items=None):
    """화면 한 장을 그려 out(png)으로 저장한다."""
    on_board = kind in ("cover", "end")
    img = Image.new("RGB", (W, H), BOARD if on_board else BG)
    d = ImageDraw.Draw(img)

    if on_board:
        d.rounded_rectangle((40, 40, W - 40, H - 40), radius=36, outline=(255, 253, 242), width=3)
    header(d, label, right, on_board)

    top = PAD + 160
    bottom = H - PAD - 60
    mid = (top + bottom) / 2
    box_w = W - PAD * 2

    def centered(h):
        return max(top, mid - h / 2)

    if kind == "cover":
        fnt, lines, lh = fit(d, title or text, box_w, 520, [150, 132, 116, 102, 90], "black", 1.2)
        sub = fit(d, text, box_w, 300, [66, 58, 52, 46], "eb", 1.42) if (text and title) else None
        h = len(lines) * lh + (44 + 92 + len(sub[1]) * sub[2] if sub else 0)
        y = draw_lines(d, lines, PAD, centered(h), fnt, lh, CHALK)
        d.line((PAD, y + 44, PAD + 240, y + 44), fill=CHALK_Y, width=9)
        if sub:
            draw_lines(d, sub[1], PAD, y + 108, sub[0], sub[2], GREEN_SOFT)
        footer(d, foot or "aiclass.ai.kr", True)

    elif kind in ("agenda", "recap"):
        head_txt = head or ("오늘 배울 것" if kind == "agenda" else "오늘 정리")
        d.text((PAD, top - 40), head_txt, font=font(54, "black"), fill=BOARD)
        d.line((PAD, top + 36, W - PAD, top + 36), fill=LINE, width=3)
        bullets(d, items or [text], PAD + 8, top + 96, box_w, bottom - top - 140, BOARD, INK)
        footer(d, foot or "aiclass.ai.kr", False)

    elif kind == "point":
        fnt, lines, lh = fit(d, text, box_w - (190 if step else 0), bottom - top - 40,
                             [104, 92, 82, 72, 64, 56, 50], "eb", 1.38)
        h = len(lines) * lh
        y = centered(h)
        x = PAD
        if step:
            d.rounded_rectangle((PAD, y + lh * 0.1, PAD + 124, y + lh * 0.1 + 96), radius=48, fill=BOARD)
            d.text((PAD + 62, y + lh * 0.1 + 48), str(step), font=font(56, "black"), fill=CHALK, anchor="mm")
            x = PAD + 190
        draw_lines(d, lines, x, y, fnt, lh, INK)
        footer(d, foot or "aiclass.ai.kr", False)

    elif kind == "quote":
        fnt, lines, lh = fit(d, text, box_w - 220, bottom - top - 200, [76, 68, 60, 54, 48, 44], "sb", 1.5)
        box_h = len(lines) * lh + 110
        y = centered(box_h + 86)
        d.text((PAD + 4, y), head or "이렇게 물어보세요", font=font(46, "black"), fill=BOARD)
        y += 86
        d.rounded_rectangle((PAD, y, W - PAD, y + box_h), radius=32, fill=NOTE, outline=NOTE_LINE, width=5)
        d.line((PAD + 34, y + 32, PAD + 34, y + box_h - 32), fill=NOTE_LINE, width=8)
        draw_lines(d, lines, PAD + 74, y + 52, fnt, lh, INK)
        footer(d, foot or "그대로 붙여 넣어도 됩니다", False)

    elif kind == "note":
        fnt, lines, lh = fit(d, text, box_w - 160, bottom - top - 220, [82, 74, 66, 58, 52, 46], "eb", 1.42)
        box_h = len(lines) * lh + 210
        y = centered(box_h)
        d.rounded_rectangle((PAD, y, W - PAD, y + box_h), radius=32, fill=WARM_SOFT)
        d.rounded_rectangle((PAD, y, PAD + 13, y + box_h), radius=7, fill=WARM)
        d.text((PAD + 56, y + 48), head or "조심할 것", font=font(46, "black"), fill=WARM_INK)
        draw_lines(d, lines, PAD + 56, y + 146, fnt, lh, INK)
        footer(d, foot or "aiclass.ai.kr", False)

    elif kind == "end":
        fnt, lines, lh = fit(d, text, box_w, 440, [110, 98, 88, 78], "black", 1.24)
        h = len(lines) * lh + 250
        y = draw_lines(d, lines, PAD, centered(h), fnt, lh, CHALK, center=True, max_w=box_w)
        d.rounded_rectangle((W / 2 - 330, y + 96, W / 2 + 330, y + 240), radius=30, fill=CHALK_Y)
        d.text((W / 2, y + 168), "aiclass.ai.kr", font=font(66, "black"), fill=(59, 48, 0), anchor="mm")
        footer(d, foot or "다음 강에서 이어서 합니다", True)

    else:
        raise ValueError(f"모르는 화면 종류: {kind}")

    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, quality=95)
    return out
