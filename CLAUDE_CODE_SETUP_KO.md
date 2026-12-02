# Claude Code 클라우드 예약 작업 등록 가이드

## 0. 요약
- 예약 작업 = **프롬프트 + 저장소 + 환경**. Anthropic 클라우드에서 실행되고, 매 실행마다 저장소를 기본 브랜치에서 새로 복제합니다. 변경은 기본적으로 `claude/` 접두사 브랜치에만 올라가므로 **PR 병합이 곧 승인**입니다.
- 이 패키지의 클라우드용 프롬프트(`tasks/cloud/`)는 **토큰이 필요 없습니다**(GitHub 연결은 Claude 계정 쪽에서 처리).
- 만들고 관리하는 곳: `claude.ai/code/routines`(New task) 또는 CLI 의 `/schedule`. 기능 이름이 routines → scheduled tasks 로 바뀌는 중인 연구 미리보기라 화면이 조금 다를 수 있습니다. 최소 실행 간격은 1시간이며 요금제별 일일 실행 한도가 있을 수 있습니다.

## 1. 먼저 필요한 것 (Owner)
1. 조직 **Owner** 가 *Organization settings > Connectors* 에서 **GitHub 커넥터**를 켭니다. 켠 뒤 `claude.ai/code` 를 새로고침하고 처음 단계부터 다시 시작합니다. *Organization settings > Claude Code* 의 Quick setup 토글은 선택 사항입니다.
2. Team 플랜의 일반 멤버는 이 메뉴가 보이지 않습니다. Owner 에게 요청하세요(아래 요청문).
3. 조직 소유 저장소에는 Claude GitHub App 설치가 필요하며, 소유자가 아니면 GitHub 가 소유자에게 설치 요청을 보내고 승인 전까지 쓸 수 없습니다. 이 저장소(`hyunjeongshin83/npcc-research-hub`)는 개인 계정 소유이므로, 어떤 연결 방식이 필요한지는 화면 안내를 따르세요.
4. 실행 시점에 GitHub 연결이 없거나 만료되면 **최대 72시간 동안 실행을 건너뛰고**, 그 안에 다시 연결하면 자동 재개됩니다. 72시간이 지나면 작업이 꺼져 직접 다시 켜야 합니다.

**Owner 에게 보낼 요청문**
> Claude Code 의 예약 작업(Scheduled tasks)을 쓰려고 합니다. Organization settings > Connectors 에서 GitHub 커넥터를 켜 주실 수 있을까요? (Claude Code 의 Quick setup 토글은 선택 사항입니다.) 켜 주시면 제가 claude.ai/code 를 새로고침해 이어서 설정하겠습니다. 대상 저장소는 개인 계정의 hyunjeongshin83/npcc-research-hub 이고, 작업은 사이트 뉴스·점검 보고서를 PR 로만 올립니다.

## 2. 저장소에 프로젝트 올리기
예약 작업은 저장소를 복제해서 일하므로, 이 패키지의 파일이 GitHub 저장소에 있어야 합니다. `npcc_repo_overlay.zip`(저장소 루트에 그대로 풀 수 있는 구성)을 쓰세요.
```
git clone https://github.com/hyunjeongshin83/npcc-research-hub.git
cd npcc-research-hub
# npcc_repo_overlay.zip 을 이 폴더에 풀기 (index.html, substances_ext.json 은 이미 있으니 덮어쓰지 마세요)
git add .
git commit -m "Add automation project (scripts, tests, prompts, data)"
git push
```
- 공개 저장소입니다. 토큰·키는 들어 있지 않습니다(점검함). **승인 전 초안은 `inbox/pending/` 에 두어도 `.gitignore` 로 올라가지 않지만, 확인하세요.** 승인된 문안(`inbox/approved/`)은 곧 공개됩니다.

## 3. 웹에서 등록 (권장)
`claude.ai/code/routines` → **New task**. 작업마다 아래처럼 입력합니다.

| 항목 | 값 |
|---|---|
| Repository | `hyunjeongshin83/npcc-research-hub` |
| 프롬프트 | 아래 표의 파일 **내용을 그대로 붙여넣기**(저장소 파일을 읽게 하지 마세요: 에이전트가 스스로 지시문을 바꿀 수 있습니다) |
| Environment — 설정 스크립트 | `scripts/setup_cloud_env.sh` 내용(`npm --prefix tests install`) |
| Environment — 환경 변수 | 없음(토큰 불필요) |
| Environment — 네트워크 | 기본값으로 시작. 뉴스 원문이나 npm 을 열 수 없다는 보고가 나오면 수준을 올림 |
| 권한 | **Allow unrestricted branch pushes 는 끔(기본)** |
| 커넥터 | 불필요한 것은 제거 |

| 작업 | 프롬프트 파일 | 주기(시간대는 본인 시간대로 입력) |
|---|---|---|
| 주간 뉴스 | `tasks/cloud/weekly_news_update.md` | 매주 월 09:00 |
| 주간 도구·DB 탐색 | `tasks/cloud/weekly_tool_scout.md` | 매주 수 09:00 |
| 월간 승인 문안 반영 | `tasks/cloud/monthly_content_intake.md` | 매월 1일 09:00 |
| 월간 점검·분기 안전 | `tasks/cloud/monthly_audit_and_safety.md` | 매월 1일 10:00 |

월간 주기가 선택지에 없으면 "매주 월요일"로 두고 프롬프트 맨 앞에 한 줄을 추가하세요: *"오늘이 이 달의 첫 월요일이 아니면 아무것도 하지 않고 종료한다."*

## 4. CLI 로 등록 (`/schedule`)
Claude Code 세션에서 `/schedule` 을 입력하고 대화로 설정하거나 한 줄로 시작할 수 있습니다. 예:
```
/schedule 매주 월요일 오전 9시(한국 시간)에 저장소 hyunjeongshin83/npcc-research-hub 에서 실행. 지시문은 내가 붙여넣는 tasks/cloud/weekly_news_update.md 내용
```
`/schedule list` 로 목록, `/schedule run` 으로 즉시 실행, `/schedule update` 로 수정합니다. CLI 로 만든 작업도 웹 화면에 같이 보입니다.

## 5. 첫 실행 확인
1. 웹의 **Run now** 로 시험 실행.
2. 저장소에 `claude/…` 브랜치가 생겼는지, PR 이 열렸는지 확인(PR 이 자동으로 열리지 않으면 브랜치에서 직접 PR 을 만듭니다).
3. PR 의 `reports/run_*.md` 와 추가된 뉴스 링크를 직접 열어 확인한 뒤 병합. 병합하면 GitHub Pages 가 다시 배포됩니다.
4. 3~4주 동안은 반드시 사람이 PR 을 읽고 병합합니다.

## 6. (선택) main 에 바로 올리기
충분히 신뢰가 쌓인 뒤에만, 작업 설정에서 **Allow unrestricted branch pushes** 를 켜고 주간 뉴스 프롬프트의 마지막 단계를 "main 에 직접 푸시"로 바꿉니다. GitHub 의 branch protection 이 켜져 있으면 그 규칙이 우선합니다. 의료·명칭·개인정보 관련 작업에는 켜지 마세요.

## 7. 문제 해결
- 변경이 `main` 이 아니라 `claude/…` 로만 올라온다 → 정상(기본 안전장치).
- 실행이 건너뛰어진다 → GitHub 연결 만료 가능성. 72시간 안에 다시 연결.
- `npm test` 가 멈추거나 실패 → 프롬프트 규칙대로 사이트 파일은 건드리지 않고 보고서만 올라옵니다. 보고서의 원인을 확인하세요.
- 뉴스 원문을 못 연다 → 규칙대로 "미확인"이 되어 추가되지 않습니다. 네트워크 수준을 확인하세요.
- 너무 자주 돈다/한도 초과 → 주기를 줄이세요.

## 8. 내 PC 에서 돌리는 대안
Owner 가 커넥터를 켜 주지 않는 경우: AI 없는 점검은 `scripts/scheduled_audit.ps1` + Windows 작업 스케줄러(`AUTONOMOUS_SCHEDULE.md` 4번), AI 작업은 GitHub 안의 방식(`GITHUB_AUTOMATION_KO.md`)을 쓸 수 있습니다. Claude Code CLI 를 PC 작업 스케줄러에서 비대화식으로 돌리는 방법은 옵션이 버전에 따라 달라 제가 확인하지 못해 스크립트를 만들지 않았습니다.