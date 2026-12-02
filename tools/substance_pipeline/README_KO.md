# 물질 DB 확장 파이프라인 (KOSHA · PubChem → 사이트)

사이트의 독성물질 검색을 75종에서 수천~2만 종으로 늘리기 위한 도구 모음입니다.
**원칙은 그대로입니다: 새로 들어가는 물질에는 식별 정보(CAS·이름·출처 ID)와 원문 링크만 넣고, 독성·응급 대처·치료 문장은 넣지 않습니다.**

> 시험 상태(2026-11-27): 가짜 응답 단위 시험 22개 통과. PubChem 단계는 실서버에서 실행했습니다(CAS 5개 확인, 기존 75종 대조 73/75 확인, HSDB 5,406건 수집 → 확장 DB 5,315행 생성).
> **KOSHA 단계는 아직 실서버에서 실행하지 못했습니다**(인증키가 필요하고 data.go.kr 접속은 샌드박스 허용 목록에 없음). `--probe` 로 먼저 확인해 주세요.

## 진행 순서

| 순서 | 할 일 | 누가 | 필요한 것 |
|---|---|---|---|
| 0 | 접속 경로·허용 목록 확인 | 사용자(관리자) | 아래 '0단계' (KOSHA를 샌드박스에서 할 때만) |
| 1 | KOSHA 인증키 신청 → 물질 목록 수집 | 사용자 PC | 공공데이터포털 계정, Python 3 |
| 2 | PubChem 수집(영문명·동의어·CID·GHS H코드) | Claude 샌드박스(셸 도구) 또는 사용자 PC | PubChem 접속 |
| 3 | 한글명 자동 변환 | 3·4단계에서 자동 | (선택) LLM 사용 시 모델 접근 |
| 4 | 합치기 → `substances_ext.json` 생성 | 아무 곳 | 1~2단계 산출물 |
| 5 | 사이트에 올리기 | 사용자 | GitHub 저장소 |

### 0단계. 네트워크와 허용 목록

- 샌드박스의 **Python 커널에는 프록시 설정이 없어** 외부 접속이 안 되지만, **PowerShell(셸) 도구에서는 PubChem 접속이 됩니다**(2026-11-27 확인: HTTP 200, 프록시 환경변수 있음).
  이전에 'PubChem·GitHub까지 막혀 있다'고 본 것은 Python 커널만 시험한 결과였습니다. 외부 접속이 필요한 작업은 셸 도구에서 실행합니다.
- 허용 목록은 조직 관리자가 관리합니다(앱의 Settings → Domain Allowlist). KOSHA OpenAPI를 샌드박스에서 직접 부르려면 관리자에게 아래 도메인을 요청해야 합니다.
  도메인 이름만 적습니다(`https://`, 경로 제외).

  | 도메인 | 용도 |
  |---|---|
  | apis.data.go.kr | KOSHA 물질안전보건자료 OpenAPI (샌드박스에서 수집할 때만 필요) |
  | www.data.go.kr | 공공데이터포털 활용신청 문서 열람 (선택) |
  | hyunjeongshin83.github.io | 게시된 사이트 확인 (선택) |

  KOSHA 수집을 사용자 PC에서 하면 위 요청은 필요 없습니다. PubChem(pubchem.ncbi.nlm.nih.gov)은 이미 접속됩니다.

### 1단계. KOSHA 인증키와 목록 수집 (사용자 PC)

1. 공공데이터포털(data.go.kr) 로그인 → 「한국산업안전보건공단_물질안전보건자료 조회 서비스」(데이터 15157612) → **활용신청**.
   개발계정은 자동 승인이고 일일 호출 한도는 2,000회입니다(포털 안내 기준).
2. 마이페이지에서 **일반 인증키(Decoding)** 를 복사합니다. 파일이나 채팅에 붙여 넣지 마세요.
3. PowerShell에서(이 폴더로 이동한 뒤):
   ```
   $env:DATA_GO_KR_KEY="복사한인증키"
   python kosha_fetch.py --probe
   ```
   `kosha_probe_list.xml`(인증키는 들어 있지 않음)과 화면에 나온 '응답 필드'를 확인합니다. 필드 이름이 다르면 `--map '{"name_ko":"실제필드명"}'` 로 맞춥니다.
4. `python kosha_fetch.py --mode dash` → `kosha_msds_list.csv`. `'-'` 검색으로 전체가 안 나오면 `--mode syllables`(호출 수 많음).
5. 완료되면 `Downloads` 폴더에 두고 알려 주세요. 제가 읽어서 이어 가겠습니다.

엔드포인트(`apis.data.go.kr/B552468/msdschem1/getChemList001`, 구버전 `msdschem/getChemList`)는 공식 문서 대신 제3자 코드 저장소의 기록을 근거로
둔 후보입니다. 스크립트가 둘 다 시도하고 어떤 것이 응답했는지 출력합니다. 검색어 규칙(`searchWrd`, `searchCnd`)도 추정이라 `--probe` 결과로 확인해야 합니다.

### 2단계. PubChem 대조

```
python pubchem_fetch.py --smoke                                   # CAS 5개로 형식 확인
python pubchem_fetch.py --cas-csv kosha_msds_list.csv --cas-col cas --ghs --out pubchem_substances.jsonl
python pubchem_fetch.py --hsdb --ghs --out pubchem_hsdb.jsonl --workers 4   # HSDB 수록 화합물 약 5.4천 건 (PUG-View 'CAS' 주석 목록 사용)
```
- CAS가 동의어 목록에 실제로 있는 CID만 `verified`로 채택합니다(이름 검색만 맞은 경우는 제외).
- 초당 약 4회 이하, 중단 후 다시 실행하면 이어서 진행합니다. `--cas-csv` 는 물질당 3~4회 호출하므로 2만 건이면 몇 시간 걸립니다.
- `--hsdb` 는 PubChem PUG-View 의 'CAS' 주석 목록에서 출처가 HSDB 인 항목만 읽습니다(주석 5,816건 → CAS 체크섬·CID 연결이 확인된 5,406건). 약 40분 걸립니다(스레드 4개, 초당 약 2건).
- GHS H코드는 PubChem이 보여 주는 ECHA 분류·표시 신고 요약에서 **신고자의 50% 이상이 보고한 코드**만 담습니다(여러 출처의 합집합은 과대 표시되어 쓰지 않음). 비율 정보가 없는 물질은 비워 둡니다. 법적 분류가 아닙니다.

### 3단계. 한글명 자동 변환 (`ko_names.py`)

우선순위는 다음과 같습니다. 위쪽이 있으면 아래는 쓰지 않습니다.

1. `kosha` — KOSHA 목록의 국문명(원문, 변환 아님)
2. `curated` — 검토자가 정한 이름(`ko_overrides.csv`의 `cas,ko`)과 기존 수록명
3. `pubchem` — PubChem 동의어에 이미 있는 한글 표기
4. `rule` — 사전+규칙 변환. 이름 전체가 사전으로 100% 설명될 때만 출력하고, 아니면 비웁니다(결정적·재현 가능).
5. `ai` — LLM 번역(선택, `--ai anthropic --model <모델ID>`, 환경변수 `ANTHROPIC_API_KEY`). 한글 포함·길이·라틴 문자 검사를 통과하고 신뢰도가 high/medium인 것만 채택합니다.
6. 없음 — 영문명만 표시

4~5번은 사이트에서 **'자동 변환(미검증)'** 으로 표시됩니다. `--ai-alt` 를 쓰면 규칙으로 변환한 이름에도 AI 번역을 받아, 표기가 다르면 '다른 한글 표기'로 함께 수록하고 검색되게 합니다(실측: HSDB 5,337행 중 규칙 1,817 / AI 2,972 / 영문명만 526, 다른 표기 358). 검색용 보조 이름이고, CAS와 영문명이 항상 함께 보입니다.
표기 관행이 달라도 찾을 수 있도록(디/다이, 포름/폼 등) 검색은 변이를 통일해 비교합니다(`ko_search_key`, 사이트의 `nk()`).

`build_report.json` 의 `translation_eval_vs_kosha` 가 규칙(및 AI 표본)의 한글명을 KOSHA 국문명과 비교한 일치율을 알려 줍니다.
`ko_review.csv` 는 자동으로 만든 이름 목록이니 검토자가 `confirmed_ko` 를 채워 `ko_overrides.csv`(열: `cas,ko`)로 되먹임하세요.

### 4단계. 합치기

```
python build_ext_db.py --kosha kosha_msds_list.csv --pubchem pubchem_substances.jsonl --out substances_ext.json [--ai anthropic --model <모델ID>] [--overrides ko_overrides.csv]
```
이미 사이트에 있는 75종(`curated_core.json`)과 CAS가 같은 항목은 제외됩니다. 체크섬이 틀린 CAS는 버리고 건수를 보고서에 적습니다.

### 5단계. 사이트에 올리기

- 기본: `index.html` 과 **같은 폴더에 `substances_ext.json` 을 함께 올립니다.** 사이트가 열릴 때 자동으로 읽습니다(파일이 없으면 기존 75종만 보임).
- 파일 하나로만 배포하려면: `python inject_ext_db.py index.html substances_ext.json index_embedded.html` 후 `index_embedded.html` 을 `index.html` 로 올립니다.
- 크기 참고: 시험용 6천 행이 약 0.5 MB(JSON)였습니다. 2만 행이면 대략 2~3 MB로 예상합니다(동의어·H코드 양에 따라 다름).
- 목록 화면은 24개씩 보이고 '더 보기'로 넓힙니다.

## 기본 제외 항목

`build_ext_db.py` 는 화학무기금지협약(CWC) 1군 화학작용제, 신경작용제·BZ·겨자 계열의 직접 전구체, 선택 독소(총 22개 CAS, 코드의 `RESTRICTED_CAS`)를 공개 사이트용 파일에서 기본으로 뺍니다.
이름·CAS는 공개 식별자이지만 공개 서비스에 올릴지는 센터·기관이 판단할 사항이기 때문입니다. 포스젠·시안화수소·DMMP·티오디글리콜처럼 산업에서 흔하고 중독 정보에서 자주 다루는 물질은 남깁니다.
기관 판단 후 포함하려면 `--include-restricted` 를 쓰세요. 제외 건수는 `build_report.json` 의 `excluded_restricted_agents` 에 기록됩니다.

## 실측 결과 (2026-11-27~30, 샌드박스에서 실행)

- PubChem `--smoke`: CAS 5개 모두 확인, H코드 응답 형식 확인(ECHA 신고 요약은 'H225 (> 99.9%)' 형태 → 신고자 50% 이상만 채택).
- 기존 75종 CAS 대조: 73종이 동의어에 CAS가 있는 CID로 확인. 2종(자일렌 혼합물 1330-20-7, 석면 1332-21-4)은 PubChem 검색 결과 없음. 이름 유사도가 낮았던 4종은 모두 표기 차이(DEHP, 아스피린, Kathon 혼합물)이거나 이미 알려진 식별 주의 항목(PHMG 57028-96-3은 다른 구조로 해석됨)이었습니다.
- HSDB 목록: PUG-View 'CAS' 주석 목록 6개 페이지에서 HSDB 5,816건, CAS 체크섬·CID 연결을 통과한 5,406건. 전부 CAS가 동의어에 있거나(5,339건) HSDB 이름이 PubChem 이름·동의어와 일치(67건)해 교차 확인됨. 서로 다른 CAS가 같은 CID를 공유하는 경우가 있어 고유 CID는 5,373개입니다(염·수화물이 모체 CID로 연결됨).
- 수집 중 중계 프록시의 502 오류로 중단된 적이 있어(4,889건 시점) 같은 명령을 다시 실행해 이어받았습니다. 이어받기는 CAS 기준입니다.
- 규칙과 AI의 교차 일치도(표본 357건, 표기 변이 통일 후): 85.2%. 불일치는 대부분 표기 관행(아세트산에틸/에틸아세테이트, 사염화백금/백금테트라클로라이드)이었고, 규칙의 오분절 몇 건(methylone → 메틸온, peracetic acid → 퍼아세트산)은 사전을 고쳐 막았습니다. 이것은 두 방법의 일치도이지 정답 대조가 아닙니다. KOSHA 국문명으로 하는 정확도 평가는 KOSHA 목록을 받은 뒤 `build_report.json` 이 자동으로 계산합니다.

## 시험

```
python -m unittest discover -s tests
```
가짜 응답으로 다음을 확인합니다: CAS 체크섬, 동의어 선별, 규칙 변환 18개 예시와 모르는 이름 거부, LLM 출력 검증·캐시, PubChem 검증/미검증/없음 처리, HSDB 목록(방식 A), 재개 동작, KOSHA 응답 파싱·오류 코드·인증키 비노출, 병합(중복 제외·우선순위).

## 한계

- 규칙 사전은 처음에 대표 물질 75종을 보며 다듬었지만, HSDB 5,337행에서 실제 적용 범위는 규칙 1,817행(34%)이었고 나머지는 AI 또는 영문명만입니다.
- LLM 번역은 같은 물질도 표기가 흔들립니다(예: 프로판/프로페인). 상위 모델에서 일관성이 나았지만 오답(예: 과불화옥탄산을 과플루오로옥탄산으로)도 있었으므로 '미검증' 표시를 유지합니다.
- 이름·CAS가 맞는지는 KOSHA(원문)와 PubChem(동의어에 CAS 존재)로만 확인합니다. 독성 판단 자료가 아닙니다.
