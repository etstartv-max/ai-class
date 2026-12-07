# AI 클래스 강의 (가로 영상)

쇼츠(`video/build.py`)와 **같은 재료로** 만드는 10분 안팎의 가로 강의다.
목소리는 edge-tts, 화면은 PIL, 배경음악은 numpy. **돈이 드는 것도, 남의 것도 한 조각 없다.**

```powershell
cd C:\dev\ai-note
python -X utf8 video\lecture.py beginner-01          # video\out\lecture-beginner-01\final.mp4
python -X utf8 video\lecture.py beginner-01 --again  # 처음부터 다시
```

만들어지는 것은 `final.mp4`(1920x1080), `preview.png`, 그리고 **`chapters.txt`** 다.
차례는 유튜브 설명란에 그대로 붙이면 영상에 구간이 생긴다. 긴 영상은 이게 있어야 사람이 안 떠난다.

## 대본 (`video/lectures/<번호>.json`)

쇼츠 대본과 거의 같고, 화면 종류만 다르다.

| kind | 화면 | 쓰는 자리 |
| --- | --- | --- |
| `cover` | 칠판 | **첫 장면.** `screen_title` 이 크게, `text` 가 그 아래. |
| `agenda` | 공책 | 오늘 배울 것. `items` 2~7개. |
| `point` | 공책 | 이야기 한 덩이. 번호가 자동으로 붙는다 — 설명하듯 이어갈 때는 `"number": false`. |
| `quote` | 노란 쪽지 | **그대로 따라 칠 말.** `head` 로 쪽지 위 한마디를 바꾼다. |
| `note` | 주황 띠 | 조심할 것·곁들이는 말. |
| `recap` | 공책 | 오늘 정리. `items` 2~7개. |
| `end` | 칠판 | **마지막 장면.** 맺음과 주소. |

- `text` 는 **160자**(quote 는 220자)를 넘으면 빌드가 멈춘다. `\n` 으로 끊어 적으면 그대로 그린다.
- `items` 는 한 줄 **60자** 안쪽.
- `say` 는 **들어서 자연스러운 말**로 쓴다. "AI" 는 **"에이아이"**, 숫자도 "이십 분"처럼 소리 나는 대로 적어야 제대로 읽는다.
- `chapter`: `"이름"` 을 적으면 그 자리가 차례에 들어간다. `false` 면 빠진다. cover·agenda·recap·end 는 적지 않아도 들어간다.
- 장면 15~150개. 한 편 **8~15분**이 좋다.
- **글에 없는 말을 지어내지 않는다.** 강의는 사이트 글을 풀어 말한 것이어야 한다. `posts` 에 바탕이 된 글 주소를 적어 둔다.

## 반 짜임

사이트에 이미 올라간 글을 풀어서 만든다. 글이 없는 주제는 글부터 쓴다.

### 초급반 — AI 를 처음 켜 보는 사람 (8강)

| 강 | 제목 | 바탕 글 | 길이 |
| --- | --- | --- | --- |
| 1 | AI 에게 말 거는 법 — 질문에 붙일 세 가지 | ask-with-three-things | 5:48 |
| 2 | 다시 묻는 법 — 다시 시키는 말 다섯 가지 | ask-again-five-phrases | 4:57 |
| 3 | 붙여 넣기 전에 지울 것 | no-personal-info | 6:01 |
| 4 | AI 말을 어디까지 믿을까 | check-ai-output | 4:48 |
| 5 | 긴 글을 세 줄로 | summarize-long-things | 4:03 |
| 6 | 표로 정리시키기 | organize-into-table | 3:49 |
| 7 | 보내기 전에 한 번 보여 주기 | polish-before-sending | 3:45 |
| 8 | 단톡방에서 날짜 정하기 (+ 전체 되짚기) | find-a-date-everyone-can | 4:40 |

처음 짤 때 7강을 '공짜로 쓸 수 있는 범위'(free-tier-limits), 8강을 '일상에서 써먹기'로 잡았다가
바꿨다. free-tier-limits 는 **에이전트를 돌리는 사람**을 위한 오답 노트라 초급반이 읽을 글이 아니다.
not-in-search 도 같은 까닭으로 뺐다(사이트 주인용). 바탕 글이 없는 주제는 강의로 만들지 않는다 —
**글에 없는 말을 지어내지 않는다**가 이 틀의 규칙이다.

8강은 마지막 시간이라 1~8강을 recap 두 장으로 되짚는다. 한 줄로 줄이면
"AI 는 내 사정을 모른다. 알려 주면 답이 달라지고, 확인은 내가 한다."

### 중급반 — 혼자 쓰는 것을 넘어 일에 쓰는 사람 (8강, 글부터 더 필요)

자기소개서 다듬기, 외국어 메시지, 공문 쉬운 말로 바꾸기, 보내기 전에 다듬기, 전화 전에 준비하기,
외울 것 퀴즈로 만들기, 검색에 안 걸리는 것 다루기, 여러 번 주고받으며 다듬기.
(바탕 글: self-introduction-draft, foreign-language-messages, plain-language-notices,
polish-before-sending, prepare-before-calling, make-quiz-to-memorize, not-in-search)

### 고급반 — AI 에게 일을 맡기는 사람 (8강, 글부터 더 필요)

에이전트가 무엇인가, 윈도우에서 첫 에이전트 켜기, 열쇠 두 개 나눠 쓰기,
중간 단계가 빠지는 문제, 일을 했는지 판정하기, 실패를 어떻게 알 것인가.
(바탕 글: what-is-an-ai-agent, windows-first-agent-setup, two-api-keys,
pipeline-middle-step-missing, agent-verdict-five-mistakes, sitemap-not-reread)

## 올리기 — 미공개로

```
python video/lecture_upload.py beginner-01     # 한 편
python video/lecture_upload.py --all           # 초급반 전부
python video/lecture_upload.py beginner-01 --dry
```

**미공개(unlisted)**로 올린다. 검색·추천·채널 목록에 안 나오고, **링크를 아는 사람만** 본다.
강의를 산 사람에게 링크로 주는 방식이다. 로그인이 필요 없어서 받은 사람이 바로 본다.
다만 **링크를 받은 사람이 남에게 넘기면 그 사람도 본다** — 자물쇠가 아니라 '문 번호'다.
올린 주소는 `lectures/LINKS.md` 에 쌓인다.

쇼츠와 다른 점:
- `tp-yt-paper-radio-button[name=PUBLIC]` 대신 `[name=UNLISTED]`. 고른 뒤 `aria-checked` 를
  확인하고, 안 골라졌으면 **저장하지 않고 멈춘다**(공개로 올라가면 되돌릴 수 없다).
- `chapters.txt` 를 설명란에 붙인다 → 유튜브가 영상 아래에 장 단추를 만들어 준다.
- 사이트 `content/videos.json` 에는 **넣지 않는다.** 파는 것이고, 미공개 영상을 첫 화면에
  걸어 둘 뜻이 없다.

## 함정

- **올리는 것은 사람이 정한다.** `lecture.py` 는 만들기만 한다. 유튜브에 올리는 일은 따로 확인을 받는다.
- 9333 크롬은 하나뿐이다 — 탐험가·짱지지·Bloxo 와 같이 쓴다.
- 목소리가 합성이라 유튜브의 '변경되거나 합성된 콘텐츠'에 **예**로 표시한다.
- `video/out/` 은 깃에 올리지 않는다.
