# AI 어린이

AI 를 처음 써 보는 **어른**을 위한 한국어 글 사이트. **1차 목표는 구글 애드센스 승인.**

글은 두 갈래다 — **처음 시작하기**(입문 가이드)와 **해보니**(먼저 해 본 사람의 실패담). "해보니" 쪽 글도 입문자가 읽을 수 있게, 첫머리에 상황 설명, 낯선 낱말 풀이, 끝에 "처음 하는 사람이 여기서 챙길 것"을 넣는다.

## 왜 이렇게 만들었나

예전에 운영하던 사이트가 애드센스에서 "가치가 별로 없는 콘텐츠"로 반려된 원인이 틀이 똑같은 자동 생성 페이지였다.
그래서 이 생성기는 **얇은 자동 페이지를 만들 줄 모르게** 짰다.

- 태그 목록·빈 분류·검색 결과·월별 보관함 같은 것이 **아예 없다.**
- 페이지는 `긴 글` + `기본 페이지(소개·문의·개인정보처리방침)` 뿐이다.
- 분류는 글이 `CATEGORY_MIN`(기본 5)편 이상 쌓인 것만 페이지가 생긴다.
- 머리말에 `title`·`description` 이 없으면 **빌드가 실패한다.** 제목·설명 빈 페이지가 나갈 길이 없다.
- 빌드할 때 1,200자 아래 글을 경고로 알려 준다.

## 쓰는 법

```powershell
cd C:\dev\ai-note
npm install
npm run build
npm run serve
```

`npm run serve` 하면 http://127.0.0.1:4321 에서 볼 수 있다.
클로드 코드에서는 브라우저 칸의 `ai-note` 를 띄우면 된다.

## 글 한 편 넣기

`content/posts/` 에 마크다운 파일을 하나 만든다. **파일 이름이 그대로 주소가 된다.**

`content/posts/my-first-post.md` → `https<i></i>://도메인/posts/my-first-post/`

파일 이름은 영어 소문자와 붙임표만 쓴다(한글 파일명은 주소가 지저분해진다).

```markdown
---
title: 글 제목 (검색결과에 그대로 나온다)
description: 한두 문장 요약. 160자를 넘으면 빌드가 멈춘다.
date: 2026-11-28
category: 사이트 운영
---

본문을 마크다운으로 쓴다.
```

머리말에서 쓸 수 있는 것:

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `title` | 필수 | 글 제목 |
| `description` | 필수 | 요약 (160자 이하) |
| `date` | 권장 | `YYYY-MM-DD`. **오늘보다 뒤면 그날까지 안 나온다**(예약 공개) |
| `category` | 선택 | 분류 이름. 같은 분류가 5편 모이면 분류 페이지가 생긴다 |
| `updated` | 선택 | 고친 날짜. 적으면 글 머리에 "고침"으로 보인다 |
| `slug` | 선택 | 주소를 파일 이름과 다르게 하고 싶을 때 |
| `draft` | 선택 | `true` 면 빌드에서 빠진다 |

기본 페이지(소개·문의·개인정보처리방침)는 `content/pages/` 에 있고 같은 꼴이다.

## 이름·도메인 바꾸기

`site.config.mjs` 의 두 줄만 고치면 제목·canonical·사이트맵·RSS 가 전부 따라 바뀐다.

```js
export const SITE_NAME = 'AI 어린이';
export const SITE_URL  = 'https://example.com';   // 끝에 / 없이
```

## 애드센스

**아직 신청하지 않았다.** 승인 전에는 광고 코드를 넣지 않는다.

- 승인 뒤 `site.config.mjs` 의 `ADSENSE_CLIENT` 에 게시자 ID 를 넣으면 모든 페이지에 스크립트가 들어간다.
- `public/ads.txt` 에 주석으로 자리를 잡아 뒀다. 승인 뒤 실제 ID 한 줄로 바꾼다.
- 광고 **자리**(배너를 끼울 칸)는 아직 넣지 않았다. 승인 뒤에 넣는다.

## 아직 안 한 것

- 공개 배포 · 도메인 구매 · 애드센스 신청 · 결제 · 약관 동의 — **전부 사용자가 결정한 뒤에 한다.**
- 문의 페이지의 메일 주소 (도메인이 정해져야 적는다)
- 애드센스 신청 (github.io 주소로는 신청할 수 없다. 도메인을 산 뒤에 한다)

## 만들어지는 것

```
dist/
  index.html              첫 화면 (최근 글 10편)
  posts/index.html        글 목록
  posts/<주소>/index.html  글 한 편
  category/<분류>/         글 5편 넘은 분류만
  about/ contact/ privacy/
  404.html
  sitemap.xml  robots.txt  rss.xml  ads.txt  style.css
```

글마다 `title`·`description`·`canonical`·Open Graph·구조화 데이터(Article)가 들어간다.
사이트맵에는 **실제로 있는 글과 기본 페이지만** 들어간다.

## 배포 (깃허브 페이지)

`main` 에 push 하면 깃허브 액션(`.github/workflows/deploy.yml`)이 빌드해서 올린다.
**글 한 편 넣는 절차**: `content/posts/` 에 `.md` 파일 하나 추가 → commit → push. 끝.

주소는 `site.config.mjs` 의 두 줄이 정한다.

```js
export const SITE_URL = 'https://계정.github.io';
export const BASE     = '/저장소이름';   // 맨 위에 올라가면 ''
```

도메인을 사면 `SITE_URL` 을 그 도메인으로, `BASE` 를 `''` 로 바꾸고, `NOINDEX` 를 `false` 로 바꾼다.

## 검색 색인

**도메인을 사기 전까지는 검색에 넣지 않는다** (`NOINDEX = true`).
github.io 주소로 색인이 쌓이면 도메인으로 옮길 때 주소가 전부 바뀐다. 넘겨 주기는 하지만 깨끗하지 않고,
무엇보다 광고 심사는 어차피 도메인이 있어야 한다. 지금은 모든 페이지에 `noindex` 가 들어가고
`robots.txt` 도 전부 막는다. 도메인을 걸면 `NOINDEX` 를 `false` 로 바꾸고 사이트맵을 서치 콘솔에 제출한다.
