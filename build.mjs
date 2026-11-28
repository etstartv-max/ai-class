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

const today = new Date().toISOString().slice(0, 10);
const posts = readDir('posts')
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
  .map(([name, list]) => ({ name, list, slug: slugify(name) }));

// ── 틀 ───────────────────────────────────────────────────────────────────
const nav = (here) => {
  const items = [['/', '첫 화면'], ['/posts/', '글'], ...cats.map((c) => [`/category/${c.slug}/`, c.name]), ['/about/', '소개']];
  return items.map(([href, label]) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('');
};

function shell({ url, title, description, body, jsonld, image, kind = 'website' }) {
  const canonical = abs(url);
  const full = url === '/' ? SITE_NAME : `${title} - ${SITE_NAME}`;
  const ads = ADSENSE_CLIENT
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
<link rel="alternate" type="application/rss+xml" title="${esc(SITE_NAME)}" href="/rss.xml">
<link rel="stylesheet" href="/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
<!-- 애드센스 스크립트 자리. 승인 전에는 비워 둔다 (site.config.mjs 의 ADSENSE_CLIENT) -->
${ads}
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
<header class="top">
  <a class="brand" href="/">${esc(SITE_NAME)}</a>
  <nav>${nav(url)}</nav>
</header>
<main id="main">
${body}
</main>
<footer class="bottom">
  <nav><a href="/about/">소개</a><a href="/contact/">문의</a><a href="/privacy/">개인정보처리방침</a><a href="/rss.xml">RSS</a></nav>
  <p>&copy; ${new Date().getFullYear()} ${esc(SITE_NAME)}</p>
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
// 사진을 구할 데가 없으니 제목에서 뽑은 숫자로 색과 모양을 정해 그린다.
// 같은 글은 늘 같은 그림이 나오고, 목록에서도 og:image 로도 쓴다.
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function thumbSvg(p) {
  const h = hash(p.slug);
  const hue = h % 360;
  const hue2 = (hue + 35 + (h >> 8) % 60) % 360;
  const cx = 300 + ((h >> 3) % 220);
  const cy = 90 + ((h >> 7) % 140);
  const rings = 3 + (h >> 11) % 3;
  const tilt = -20 + ((h >> 13) % 40);
  const arcs = Array.from({ length: rings }, (_, i) => {
    const r = 58 + i * 46;
    const dash = 40 + ((h >> (i * 3 + 2)) % 120);
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,${0.42 - i * 0.07})" stroke-width="${2.5 - i * 0.3}" stroke-dasharray="${dash} ${dash / 2}" stroke-linecap="round"/>`;
  }).join('');
  const bars = Array.from({ length: 4 }, (_, i) => {
    const w = 26 + ((h >> (i * 5 + 1)) % 74);
    return `<rect x="46" y="${150 + i * 26}" width="${w}" height="9" rx="4.5" fill="rgba(255,255,255,${0.3 - i * 0.05})"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400" role="img" aria-label="${esc(p.title)}">
<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="hsl(${hue} 58% 38%)"/>
    <stop offset="1" stop-color="hsl(${hue2} 62% 22%)"/>
  </linearGradient>
</defs>
<rect width="640" height="400" fill="url(#g)"/>
<g transform="rotate(${tilt} ${cx} ${cy})">${arcs}</g>
${bars}
<rect x="46" y="46" width="${30 + (h % 40)}" height="9" rx="4.5" fill="rgba(255,255,255,.62)"/>
</svg>`;
}

const card = (p) => `<li class="card">
  <a class="card-link" href="/posts/${esc(p.slug)}/">
    <div class="card-text">
      <p class="meta"><span class="pill" data-c="${esc(p.category || '')}">${esc(p.category || '글')}</span><time datetime="${esc(p.date)}">${dateKo(p.date)}</time><span>${readMin(p)}분</span></p>
      <h2>${esc(p.title)}</h2>
      <p class="desc">${esc(p.description)}</p>
    </div>
    <img class="card-thumb" src="/thumb/${esc(p.slug)}.svg" alt="" width="640" height="400" loading="lazy">
  </a>
</li>`;

const feature = (p) => `<a class="feature" href="/posts/${esc(p.slug)}/">
  <img src="/thumb/${esc(p.slug)}.svg" alt="" width="640" height="400">
  <div class="feature-text">
    <p class="meta"><span class="pill" data-c="${esc(p.category || '')}">${esc(p.category || '글')}</span><time datetime="${esc(p.date)}">${dateKo(p.date)}</time><span>${readMin(p)}분</span></p>
    <h2>${esc(p.title)}</h2>
    <p class="desc">${esc(p.description)}</p>
  </div>
</a>`;

// ── 페이지 만들기 ────────────────────────────────────────────────────────
fs.rmSync(OUT, { recursive: true, force: true });

write('index.html', shell({
  url: '/', title: SITE_NAME, description: SITE_DESC,
  body: `<section class="hero">
<h1>${esc(SITE_NAME)}</h1>
<p class="lead">${esc(SITE_DESC)}</p>
<p class="note">${esc(SITE_TAGLINE).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>
</section>
${posts.length ? `<h2 class="section">새 글</h2>${feature(posts[0])}` : ''}
${posts.length > 1 ? `<h2 class="section">그다음</h2><ul class="cards">${posts.slice(1, 10).map(card).join('')}</ul>` : ''}
${posts.length > 10 ? '<p class="more"><a href="/posts/">글 전체 보기 →</a></p>' : ''}`,
}));

write('posts/index.html', shell({
  url: '/posts/', title: '글', description: `${SITE_NAME} 에 쌓인 글 ${posts.length}편을 최근 순으로 모았습니다.`,
  body: `<h1>글</h1><ul class="cards">${posts.map(card).join('')}</ul>`,
}));

for (const p of posts) {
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
    body: `<article>
<header class="head">
  <h1>${esc(p.title)}</h1>
  <p class="meta">${p.category ? `<span class="pill" data-c="${esc(p.category)}">${esc(p.category)}</span>` : ''}<time datetime="${esc(p.date)}">${dateKo(p.date)}</time><span>${readMin(p)}분</span>${p.updated ? `<span>${dateKo(p.updated)} 고침</span>` : ''}</p>
  <p class="lead">${esc(p.description)}</p>
</header>
${marked.parse(p.body)}
</article>`,
  }));
}

for (const c of cats) {
  write(`category/${c.slug}/index.html`, shell({
    url: `/category/${c.slug}/`, title: c.name, description: `${c.name} 분류에 쌓인 글 ${c.list.length}편.`,
    body: `<h1>${esc(c.name)}</h1><ul class="cards">${c.list.map(card).join('')}</ul>`,
  }));
}

for (const p of pages) {
  write(`${p.slug}/index.html`, shell({
    url: `/${p.slug}/`, title: p.title, description: p.description,
    body: `<article><header class="head"><h1>${esc(p.title)}</h1></header>${marked.parse(p.body)}</article>`,
  }));
}

write('404.html', shell({
  url: '/404.html', title: '페이지를 찾지 못했습니다', description: '주소가 바뀌었거나 없는 페이지입니다.',
  body: '<h1>페이지를 찾지 못했습니다</h1><p>주소가 바뀌었거나 없는 페이지입니다. <a href="/posts/">글 목록</a>에서 찾아 주세요.</p>',
}));

// ── 검색엔진용 ───────────────────────────────────────────────────────────
const urls = [
  { loc: '/', pri: '1.0', freq: 'daily' },
  { loc: '/posts/', pri: '0.8', freq: 'weekly' },
  ...cats.map((c) => ({ loc: `/category/${c.slug}/`, pri: '0.6', freq: 'weekly' })),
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
