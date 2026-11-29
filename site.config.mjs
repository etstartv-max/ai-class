// 이름은 'AI 클래스'로 바꿨고(2026-11-29) 도메인은 아직이다. 도메인을 사면 아래 세 줄만 고치면 전부 따라 바뀐다.
export const SITE_NAME = 'AI 클래스';

// 주소는 둘로 나눠 둔다.
//   SITE_URL : 도메인만. 끝에 / 없이.
//   BASE     : 그 아래 어느 폴더에 올라가는지. 맨 위면 '' , 하위 경로면 '/이름' (끝에 / 없이)
// 깃허브 페이지의 프로젝트 저장소는 주소가 'https://계정.github.io/저장소/' 라서 BASE 가 필요하다.
// 도메인을 사면 SITE_URL 을 그 도메인으로, BASE 를 '' 로 바꾸면 된다.
export const SITE_URL = 'https://etstartv-max.github.io';
export const BASE = '/ai-eorini';

// 도메인을 사기 전까지는 검색에 넣지 않는다. 지금 github.io 주소로 색인이 쌓이면
// 나중에 도메인으로 옮길 때 그 주소들이 전부 바뀌어 버린다 (넘겨 주기는 하지만 깨끗하지 않다).
// 도메인을 걸면 false 로 바꾸고 사이트맵을 서치 콘솔에 제출한다.
export const NOINDEX = true;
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
export const ADSENSE_CLIENT = '';   // 예: 'ca-pub-0000000000000000'
