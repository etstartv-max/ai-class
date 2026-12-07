"""만든 쇼츠를 유튜브(@aiclass_kr)에 올리고, 사이트에도 이어 붙인다.

    python video/upload.py <주소>                     # 바로 공개
    python video/upload.py <주소> --at "12-09 19:00"  # 그 시각에 공개되도록 예약
    python video/upload.py <주소> --dry               # 올리는 화면까지만 가고 저장하지 않음

하는 일
  1. 9333 업로드용 크롬(이미 로그인돼 있는 것)으로 유튜브 스튜디오에 올린다
  2. `content/videos.json` 에 영상을 한 줄 넣는다 → 첫 화면 '영상으로 보기' 에 나온다
  3. 짝이 되는 글 머리말에 `video: <영상 ID>` 를 넣는다 → 글 안에도 영상이 붙는다
  4. 커밋하고 push 한다(--no-git 이면 안 한다)

크롬은 탐험가·짱지지·Bloxo 와 **같은 9333 하나**를 쓴다. 따로 띄우지 말 것(포트가 겹쳐 서로 망가진다).
"""
import argparse
import json
import pathlib
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent
SITE = ROOT.parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
PROFILE = pathlib.Path(r"C:\dev\exploration-sleep\.chrome-upload")
PORT = 9333
CHANNEL_ID = "UCv5w6mMwK8_rEQjKFfZLC_g"            # AI 클래스(@aiclass_kr)
STUDIO = f"https://studio.youtube.com/channel/{CHANNEL_ID}"


def log(m):
    print(f"[{datetime.now():%m-%d %H:%M:%S}] {m}", flush=True)


# ── 크롬 ─────────────────────────────────────────────────────────────
def switch_channel(page):
    """9333 크롬은 채널을 여럿 쓰므로, 먼저 AI 클래스로 바꿔 둔다.

    다른 채널(탐험가 등)이 켜져 있으면 스튜디오가 403 '이 페이지를 볼 권한이 없습니다' 를 낸다.
    """
    page.goto("https://www.youtube.com/channel_switcher?next=%2F", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    try:
        page.get_by_text("@aiclass_kr", exact=False).first.click(timeout=8000)
        page.wait_for_timeout(6000)
        log("유튜브: AI 클래스 채널로 바꿈")
    except Exception:
        log("유튜브: 채널 전환 건너뜀(이미 AI 클래스이거나 화면이 다름)")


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
    """탭이 하나도 없으면 원격 조작 연결이 실패한다 → 빈 탭을 하나 연다."""
    base = f"http://127.0.0.1:{PORT}/json"
    pages = [t for t in json.load(urllib.request.urlopen(base, timeout=5)) if t.get("type") == "page"]
    if not pages:
        urllib.request.urlopen(urllib.request.Request(f"{base}/new?about:blank", method="PUT"), timeout=10).read()
        time.sleep(2)


def set_file(page, css, path):
    """50MB 가 넘는 파일은 플레이라이트가 못 넘긴다 → 같은 컴퓨터이므로 크롬에 경로를 직접 준다."""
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


# ── 유튜브 ───────────────────────────────────────────────────────────
def upload(ctx, mp4, s, when=None, dry=False, shot_dir=None):
    page = ctx.new_page()
    page.set_default_timeout(60000)

    def shot(name):
        if shot_dir:
            try:
                page.screenshot(path=str(shot_dir / f"{name}.png"), full_page=False)
            except Exception:
                pass

    try:
        switch_channel(page)
        page.goto(f"{STUDIO}/videos/upload?d=ud", wait_until="domcontentloaded")
        page.wait_for_selector("input[type=file]", state="attached")
        set_file(page, "input[type=file]", mp4)
        log("유튜브: 영상 파일 넣음")

        title = page.locator("#title-textarea #textbox")
        title.wait_for()
        page.wait_for_timeout(2000)
        type_into(page, title, s["yt_title"][:100])
        type_into(page, page.locator("#description-textarea #textbox"), s["description"][:4900] + " ")
        page.wait_for_timeout(1500)
        page.locator("ytcp-video-metadata-editor-basics, #scrollable-content").first.click(position={"x": 5, "y": 5})

        kids = page.locator("tp-yt-paper-radio-button[name=VIDEO_MADE_FOR_KIDS_NOT_MFK]")
        kids.scroll_into_view_if_needed()
        kids.click()
        page.locator("#toggle-button").first.scroll_into_view_if_needed()
        page.locator("#toggle-button").first.click()
        page.wait_for_timeout(1200)
        # 사람 목소리가 합성(TTS)이므로 '변경되거나 합성된 콘텐츠: 예'. 숨기지 않는다.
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
            for _ in range(90):                             # '저장 중'이면 '다음'이 잠긴다(눌러도 안 넘어감)
                if nb.get_attribute("aria-disabled") != "true" and not page.get_by_text("저장 중", exact=False).count():
                    break
                page.wait_for_timeout(1000)
            nb.click()
            page.wait_for_timeout(2500)

        if when and when > datetime.now():
            sec = page.locator("#second-container")
            sec.get_by_text("예약", exact=True).first.click()
            page.wait_for_timeout(1500)
            page.locator("#datepicker-trigger").first.click()
            page.wait_for_timeout(800)
            page.locator("ytcp-date-picker input").first.fill(f"{when.year}. {when.month}. {when.day}.")
            page.keyboard.press("Enter")
            page.wait_for_timeout(800)
            ampm = "오전" if when.hour < 12 else "오후"
            page.locator("#time-of-day-container input").first.fill(f"{ampm} {when.hour % 12 or 12}:{when.minute:02d}")
            page.keyboard.press("Enter")
            page.wait_for_timeout(800)
            got = page.locator("#datepicker-trigger").first.inner_text().strip()
            if got.replace(" ", "") != f"{when.year}.{when.month}.{when.day}.":
                raise RuntimeError(f"예약 날짜가 안 맞음: {got}")
            log(f"유튜브: {when:%m월 %d일 %H:%M} 공개 예약")
        else:
            page.locator("tp-yt-paper-radio-button[name=PUBLIC]").click()
            log("유튜브: 바로 공개")

        if dry:
            shot("dry")
            log("시험 실행이라 저장하지 않음(초안으로 남는다 — 스튜디오에서 지울 것)")
            return None

        done = page.locator("#done-button")
        for _ in range(120):
            if done.get_attribute("aria-disabled") != "true" and not page.get_by_text("저장 중").count():
                break
            page.wait_for_timeout(1000)
        done.click()
        try:
            page.locator("ytcp-uploads-dialog tp-yt-paper-dialog#dialog").wait_for(state="hidden", timeout=90000)
        except Exception:
            pass
        vid = None
        try:
            a = page.locator("a[href*='youtube.com/shorts/'], a[href*='youtu.be/']").first
            a.wait_for(timeout=60000)
            vid = a.get_attribute("href").split("?")[0].rstrip("/").split("/")[-1]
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


# ── 사이트에 붙이기 ──────────────────────────────────────────────────
def add_to_site(s, vid, public_at):
    f = SITE / "content" / "videos.json"
    data = json.loads(f.read_text(encoding="utf-8"))
    if any(v["id"] == vid for v in data["items"]):
        log("videos.json: 이미 들어 있음")
    else:
        data["items"].insert(0, {"id": vid, "title": s["yt_title"],
                                 "date": public_at.strftime("%Y-%m-%d"), "post": s["slug"]})
        f.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        log(f"videos.json: {vid} 넣음")

    post = SITE / "content" / "posts" / f"{s['slug']}.md"
    t = post.read_text(encoding="utf-8")
    if re.search(r"^video:", t, re.M):
        t = re.sub(r"^video:.*$", f"video: {vid}", t, count=1, flags=re.M)
    else:                                                  # 머리말(---  ---) 끝에 한 줄 넣는다
        head, sep, body = t.partition("\n---\n")
        t = f"{head.rstrip()}\nvideo: {vid}{sep}{body}"
    post.write_text(t, encoding="utf-8")
    log(f"{post.name}: video 머리말 넣음")


def git_push(slug, vid):
    def run(*a):
        subprocess.run(["git", *a], cwd=SITE, check=True)
    # 먼저 담고 커밋한 뒤에 pull 한다. 거꾸로 하면 "unstaged changes" 로 rebase 가 거절당한다.
    run("add", "content/videos.json", f"content/posts/{slug}.md", "video")
    msg = SITE / ".git" / "AICLASS_VIDEO_MSG"
    msg.write_text(f"{slug} 쇼츠 올림({vid})\n", encoding="utf-8")
    run("commit", "-F", str(msg))
    msg.unlink()
    run("-c", "rebase.autoStash=true", "pull", "--rebase")
    run("push")
    log("깃허브에 올림")


def parse_when(text):
    """'12-09 19:00' 또는 '2026-12-09 19:00'."""
    for fmt in ("%Y-%m-%d %H:%M", "%m-%d %H:%M"):
        try:
            d = datetime.strptime(text, fmt)
            return d if fmt.startswith("%Y") else d.replace(year=datetime.now().year)
        except ValueError:
            pass
    sys.exit(f"시각을 못 읽음: {text} (보기: --at \"12-09 19:00\")")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--at", help="공개 예약 시각")
    ap.add_argument("--dry", action="store_true")
    ap.add_argument("--no-git", action="store_true")
    a = ap.parse_args()

    s = json.loads((ROOT / "scripts" / f"{a.slug}.json").read_text(encoding="utf-8"))
    mp4 = ROOT / "out" / a.slug / "final.mp4"
    if not mp4.exists():
        sys.exit(f"영상이 없다: {mp4} (먼저 build.py 를 돌린다)")
    when = parse_when(a.at) if a.at else None

    from playwright.sync_api import sync_playwright
    start_chrome()
    ensure_window()
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{PORT}", timeout=60000)
        vid = upload(browser.contexts[0], mp4, s, when, a.dry, shot_dir=mp4.parent)
    if a.dry or not vid:
        return
    add_to_site(s, vid, when or datetime.now())
    if not a.no_git:
        git_push(a.slug, vid)
    print(f"https://youtube.com/shorts/{vid}")


if __name__ == "__main__":
    main()
