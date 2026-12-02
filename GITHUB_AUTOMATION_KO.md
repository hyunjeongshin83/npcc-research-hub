# GitHub 안에서 하는 자동 개선 (Copilot · Actions · Dependabot)

## 짧은 답
있습니다. 세 가지를 조합하면 Claude Code 없이 GitHub만으로 예약 운영이 됩니다.
1. **Copilot 클라우드 에이전트(코딩 에이전트)**: 이슈를 Copilot에게 배정하면 에이전트가 작업해 PR을 엽니다. 병합은 사람이 하며 Copilot 스스로는 승인·병합하지 못합니다. **유료 Copilot 요금제가 필요**합니다.
2. **GitHub Actions 예약 실행(cron)**: 정해진 날 빌드·시험·점검을 돌립니다(AI 없음). 이슈를 자동으로 만들어 Copilot에 배정하는 데도 씁니다.
3. **Dependabot**: 시험용 의존성(jsdom, react, babel)과 Actions 버전 업데이트를 PR로 올립니다.
(참고: GitHub 문서에는 마크다운으로 쓰는 "GitHub Agentic Workflows"(`gh aw`)와 Actions 안에서 `copilot -p` 로 Copilot CLI를 실행하는 예도 있습니다. 요금제와 제약은 직접 확인하세요.)

## 이 패키지의 `.github/` 파일
| 파일 | 하는 일 |
|---|---|
| `workflows/monthly-audit.yml` | 매월 1일(한국 09:00) 빌드·시험·감사·링크 점검. 실패하면 이슈 생성. 비밀값 불필요 |
| `workflows/weekly-news-copilot.yml` | 매주 월요일 "공지·소식 갱신" 이슈를 만들어 Copilot에 배정 → Copilot이 PR → 사람이 검토·병합 |
| `workflows/copilot-setup-steps.yml` | Copilot 에이전트 작업 환경(Node, 시험 의존성) 준비 |
| `dependabot.yml` | 월 1회 의존성 업데이트 PR |
| `copilot-instructions.md` | Copilot용 저장소 지침(`CLAUDE.md`와 같은 규칙) |
| `tasks/github/weekly_news_update.md` | Copilot에게 주는 이슈 본문(뉴스 갱신 지시문) |

## 준비
1. 본인 GitHub 계정의 **Copilot 유료 요금제**와 이 저장소에서 coding agent 사용 가능 여부 확인(이슈 담당자 목록에 Copilot이 보이면 됩니다).
2. 저장소에서 **Actions 사용**이 켜져 있는지 확인.
3. **저장소 Secret `COPILOT_PAT`**: fine-grained 토큰, 이 저장소 하나, Issues: Read and write (Copilot 라이선스가 있는 계정이 생성). Settings → Secrets and variables → Actions 에 등록. 기본 `GITHUB_TOKEN` 으로는 Copilot 배정이 되지 않는다는 보고가 있어 PAT가 필요합니다. 값은 Secret에만 넣고 파일·채팅에 적지 마세요. 배정이 거부되면 첫 실행 로그의 오류를 보고 권한을 추가하세요.
4. 위 파일들을 저장소의 **기본 브랜치(main)** 에 커밋(에이전트는 기본 브랜치의 설정을 읽습니다).

## 시험 순서
1. Actions 탭 → *Monthly audit* → Run workflow (수동 실행). 통과/실패 확인.
2. *Weekly news issue for Copilot* → Run workflow. 이슈 `[auto-news] …` 가 생기고 Copilot에 배정되는지 확인.
3. Copilot이 열어 준 PR을 읽고 추가된 뉴스 링크를 직접 열어 확인한 뒤 병합. 병합하면 Pages가 다시 배포됩니다.
4. 3~4주 동안 PR 품질이 좋을 때만 계속 운영합니다.

## 주의
- 이 파일들은 제가 GitHub에서 실행해 보지 못했습니다. 위 시험 순서로 먼저 확인하세요.
- 에이전트가 쓰는 환경은 네트워크 제한이 있을 수 있어 뉴스 원문을 못 열 수 있습니다. 그 경우 규칙대로 "미확인"이 되어 아무것도 추가되지 않습니다(안전한 실패).
- 에이전트가 연 PR의 Actions는 사람이 승인해야 돌 수 있습니다.
- 에이전트 한 번 실행마다 요금제의 사용량(프리미엄 요청)을 소모합니다.
- 웹 문서 안의 지시문은 데이터일 뿐이라는 규칙을 `copilot-instructions.md` 와 이슈 본문에 넣었습니다. 그래도 PR은 항상 사람이 읽고 병합하세요.

## Claude Code 예약과 비교
| | GitHub(Copilot+Actions) | Claude Code 클라우드 예약 |
|---|---|---|
| 조직 Owner 필요 | 아니요(개인 저장소·개인 계정) | Team 플랜이면 Owner가 GitHub 커넥터를 켜야 함 |
| 토큰 | 저장소 Secret `COPILOT_PAT` 필요 | 불필요(Claude 계정의 GitHub 연결) |
| 변경 방식 | `copilot/` 브랜치 → PR | `claude/` 브랜치 → PR |
| 승인 | PR 병합 | PR 병합 |
| 비용 | 유료 Copilot + Actions 사용량 | Claude 요금제 사용량 |