# inbox — 사람이 승인한 실제 문안만 두는 곳

AI(예약 작업)는 **`approved/` 안의 파일만** 읽어 사이트에 반영할 초안을 만듭니다. `pending/` 은 읽지 않습니다. 문안을 지어내지 않습니다.

| 폴더 | 용도 |
|---|---|
| `pending/` | 작성 중인 메모·초안(AI가 읽지 않음) |
| `approved/` | 센터(교수님)가 **확정한** 문안. 여기에 넣는 것이 곧 승인입니다 |

## 파일 형식 (UTF-8, 파일명 고정)
- `approved/intro.md` — 센터 소개 문안(자유 형식). *현재는 AI가 소스 위치를 알려 주면 사람이 반영*
- `approved/greeting.md` — 센터장 인사말. *동일*
- `approved/areas.csv` — 연구 분야: `no,title,desc` (예: `01,분야 이름,한두 문장 설명`)
- `approved/publications.csv` — 연구 성과: `year,type,title,venue` (type 은 `논문`/`연구과제`/`데이터`, venue 에 학술지·DOI 또는 과제기관)
- `approved/notices.csv` — 센터 공지: `date,title,url` (date 는 `YYYY.MM.DD`, url 은 https 주소 필수)

AI는 확정 문안을 `data/areas.json`, `data/papers.json`, `data/news.json`(tag `공지`)로 옮기고 `npm run content`·`npm run news` 후 빌드·시험·감사를 돌려 **초안**을 만듭니다. 게시는 사람이 승인한 뒤에 합니다.