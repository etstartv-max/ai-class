// 이름은 정해졌고(2026-11-28) 도메인은 아직이다. 도메인을 사면 아래 세 줄만 고치면 전부 따라 바뀐다.
export const SITE_NAME = 'AI 어린이';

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
export const SITE_DESC = 'AI 입문자를 위한 곳. 처음 시작하는 법과, 먼저 해 보다 틀린 이야기를 적습니다.';
// '어린이'가 아동용 사이트로 읽히지 않게 첫 화면에 한 줄 더 붙인다
export const SITE_TAGLINE = 'AI 를 처음 써 보는 **어른**을 위한 곳입니다. 아직 배우는 중이라는 뜻에서 어린이입니다.';
export const AUTHOR = 'AI 어린이';
export const LOCALE = 'ko_KR';

// 분류는 글이 이만큼 쌓인 것만 따로 페이지를 만든다.
// 얇은 페이지(글 한두 편짜리 분류)는 애드센스에서 '가치 없는 콘텐츠'로 걸린다.
export const CATEGORY_MIN = 5;

// 애드센스는 승인 전까지 넣지 않는다. 승인 뒤 여기에 게시자 ID 를 넣으면 코드가 들어간다.
export const ADSENSE_CLIENT = '';   // 예: 'ca-pub-0000000000000000'
