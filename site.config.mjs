// 사이트 이름과 주소는 아직 안 정했다. 정해지면 이 파일 두 줄만 고치면 전부 따라 바뀐다.
export const SITE_NAME = 'AI 해보니';          // 임시 이름
export const SITE_URL = 'https://example.com';  // 끝에 / 없이. 도메인 정해지면 바꾼다
export const SITE_DESC = 'AI 를 실제로 굴려 보며 겪은 일을 숫자와 함께 적는 기록.';
export const AUTHOR = 'AI 해보니';
export const LOCALE = 'ko_KR';

// 분류는 글이 이만큼 쌓인 것만 따로 페이지를 만든다.
// 얇은 페이지(글 한두 편짜리 분류)는 애드센스에서 '가치 없는 콘텐츠'로 걸린다.
export const CATEGORY_MIN = 5;

// 애드센스는 승인 전까지 넣지 않는다. 승인 뒤 여기에 게시자 ID 를 넣으면 코드가 들어간다.
export const ADSENSE_CLIENT = '';   // 예: 'ca-pub-0000000000000000'
