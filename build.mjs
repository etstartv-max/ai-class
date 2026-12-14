// content/ 의 마크다운을 dist/ 의 HTML 로 만든다.  node build.mjs
//
// 규칙 하나만 지키면 된다: **글이 없는 페이지는 만들지 않는다.**
// 태그 목록·빈 분류·검색 결과 같은 얇은 자동 페이지가 애드센스 '가치 없는 콘텐츠' 반려의 주범이라,
// 이 생성기는 그런 것을 아예 만들 줄 모른다. 분류도 글이 CATEGORY_MIN 편 이상 쌓인 것만 페이지가 된다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';
import { SITE_NAME, SITE_URL, BASE, NOINDEX, SITE_DESC, SITE_TAGLINE, AUTHOR, LOCALE, CATEGORY_MIN, ADSENSE_CLIENT } from './site.config.mjs';

// 사이트가 하위 경로에 올라갈 수 있다(깃허브 페이지의 프로젝트 저장소 등).
// abs(): 바깥에 알려 주는 전체 주소.  페이지 안의 href 는 아래 shell() 에서 한꺼번에 BASE 를 붙인다.
const abs = (p) => SITE_URL + BASE + p;

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, 'dist');
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (rel, body) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, body, 'utf8');
};

// ── 글 읽기 ──────────────────────────────────────────────────────────────
function readDir(dir) {
  const d = path.join(ROOT, 'content', dir);
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter((f) => f.endsWith('.md')).map((f) => {
    const { data, content } = matter(fs.readFileSync(path.join(d, f), 'utf8'));
    const slug = data.slug || f.replace(/\.md$/, '');
    // YAML 은 2026-11-28 을 Date 로 바꿔 버린다 → 다시 'YYYY-MM-DD' 글자로 돌린다
    const day = (v) => (v instanceof Date ? new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : v ? String(v) : undefined);
    return { ...data, date: day(data.date), updated: day(data.updated), slug, body: content, file: f };
  });
}

function slugify(s) {
  return String(s).trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '');
}

// 분류마다 화면에 쓰는 말과 꼴. 글 머리말의 category 는 여기 적힌 이름 그대로 쓴다.
//   steps: true → 차례로 듣는 수업. 1교시, 2교시로 번호를 붙여 위에서부터 읽게 보여 준다.
//                 교시 번호는 머리말의 order 다 (order: 1 이 1교시).
//   heading     → 첫 화면과 분류 페이지의 큰 제목
//   slug        → 분류 페이지 주소 (/category/<slug>/). 주소에 한글을 넣지 않으려고 따로 적는다.
//   tone        → 색 묶음 (style.css 의 [data-tone] 과 thumbSvg 의 색)
const CAT_INFO = {
  '수업': { steps: true, tone: 'green', slug: 'lessons', heading: '수업 시간표', blurb: 'AI가 처음이어도 됩니다. 한 교시에 하나씩, 1교시부터 따라 하면 됩니다.' },
  '오답 노트': { steps: false, tone: 'warm', slug: 'mistakes', heading: '오답 노트', blurb: '먼저 해 보다 틀린 이야기입니다. 같은 데서 틀리지 않게 적어 둡니다.' },
  // AI 에게 일을 통째로 맡기는 이야기(에이전트). 처음 쓰는 사람의 글이 아니라서 수업과 따로 둔다.
  '한 걸음 더': { steps: false, tone: 'plain', slug: 'next', heading: '한 걸음 더', blurb: 'AI에게 일을 통째로 맡겨 보고 싶어졌을 때 읽는 글입니다.' },
};
// 이름을 바꾸기 전(AI 어린이 때)의 분류 이름. 머리말을 아직 안 고친 글도 새 분류로 들어간다.
// '처음 시작하기' 는 에이전트를 돌리는 사람용 글이었으므로 '한 걸음 더' 로 받는다.
const CAT_OLD = { '처음 시작하기': '한 걸음 더', '해보니': '오답 노트' };

// 오늘 날짜는 한국 시각으로 센다. UTC 로 세면 한국 자정~오전 9시에 '오늘' 글이 내일 글로 취급돼 빠진다.
const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const posts = readDir('posts')
  .map((p) => ({ ...p, category: CAT_OLD[p.category] || p.category }))
  .filter((p) => p.draft !== true)
  .filter((p) => !p.date || String(p.date) <= today)   // 날짜가 앞선 글은 그날까지 안 나온다
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));
const pages = readDir('pages');

// 빠뜨린 머리말은 빌드를 세운다 — 제목·설명 없는 페이지는 검색에서 손해만 본다
for (const p of [...posts, ...pages]) {
  for (const k of ['title', 'description']) {
    if (!p[k]) throw new Error(`${p.file}: 머리말에 ${k} 가 없습니다.`);
  }
  if (String(p.description).length > 160) {
    throw new Error(`${p.file}: description 이 160자를 넘습니다(검색결과에서 잘립니다).`);
  }
}
const dup = posts.map((p) => p.slug).filter((s, i, a) => a.indexOf(s) !== i);
if (dup.length) throw new Error(`주소가 겹칩니다: ${dup.join(', ')}`);

// 분류: 글이 CATEGORY_MIN 편 이상인 것만 페이지를 만든다
const byCat = new Map();
for (const p of posts) if (p.category) byCat.set(p.category, [...(byCat.get(p.category) || []), p]);
const cats = [...byCat.entries()]
  .filter(([, list]) => list.length >= CATEGORY_MIN)
  .map(([name, list]) => ({ name, list, slug: CAT_INFO[name]?.slug || slugify(name) }));

const info = (name) => CAT_INFO[name] || { steps: false, tone: 'warm', blurb: '' };
const heading = (name) => info(name).heading || name;
const catPage = (name) => cats.find((c) => c.name === name);          // 분류 페이지가 있을 때만 값이 있다
const catHref = (name) => (catPage(name) ? `/category/${catPage(name).slug}/` : null);

// 수업은 듣는 순서를 정한다. 머리말에 order: 1 처럼 적으면 그 교시,
// 안 적으면 먼저 쓴 글이 앞이다(같은 날이면 파일 이름 순).
const inOrder = (list) => [...list].sort((a, b) =>
  (Number(a.order) || 999) - (Number(b.order) || 999)
  || String(a.date).localeCompare(String(b.date))
  || a.slug.localeCompare(b.slug));
const listOf = (name) => {
  const list = byCat.get(name) || [];
  return info(name).steps ? inOrder(list) : list;
};
// 글의 이웃: 수업은 앞·뒤 교시, 그 밖은 같은 분류의 앞·뒤 글(없으면 전체에서)
function around(p) {
  const list = p.category ? listOf(p.category) : posts;
  const i = list.indexOf(p);
  const steps = info(p.category).steps;
  // 날짜순 목록은 최근 글이 앞이라, '다음 글'은 더 최근 글(앞 칸)이다
  return steps
    ? { prev: list[i - 1], next: list[i + 1], no: i + 1, total: list.length, steps }
    : { prev: list[i + 1], next: list[i - 1], steps };
}

// 유튜브에 올린 영상 목록(content/videos.json). 없으면 영상 구역을 만들지 않는다.
//   { "channel": "https://www.youtube.com/@…", "items": [ { "id": "영상 ID", "title": "제목", "date": "2026-11-29", "post": "글 주소(있으면)" } ] }
const VIDEO_FILE = path.join(ROOT, 'content', 'videos.json');
const VIDEOS = fs.existsSync(VIDEO_FILE) ? JSON.parse(fs.readFileSync(VIDEO_FILE, 'utf8')) : null;
const videoFrame = (id, title) => `<div class="vframe"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="${esc(title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
// 첫 화면의 영상 구역: 최근 것 네 개까지. 짝이 되는 글이 있으면 제목이 그 글로 간다.
function videoSection() {
  if (!VIDEOS || !VIDEOS.items || !VIDEOS.items.length) return '';
  const items = [...VIDEOS.items].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 4);
  return `<section class="wrap sec" id="videos">
  <div class="sec-head"><h2>영상으로 보기</h2><p>짧은 영상으로 먼저 보고, 자세한 것은 글로 읽으세요.</p>${VIDEOS.channel ? `<a class="more" href="${esc(VIDEOS.channel)}" rel="noopener">유튜브에서 더 보기 <span aria-hidden="true">→</span></a>` : ''}</div>
  <ul class="videos">${items.map((v) => {
    const post = posts.find((p) => p.slug === v.post);
    return `<li>${videoFrame(v.id, v.title)}${post
      ? `<a class="vtitle" href="/posts/${esc(post.slug)}/">${esc(v.title)}<span>글로 읽기 →</span></a>`
      : `<p class="vtitle">${esc(v.title)}</p>`}</li>`;
  }).join('')}</ul>
</section>`;
}

// ── 틀 ───────────────────────────────────────────────────────────────────
// 칠판 그림. 머리·바닥·소개 띠·404 에 같이 쓴다. 색은 style.css 의 변수.
const BOARD = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect x="3" y="4.5" width="26" height="19.5" rx="3.6" fill="var(--board)"/><path d="M11.4 19.4 16 9.2l4.6 10.2M13.2 16h5.6" fill="none" stroke="var(--chalk)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.6 27h26.8" fill="none" stroke="var(--warm)" stroke-width="3" stroke-linecap="round"/><rect x="20.4" y="23.6" width="5.6" height="2.4" rx="1.1" fill="var(--chalk-y)"/></svg>`;

const nav = (here) => {
  const items = [
    ...Object.keys(CAT_INFO).filter((n) => byCat.has(n)).map((n) => [catHref(n) || `/#${info(n).slug}`, n]),
    ['/posts/', '전체 글'],
    ['/about/', '소개'],
  ];
  return items.map(([href, label]) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
};

function shell({ url, title, description, body, jsonld, image, kind = 'website', noAds = false }) {
  const canonical = abs(url);
  const full = url === '/' ? SITE_NAME : `${title} - ${SITE_NAME}`;
  // 404 같은 오류 화면에는 광고 코드를 넣지 않는다. 애드센스가 읽을거리 없는 화면의
  //   광고를 정책 위반으로 본다. 넣을 자리가 아니라 아예 코드를 뺀다.
  const ads = ADSENSE_CLIENT && !noAds
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADSENSE_CLIENT)}" crossorigin="anonymous"></script>`
    : '';
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${NOINDEX ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${kind}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:locale" content="${LOCALE}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
${image ? `<meta property="og:image" content="${esc(SITE_URL + BASE + image)}">\n` : ''}<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta name="theme-color" content="#FAF8F2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121613" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)}" href="/rss.xml">
<!-- 글꼴: 프리텐다드(무료, OFL). 못 불러와도 기기 글꼴로 그대로 읽힌다. -->
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
<!-- 애드센스 스크립트 자리. 승인 전에는 비워 둔다 (site.config.mjs 의 ADSENSE_CLIENT) -->
${ads}
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
<header class="top">
  <div class="wrap top-in">
    <a class="brand" href="/">${BOARD}<span>${esc(SITE_NAME)}</span></a>
    <nav class="nav" aria-label="주 메뉴">${nav(url)}</nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <a class="brand" href="/">${BOARD}<span>${esc(SITE_NAME)}</span></a>
    <nav aria-label="바닥 메뉴"><a href="/about/">소개</a><a href="/contact/">문의</a><a href="/privacy/">개인정보처리방침</a><a href="/rss.xml">RSS</a></nav>
    <small>&copy; ${new Date().getFullYear()} ${esc(SITE_NAME)} · 같이 배우는 중입니다.</small>
  </div>
</footer>
</body>
</html>
`
    // 페이지 안의 모든 내부 주소에 BASE 를 붙인다. 글 본문에 쓴 /posts/... 링크까지 한 번에 걸린다.
    // https:// 로 시작하는 바깥 주소와 #id 는 / 로 시작하지 않으니 건드리지 않는다.
    .replace(/\b(href|src)="\//g, `$1="${BASE}/`);
}

const dateKo = (d) => (d ? String(d).replace(/-/g, '. ') + '.' : '');

// 읽는 데 걸리는 시간. 한국어는 분당 500자쯤 읽는다고 보고 센다.
const readMin = (p) => Math.max(1, Math.round(p.body.replace(/\s/g, '').length / 500));

// 글마다 그림 한 장을 만든다.
// 사진을 구할 데가 없으니 주소에서 뽑은 숫자로 모양을 골라 그린다.
// 색은 분류마다 한 묶음만 써서 목록이 한 사이트처럼 보이게 한다.
// 같은 글은 늘 같은 그림이 나오고, 목록에서도 og:image 로도 쓴다.
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
const TONE = {
  green: { bg: '#E2F1E6', soft: '#C9E7D2', a: '#55C07D', b: '#17784A', pop: '#FFE27A', paper: '#FFFFFF', wood: '#D9713F' },
  warm: { bg: '#FBEBDD', soft: '#F6D6BF', a: '#F0A070', b: '#B4532A', pop: '#FFE27A', paper: '#FFFFFF', wood: '#B4532A' },
  plain: { bg: '#E8EEF4', soft: '#D3DEEA', a: '#8FA9C6', b: '#3D5878', pop: '#FFE27A', paper: '#FFFFFF', wood: '#3D5878' },
};
function thumbSvg(p) {
  const h = hash(p.slug);
  const t = TONE[info(p.category).tone] || TONE.warm;
  const n = around(p);
  const cx = 420 + (h % 60);            // 그림은 오른쪽, 왼쪽 아래는 번호나 줄 자리
  const cy = 190 + ((h >> 5) % 30);
  const tilt = -8 + ((h >> 9) % 16);
  const mix = (h ^ (h >>> 7) ^ (h >>> 15)) >>> 0;

  const motifs = [
    // 0 수업은 칠판, 그 밖은 틀린 줄을 고쳐 적은 공책
    () => (info(p.category).steps
      ? `<rect x="${cx - 158}" y="${cy - 116}" width="316" height="212" rx="22" fill="${t.b}"/>
<path d="M${cx - 112} ${cy - 62}h128" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>
<path d="M${cx - 112} ${cy - 14}h${150 + (h % 50)}" fill="none" stroke="${t.a}" stroke-width="15" stroke-linecap="round"/>
<path d="M${cx - 112} ${cy + 34}h${84 + ((h >> 3) % 40)}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" opacity=".8"/>
<rect x="${cx - 176}" y="${cy + 96}" width="352" height="22" rx="11" fill="${t.wood}"/>
<rect x="${cx + 72}" y="${cy + 80}" width="48" height="16" rx="7" fill="${t.pop}"/>
<rect x="${cx + 12}" y="${cy + 80}" width="40" height="16" rx="7" fill="#fff"/>`
      : `<rect x="${cx - 124}" y="${cy - 132}" width="236" height="264" rx="24" fill="${t.paper}"/>
${[0, 1, 2, 3, 4].map((i) => `<circle cx="${cx - 98}" cy="${cy - 92 + i * 46}" r="8" fill="${t.soft}"/>`).join('')}
<rect x="${cx - 64}" y="${cy - 100}" width="120" height="15" rx="7.5" fill="${t.soft}"/>
<path d="M${cx - 62} ${cy - 50}l28 28m0-28l-28 28" fill="none" stroke="${t.b}" stroke-width="11" stroke-linecap="round"/>
<rect x="${cx - 14}" y="${cy - 44}" width="104" height="15" rx="7.5" fill="${t.soft}"/>
<path d="M${cx - 22} ${cy - 36}h120" fill="none" stroke="${t.b}" stroke-width="5" stroke-linecap="round"/>
<circle cx="${cx - 48}" cy="${cy + 40}" r="25" fill="${t.pop}"/>
<path d="M${cx - 60} ${cy + 40}l9 9 16-18" fill="none" stroke="${t.b}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="${cx - 10}" y="${cy + 32}" width="96" height="15" rx="7.5" fill="${t.a}"/>
<rect x="${cx - 64}" y="${cy + 86}" width="140" height="15" rx="7.5" fill="${t.soft}"/>`),
    // 1 하나씩 확인하는 목록
    () => [0, 1, 2].map((i) => {
      const y = cy - 74 + i * 74;
      const w = 110 + ((h >> (i * 4 + 2)) % 70);
      const done = i < 2;
      return `<circle cx="${cx - 104}" cy="${y}" r="24" fill="${done ? t.b : t.paper}" ${done ? '' : `stroke="${t.b}" stroke-width="6"`}/>
${done ? `<path d="M${cx - 115} ${y}l8 8 15-17" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
<rect x="${cx - 62}" y="${y - 15}" width="${w}" height="30" rx="15" fill="${done ? t.a : t.soft}"/>`;
    }).join(''),
    // 2 말풍선 두 개
    () => `<path d="M${cx - 150} ${cy - 96}h190a30 30 0 0 1 30 30v72a30 30 0 0 1-30 30h-110l-44 38v-38h-36a30 30 0 0 1-30-30v-72a30 30 0 0 1 30-30Z" fill="${t.paper}"/>
<circle cx="${cx - 100}" cy="${cy - 30}" r="12" fill="${t.a}"/><circle cx="${cx - 55}" cy="${cy - 30}" r="12" fill="${t.a}"/><circle cx="${cx - 10}" cy="${cy - 30}" r="12" fill="${t.a}"/>
<path d="M${cx + 20} ${cy + 46}h112a26 26 0 0 1 26 26v38a26 26 0 0 1-26 26h-10v30l-34-30h-68a26 26 0 0 1-26-26v-38a26 26 0 0 1 26-26Z" fill="${t.b}"/>
<rect x="${cx + 22}" y="${cy + 82}" width="96" height="14" rx="7" fill="#fff" opacity=".85"/>`,
    // 3 과녁처럼 좁혀 가는 고리
    () => `<circle cx="${cx}" cy="${cy}" r="132" fill="none" stroke="${t.soft}" stroke-width="26"/>
<circle cx="${cx}" cy="${cy}" r="86" fill="none" stroke="${t.a}" stroke-width="26"/>
<circle cx="${cx}" cy="${cy}" r="40" fill="${t.b}"/>
<circle cx="${cx + 96}" cy="${cy - 96}" r="22" fill="${t.pop}"/>`,
    // 4 올라가는 막대
    () => [0, 1, 2, 3].map((i) => {
      const bh = 70 + i * 44 + ((h >> (i * 3 + 1)) % 26);
      return `<rect x="${cx - 126 + i * 66}" y="${cy + 110 - bh}" width="46" height="${bh}" rx="14" fill="${[t.soft, t.a, t.a, t.b][i]}"/>`;
    }).join('') + `<path d="M${cx - 130} ${cy + 128}h270" stroke="${t.b}" stroke-width="8" stroke-linecap="round"/>`,
    // 5 종이 한 장과 돋보기
    () => `<rect x="${cx - 130}" y="${cy - 124}" width="190" height="240" rx="22" fill="${t.paper}"/>
<rect x="${cx - 104}" y="${cy - 92}" width="96" height="16" rx="8" fill="${t.b}"/>
<rect x="${cx - 104}" y="${cy - 54}" width="138" height="12" rx="6" fill="${t.soft}"/>
<rect x="${cx - 104}" y="${cy - 26}" width="118" height="12" rx="6" fill="${t.soft}"/>
<rect x="${cx - 104}" y="${cy + 2}" width="138" height="12" rx="6" fill="${t.soft}"/>
<rect x="${cx - 104}" y="${cy + 30}" width="80" height="12" rx="6" fill="${t.soft}"/>
<circle cx="${cx + 66}" cy="${cy + 52}" r="50" fill="${t.pop}" stroke="${t.b}" stroke-width="13"/>
<path d="M${cx + 104} ${cy + 90}l40 40" stroke="${t.b}" stroke-width="17" stroke-linecap="round"/>`,
  ];
  // 같은 분류에서 바로 옆 글과 그림이 겹치지 않게, 겹치면 다음 모양으로 넘긴다
  const pick = (q) => ((hash(q.slug) ^ (hash(q.slug) >>> 7) ^ (hash(q.slug) >>> 15)) >>> 0) % motifs.length;
  const sibs = p.category ? listOf(p.category) : posts;
  let kind = mix % motifs.length;
  const used = new Map();
  for (const q of [...sibs].sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.slug.localeCompare(b.slug))) {
    let k = pick(q);
    const recent = [...used.values()].slice(-(motifs.length - 1));
    while (recent.includes(k)) k = (k + 1) % motifs.length;
    used.set(q.slug, k);
  }
  kind = used.get(p.slug) ?? kind;
  const motif = motifs[kind]();

  const dots = Array.from({ length: 12 }, (_, i) => `<circle cx="${52 + (i % 4) * 22}" cy="${52 + Math.floor(i / 4) * 22}" r="4" fill="${t.b}" opacity=".28"/>`).join('');
  const corner = n.steps
    ? `<text x="46" y="352" font-family="Pretendard,'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif" font-size="150" font-weight="800" letter-spacing="-6" fill="${t.b}">${n.no}<tspan font-size="46" letter-spacing="-1" dx="10">교시</tspan></text>`
    : [0, 1, 2].map((i) => `<rect x="48" y="${286 + i * 26}" width="${[150, 110, 64][(i + h) % 3]}" height="12" rx="6" fill="${t.b}" opacity="${0.75 - i * 0.2}"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400" role="img" aria-label="${esc(p.title)}">
<rect width="640" height="400" fill="${t.bg}"/>
<circle cx="${cx + 30}" cy="${cy + 10}" r="190" fill="${t.soft}" opacity=".55"/>
${dots}
<g transform="rotate(${tilt} ${cx} ${cy})">${motif}</g>
<circle cx="${250 + (h % 40)}" cy="${70 + ((h >> 4) % 30)}" r="13" fill="${t.pop}"/>
${corner}
</svg>`;
}

const chip = (name, link = true) => {
  if (!name) return '';
  const href = link ? catHref(name) : null;
  const tone = info(name).tone;
  return href
    ? `<a class="chip" data-tone="${tone}" href="${href}">${esc(name)}</a>`
    : `<span class="chip" data-tone="${tone}">${esc(name)}</span>`;
};
const metaLine = (p) => `<span class="when"><time datetime="${esc(p.date)}">${dateKo(p.date)}</time><i class="dot"></i><span>읽는 데 ${readMin(p)}분</span></span>`;

// 그림이 위에 붙는 카드 (오답 노트, 전체 글)
const card = (p) => `<li>
  <a class="card" href="/posts/${esc(p.slug)}/">
    <img class="card-thumb" src="/thumb/${esc(p.slug)}.svg" alt="" width="640" height="400" loading="lazy">
    <div class="card-text">
      <p class="meta">${chip(p.category, false)}${metaLine(p)}</p>
      <h3>${esc(p.title)}</h3>
      <p class="desc">${esc(p.description)}</p>
    </div>
  </a>
</li>`;

// 교시 번호가 붙는 줄 (수업)
const step = (p, i) => `<li>
  <a class="step" href="/posts/${esc(p.slug)}/">
    <span class="num" aria-hidden="true"><b>${i + 1}</b><small>교시</small></span>
    <div class="step-body">
      <h3><span class="sr">${i + 1}교시. </span>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <span class="go">읽는 데 ${readMin(p)}분 <span class="ar" aria-hidden="true">→</span></span>
    </div>
  </a>
</li>`;

const listing = (name, list) => (info(name).steps
  ? `<ol class="steps">${list.map(step).join('')}</ol>`
  : `<ul class="cards">${list.map(card).join('')}</ul>`);

// 첫 화면에 놓는 분류 한 구역
const HOME_MAX = { steps: 8, cards: 6 };
function homeSection(name) {
  const all = listOf(name);
  if (!all.length) return '';
  const i = info(name);
  const max = i.steps ? HOME_MAX.steps : HOME_MAX.cards;
  const href = catHref(name);
  const more = all.length > max || href
    ? `<a class="more" href="${href || '/posts/'}">${all.length}${i.steps ? '교시' : '편'} 전체 보기 <span aria-hidden="true">→</span></a>` : '';
  return `<section class="wrap sec" id="${i.slug}" data-tone="${i.tone}">
  <div class="sec-head"><h2>${esc(heading(name))}</h2><p>${esc(i.blurb)}</p>${more}</div>
  ${listing(name, all.slice(0, max))}
</section>`;
}

// 첫 화면 그림: 교실 칠판과 공책. 칠판에는 물음표가 느낌표로 바뀌는 한 줄.
const HERO_ART = `<svg viewBox="0 0 360 318" role="img" aria-label="칠판과 공책">
<circle cx="182" cy="150" r="142" fill="var(--green-soft)"/>
<rect x="22" y="34" width="316" height="204" rx="20" fill="var(--warm)"/>
<rect x="34" y="46" width="292" height="180" rx="11" fill="var(--board)"/>
<text x="54" y="80" font-size="19" font-weight="800" fill="var(--chalk)" opacity=".85">1교시</text>
<path d="M54 90h46" fill="none" stroke="var(--chalk)" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>
<text x="112" y="174" text-anchor="middle" font-size="86" font-weight="800" fill="var(--chalk)">?</text>
<path d="M150 146h50m-17-15 17 15-17 15" fill="none" stroke="var(--chalk)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>
<text x="246" y="174" text-anchor="middle" font-size="86" font-weight="800" fill="var(--chalk-y)">!</text>
<path d="M214 196c12-8 22 6 34-1s20-8 30-2" fill="none" stroke="var(--chalk-y)" stroke-width="4" stroke-linecap="round" opacity=".85"/>
<rect x="12" y="232" width="336" height="16" rx="8" fill="var(--warm-deep)"/>
<rect x="52" y="221" width="30" height="11" rx="4" fill="var(--chalk)"/>
<rect x="90" y="221" width="20" height="11" rx="4" fill="var(--chalk-y)"/>
<g transform="rotate(-7 262 268)">
<rect x="204" y="226" width="118" height="88" rx="11" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
<path d="M222 250h60M222 268h82M222 286h44" fill="none" stroke="var(--line)" stroke-width="5" stroke-linecap="round"/>
<path d="M280 281l8 8 15-18" fill="none" stroke="var(--warm)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<path d="M300 22l5 13 13 5-13 5-5 13-5-13-13-5 13-5Z" fill="var(--marker)"/>
<path d="M30 268l3.5 9 9 3.5-9 3.5-3.5 9-3.5-9-9-3.5 9-3.5Z" fill="var(--leaf)"/>
</svg>`;

// 글 끝 정리 단락의 제목. 뒤의 것은 이름을 바꾸기 전에 쓰던 제목이다.
const LEARNED = ['오늘 배운 것', '처음 하는 사람이 여기서 챙길 것'];

// 글 본문 다듬기: 중간 제목에 번호표를 붙여 차례를 만들고, 표는 옆으로 밀 수 있게 감싼다.
function prose(md) {
  const toc = [];
  let html = marked.parse(md)
    .replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => {
      toc.push(inner.replace(/<[^>]+>/g, ''));
      return `<h2 id="s${toc.length}">${inner}</h2>`;
    })
    .replace(/<table>/g, '<div class="tbl"><table>')
    .replace(/<\/table>/g, '</table></div>')
    // 글 끝의 '오늘 배운 것' 은 다음 중간 제목(없으면 글 끝)까지 묶어 상자로 보여 준다
    .replace(new RegExp(`<h2 id="(s\\d+)">(${LEARNED.join('|')})</h2>([\\s\\S]*?)(?=<h2 |$)`),
      (_, id, t, rest) => `<section class="learned"><h2 id="${id}">${t}</h2>${rest}</section>`);
  // 중간 제목이 이미 '1. …' 처럼 번호로 시작하면 차례에 번호를 또 붙이지 않는다
  const own = toc.filter((t) => /^\d+[.)]\s/.test(t)).length >= toc.length / 2;
  const tocHtml = toc.length >= 3
    ? `<nav class="toc${own ? ' own' : ''}" aria-label="이 글의 차례"><p>이 글의 차례</p><ol>${toc.map((t, i) => `<li><a href="#s${i + 1}">${t}</a></li>`).join('')}</ol></nav>`
    : '';
  return { html, tocHtml };
}

// ── 페이지 만들기 ────────────────────────────────────────────────────────
fs.rmSync(OUT, { recursive: true, force: true });

const firstStep = Object.keys(CAT_INFO).filter((n) => info(n).steps).map((n) => listOf(n)[0]).find(Boolean);
const [nameHead, ...nameTail] = SITE_NAME.split(' ');
// SITE_DESC 의 첫 문장은 제목 위 꼬리표로, 나머지는 제목 아래 설명으로 쓴다
const descCut = SITE_DESC.indexOf('. ');
const descHead = descCut > 0 ? SITE_DESC.slice(0, descCut) : '';
const descRest = descCut > 0 ? SITE_DESC.slice(descCut + 2) : SITE_DESC;
// 수업을 다 들은 사람을 보낼 곳: 수업이 아닌 첫 분류
const afterClass = Object.keys(CAT_INFO).find((n) => !info(n).steps && byCat.has(n));

write('index.html', shell({
  url: '/', title: SITE_NAME, description: SITE_DESC,
  body: `<section class="wrap hero">
  <div class="hero-text">
    ${descHead ? `<p class="eyebrow"><i></i>${esc(descHead)}</p>` : ''}
    <h1>${nameTail.length ? `${esc(nameHead)} <span class="mk">${esc(nameTail.join(' '))}</span>` : `<span class="mk">${esc(SITE_NAME)}</span>`}</h1>
    <p class="lead">${esc(descRest)}</p>
    <p class="hero-note">${esc(SITE_TAGLINE).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
    <div class="cta">
      ${firstStep ? `<a class="btn primary" href="/posts/${esc(firstStep.slug)}/">1교시부터 듣기 <span class="ar" aria-hidden="true">→</span></a>` : ''}
      ${posts.length ? '<a class="btn" href="/posts/">전체 글 보기</a>' : ''}
    </div>
  </div>
  <div class="hero-art">${HERO_ART}</div>
</section>
${videoSection()}
${Object.keys(CAT_INFO).map(homeSection).join('\n')}
${posts.filter((p) => !CAT_INFO[p.category]).length ? `<section class="wrap sec"><div class="sec-head"><h2>그 밖의 글</h2></div><ul class="cards">${posts.filter((p) => !CAT_INFO[p.category]).slice(0, 6).map(card).join('')}</ul></section>` : ''}
<section class="wrap sec">
  <a class="about-band" href="/about/">
    ${BOARD}
    <span><strong>누가 수업을 하나요</strong>선생님이 가르치는 곳이 아닙니다. 먼저 해 본 사람이 틀린 것까지 그대로 적어 두는 교실입니다.</span>
    <span class="ar" aria-hidden="true">→</span>
  </a>
</section>`,
}));

write('posts/index.html', shell({
  url: '/posts/', title: '전체 글', description: `${SITE_NAME} 에 쌓인 글 ${posts.length}편을 최근 순으로 모았습니다.`,
  body: `<section class="wrap list-head"><h1>전체 글</h1><p>지금까지 쌓인 글 ${posts.length}편입니다. 최근에 쓴 글이 앞에 있습니다.</p></section>
<section class="wrap sec"><ul class="cards">${posts.map(card).join('')}</ul></section>`,
}));

for (const p of posts) {
  const n = around(p);
  const { html, tocHtml } = prose(p.body);
  const back = catHref(p.category);
  write(`thumb/${p.slug}.svg`, thumbSvg(p));
  write(`posts/${p.slug}/index.html`, shell({
    url: `/posts/${p.slug}/`, title: p.title, description: p.description, kind: 'article',
    image: `/thumb/${p.slug}.svg`,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: p.title,
      description: p.description,
      datePublished: p.date,
      dateModified: p.updated || p.date,
      author: { '@type': 'Person', name: AUTHOR },
      publisher: { '@type': 'Organization', name: SITE_NAME },
      mainEntityOfPage: { '@type': 'WebPage', '@id': abs(`/posts/${p.slug}/`) },
      inLanguage: 'ko',
    },
    body: `<article class="doc" data-tone="${info(p.category).tone}">
<header class="doc-head">
  <p class="meta">${chip(p.category)}${n.steps ? `<span class="chip plain">${n.no}교시 · 전체 ${n.total}교시</span>` : ''}${metaLine(p)}${p.updated ? `<span class="when">${dateKo(p.updated)} 고침</span>` : ''}</p>
  <h1>${esc(p.title)}</h1>
  <p class="doc-lead">${esc(p.description)}</p>
</header>
${p.video ? `<div class="doc-video">${videoFrame(p.video, p.title)}<p>이 글을 짧은 영상으로 보기</p></div>` : ''}
${tocHtml}
<div class="prose">
${html}
</div>
</article>
<aside class="doc-end" data-tone="${info(p.category).tone}">
  ${n.prev || n.next || (n.steps && afterClass) ? `<nav class="pager" aria-label="앞뒤 글">
    ${n.prev ? `<a class="prev" href="/posts/${esc(n.prev.slug)}/"><span class="lab">← ${n.steps ? `${n.no - 1}교시` : '이전 글'}</span><span class="ttl">${esc(n.prev.title)}</span></a>` : ''}
    ${n.next ? `<a class="next" href="/posts/${esc(n.next.slug)}/"><span class="lab">${n.steps ? `다음 교시 · ${n.no + 1}교시` : '다음 글'} →</span><span class="ttl">${esc(n.next.title)}</span></a>`
    : n.steps && afterClass ? `<a class="next" href="${catHref(afterClass) || `/#${info(afterClass).slug}`}"><span class="lab">수업은 여기까지입니다 →</span><span class="ttl">${esc(heading(afterClass))} 보러 가기</span></a>` : ''}
  </nav>` : ''}
  ${n.steps ? `<nav class="plan" aria-label="${esc(heading(p.category))}">
    <p>${esc(heading(p.category))}</p>
    <ol>${listOf(p.category).map((q, i) => `<li><a href="/posts/${esc(q.slug)}/"${q === p ? ' aria-current="page"' : ''}><span class="pd">${i + 1}교시</span><span>${esc(q.title)}</span></a></li>`).join('')}</ol>
  </nav>` : `<a class="back" href="${back || '/posts/'}"><span aria-hidden="true">←</span> ${back ? `${esc(heading(p.category))} 전체 보기` : '전체 글 보기'}</a>`}
</aside>`,
  }));
}

for (const c of cats) {
  const list = listOf(c.name);
  const i = info(c.name);
  const count = i.steps ? `${list.length}교시` : `글 ${list.length}편`;
  write(`category/${c.slug}/index.html`, shell({
    url: `/category/${c.slug}/`, title: heading(c.name),
    description: i.steps ? `${SITE_NAME} ${heading(c.name)}. 1교시부터 ${list.length}교시까지 차례로 읽습니다.` : `${heading(c.name)}에 쌓인 글 ${list.length}편. ${i.blurb}`,
    body: `<section class="wrap list-head" data-tone="${i.tone}"><span class="chip" data-tone="${i.tone}">${count}</span><h1>${esc(heading(c.name))}</h1>${i.blurb ? `<p>${esc(i.blurb)}</p>` : ''}</section>
<section class="wrap sec" data-tone="${i.tone}">${listing(c.name, list)}</section>`,
  }));
}

for (const p of pages) {
  const { html } = prose(p.body);
  write(`${p.slug}/index.html`, shell({
    url: `/${p.slug}/`, title: p.title, description: p.description,
    body: `<article class="doc"><header class="doc-head"><h1>${esc(p.title)}</h1></header><div class="prose">${html}</div></article>`,
  }));
}

write('404.html', shell({
  noAds: true,
  url: '/404.html', title: '페이지를 찾지 못했습니다', description: '주소가 바뀌었거나 없는 페이지입니다.',
  body: `<section class="wrap lost">
  ${BOARD}
  <h1>페이지를 찾지 못했습니다</h1>
  <p>주소가 바뀌었거나 없는 페이지입니다.</p>
  <div class="cta"><a class="btn primary" href="/">첫 화면으로</a><a class="btn" href="/posts/">전체 글 보기</a></div>
</section>`,
}));

// ── 검색엔진용 ───────────────────────────────────────────────────────────
const newest = posts[0]?.updated || posts[0]?.date;            // 묵은 글 목록을 구글이 다시 읽게 한다
const urls = [
  { loc: '/', pri: '1.0', freq: 'daily', mod: newest },
  { loc: '/posts/', pri: '0.8', freq: 'weekly', mod: newest },
  ...cats.map((c) => ({ loc: `/category/${c.slug}/`, pri: '0.6', freq: 'weekly', mod: c.list[0]?.updated || c.list[0]?.date })),
  ...posts.map((p) => ({ loc: `/posts/${p.slug}/`, pri: '0.9', freq: 'monthly', mod: p.updated || p.date })),
  ...pages.map((p) => ({ loc: `/${p.slug}/`, pri: '0.3', freq: 'yearly' })),
];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${abs(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<changefreq>${u.freq}</changefreq><priority>${u.pri}</priority></url>`).join('\n')}
</urlset>
`);

// NOINDEX 일 때는 robots 로도 막는다. 페이지의 noindex 태그와 둘 다 걸어 둬야 확실하다.
write('robots.txt', NOINDEX
  ? `# 도메인을 사기 전까지는 검색에 넣지 않는다 (site.config.mjs 의 NOINDEX)
User-agent: *
Disallow: /
`
  : `User-agent: *
Allow: /

Sitemap: ${abs('/sitemap.xml')}
`);

const rfc = (d) => new Date(`${d}T09:00:00+09:00`).toUTCString();
write('rss.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(SITE_NAME)}</title>
<link>${abs('/')}</link>
<description>${esc(SITE_DESC)}</description>
<language>ko</language>
${posts.slice(0, 20).map((p) => `<item>
  <title>${esc(p.title)}</title>
  <link>${abs(`/posts/${p.slug}/`)}</link>
  <guid isPermaLink="true">${abs(`/posts/${p.slug}/`)}</guid>
  <pubDate>${rfc(p.date)}</pubDate>
  <description>${esc(p.description)}</description>
</item>`).join('\n')}
</channel></rss>
`);

// public/ 의 파일은 그대로 복사 (style.css, ads.txt 등)
for (const f of fs.readdirSync(path.join(ROOT, 'public'))) {
  fs.copyFileSync(path.join(ROOT, 'public', f), path.join(OUT, f));
}

console.log(`글 ${posts.length}편 · 기본 페이지 ${pages.length}개 · 분류 페이지 ${cats.length}개(${CATEGORY_MIN}편 넘은 것만) · 주소 ${urls.length}개`);
const thin = posts.filter((p) => p.body.replace(/\s/g, '').length < 1200);
if (thin.length) console.log(`! 1,200자 아래 글 ${thin.length}편: ${thin.map((p) => p.slug).join(', ')} — 애드센스 심사에서 얇다고 걸릴 수 있습니다.`);
