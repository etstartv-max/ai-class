// 이름 'AI 클래스', 도메인 aiclass.ai.kr (2026-11-29 사용자가 가비아에서 등록).
export const SITE_NAME = 'AI 클래스';

// 주소는 둘로 나눠 둔다.
//   SITE_URL : 도메인만. 끝에 / 없이.
//   BASE     : 그 아래 어느 폴더에 올라가는지. 맨 위면 '' , 하위 경로면 '/이름' (끝에 / 없이)
// 11/29: 도메인을 걸어서 맨 위로 왔다. 깃허브 주소(/ai-class)를 쓰던 동안의 BASE 는 ''.
//   도메인 연결은 public/CNAME 과 깃허브 페이지 설정, 그리고 가비아 DNS 의 A 레코드 4개로 이뤄진다.
export const SITE_URL = 'https://aiclass.ai.kr';
export const BASE = '';

// 11/29: 도메인을 걸었으므로 검색에 들어간다(그 전까지는 github.io 주소로 색인이 쌓이지 않게 막아 뒀다).
// 바꾼 뒤에는 배포된 robots.txt 에 'Disallow: /' 가 없어진 것을 눈으로 확인하고 서치 콘솔에 사이트맵을 낸다.
export const NOINDEX = false;
// 첫 문장은 첫 화면 제목 위 꼬리표로, 나머지는 제목 아래 설명으로 나간다. 문장은 '. ' 로 끊는다.
export const SITE_DESC = 'AI가 처음인 사람을 위한 수업. 무엇을 어떻게 물어야 하는지, 한 교시에 하나씩 따라 하면 됩니다.';
// 첫 화면 설명 아래에 붙는 한 줄. **굵게** 를 쓸 수 있다.
export const SITE_TAGLINE = 'AI 채팅을 한 번도 안 켜 봤어도 됩니다. **오늘 바로 써먹을 것 하나**만 가져가세요.';
export const AUTHOR = 'AI 클래스';
export const LOCALE = 'ko_KR';

// 분류는 글이 이만큼 쌓인 것만 따로 페이지를 만든다.
// 얇은 페이지(글 한두 편짜리 분류)는 애드센스에서 '가치 없는 콘텐츠'로 걸린다.
export const CATEGORY_MIN = 5;

// 애드센스는 승인 전까지 넣지 않는다. 승인 뒤 여기에 게시자 ID 를 넣으면 코드가 들어간다.
export const ADSENSE_CLIENT = 'ca-pub-3499693117852626';   // 12/7 심사 넣으며 넣음(소유권 확인용)
