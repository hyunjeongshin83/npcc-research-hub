import sys, re, json, glob, os
from openpyxl import Workbook
from openpyxl.styles import Font
repo, out = sys.argv[1], sys.argv[2]
wb = Workbook()
def sheet(ws, header, rows):
    ws.append(header)
    for c in ws[1]: c.font = Font(bold=True)
    for r in rows: ws.append(r)
    ws.freeze_panes = "A2"
# 1) literature candidate log
ws = wb.active; ws.title = "문헌 후보 로그"
rows = []
for f in sorted(glob.glob(os.path.join(repo, "reports/literature_*.md"))):
    # 날짜별 문헌 기록(literature_YYYY-MM-DD.md)만 읽는다. 같은 접두어의 다른 문서(예: literature_menu_legal_review_KO.md)는 건너뛴다.
    m = re.fullmatch(r"literature_(\d{4}-\d{2}-\d{2})\.md", os.path.basename(f))
    if not m: continue
    date = m.group(1)
    for line in open(f, encoding="utf-8"):
        if not line.startswith("| ") : continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cells[0] in ("탭",) or set(cells[0]) <= set("-: "): continue
        if len(cells) == 5: rows.append([date] + cells)
        elif len(cells) == 4: rows.append([date] + cells + [""])
sheet(ws, ["조회일", "탭", "식별자", "링크", "요지(초록 기준·근거 등급 미확인)", "사이트 반영"], rows)
n1 = len(rows)
# 2) review queue
ws = wb.create_sheet("검토 대기 목록")
rows = []
for line in open(os.path.join(repo, "reports/candidate_review_queue_KO.md"), encoding="utf-8"):
    if not line.startswith("| "): continue
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    if cells[0] == "#" or not cells[0].isdigit(): continue
    rows.append([int(cells[0])] + cells[1:])
sheet(ws, ["#", "탭", "식별자", "문장 앞부분", "검토 결과"], rows)
n2 = len(rows)
# 3) substances
ws = wb.create_sheet("확장 물질 DB")
data = json.load(open(os.path.join(repo, "data/substances_ext.json"), encoding="utf-8"))
items = data["rows"]
keys = ["CAS","한글명(미검증)","영문명","분류 코드","한글명 방식 코드","동의어","PubChem CID","비고","GHS H코드","다른 한글 표기"]
sheet(ws, keys, [[ ("; ".join(map(str,v)) if isinstance(v,list) else v) for v in (list(r)+[""]*10)[:10]] for r in items])
n3 = len(items)
ws = wb.create_sheet("안내")
for r in [["NPCC 연구 데이터베이스(임시) — 저장소 reports/·data/ 에서 생성"],["모든 문헌 후보는 근거 등급: 미확인. 사람이 1차 자료로 검증하기 전에는 사용하지 마십시오."],["한글 물질명은 미검증(규칙 변환·AI 번역)."],[f"문헌 후보 {n1}행 · 검토 대기 {n2}행 · 물질 {n3}행"]]: ws.append(r)
wb.save(out); print(n1, n2, n3, keys)
