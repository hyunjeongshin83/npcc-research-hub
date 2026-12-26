# CLAUDE.md — 숙명여자대학교 독극성물질연구센터 · 연구 지식 허브

한국어로 응답하고 문서를 쓴다. 이 저장소(작업 폴더)는 단일 파일 정적 사이트를 만들고 GitHub Pages에 게시한다.

## 구조
- `src/site.dc.html` — 디자인 원본(한 파일, `<x-dc>` 템플릿 + `<script type="text/x-dc">` 로직). 수정은 **정확히 일치하는 문자열 치환 + 일치 개수 단정**으로 한다.
- `src/index.head.html` — 런타임(React/Babel/dc runtime 내장) + `<head>`; `</head>` 로 끝난다. 제목·meta 는 여기.
- `dist/index.html` — 빌드 산출물 = head + 원본의 `</head>` 이후 전체.
- `data/news.json` — 뉴스 목록의 단일 원본. `data/substances_ext.json` — 물질 5,315행.
- `data/xd_rows.json` — 연구 지식 탐색기 목록(사례·국가·AI 근거·문헌·자료의 행). 첫 화면을 가볍게 하려고 페이지에서 떼어 두고 연 뒤에 읽는다. 행을 고칠 때는 이 파일을 고치고, 탭 이름·필터(`ph`·`F`)는 `src/site.dc.html` 의 `const XD` 에 있다. 빌드가 `dist/xd_rows.json` 으로, 게시가 `xd_rows.json` 으로 올린다.
- `data/hub_sections.json` — 연구 지식 탭마다의 본문(`sections`: 소제목·문단·목록·표·문헌 후보). 첫 화면을 가볍게 하려고 `const HUBG` 에서 떼어 두고 연 뒤에 읽는다(탭 id 가 열쇠). 탭 이름·요약(`lead`·`pts`)은 `src/site.dc.html` 의 `const HUBG` 에 그대로 있다. 문헌 후보 문장을 더하거나 고칠 때는 이 파일을 고친다. 빌드가 탭마다 본문이 있는지 확인하고 `dist/hub_sections.json` 으로, 게시가 `hub_sections.json` 으로 올린다.
- `tests/` — jsdom 시험(`npm test`). `scripts/` — build, run_tests, publish, apply_news, check_links, audit_samples.
- `tools/substance_pipeline/` — PubChem/HSDB·KOSHA 수집 파이썬 도구(별도 README).

## 명령
`npm run setup` (1회) · `npm run news` · `npm run build` · `npm test`(Windows에서 멈추면 `npm run test:ps`) · `npm run audit` · `npm run publish -- --message="..."` · `npm run release`

## 반드시 지킬 것
1. **토큰 금지**: `GITHUB_TOKEN` 은 환경변수 또는 `gh auth login` 으로만. 파일·로그·채팅·커밋에 쓰지 않는다.
2. **게시는 시험 통과 후에만**. `publish.js` 는 `dist/tests_passed.json` 의 해시가 `dist/index.html` 과 일치할 때만 올린다. 우회하지 않는다.
3. **런타임 코드 노출 버그 방지**: dc 런타임은 페이지를 다시 받아 *첫 번째* `<x-dc>` 와 *마지막* `</x-dc>` 사이를 템플릿으로 쓴다. 내장 런타임 문자열에 `<x-dc`/`</x-dc` 가 그대로 있으면 화면에 JS 코드가 글자로 나온다. head 에서는 `<x-\x64c` 로 이스케이프되어 있어야 하며 `build_site.js` 가 이를 검사한다. 시험은 `t_junk`(원문 재조회 성공/차단 `NOFETCH=1` 두 조건)로 확인한다.
4. 줄바꿈은 CRLF 를 보존한다(바꾸면 해시 비교가 어긋난다).
5. 시험은 창 너비 1280 기준이다. 좁은 화면(400px) 동작은 `t_v15` 가 창 크기를 바꿔 확인하지만 실제 배치는 jsdom 이 재지 못한다.
6. 게시 후 브라우저 캐시로 10분가량 이전 화면이 보일 수 있다.

## 자율 운영 범위 (AUTONOMOUS_SCHEDULE.md)
- **A 자동 게시**: 공지·소식의 외부 보도·정책 자료(원문 확인, 빌드·시험·감사 통과). 운영 초기 3~4주는 게시를 끄고 보고서만.
- **B 초안만(사람 승인 후 게시)**: 새 물질·데이터 소스, 연구 지식 탭, 화면 변경, `inbox/approved/` 문안 반영.
- **C 사람만**: 센터 소개·인사말·연구 성과·공지 문안, 치료·응급 문구, 제한 물질, 접수 서버·개인정보, 명칭·로고·성함, 토큰·권한, **증상·노출 단서 점검 화면의 데이터(`const SYD` — 단서 규칙·위험 신호·상호작용 카드·물리 인자 문헌)**. AI는 이 데이터를 고치지 않고, 새 항목은 `reports/` 에 근거 URL과 함께 제안만 한다(의료 전문가 검토 후 사람이 반영).
- `reports/PAUSE` 가 있으면 예약 작업은 아무것도 하지 않는다. 연속 2회 실패하면 스스로 만든다.
- 시험은 `data/news.json`·`papers.json`·`areas.json` 의 내용에 맞춰 기대값을 읽는다(내용이 바뀌어도 통과해야 한다). 새 기능을 만들면 시험도 같은 방식으로 데이터 기반으로 쓴다.

## 콘텐츠 규칙
- 뉴스: 원문 URL을 열어 제목·게시일·매체를 확인한 것만. 제목은 한 줄 요약(원문 문장 복사 금지, 인용은 20단어 미만). 센터 자체 공지(`tag:"공지"`)는 사용자가 준 문안만.
- 의료 문구: 치료·용량·응급 처치 문장을 새로 쓰지 않는다. 사이트는 의료 조언이 아니다. 응급은 119.
- 새 물질: 식별자(CAS/CID)와 출처 링크만. 한글명은 "미검증" 표시. 제한 물질(`RESTRICTED_CAS`)은 넣지 않는다.
- 접수 서버가 없는 동안 접수번호·"접수되었습니다"·가짜 통계 금지(`npm run audit` 이 점검).
- 개인정보 수집·저장 금지.

## 릴리스 체크리스트
`npm run news` → `npm run build` → `npm test`(11종 통과) → `npm run audit --strict` → `npm run publish -- --message="..."` → 게시 주소에서 Ctrl+F5 후 머리글이 코드가 아닌 화면으로 시작하는지 사람이 확인.

## 알려진 한계
증상·노출 단서 점검(신고·상담 메뉴)은 연구용 프로토타입이며 의료 전문가 검토 전이다. 검토 자료는 `docs/symptom_check_review_KO.md`. 화면에 "안전/중독 아님" 판정 문구와 용량 숫자를 넣지 않는다(`tests/t_sym.js` 가 점검).
R&D 연구실의 측정값은 예시 데이터, 샘플 물질 8종의 치료 요약은 검증 전, 센터 소개 문안은 센터 확인 대기, 신고·상담/수요조사/R&D 제안은 서버 미연결.

## 클라우드·GitHub 예약 실행 시 추가 규칙
- 예약 실행용 지시문은 `tasks/cloud/`(Claude Code)와 `tasks/github/`(Copilot)에 있습니다. 이 파일, `tasks/`, `scripts/`, `.github/` 는 예약 실행이 수정하지 않습니다.
- 변경은 `claude/` 또는 `copilot/` 브랜치의 PR 로만 올리고 병합은 사람이 합니다. main 에 직접 푸시하지 않습니다.
- 토큰은 어떤 파일·로그·PR 본문에도 쓰지 않습니다(`COPILOT_PAT` 은 저장소 Secret 에만 있습니다).


## 자동 실행 스크립트 (`scripts/auto_run.ps1`)

- AI 없는 파이프라인이다: 승인 문안(`inbox/approved`) 반영 → 빌드 → 시험 → 감사 → PR. `AUTO_RUN_KO.md`를 따른다.
- main에 직접 올리지 않고 자동 병합하지 않는다. 토큰은 어떤 파일·로그·PR 본문에도 쓰지 않는다(`scripts/set_token.ps1`의 암호화 저장소만 사용).
- `scripts/auto_pr.js`의 보호 영역 검사(증상 점검 데이터 `const SYD`, ‘연구용 프로토타입 · 의료 전문가 검토 전’ 표시)를 끄거나 약화하지 않는다.

## 알려진 한계 (필독)

- `KNOWN_LIMITS_KO.md`를 읽고 따른다. 증상 점검(`const SYD`)의 문구·가중치·한계 표시는 사람 승인 없이 바꾸지 않는다. ‘검토 완료’ 같은 표시를 넣지 않고, 면책·한계 표시를 줄이는 변경을 만들지 않는다.
- 점검(QA) 원시 산출물(스크린샷 `shot_*.png`, `result.json`, `func_result.json`)은 `reports/qa/out/` 에 쓰고 커밋하지 않는다. 저장소 루트에 두면 GitHub Pages 로 공개된다. 요약은 `reports/qa/날짜.md` 에 적는다.
- 화면(CSS·템플릿)을 바꾸면 jsdom 시험 외에 `tests/browser/`의 방식으로 실제 브라우저에서 모바일 폭(400·360px) 가로 넘침을 점검한다.
