# 월간 작업: 승인된 실제 문안 반영 초안 (게시 안 함)

작업 폴더: 이 패키지 루트. 먼저 CLAUDE.md 를 읽고 규칙을 따른다. 한국어로 보고한다.

목표: 사람이 `inbox/approved/` 에 넣은 **확정 문안만** 사이트에 반영하는 초안을 만든다. 문안을 지어내지 않는다.

1. `inbox/approved/` 의 파일만 읽는다(형식은 `inbox/README.md`). 파일이 없으면 "반영할 승인 문안 없음"으로 보고하고 종료한다. `inbox/pending/` 은 읽지 않는다.
2. 연구 분야 → `data/areas.json`, 연구 성과 → `data/papers.json`, 공지 → `data/news.json`(tag "공지", url 필수)으로 옮긴다. 문장은 사람이 쓴 그대로 두고, 오탈자는 고치지 말고 제안으로만 적는다.
3. 논문은 DOI/원문을 열어 제목·연도·학술지가 맞는지 확인한다. 틀리면 반영하지 말고 보고한다.
4. 센터 소개(`intro.md`)와 인사말(`greeting.md`)은 현재 소스의 템플릿 문구라서 수정하지 말고, `reports/` 에 "수동 반영 필요: 위치와 문안"으로 적는다.
5. `npm run news && npm run content && npm run build && npm test && npm run audit -- --strict` 를 실행한다. 실패하면 중단하고 원인을 적는다.
6. **통과해도 게시하지 않는다.** `reports/content_intake_YYYY-MM.md` 에 바뀐 내용, 확인 방법, 되돌리는 방법을 적고 사람이 `npm run publish` 로 승인하도록 안내한다.

금지: 토큰 출력·저장, 문안 창작·윤문, 의료 문구 추가, 개인정보 기록.