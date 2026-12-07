"""강의 한 편(video/lectures/<번호>.json)을 가로 영상(1920x1080)으로 만든다.

    python video/lecture.py beginner-01            # video/out/lecture-beginner-01/final.mp4
    python video/lecture.py beginner-01 --again    # 만들어 둔 것 지우고 처음부터

쇼츠(build.py)와 같은 재료만 쓴다 — 목소리는 edge-tts(무료), 화면은 PIL 로 직접 그리고,
배경음악은 numpy 로 만든 것이다. 돈이 드는 것도, 남의 것도 한 조각 없다.
그래픽카드도 안 쓴다. 10분짜리 한 편에 3~6분쯤 걸린다.

쇼츠와 다른 점
  - 가로 16:9 다. 책상에서 보는 것이니까.
  - 길다. 장면 15~150개(10~25분)까지 받는다.
  - 다 만들면 chapters.txt 에 '0:00 들어가며' 식 차례를 적어 준다. 유튜브 설명란에
    그대로 붙이면 영상에 구간이 생긴다. 긴 영상은 이게 있어야 사람들이 안 떠난다.
  - 화면 움직임을 쇼츠보다 훨씬 줄였다(1.4%). 10분 내내 밀고 당기면 멀미가 난다.

이어서 만들기: 이미 있는 목소리·화면·토막은 건너뛴다. 중간에 끊겨도 다시 부르면 된다.
한 장면만 고쳤으면 그 번호의 cards/voice/clips 파일 셋만 지우고 다시 부른다.
"""
import asyncio
import json
import pathlib
import shutil
import subprocess
import sys
import wave

import imageio_ffmpeg

import lecture_cards

ROOT = pathlib.Path(__file__).resolve().parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 30
OUT_W, OUT_H = 1920, 1080
VOICE = "ko-KR-SunHiNeural"
RATE = "+15%"                  # 12/7 사용자가 "더 빠르게"를 두 번. -6% → -1% → +5% 다 늘어졌다.
TAIL = 0.6                     # 말이 끝난 뒤 쉬는 시간(초). 쇼츠보다 길게 둔다.
CHAPTER_KINDS = ("cover", "agenda", "recap", "end")   # 차례에 넣을 만한 장면


def log(m):
    print(m, flush=True)


def ff(args):
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", *args], check=True)


def wav_seconds(p):
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


def mmss(sec):
    sec = int(sec)
    return f"{sec // 60}:{sec % 60:02d}"


def load(lid):
    f = ROOT / "lectures" / f"{lid}.json"
    if not f.exists():
        sys.exit(f"대본이 없다: {f}")
    s = json.loads(f.read_text(encoding="utf-8"))
    sc = s["scenes"]
    if not 15 <= len(sc) <= 150:
        sys.exit(f"장면이 {len(sc)}개다 — 15~150개로 맞춘다(10~25분).")
    if sc[0]["kind"] != "cover" or sc[-1]["kind"] != "end":
        sys.exit("첫 장면은 cover, 마지막은 end 여야 한다.")
    for i, x in enumerate(sc):
        k = x["kind"]
        if k not in lecture_cards.KINDS:
            sys.exit(f"{i}번 장면의 종류가 이상하다: {k} (쓸 수 있는 것: {', '.join(lecture_cards.KINDS)})")
        if not str(x.get("say", "")).strip():
            sys.exit(f"{i}번 장면에 say 가 비었다.")
        if k in ("agenda", "recap"):
            items = x.get("items") or []
            if not 2 <= len(items) <= 7:
                sys.exit(f"{i}번 {k} 의 items 가 {len(items)}개다 — 2~7개로 맞춘다.")
            for it in items:
                if len(it) > 60:
                    sys.exit(f"{i}번 {k} 의 항목이 {len(it)}자다 — 60자 안쪽으로 줄인다.")
        else:
            if not str(x.get("text", "")).strip():
                sys.exit(f"{i}번 장면에 text 가 비었다.")
            cap = 220 if k == "quote" else 160
            if len(x["text"]) > cap:
                sys.exit(f"{i}번 장면의 화면 글이 {len(x['text'])}자다 — {cap}자 안쪽으로 줄인다.")
    for key in ("yt_title", "description", "label"):
        if not s.get(key):
            sys.exit(f"{key} 가 없다.")
    if len(s["yt_title"]) > 100:
        sys.exit("yt_title 이 100자를 넘는다.")
    return s


def make_voice(say, out):
    import edge_tts

    mp3 = out.with_suffix(".mp3")
    asyncio.run(edge_tts.Communicate(say, VOICE, rate=RATE).save(str(mp3)))
    ff(["-i", str(mp3), "-ac", "1", "-ar", "24000", str(out)])
    mp3.unlink()


def clip(png, wav, out, dur, zoom_in):
    """화면 한 장 + 목소리 → 토막. 아주 조금만 움직인다(10분을 봐야 하니까)."""
    step = 0.014 / (dur * FPS)
    z = f"1+{step:.8f}*on" if zoom_in else f"{1.014:.3f}-{step:.8f}*on"
    vf = (f"[0:v]scale={lecture_cards.W}:{lecture_cards.H}:flags=lanczos,"
          f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={OUT_W}x{OUT_H}:fps={FPS},"
          f"format=yuv420p[v];[1:a]apad,atrim=0:{dur:.3f},asetpts=N/SR/TB[a]")
    ff(["-loop", "1", "-i", str(png), "-i", str(wav), "-filter_complex", vf,
        "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", str(out)])


def build(lid, again=False):
    s = load(lid)
    out = ROOT / "out" / f"lecture-{lid}"
    if again and out.exists():
        shutil.rmtree(out)
    for sub in ("cards", "voice", "clips"):
        (out / sub).mkdir(parents=True, exist_ok=True)

    label = s["label"]
    right = s.get("right") or ""
    step_no = 0
    total = 0.0
    chapters = []
    for i, sc in enumerate(s["scenes"]):
        png = out / "cards" / f"{i:03d}.png"
        wav = out / "voice" / f"{i:03d}.wav"
        mp4 = out / "clips" / f"{i:03d}.mp4"
        if sc["kind"] == "point":
            step_no += 1
        if not png.exists():
            lecture_cards.card(
                sc["kind"], sc.get("text", ""), png,
                title=s.get("screen_title") if sc["kind"] == "cover" else None,
                label=label, right=None if sc["kind"] in ("cover", "end") else right,
                step=step_no if (sc["kind"] == "point" and sc.get("number", True)) else None,
                foot=sc.get("foot"), head=sc.get("head"), items=sc.get("items"))
        if not wav.exists():
            make_voice(sc["say"], wav)
        dur = wav_seconds(wav) + TAIL + (0.6 if sc["kind"] == "cover" else 0.0)
        if sc.get("chapter") or (sc["kind"] in CHAPTER_KINDS and sc.get("chapter") is not False):
            chapters.append((total, sc.get("chapter") if isinstance(sc.get("chapter"), str)
                             else sc.get("head") or sc.get("text", "").split("\n")[0][:40]))
        total += dur
        if not mp4.exists():
            clip(png, wav, mp4, dur, zoom_in=(i % 2 == 0))
        log(f"  {i + 1}/{len(s['scenes'])} {sc['kind']} {dur:.1f}초  (여기까지 {mmss(total)})")

    lst = out / "clips.txt"
    lst.write_text("".join(f"file '{(out / 'clips' / f'{i:03d}.mp4').as_posix()}'\n"
                           for i in range(len(s["scenes"]))), encoding="utf-8")
    joined = out / "joined.mp4"
    ff(["-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(joined)])

    bgm = ROOT / "assets" / "bgm.wav"
    final = out / "final.mp4"
    if bgm.exists():
        # 강의는 말을 알아들어야 하니 배경음악을 쇼츠(0.055)보다 더 줄인다.
        ff(["-i", str(joined), "-stream_loop", "-1", "-i", str(bgm),
            "-filter_complex", "[1:a]volume=0.03[b];[0:a][b]amix=inputs=2:duration=first:dropout_transition=0,"
                               "loudnorm=I=-16:TP=-1.5:LRA=11[a]",
            "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", str(final)])
    else:
        ff(["-i", str(joined), "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", str(final)])

    # 차례. 유튜브는 첫 줄이 0:00 이어야 구간을 만들어 준다.
    lines = [f"{mmss(t)} {name}" for t, name in chapters]
    if lines and not lines[0].startswith("0:00"):
        lines[0] = "0:00 " + lines[0].split(" ", 1)[1]
    (out / "chapters.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")

    from PIL import Image
    Image.open(out / "cards" / "000.png").resize((960, 540), Image.LANCZOS).save(out / "preview.png")
    log(f"다 됐다: {final}  ({mmss(total)}, 장면 {len(s['scenes'])}개)")
    log(f"차례 {len(lines)}개 → {out / 'chapters.txt'}")
    if total < 240:
        log(f"※ {mmss(total)} 다 — 한 편이 4분을 밑돌면 '강의'로 안 보인다. 바탕 글이 얇은 것이니"
            f" 강의를 늘리지 말고 글부터 두껍게 쓰는 쪽이 맞다.")
    return final


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    build(sys.argv[1], "--again" in sys.argv)
