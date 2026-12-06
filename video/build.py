"""대본 한 개(video/scripts/<주소>.json)를 1분 쇼츠(1080x1920)로 만든다.

    python video/build.py <주소>            # video/out/<주소>/final.mp4
    python video/build.py <주소> --again    # 만들어 둔 것 지우고 처음부터

돈 드는 것은 쓰지 않는다 — 목소리는 edge-tts(무료), 화면은 PIL 로 직접 그리고, 배경음악은 numpy 로 만든 것이다.
그래픽카드도 쓰지 않으므로 다른 작업(탐험가 밤 제작)과 겹쳐도 된다. 한 편에 1~2분.

이어서 만들기: 이미 있는 목소리·카드·토막 영상은 건너뛴다. 중간에 끊겨도 다시 부르면 된다.
"""
import asyncio
import json
import pathlib
import subprocess
import sys
import wave

import imageio_ffmpeg

import cards

ROOT = pathlib.Path(__file__).resolve().parent
SITE = ROOT.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FPS = 30
VOICE = "ko-KR-SunHiNeural"          # 차분한 여성 목소리(탐험가의 InJoon 과 구분한다)
RATE = "-3%"                         # 입문자용이라 조금 느리게
TAIL = 0.45                          # 말이 끝난 뒤 쉬는 시간(초)
KINDS = ("hook", "step", "quote", "note", "end")


def log(m):
    print(m, flush=True)


def ff(args):
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", *args], check=True)


def wav_seconds(p):
    with wave.open(str(p)) as w:
        return w.getnframes() / w.getframerate()


def load(slug):
    f = ROOT / "scripts" / f"{slug}.json"
    if not f.exists():
        sys.exit(f"대본이 없다: {f}")
    s = json.loads(f.read_text(encoding="utf-8"))
    post = SITE / "content" / "posts" / f"{s['slug']}.md"
    if not post.exists():
        sys.exit(f"짝이 되는 글이 없다: {post}")
    sc = s["scenes"]
    if not 6 <= len(sc) <= 14:
        sys.exit(f"장면이 {len(sc)}개다 — 6~14개로 맞춘다(1분 안팎).")
    if sc[0]["kind"] != "hook" or sc[-1]["kind"] != "end":
        sys.exit("첫 장면은 hook, 마지막은 end 여야 한다.")
    for i, x in enumerate(sc):
        if x["kind"] not in KINDS:
            sys.exit(f"{i}번 장면의 종류가 이상하다: {x['kind']} (쓸 수 있는 것: {', '.join(KINDS)})")
        for k in ("text", "say"):
            if not str(x.get(k, "")).strip():
                sys.exit(f"{i}번 장면에 {k} 가 비었다.")
        if len(x["text"]) > 110:
            sys.exit(f"{i}번 장면의 화면 글이 {len(x['text'])}자다 — 110자 안쪽으로 줄인다(읽을 틈이 없다).")
    if not s.get("yt_title") or len(s["yt_title"]) > 100:
        sys.exit("yt_title 이 없거나 100자를 넘는다.")
    if not s.get("description"):
        sys.exit("description 이 없다.")
    return s


def make_voice(say, out):
    """edge-tts 로 한 문장. mp3 로 받아 24k 모노 wav 로 바꾼다."""
    import edge_tts

    mp3 = out.with_suffix(".mp3")
    asyncio.run(edge_tts.Communicate(say, VOICE, rate=RATE).save(str(mp3)))
    ff(["-i", str(mp3), "-ac", "1", "-ar", "24000", str(out)])
    mp3.unlink()


def clip(png, wav, out, dur, zoom_in):
    """카드 한 장 + 목소리 → 토막 영상. 아주 천천히 밀어 넣는다(가만히 있으면 끝까지 안 본다)."""
    step = 0.055 / (dur * FPS)
    z = f"1+{step:.8f}*on" if zoom_in else f"{1.055:.3f}-{step:.8f}*on"
    vf = (f"[0:v]scale=1350:2400:flags=lanczos,"
          f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps={FPS},"
          f"format=yuv420p[v];[1:a]apad,atrim=0:{dur:.3f},asetpts=N/SR/TB[a]")
    ff(["-loop", "1", "-i", str(png), "-i", str(wav), "-filter_complex", vf,
        "-map", "[v]", "-map", "[a]", "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", str(out)])


def build(slug, again=False):
    s = load(slug)
    out = ROOT / "out" / slug
    if again and out.exists():
        import shutil
        shutil.rmtree(out)
    (out / "cards").mkdir(parents=True, exist_ok=True)
    (out / "voice").mkdir(exist_ok=True)
    (out / "clips").mkdir(exist_ok=True)

    label = s.get("label") or "오늘 배울 것"
    step_no = 0
    total = 0.0
    for i, sc in enumerate(s["scenes"]):
        png, wav, mp4 = out / "cards" / f"{i:02d}.png", out / "voice" / f"{i:02d}.wav", out / "clips" / f"{i:02d}.mp4"
        if sc["kind"] == "step":
            step_no += 1
        if not png.exists():
            cards.card(sc["kind"], sc["text"], png,
                       title=s.get("screen_title") if sc["kind"] == "hook" else None,
                       label=label if i == 0 else (None if sc["kind"] == "end" else label),
                       step=step_no if sc["kind"] == "step" else None,
                       foot=sc.get("foot"), head=sc.get("head"))
        if not wav.exists():
            make_voice(sc["say"], wav)
        dur = wav_seconds(wav) + TAIL + (0.5 if sc["kind"] == "hook" else 0.0)
        total += dur
        if not mp4.exists():
            clip(png, wav, mp4, dur, zoom_in=(i % 2 == 0))
        log(f"  {i + 1}/{len(s['scenes'])} {sc['kind']} {dur:.1f}초")

    lst = out / "clips.txt"
    lst.write_text("".join(f"file '{(out / 'clips' / f'{i:02d}.mp4').as_posix()}'\n"
                           for i in range(len(s["scenes"]))), encoding="utf-8")
    joined = out / "joined.mp4"
    ff(["-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(joined)])

    bgm = ROOT / "assets" / "bgm.wav"
    final = out / "final.mp4"
    if bgm.exists():
        ff(["-i", str(joined), "-stream_loop", "-1", "-i", str(bgm),
            "-filter_complex", "[1:a]volume=0.055[b];[0:a][b]amix=inputs=2:duration=first:dropout_transition=0,"
                               "loudnorm=I=-16:TP=-1.5:LRA=11[a]",
            "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", str(final)])
    else:
        ff(["-i", str(joined), "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", "160k", "-ar", "48000", str(final)])

    from PIL import Image
    Image.open(out / "cards" / "00.png").resize((540, 960), Image.LANCZOS).save(out / "preview.png")
    log(f"다 됐다: {final} ({total:.0f}초, 장면 {len(s['scenes'])}개)")
    if total > 75:
        log(f"※ {total:.0f}초다 — 쇼츠는 60초 안팎이 좋다. 장면이나 말을 줄이는 게 낫다.")
    return final


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    build(sys.argv[1], "--again" in sys.argv)
