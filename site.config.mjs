// 이름은 정해졌고(2026-11-28) 주소는 아직이다. 정해지면 SITE_URL 한 줄만 고치면 전부 따라 바뀐다.
export const SITE_NAME = 'AI 어린이';
export const SITE_URL = 'https://example.com';  // 끝에 / 없이. 도메인 정해지면 바꾼다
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
