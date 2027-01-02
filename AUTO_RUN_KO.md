# 자동 실행 설치·운영 안내 (사이트 v17)

AI 없이 도는 자동 실행 스크립트입니다. 승인된 문안을 반영해 빌드·시험·감사를 돌리고, 사이트가 저장소와 다르면 **Pull Request**를 엽니다. 병합은 사람이 합니다.

## 먼저: 토큰은 스크립트에 넣지 않았습니다
- **저장소**(`hyunjeongshin83/npcc-research-hub`, 기준 브랜치 `main`)는 `scripts/auto_run.ps1` 맨 위에 적어 두었습니다. 공개 저장소라 적어도 됩니다.
- **토큰은 어떤 스크립트·저장소·로그·압축 파일에도 적지 않았습니다.** 스크립트에 토큰을 적으면 압축 파일, 저장소, 보고서, 메신저로 복사될 때마다 저장소에 쓸 수 있는 열쇠가 함께 퍼집니다. 이미 대화창에 붙여넣은 토큰은 노출된 것으로 보고 폐기(Revoke)해야 합니다.
- 대신 `scripts/set_token.ps1`이 토큰을 **한 번만** 입력받아(화면에 보이지 않음) Windows 사용자 암호화(DPAPI)로 `%LOCALAPPDATA%\npcc-site\github_token.dpapi`에 저장합니다. 자동 실행은 이 파일을 읽어 씁니다. 같은 Windows 사용자·같은 PC에서만 풀립니다.
- 토큰을 찾는 순서: 환경변수 `GITHUB_TOKEN` → 위 암호화 파일 → `gh auth token`.

## 구성
| 파일 | 역할 |
|---|---|
| `scripts/auto_run.ps1` | 전체 흐름. `-Mode report`(보고서만) / `-Mode pr`(PR까지) / `-DryRun`(PR을 만들지 않고 무엇을 할지만 표시) |
| `scripts/auto_pr.js` | 저장소와 비교해 `auto/날짜-시각` 브랜치로 PR을 만들고, 실패하면 `[auto-run]` 이슈를 1건 엶 |
| `scripts/set_token.ps1` | 토큰을 암호화해 저장(`-Remove`로 삭제) |
| `scripts/register_task.ps1` | 작업 스케줄러에 등록(`-Unregister`로 해제) |
| `scripts/token_store.ps1` | 토큰 보관·로그 가림 도우미 |

## 설치 (한 번)
1. Node.js 22.22 이상이 필요합니다(`node -v`로 확인). 패키지 압축을 풀어 폴더에 둡니다.
2. 새 **fine-grained** 토큰을 만듭니다: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
   - Repository access: **Only select repositories → `npcc-research-hub` 하나만**
   - Permissions: **Contents = Read and write**, **Pull requests = Read and write**, Issues = Read and write(실패 이슈용, 선택)
   - 만료: 90일 이하. 이전에 대화창 등에 붙여넣은 토큰은 쓰지 말고 폐기하세요.
3. 토큰 저장: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\set_token.ps1` (저장소 접근과 쓰기 권한을 확인합니다)
4. 시험(저장소를 바꾸지 않음):
   - `npm run auto:report` — 빌드·시험·감사만
   - `npm run auto:dry` — 위에 더해 저장소와 비교해 PR을 **만들었을 때** 무엇이 바뀌는지만 표시
5. 등록: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\register_task.ps1` (기본: 매주 월요일 09:00, `pr` 모드). 처음에는 `-Mode report`로 등록해 며칠 지켜본 뒤 `pr`로 바꾸는 것을 권합니다. 해제: `-Unregister`.
6. 지금 한 번 돌려 보기: `Start-ScheduledTask -TaskName NPCC-Site-AutoRun` → 결과는 `reports\auto_날짜_시각.txt`.

## 하는 일
1. `data/news.json`·`data/papers.json`·`data/areas.json`을 사이트에 반영(`apply_news.js`, `apply_content.js`). 이 JSON들은 센터가 승인한 문안만 담습니다. 이 스크립트는 AI가 아니며 문안을 지어내지 않습니다.
2. 빌드(`build_site.js`) → 가상 브라우저 시험 11개 묶음(`run_tests.ps1`) → 감사(`audit_samples.js --strict`) → 링크 점검(정보용).
3. 하나라도 실패하면 사이트를 올리지 않고 종료 코드 1로 끝냅니다(`pr` 모드이고 토큰이 있으면 `[auto-run]` 이슈 1건).
4. `pr` 모드: 빌드가 저장소의 `index.html`·`substances_ext.json`과 다르면(그리고 저장소가 이미 추적하는 `data/*.json`) `auto/…` 브랜치에 올리고 PR을 엽니다. 같으면 아무것도 하지 않습니다.

## 안전 장치
- **main에 직접 올리지 않고, 자동 병합하지 않습니다.** PR만 열며, 사람이 확인한 뒤 병합합니다.
- **보호 영역**: 증상·노출 단서 점검 데이터(`const SYD`)가 저장소와 달라지거나 ‘연구용 프로토타입’, ‘의료 전문가 검토 전’ 표시가 줄어들면 PR을 만들지 않고 종료 코드 5로 멈춥니다(사람 승인 영역).
- 시험을 통과한 빌드만 PR이 됩니다(`dist/tests_passed.json`의 해시가 빌드와 일치해야 함).
- 이미 열린 `auto/` PR이 있으면 새로 만들지 않습니다. 동시 실행은 잠금 파일(`reports\auto.lock`)로 막습니다.
- 토큰은 로그·화면에 나오면 `[REDACTED]`로 가려지고, 환경변수는 실행하는 동안만 이 프로세스에 있습니다.
- 데이터 값은 같고 서식(공백·따옴표)만 다른 경우는 변경으로 보지 않습니다(NEWS/PAPERS/areas).

## 종료 코드
0 정상(변경 없음 포함) · 1 단계 실패 · 2 준비 부족(node 또는 토큰 없음) · 3 시험 통과 기록 없음 · 5 보호 영역 변경 감지

## 이 환경에서 확인한 것과 확인하지 못한 것 (정직한 기록)
- 확인함: 토큰 암호화 저장·복원(가짜 값으로 시험, 파일에 평문 없음), 토큰 가림 함수, 복사본에서 `setup → news → content → build → 시험 11개 묶음(330개 검사 전부 통과) → 감사 → stage`까지 이 순서로 실행되는 것, PowerShell 문법 검사.
- **확인하지 못함**: 실제 GitHub에서 브랜치·PR·이슈를 만드는 단계(저장소를 바꾸지 않으려고 만들어 보지 않았고, 이 환경에서는 Node가 GitHub API에 접속하지 못해 드라이런의 비교 단계도 끝까지 가지 못했습니다). 서식 차이 무시 로직과 보호 영역 검사도 실제 저장소와는 시험하지 못했습니다. **처음 실행은 `npm run auto:dry`로 한 뒤, 첫 실제 실행은 사람이 지켜보세요.**
- 이 환경에서 빌드한 결과가 게시본과 6바이트 달랐습니다(원인은 NEWS 등 데이터 영역의 서식으로 추정하지만 확인하지 못했습니다). 서식 무시 로직이 이를 걸러 주지 못하면, 첫 실행에서 내용이 같은 PR이 한 번 열릴 수 있습니다. 그 PR은 닫으세요.
- 작업 스케줄러 등록은 사용자 PC에서 직접 실행해야 합니다. PC가 꺼져 있으면 그 시각에는 실행되지 않고 켜질 때 한 번 실행됩니다(`StartWhenAvailable`). 로그인한 상태에서만 돌며 Windows PowerShell 5.1 기준입니다.
- 토큰이 만료되면 PR 단계가 401로 실패합니다. `reports\auto_*.txt`를 확인하세요(이 경우 이슈도 열리지 않을 수 있습니다).
- 학교·회사 프록시 환경에서 Node가 API에 접속하지 못하면 `NODE_USE_ENV_PROXY=1`과 `HTTPS_PROXY`를 설정해 보세요(Node 버전에 따라 지원 여부가 다릅니다).

## 클라우드 대안 (PC가 꺼져 있어도 도는 방식)
- GitHub Actions: `.github/workflows/monthly-audit.yml`(토큰 불필요, 실패 시 이슈), `weekly-news-copilot.yml`(저장소 Secret `COPILOT_PAT` 필요). 둘 다 아직 GitHub에서 실행해 보지 못했습니다. 저장소에 올리면 일정대로 돌기 시작하므로 `GITHUB_AUTOMATION_KO.md`를 먼저 읽으세요.
- Claude Code 예약 작업: 조직 소유자(Owner)가 GitHub 커넥터를 켜야 합니다(`CLAUDE_CODE_SETUP_KO.md`).
