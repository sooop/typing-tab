# 타자 연습

iPad 에서 한글·영어 타자를 연습하고 키별 오타 경향을 분석하는 PWA 입니다. 단일 파일 앱(`legacy/typings.html`)을 Svelte 5 + Vite 프로젝트로 옮겼습니다.

## 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버(서비스 워커 없음) |
| `npm run build` | `dist/` 생성(서비스 워커·manifest 포함) |
| `npm run preview` | 빌드 결과 미리보기 |
| `npm run check` | svelte-check 타입·접근성 검사 |
| `npm test` | 단위 테스트(약 90초. 원본과의 동등성 테스트가 대부분) |
| `npm run icons` | `scripts/brand.mjs` 기준으로 `public/` 아이콘 다시 생성 |
| `node scripts/e2e/integration.mjs [출력폴더]` | `vite preview --port 4199` 를 띄운 뒤 iPad 에뮬레이션(Edge) 통합 점검 |

Cloudflare Workers 배포는 저장소 루트에서 `npm run build && wrangler deploy` 로 합니다. 설정은 `wrangler.jsonc` 에 있습니다(`dist/` 는 빌드할 때마다 비워집니다).

배포 경로가 루트가 아니면 `VITE_BASE=/경로/ npm run build` 로 빌드합니다. 배포는 HTTPS 정적 호스팅이면 됩니다.

## 구조

- `src/lib/core/` 화면과 무관한 순수 로직(자모 분해, 키 배치, 입력 대조, 집계). `tests/core.parity.test.ts` 가 `legacy/typings.html` 의 원본 로직과 결과가 같은지 비교합니다.
- `src/lib/data/sentences.ts` 연습 문장(한글 1333·영어 1018, 카테고리별로 묶음). 별도 청크로 늦게 읽습니다. 카테고리 이름은 `categories.ts`. 문장 안의 `**…**` 는 강조 표시이고 입력에서는 무시합니다.
- `src/lib/store/` 설정(localStorage)과 기록(IndexedDB → localStorage → 메모리 순 폴백, 최대 1000건).
- `src/lib/workers/` 가져오기·내보내기·검증을 메인 스레드 밖에서 처리하는 워커. 작은 입력은 왕복 비용 때문에 메인에서 바로 처리하고, 워커를 쓸 수 없으면 같은 함수를 메인에서 실행합니다.
- `src/lib/views/` 연습·결과·분석 화면과 설정 서랍. `src/lib/components/`·`src/lib/ui/` 공용 부품.
- `src/lib/motion/`·`src/styles/motion.css` 움직임 값의 단일 출처(`ui-motion` 스킬).
- `src/lib/fx/` 문장칸의 타속 반응 효과(점 격자·파문·커서·문장 전환). 타속별 값과 색은 `values.ts`, 그리기는 `stage.ts`.
- `src/lib/copy/` 화면 문구. 문구 안의 수치는 로직과 같은 상수를 씁니다.

## 기록 옮기기

이전 단일 파일 앱의 기록은 출처(주소)가 달라 자동으로 이어지지 않습니다. 이전 앱의 서랍에서 JSON 으로 내보낸 뒤 새 앱의 서랍 → 백업에서 가져옵니다. 형식은 서로 호환됩니다.

## 알아 둘 점

- 글꼴은 Apple 기기에서는 시스템 글꼴(San Francisco·Apple SD Gothic Neo)을 쓰고, 그 밖의 기기에서만 Pretendard 서브셋을 내려받습니다.
- 새 버전은 서비스 워커가 받아 두고, 연습 중이 아닐 때 상단 바의 '새로 고침'을 눌러 적용합니다.
- 키 배치의 줄별 들여쓰기(`DEVICES`)는 가로 화면 기준입니다. 세로·좁은 창에서도 같은 값으로 이웃 키 오타를 분류하며, 기록에는 `orient` 가 함께 저장됩니다.
