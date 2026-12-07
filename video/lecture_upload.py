"""만든 강의 영상을 유튜브(@aiclass_kr)에 **미공개**로 올린다.

    python video/lecture_upload.py beginner-01            # 미공개로 올림
    python video/lecture_upload.py beginner-01 --dry      # 올리는 화면까지만, 저장 안 함
    python video/lecture_upload.py --all                  # lectures/ 의 초급반 전부

왜 미공개인가
  강의를 산 사람에게만 링크로 준다. 미공개는 검색·추천·채널 목록에 안 나오고,
  링크를 아는 사람만 본다. 로그인도 필요 없어서 받은 사람이 바로 볼 수 있다.
  다만 **링크를 받은 사람이 남에게 넘기면 그 사람도 본다.** 자물쇠가 아니다.

올린 주소는 lectures/LINKS.md 에 적힌다. 사이트(videos.json)에는 **넣지 않는다**
  — 공짜로 보는 쇼츠와 달리 이것은 파는 것이고, 미공개 영상을 첫 화면에 걸면 뜻이 없다.

크롬은 쇼츠 업로드와 **같은 9333 하나**를 쓴다. 따로 띄우지 말 것(포트가 겹쳐 서로 망가진다).
"""
import argparse
import json
import pathlib
import subprocess
import sys
import time
import urllib.request
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFILE = pathlib.Path(r"C:\dev\exploration-sleep\.chrome-upload")
PORT = 9333
CHANNEL_ID = "UCv5w6mMwK8_rEQjKFfZLC_g"            # AI 클래스(@aiclass_kr)
STUDIO = f"https://studio.youtube.com/channel/{CHANNEL_ID}"
LINKS = ROOT / "lectures" / "LINKS.md"


def log(m):
    print(f"[{datetime.now():%m-%d %H:%M:%S}] {m}", flush=True)


# ── 크롬 (upload.py 와 같은 방식) ────────────────────────────────────
def chrome_up():
    try:
        urllib.request.urlopen(f"http://127.0.0.1:{PORT}/json/version", timeout=2)
        return True
    except Exception:
        return False


def start_chrome():
    if chrome_up():
        return
    PROFILE.mkdir(exist_ok=True)
    subprocess.Popen([CHROME, f"--user-data-dir={PROFILE}", f"--remote-debugging-port={PORT}",
                      "--no-first-run", "--no-default-browser-check", "--lang=ko-KR", "--disable-extensions"],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        if chrome_up():
            return
        time.sleep(0.5)
    raise RuntimeError("업로드용 크롬이 뜨지 않음")


def ensure_window():
    base = f"http://127.0.0.1:{PORT}/json"
    pages = [t for t in json.load(urllib.request.urlopen(base, timeout=5)) if t.get("type") == "page"]
    if not pages:
        urllib.request.urlopen(urllib.request.Request(f"{base}/new?about:blank", method="PUT"), timeout=10).read()
        time.sleep(2)


def switch_channel(page):
    page.goto("https://www.youtube.com/channel_switcher?next=%2F", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    try:
        page.get_by_text("@aiclass_kr", exact=False).first.click(timeout=8000)
        page.wait_for_timeout(6000)
        log("유튜브: AI 클래스 채널로 바꿈")
    except Exception:
        log("유튜브: 채널 전환 건너뜀(이미 AI 클래스이거나 화면이 다름)")


def set_file(page, css, path):
    cdp = page.context.new_cdp_session(page)
    try:
        obj = cdp.send("Runtime.evaluate", {"expression": f"document.querySelector({json.dumps(css)})"})["result"]
        if "objectId" not in obj:
            raise RuntimeError(f"파일 칸 없음: {css}")
        cdp.send("DOM.setFileInputFiles", {"files": [str(pathlib.Path(path).resolve())], "objectId": obj["objectId"]})
    finally:
        cdp.detach()


def type_into(page, loc, text):
    loc.click()
    page.keyboard.press("ControlOrMeta+A")
    page.keyboard.insert_text(text)


def body(s, chapters):
    """설명란. 차례를 붙여 두면 유튜브가 영상 아래에 장(chapter) 단추로 만들어 준다."""
    t = s["description"].rstrip()
    if chapters:
        t += "\n\n■ 차례\n" + chapters.strip()
    t += "\n\n이 영상은 AI 클래스 강의를 들으시는 분께 링크로 드리는 미공개 영상입니다."
    return t


# ── 유튜브 ───────────────────────────────────────────────────────────
def upload(ctx, mp4, s, chapters, dry=False, shot_dir=None, first=True):
    page = ctx.new_page()
    page.set_default_timeout(60000)

    def shot(name):
        if shot_dir:
            try:
                page.screenshot(path=str(shot_dir / f"{name}.png"), full_page=False)
            except Exception:
                pass

    try:
        if first:
            switch_channel(page)
        page.goto(f"{STUDIO}/videos/upload?d=ud", wait_until="domcontentloaded")
        page.wait_for_selector("input[type=file]", state="attached")
        set_file(page, "input[type=file]", mp4)
        log(f"유튜브: {mp4.parent.name} 파일 넣음 ({mp4.stat().st_size / 1e6:.0f}MB)")

        title = page.locator("#title-textarea #textbox")
        title.wait_for()
        page.wait_for_timeout(2000)
        type_into(page, title, s["yt_title"][:100])
        type_into(page, page.locator("#description-textarea #textbox"), body(s, chapters)[:4900] + " ")
        page.wait_for_timeout(1500)
        # 글 칸에서 손을 뗀다. 예전엔 빈 곳을 눌렀는데, 저장 중이면 흐린 막(dialog-scrim)이
        #   덮여 있어 클릭이 1분 내내 튕긴다 → 눌러서 떼지 말고 그냥 흐리게 만든다.
        page.evaluate("document.activeElement && document.activeElement.blur()")

        kids = page.locator("tp-yt-paper-radio-button[name=VIDEO_MADE_FOR_KIDS_NOT_MFK]")
        kids.scroll_into_view_if_needed()
        kids.click()
        page.locator("#toggle-button").first.scroll_into_view_if_needed()
        page.locator("#toggle-button").first.click()
        page.wait_for_timeout(1200)
        # 사람 목소리가 합성(TTS)이므로 '변경되거나 합성된 콘텐츠: 예'.
        altered = page.locator("tp-yt-paper-radio-button[name=VIDEO_HAS_ALTERED_CONTENT_YES]")
        altered.scroll_into_view_if_needed()
        altered.click()
        tags = page.locator("#tags-container input#text-input, ytcp-free-text-chip-bar input")
        if tags.count() and s.get("tags"):
            tags.first.scroll_into_view_if_needed()
            tags.first.click()
            page.keyboard.insert_text(",".join(s["tags"][:12]) + ",")
            page.keyboard.press("Enter")

        for _ in range(3):                                  # 세부정보 → 동영상 요소 → 검토 → 공개 상태
            nb = page.locator("#next-button")
            for _ in range(90):
                if nb.get_attribute("aria-disabled") != "true" and not page.get_by_text("저장 중", exact=False).count():
                    break
                page.wait_for_timeout(1000)
            nb.click()
            page.wait_for_timeout(2500)

        # 여기가 쇼츠와 다른 한 줄. PUBLIC 이 아니라 UNLISTED.
        unlisted = page.locator("tp-yt-paper-radio-button[name=UNLISTED]")
        unlisted.scroll_into_view_if_needed()
        unlisted.click()
        page.wait_for_timeout(800)
        if unlisted.get_attribute("aria-checked") != "true":
            raise RuntimeError("'미공개'가 안 골라졌다 — 공개로 올라갈 수 있으니 멈춘다")
        log("유튜브: 미공개로 고름")

        if dry:
            shot("dry")
            log("시험 실행이라 저장하지 않음(초안으로 남는다 — 스튜디오에서 지울 것)")
            return None

        done = page.locator("#done-button")
        for _ in range(180):
            if done.get_attribute("aria-disabled") != "true" and not page.get_by_text("저장 중").count():
                break
            page.wait_for_timeout(1000)
        done.click()
        try:
            page.locator("ytcp-uploads-dialog tp-yt-paper-dialog#dialog").wait_for(state="hidden", timeout=120000)
        except Exception:
            pass
        vid = None
        try:
            a = page.locator("a[href*='youtube.com/watch'], a[href*='youtu.be/'], a[href*='youtube.com/shorts/']").first
            a.wait_for(timeout=60000)
            href = a.get_attribute("href").split("&")[0]
            vid = href.split("v=")[-1] if "v=" in href else href.rstrip("/").split("/")[-1]
        except Exception:
            pass
        shot("done")
        log(f"유튜브: 완료 {vid or '(주소 못 읽음 — 스튜디오에서 확인)'}")
        return vid
    except Exception:
        shot("오류")
        raise
    finally:
        page.close()


def note_link(s, vid):
    """올린 주소를 한 곳에 모아 둔다. 산 사람에게 줄 링크는 여기서 꺼낸다."""
    url = f"https://youtu.be/{vid}"
    head = ("# 초급반 강의 링크 (미공개)\n\n"
            "검색·채널 목록에 안 나온다. **링크를 아는 사람만** 본다.\n"
            "링크를 받은 사람이 남에게 넘기면 그 사람도 보니, 자물쇠가 아니라 '문 번호'로 생각할 것.\n\n")
    old = LINKS.read_text(encoding="utf-8") if LINKS.exists() else head
    line = f"- **{s['id']}** — {s['yt_title']}\n  {url}\n"
    if vid in old:
        log("LINKS.md: 이미 들어 있음")
        return url
    LINKS.write_text(old.rstrip() + "\n" + line, encoding="utf-8")
    log(f"LINKS.md: {s['id']} → {url}")
    return url


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="*")
    ap.add_argument("--all", action="store_true", help="lectures/ 의 beginner-* 전부")
    # 유튜브는 하루 네 편까지만 받는다(전화 인증을 안 했으므로). 그래서 한 번에 다 못 올린다.
    #   --missing 은 LINKS.md 에 아직 없는 것만 골라, 한 번에 네 편까지만 올린다.
    ap.add_argument("--missing", action="store_true", help="아직 안 올라간 것만, 하루 한도(4편)까지")
    ap.add_argument("--limit", type=int, default=4, help="한 번에 올릴 최대 편 수")
    ap.add_argument("--dry", action="store_true")
    # channel_switcher 가 이 크롬을 멈춰 세운 적이 있다(렌더러가 굳는다). 이미 AI 클래스로
    #   들어와 있으면 거치지 않는 쪽이 안전하다.
    ap.add_argument("--no-switch", action="store_true", help="채널 전환 화면을 거치지 않는다")
    a = ap.parse_args()

    ids = sorted(p.stem for p in (ROOT / "lectures").glob("beginner-*.json")) if (a.all or a.missing) else a.ids
    if a.missing:
        done = LINKS.read_text(encoding="utf-8") if LINKS.exists() else ""
        ids = [i for i in ids if f"**{i}**" not in done][:max(0, a.limit)]
        if not ids:
            print("다 올라가 있다 — 올릴 것이 없다.")
            return
        log("올릴 것: " + ", ".join(ids))
    if not ids:
        sys.exit("올릴 강의를 적어라 (보기: beginner-01, 또는 --all)")

    jobs = []
    for lid in ids:
        j = ROOT / "lectures" / f"{lid}.json"
        out = ROOT / "out" / f"lecture-{lid}"
        mp4 = out / "final.mp4"
        if not j.exists():
            sys.exit(f"대본이 없다: {j}")
        if not mp4.exists():
            sys.exit(f"영상이 없다: {mp4} (먼저 lecture.py 를 돌린다)")
        ch = (out / "chapters.txt")
        jobs.append((json.loads(j.read_text(encoding="utf-8")), mp4,
                     ch.read_text(encoding="utf-8") if ch.exists() else "", out))

    from playwright.sync_api import sync_playwright
    start_chrome()
    ensure_window()
    urls = []
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{PORT}", timeout=60000)
        ctx = browser.contexts[0]
        bad = []
        for i, (s, mp4, ch, out) in enumerate(jobs):
            try:
                vid = upload(ctx, mp4, s, ch, a.dry, shot_dir=out, first=(i == 0 and not a.no_switch))
            except Exception as e:                      # 한 편이 엎어져도 나머지는 올린다
                log(f"!! {s['id']} 실패: {type(e).__name__}")
                bad.append(s["id"])
                continue
            if vid:
                urls.append((s["id"], note_link(s, vid)))
        if bad:
            log("못 올린 것: " + ", ".join(bad))
    for lid, url in urls:
        print(f"{lid}  {url}")


if __name__ == "__main__":
    main()
