# 외부 데이터 소스(API) 등록부

새 데이터 소스는 B 영역(사람 승인 후 반영)입니다. 이 문서는 등록·신청 현황만 기록하며 키 값은 절대 적지 않습니다.

| 소스 | 링크 | 상태 | 키 보관 |
|---|---|---|---|
| EPA CTX(CompTox) API | https://www.epa.gov/node/290114 | 2026-12-04 ccte_api@epa.gov 로 키 요청 메일 발송, 회신 대기 | 환경변수 `EPA_CTX_KEY` |
| 식약처 의약품 제품 허가정보 (data.go.kr 15095677) | https://www.data.go.kr/data/15095677/openapi.do?format=md | 활용신청 필요(사람) | 환경변수 `DATA_GO_KR_KEY` |
| 물질안전보건자료 조회 서비스 (data.go.kr 15157612) | https://www.data.go.kr/data/15157612/openapi.do | 활용신청 필요(사람) | 동일 |
| 유독물 GHS 정보 조회 서비스 (data.go.kr 15149423) | https://www.data.go.kr/data/15149423/openapi.do?format=md | 활용신청 필요(사람) | 동일 |

규칙: 키는 환경변수·Secret 에만 두고 파일·로그·PR·채팅에 쓰지 않는다. 브라우저(공개 페이지)에 키를 넣지 않고 수집은 서버/스크립트에서만 한다. 수집 결과는 식별자(CAS/CID)와 출처 링크만, 근거 등급 "미확인"으로 시작한다. 제한 물질(`RESTRICTED_CAS`)은 제외한다. CAS 없이 CID/DTXSID 만 있는 레코드는 CAS 로 확인될 때까지 보류하고, 제한 물질 목록과 대조되기 전에는 공개 데이터에 넣지 않는다.
