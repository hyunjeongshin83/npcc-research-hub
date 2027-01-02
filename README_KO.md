# 숙명여자대학교 독극성물질연구센터 · 연구 지식 허브 — 자동화 패키지

Claude Code로 옮겨 **예약 작업으로 사이트를 개선·갱신**하기 위한 묶음입니다. 이 폴더 안에 **토큰·비밀번호·API 키는 없습니다**(아래 3번 참고).

## 1. 주소와 기본 정보
| 항목 | 값 |
|---|---|
| GitHub 저장소 | https://github.com/hyunjeongshin83/npcc-research-hub (공개) |
| 게시 주소(GitHub Pages) | https://hyunjeongshin83.github.io/npcc-research-hub/ |
| 게시 방식 | 브랜치 `main`, 폴더 `/`(루트). 저장소에는 `index.html`, `README.md`, `substances_ext.json` 세 파일만 올라갑니다 |
| 사이트 구조 | 단일 파일 `index.html`(런타임 내장). 디자인 원본은 `src/site.dc.html` |
| 데이터 | `data/news.json`(뉴스 목록 원본), `data/substances_ext.json`(PubChem/HSDB 기반 물질 5,315행) |

## 2. 처음 한 번 설정
1. Node.js 22.22 이상 설치.
2. 이 폴더에서 `npm run setup` (시험용 jsdom·react·babel을 `tests/`에 설치).
3. `npm run build` → `dist/index.html` 생성, `npm test` → 시험 10종 통과 확인.

## 3. GitHub 토큰 (파일에 저장하지 마세요)
- 채팅·메일·파일에 토큰을 붙여넣지 않습니다. 이미 노출된 토큰은 GitHub → Settings → Developer settings 에서 **모두 폐기(Revoke)** 하세요.
- 가장 쉬운 방법: GitHub CLI 설치 후 `gh auth login` → `scripts/publish.js` 가 `gh auth token` 을 자동으로 사용합니다.
- 직접 만들 때: Fine-grained personal access token → Repository access = **Only select repositories → hyunjeongshin83/npcc-research-hub** → Permissions: **Contents = Read and write** (Pages = Read 는 선택) → 만료일 90일 이하. 이 값은 환경변수 `GITHUB_TOKEN` 으로만 설정합니다.
- `.env`, `dist/`, `node_modules/` 는 `.gitignore` 에 있습니다.

## 4. 작업 흐름
```
(뉴스 편집) data/news.json
npm run news       # news.json → src/site.dc.html 의 NEWS 배열
npm run content    # papers.json·areas.json(승인된 연구 성과·연구 분야) → 소스. 비어 있으면 빈 화면/자리표시 유지
npm run build      # src/index.head.html + src/site.dc.html → dist/index.html (런타임 코드 노출 방지 검사 포함)
npm test           # jsdom 시험 10종. 모두 통과해야 dist/tests_passed.json 생성
npm run test:ps     # Windows용 같은 시험(PowerShell). npm test 가 멈추면 이쪽을 쓰세요
npm run audit      # 가짜 접수번호·샘플 문구 점검 (--strict 는 하나라도 있으면 실패)
npm run publish -- --message="Update news 2026-12-08"   # 시험 통과한 빌드만 GitHub에 올림
npm run release    # 위 단계를 한 번에
```
- `npm run publish -- --dry` 는 올리지 않고 바뀔 파일만 보여 줍니다.
- 올린 뒤 브라우저는 캐시 때문에 최대 약 10분 이전 화면을 보일 수 있습니다(Ctrl+F5).

## 5. 예약 작업
- **전체 계획·예약표·토큰 설정·프롬프트 전문은 `AUTONOMOUS_SCHEDULE.md` 에 있습니다.** 아래는 요약입니다.
- `tasks/weekly_news_update.md` : 매주 실제 보도·정책 자료를 찾아 `data/news.json` 에 추가하고 시험 후 게시.
- `tasks/monthly_audit.md` : 매달 링크 점검, 샘플·가짜 문구 점검, 보고서 작성(게시는 하지 않음).
- Claude Code의 예약 실행 기능(또는 Windows 작업 스케줄러)에서 위 파일의 내용을 프롬프트로 실행하세요. 예약 기능의 메뉴·명령은 버전에 따라 다르므로 Claude Code의 현재 안내를 따르세요.

## 6. 자동화가 지켜야 할 규칙 (CLAUDE.md 에도 있음)
1. 원문 URL을 직접 열어 제목·게시일·매체를 확인한 항목만 추가한다. 검색 요약만 보고 추가하지 않는다.
2. 센터 자체 공지·인사말·연구 성과는 **센터가 준 문안만** 쓴다. 지어내지 않는다.
3. 치료법·용량·응급 처치 문구를 새로 쓰지 않는다. 새 물질은 식별자와 출처 링크만.
4. 화학무기금지협약 대상 물질·직접 전구체·선별 독소(`tools/substance_pipeline/build_ext_db.py` 의 `RESTRICTED_CAS`)는 넣지 않는다.
5. 접수 서버가 없는 동안 "접수되었습니다", 가짜 접수번호, 가짜 통계를 만들지 않는다.
6. 개인정보(이름·연락처·건강 정보)를 수집·저장·로그에 남기지 않는다.
7. 시험이 실패하면 게시하지 않고 `reports/` 에 원인을 적는다.

## 6-1. 이 패키지에서 확인한 것과 못 한 것
- 확인함: `npm run build` 결과가 현재 게시된 `index.html` 과 바이트 단위로 같음, `npm run news` 왕복 후에도 동일, `npm run audit` 필수 항목 0건, `publish` 가 시험 통과 도장(`dist/tests_passed.json`) 없이는 거부하고 있으면 대상 3개 파일을 표시함(`--dry`), PowerShell 시험 실행기(`test:ps`) 10종 모두 통과.
- 확인 못 함: 이 패키지를 만든 환경에서는 Node가 하위 프로세스를 시작하지 못해 `npm test`(scripts/run_tests.js)는 끝까지 실행해 보지 못했고 문법만 점검했습니다. 실제 GitHub 업로드(`publish`)와 `links` 도 이 패키지로는 실행하지 않았습니다(업로드는 별도 방법으로 이미 완료). 처음 실행할 때 `--dry` 부터 해 보세요.

## 7. 현재 남은 항목 (사실대로)
- **신고·상담, 의료정보 수요조사, R&D 제안**: 서버가 없어 어디로도 전송되지 않습니다(화면에 명시). 이메일 연계 설계는 `docs/report_email_plan.md`.
- **R&D 연구실**: 측정값·사업장 수는 예시 데이터(화면에 명시). 실제 API 연계 전.
- **센터 소개·센터장 인사말·연구 분야·연구 성과·센터 공지**: 센터가 확인한 문안이 오면 채웁니다(지금은 빈 화면/자리표시).
- **샘플 물질 8종**의 치료·응급 요약은 검증 전 자료입니다.
- **KOSHA 물질 목록(약 2만 건)**: `tools/substance_pipeline/README_KO.md` 의 절차(내 PC에서 실행)로 수집 후 병합.
- 모든 시험은 jsdom(가상 브라우저)입니다. 실제 브라우저의 레이아웃(특히 400px 모바일)은 사람이 확인해야 합니다.

## 예약 방식 선택
- GitHub 안에서(Copilot·Actions·Dependabot): `GITHUB_AUTOMATION_KO.md` 와 `.github/`. 조직 Owner 불필요, 저장소 Secret `COPILOT_PAT` 필요.
- Claude Code 클라우드 예약: `CLAUDE_CODE_SETUP_KO.md` 와 `tasks/cloud/`. 토큰 불필요, Team 플랜이면 Owner 가 GitHub 커넥터를 켜야 함.
- 내 PC 작업 스케줄러(AI 없음 점검): `AUTONOMOUS_SCHEDULE.md` 4번.
- 어느 방식이든 변경은 PR 로만 올리고 병합은 사람이 합니다. 시작은 주간 뉴스 1건(수동 실행)부터 하세요.


## 자동 실행

작업 스케줄러로 주기적으로 빌드·시험·감사를 돌리고, 사이트가 저장소와 다르면 Pull Request를 여는 스크립트가 `scripts/auto_run.ps1`입니다(AI 없음, 자동 병합 없음, 토큰은 파일에 적지 않고 암호화 저장). 설치와 운영은 `AUTO_RUN_KO.md`를 보세요.

## 알려진 한계

사이트(v17)와 ‘증상·노출 단서 점검’의 알려진 한계는 `KNOWN_LIMITS_KO.md`에 모아 두었습니다. 증상 점검은 의사·약사 검토 전의 연구용 프로토타입이며, 화면의 표시와 한계 문구를 바꾸려면 사람 승인이 필요합니다.
