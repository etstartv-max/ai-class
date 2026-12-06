"""배경음악을 직접 만든다(video/assets/bgm.wav, 32초 고리). 한 번만 돌리면 된다.

    python video/make_bgm.py

남의 음악을 쓰지 않으려고 numpy 로 합성한다 — 저작권·수익 창출 문제가 생길 자리를 아예 없앤다.
아주 조용한 화음 넷이 번갈아 울리는 것뿐이다(build.py 가 0.055 크기로 깔아 쓴다).
"""
import pathlib
import wave

import numpy as np

SR = 44100
BAR = 8.0                      # 화음 하나가 머무는 시간(초)
CHORDS = [                     # F#m9 - A - E - B 느낌, 낮고 느리게
    (185.0, 220.0, 277.2, 329.6),
    (220.0, 277.2, 329.6, 440.0),
    (164.8, 207.7, 246.9, 329.6),
    (246.9, 311.1, 370.0, 493.9),
]


def pad(freqs, n):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for k, f in enumerate(freqs):
        for h, amp in ((1, 1.0), (2, 0.16), (3, 0.07)):          # 배음을 조금 섞어 오르간 느낌
            out += amp / (k + 1.6) * np.sin(2 * np.pi * f * h * t + k * 1.7)
    env = np.minimum(1.0, np.linspace(0, 1, n) * 6) * np.minimum(1.0, np.linspace(1, 0, n) * 6)
    return out * env


def main():
    n = int(SR * BAR)
    piece = np.concatenate([pad(c, n) for c in CHORDS])
    # 낮은 소리만 남기기(간단한 저역 통과) — 말소리와 겹치는 가운데 음을 깎는다
    k = 120
    piece = np.convolve(piece, np.ones(k) / k, mode="same")
    x = np.linspace(0, 1, len(piece))
    piece *= 0.55 + 0.45 * np.sin(2 * np.pi * x - np.pi / 2)      # 아주 느린 숨결
    fade = int(SR * 1.5)                                          # 고리로 이어 붙을 자리
    piece[:fade] *= np.linspace(0, 1, fade)
    piece[-fade:] *= np.linspace(1, 0, fade)
    piece /= np.max(np.abs(piece)) + 1e-9
    data = (piece * 0.75 * 32767).astype(np.int16)

    out = pathlib.Path(__file__).resolve().parent / "assets" / "bgm.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(out, f"{len(piece) / SR:.0f}초")


if __name__ == "__main__":
    main()
