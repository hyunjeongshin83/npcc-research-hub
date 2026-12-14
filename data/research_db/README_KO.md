# NPCC 연구 데이터베이스 (임시)

자동운영이 Google Drive 용량 부족으로 올리지 못하던 임시 연구 DB를 저장소에 둡니다.

- 파일: `npcc_research_db_2026-12-14.xlsx` (탭 4개: 문헌 후보 로그 450행, 검토 대기 목록 69행, 확장 물질 DB 5,315행, 안내)
- 만든 방법: `python3 tools/research_db/build_db.py . data/research_db/<파일명>.xlsx` (원본은 `reports/literature_*.md`, `reports/candidate_review_queue_KO.md`, `data/substances_ext.json`)
- 모든 문헌 후보는 **근거 등급: 미확인**입니다. 사람이 1차 자료로 검증하기 전에는 사용하지 마십시오. 한글 물질명은 미검증입니다.
- 이 저장소는 공개입니다. 이미 저장소에 공개된 자료만 묶었고, 개인·건강 정보와 내부 문서는 넣지 않습니다.
