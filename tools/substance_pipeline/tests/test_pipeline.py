# -*- coding: utf-8 -*-
"""오프라인 단위 시험. 가짜 응답(시험 전용 고정 자료)으로 로직만 검증합니다. 실서버 응답 형식은 --smoke / --probe 로 별도 확인하세요."""
import io, json, os, sys, tempfile, unittest, urllib.error, csv
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import ko_names as KN, common, pubchem_fetch as PF, kosha_fetch as KF, build_ext_db as BD

def _read(p):
    with open(p, encoding="utf-8") as fh: return fh.read()
def _lines(p): return _read(p).splitlines()

class TestCommon(unittest.TestCase):
    def test_cas(self):
        self.assertTrue(common.cas_valid("67-64-1")); self.assertTrue(common.cas_valid("7732-18-5"))
        self.assertFalse(common.cas_valid("67-64-2")); self.assertFalse(common.cas_valid("abc"))
    def test_syn(self):
        s = common.pick_synonyms(["Acetone", "67-64-1", "NSC-406", "UNII-1364PS73AF", "dimethyl ketone", "아세톤", "2-Propanone", "ACETONE"], "Acetone")
        self.assertNotIn("67-64-1", s); self.assertNotIn("아세톤", s); self.assertNotIn("acetone", [x.lower() for x in s])
        self.assertIn("dimethyl ketone", s)

class TestKo(unittest.TestCase):
    CASES = {"Acetone":"아세톤","Dichloromethane":"디클로로메탄","Sodium hydroxide":"수산화나트륨","Carbon monoxide":"일산화탄소",
             "Ethyl acetate":"아세트산에틸","Vinyl chloride":"염화비닐","Ethylene oxide":"산화에틸렌","Dibutyl phthalate":"프탈산디부틸",
             "Copper(II) sulfate":"황산구리(II)","N,N-Dimethylformamide":"N,N-디메틸포름아미드","Benzo[a]pyrene":"벤조[a]피렌",
             "propan-2-ol":"프로판-2-올","2,4-Dichlorophenoxyacetic acid":"2,4-디클로로페녹시아세트산","Bisphenol A":"비스페놀 A",
             "n-Hexane":"n-헥산","O-Xylene":"o-자일렌","P-Cresol":None,"Acetylene":"아세틸렌","Hydrogen sulfide":"황화수소","Carbon tetrachloride":"사염화탄소","Sodium percarbonate":"과탄산나트륨"}
    def test_rule(self):
        for en, ko in self.CASES.items():
            if ko is not None: self.assertEqual(KN.rule_translate(en), ko, en)
        self.assertEqual(KN.rule_translate("O,O-Diethyl phosphate"), "인산O,O-디에틸")
        self.assertEqual(KN.rule_translate("O-Toluidine"), None)                    # 사전에 없는 이름은 비움
        self.assertEqual(KN.rule_translate("p-Cymene"), None)
        self.assertIsNone(KN.rule_translate("Methylone"))                            # methyl+one 오분절 금지
        self.assertEqual(KN.rule_translate("4-Tert-octylphenol"), "4-tert-옥틸페놀")
        self.assertEqual(KN.rule_translate("Peracetic Acid"), "과아세트산")
        self.assertEqual(KN.rule_translate("Butanone"), "부탄온")
    def test_rule_refuses_unknown(self):
        for en in ["Chlorpyrifos", "Glyphosate", "Dichlorvos", "Semaglutide", "Zzzzyl widget", "Ethyne", "Vinylene carbonate"]:
            self.assertIsNone(KN.rule_translate(en), en)
    def test_valid_ko(self):
        self.assertTrue(KN.valid_ko("N,N-디메틸포름아미드")); self.assertTrue(KN.valid_ko("tert-부틸알코올"))
        self.assertFalse(KN.valid_ko("Acetone")); self.assertFalse(KN.valid_ko("")); self.assertFalse(KN.valid_ko("아세톤 (acetone, a ketone solvent)"))
        self.assertFalse(KN.valid_ko("<b>아세톤</b>"))
    def test_resolve_priority(self):
        self.assertEqual(KN.resolve_ko("67-64-1","Acetone",kosha_ko="아세톤(KOSHA)",curated_ko="X"), ("아세톤(KOSHA)","kosha"))
        self.assertEqual(KN.resolve_ko("67-64-1","Acetone",curated_ko="검토명"), ("검토명","curated"))
        self.assertEqual(KN.resolve_ko("67-64-1","Acetone",synonyms=["아세톤","acetone"]), ("아세톤","pubchem"))
        self.assertEqual(KN.resolve_ko("67-64-1","Acetone"), ("아세톤","rule"))
        self.assertEqual(KN.resolve_ko("1-1-1","Chlorpyrifos", ai={("1-1-1","Chlorpyrifos"):("클로르피리포스","medium")}), ("클로르피리포스","ai"))
        self.assertEqual(KN.resolve_ko("1-1-1","Chlorpyrifos"), (None,None))
    def test_llm_validation_and_cache(self):
        calls = []
        def fake(prompt):
            calls.append(prompt)
            return json.dumps([{"i":0,"ko":"클로르피리포스","conf":"high"},{"i":1,"ko":"Glyphosate","conf":"high"},{"i":2,"ko":"디클로르보스","conf":"low"},{"i":3,"ko":None,"conf":None}], ensure_ascii=False)
        with tempfile.TemporaryDirectory() as d:
            tr = KN.LLMTranslator(fake, cache_path=os.path.join(d, "c.json"), batch=10)
            items = [("2921-88-2","Chlorpyrifos"),("1071-83-6","Glyphosate"),("62-73-7","Dichlorvos"),("0-0-0","Unknown")]
            r = tr.translate(items)
            self.assertEqual(r, {("2921-88-2","Chlorpyrifos"):("클로르피리포스","high")})   # 라틴 출력·low·null 제외
            tr.translate(items); self.assertEqual(len(calls), 1)                              # 캐시 재사용
    def test_llm_parallel_matches_serial(self):
        def fake(prompt):
            items = json.loads(prompt.split("입력:\n", 1)[1])
            return json.dumps([{"i": it["i"], "ko": "시험" + it["cas"].replace("-", "가"), "conf": "high"} for it in items], ensure_ascii=False)
        items = [(f"{i}-00-0", f"Name {i}") for i in range(1, 101)]
        with tempfile.TemporaryDirectory() as d:
            a = KN.LLMTranslator(fake, cache_path=os.path.join(d, "a.json"), batch=7, workers=1).translate(items)
            b = KN.LLMTranslator(fake, cache_path=os.path.join(d, "b.json"), batch=7, workers=4).translate(items)
        self.assertEqual(a, b); self.assertEqual(len(b), 100)
    def test_search_key(self):
        self.assertEqual(KN.ko_search_key("클로로폼"), KN.ko_search_key("클로로포름"))
        self.assertEqual(KN.ko_search_key("다이메틸 폼아마이드"), KN.ko_search_key("디메틸포름아미드"))

def _fake_http(routes):
    class R(io.BytesIO):
        def __enter__(self): return self
        def __exit__(self, *a): return False
    def opener(req, timeout=0):
        url = req.full_url if hasattr(req, "full_url") else req
        for frag, payload in routes:
            if frag in url:
                if payload is None: raise urllib.error.HTTPError(url, 404, "nf", {}, None)
                return R(payload if isinstance(payload, bytes) else json.dumps(payload).encode())
        raise urllib.error.HTTPError(url, 404, "nf", {}, None)
    return opener

class TestPubChem(unittest.TestCase):
    def setUp(self):
        self.routes = [
          ("compound/name/67-64-1/cids", {"IdentifierList":{"CID":[180]}}),
          ("compound/name/99-99-5/cids", {"IdentifierList":{"CID":[777]}}),
          ("property/Title", {"PropertyTable":{"Properties":[{"CID":180,"Title":"Acetone","IUPACName":"propan-2-one","MolecularFormula":"C3H6O","InChIKey":"CSCPPACGZOOCGX-UHFFFAOYSA-N"},{"CID":777,"Title":"Test Salt"}]}}),
          ("cid/180/synonyms", {"InformationList":{"Information":[{"CID":180,"Synonym":["Acetone","67-64-1","2-Propanone","dimethyl ketone","아세톤"]}]}}),
          ("cid/777/synonyms", {"InformationList":{"Information":[{"CID":777,"Synonym":["Test Salt","111-11-6"]}]}}),
          ("data/compound/180/JSON", {"Record":{"Section":[{"Information":[{"Value":{"StringWithMarkup":[{"String":"H225 (> 99.9%): Highly Flammable"},{"String":"H319 (98.7%): Causes serious eye irritation"},{"String":"H336 (60.0%): drowsiness"},{"String":"H350i (3.2%): minority notifier"},{"String":"H372: plain single-source entry"},{"String":"https://pubchem.ncbi.nlm.nih.gov/ghs/#H225"}]}}]}]}}),
        ]
        self.http = PF.Http(delay=0, opener=_fake_http(self.routes))
    def test_verified(self):
        r = PF.resolve_cas(self.http, "67-64-1", want_ghs=True)
        self.assertTrue(r["verified"]); self.assertEqual(r["cid"], 180); self.assertEqual(r["title"], "Acetone")
        self.assertEqual(r["ko_syn"], ["아세톤"]); self.assertEqual(r["ghs"], ["H225","H319","H336"])   # 50% 미만·비율 없는 항목 제외
        self.assertIn("dimethyl ketone", r["synonyms"])
    def test_unverified_when_cas_not_in_synonyms(self):
        r = PF.resolve_cas(self.http, "99-99-5", want_ghs=False)
        self.assertFalse(r["verified"]); self.assertIn("동의어에 해당 CAS가 없음", r["note"])
    def test_not_found(self):
        r = PF.resolve_cas(self.http, "50-00-0")
        self.assertIsNone(r["cid"]); self.assertFalse(r["verified"])
    def _ann(self, name, cas, cid, src="Hazardous Substances Data Bank (HSDB)"):
        return {"SourceName": src, "Name": name, "Data": [{"Value": {"StringWithMarkup": [{"String": cas}]}}], "LinkedRecords": {"CID": [cid] if cid else []}}
    def test_hsdb_entries_pages_and_filters(self):
        p1 = {"Annotations": {"Annotation": [self._ann("ACETONE", "67-64-1", 180), self._ann("BAD CAS", "67-64-2", 5), self._ann("NO CID", "71-43-2", None), self._ann("OTHER SOURCE", "50-00-0", 712, src="Some Other DB")], "TotalPages": 2946}}
        p2 = {"Annotations": {"Annotation": [self._ann("ACETONE AGAIN", "67-64-1", 181), self._ann("TOLUENE", "108-88-3", 1140)]}}
        p3 = {"Annotations": {"Annotation": [self._ann("OTHER", "7647-14-5", 5234, src="Some Other DB")]}}
        routes = [("heading/CAS/JSON?heading_type=Compound&page=1", p1), ("heading/CAS/JSON?heading_type=Compound&page=2", p2), ("heading/CAS/JSON?heading_type=Compound&page=3", p3)]
        http = PF.Http(delay=0, opener=_fake_http(routes))
        ents = PF.hsdb_entries(http, log=lambda *_: None)
        self.assertEqual([(e["cas"], e["cid"]) for e in ents], [("67-64-1", 180), ("108-88-3", 1140)])   # 체크섬 오류·CID 없음·타 출처·CAS 중복 제외, 3페이지(HSDB 0건)에서 중단
        self.assertEqual(ents[0]["name"], "ACETONE")
    def test_main_hsdb_flow(self):
        p1 = {"Annotations": {"Annotation": [self._ann("ACETONE", "67-64-1", 180)]}}
        p2 = {"Annotations": {"Annotation": []}}
        routes = [("heading/CAS/JSON?heading_type=Compound&page=1", p1), ("heading/CAS/JSON?heading_type=Compound&page=2", p2)] + self.routes
        http = PF.Http(delay=0, opener=_fake_http(routes))
        with tempfile.TemporaryDirectory() as d:
            op = os.path.join(d, "o.jsonl")
            PF.main(["--hsdb", "--ghs", "--out", op, "--delay", "0", "--workers", "2"], http=http)
            recs = [json.loads(l) for l in _lines(op)]
            self.assertEqual(len(recs), 1); r = recs[0]
            self.assertTrue(r["hsdb"] and r["verified"]); self.assertEqual((r["cas"], r["cid"], r["title"], r["hsdb_name"]), ("67-64-1", 180, "Acetone", "ACETONE"))
            self.assertEqual(r["ghs"], ["H225", "H319", "H336"])
            PF.main(["--hsdb", "--ghs", "--out", op, "--delay", "0"], http=http)            # 재실행: 목록 캐시 사용, 이미 처리한 CID 건너뜀
            self.assertEqual(len(_lines(op)), 1)
    def test_hsdb_resume_by_cas_when_cid_shared(self):
        p1 = {"Annotations": {"Annotation": [self._ann("ACETONE", "67-64-1", 180), self._ann("ACETONE HYDRATE", "7732-18-5", 180)]}}
        p2 = {"Annotations": {"Annotation": []}}
        routes = [("heading/CAS/JSON?heading_type=Compound&page=1", p1), ("heading/CAS/JSON?heading_type=Compound&page=2", p2)] + self.routes
        http = PF.Http(delay=0, opener=_fake_http(routes))
        with tempfile.TemporaryDirectory() as d:
            op = os.path.join(d, "o.jsonl")
            PF.main(["--hsdb", "--out", op, "--delay", "0", "--workers", "1", "--limit", "1"], http=http)   # 첫 CAS만
            self.assertEqual(len(_lines(op)), 1)
            PF.main(["--hsdb", "--out", op, "--delay", "0", "--workers", "1"], http=http)                   # 이어받기: 같은 CID 의 두 번째 CAS도 처리
            self.assertEqual(sorted(json.loads(l)["cas"] for l in _lines(op)), ["67-64-1", "7732-18-5"])
    def test_main_cas_csv_resume(self):
        with tempfile.TemporaryDirectory() as d:
            cp, op = os.path.join(d, "c.csv"), os.path.join(d, "o.jsonl")
            with open(cp, "w", encoding="utf-8-sig") as fh: fh.write("cas,name\n67-64-1,아세톤\n67-64-2,체크섬오류\n")
            PF.main(["--cas-csv", cp, "--out", op, "--delay", "0"], http=self.http)
            n1 = len(_lines(op))
            PF.main(["--cas-csv", cp, "--out", op, "--delay", "0"], http=self.http)
            self.assertEqual(n1, 1); self.assertEqual(len(_lines(op)), 1)

    def test_circuit_breaker_on_network_down(self):
        def dead(req, timeout=0): raise urllib.error.URLError("down")
        http = PF.Http(delay=0, tries=1, opener=dead)
        with tempfile.TemporaryDirectory() as d:
            cp, op = os.path.join(d, "c.csv"), os.path.join(d, "o.jsonl")
            cas = ["67-64-1","71-43-2","50-00-0","7681-52-9","117-81-7","64-17-5","67-56-1","108-88-3"]
            with open(cp, "w", encoding="utf-8-sig") as fh: fh.write("cas\n" + "\n".join(cas) + "\n")
            PF.main(["--cas-csv", cp, "--out", op, "--delay", "0"], http=http)
            self.assertEqual(http.calls, 5)          # 연속 5회 실패 후 중단 (8개 중 5개만 시도)
            self.assertEqual(_lines(op), [])
        self.assertEqual(PF.main(["--smoke"], http=PF.Http(delay=0, tries=1, opener=dead)), 4)

KOSHA_XML = """<?xml version="1.0" encoding="UTF-8"?><response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header>
<body><items>{items}</items><numOfRows>500</numOfRows><pageNo>{page}</pageNo><totalCount>{total}</totalCount></body></response>"""
def _item(i, name, cas): return f"<item><chemId>{i}</chemId><chemNameKor>{name}</chemNameKor><casNo>{cas}</casNo><keNo>KE-0</keNo><unNo></unNo><enNo></enNo><lastDate>2026-01-01</lastDate></item>"

class TestKosha(unittest.TestCase):
    def test_probe_and_dash(self):
        calls = []
        def fetcher(url):
            calls.append(url)
            if "msdschem1/getChemList001" not in url: raise urllib.error.HTTPError(url, 404, "nf", {}, None)
            page = int(url.split("pageNo=")[1].split("&")[0])
            items = _item("T1","시험물질가","67-64-1") + _item("T2","시험물질나","71-43-2") if page == 1 else _item("T3","시험물질다","50-00-0")
            return KOSHA_XML.format(items=items, page=page, total=3).encode("utf-8")
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try:
                out = os.path.join(d, "k.csv")
                rc = KF.main(["--key", "TEST%2Bkey", "--mode", "dash", "--rows", "2", "--out", out], fetcher=fetcher)
                self.assertEqual(rc, 0)
                with open(out, encoding="utf-8-sig") as fh: rows = list(csv.DictReader(fh))
                self.assertEqual([r["cas"] for r in rows], ["67-64-1","71-43-2","50-00-0"]); self.assertEqual(rows[0]["name_ko"], "시험물질가")
                self.assertNotIn("TEST", _read("kosha_probe_list.xml"))      # 인증키가 파일에 남지 않음
                self.assertTrue(any("serviceKey=TEST%2Bkey" in u for u in calls))                    # 이미 인코딩된 키는 그대로
            finally: os.chdir(cwd)
    def test_error_code_stops(self):
        def fetcher(url): return b"<response><header><resultCode>30</resultCode><resultMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</resultMsg></header></response>"
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try: self.assertEqual(KF.main(["--key", "x", "--probe"], fetcher=fetcher), 3)
            finally: os.chdir(cwd)

class TestBuild(unittest.TestCase):
    def test_build(self):
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try:
                core = [{"id":"acetone","cas":"67-64-1","ko":"아세톤","en":"Acetone","cat":"x","syn":[],"kind":"sample"}]
                with open("core.json","w",encoding="utf-8") as fh: json.dump(core, fh, ensure_ascii=False)
                with open("k.csv","w",encoding="utf-8-sig",newline="") as f:
                    w = csv.writer(f); w.writerow(["chem_id","name_ko","cas","ke_no","un_no","en_no","last_date"])
                    w.writerow(["T1","아세톤","67-64-1","","","",""]); w.writerow(["T2","염화나트륨","7647-14-5","","","",""]); w.writerow(["T3","잘못된CAS","1-2-3","","","",""]); w.writerow(["T4","한글만있는물질","50-00-0","","","",""])
                with open("p.jsonl","w",encoding="utf-8") as f:
                    for r in [{"cas":"7647-14-5","cid":5234,"title":"Sodium chloride","verified":True,"synonyms":["salt"],"ko_syn":[],"ghs":[],"hsdb":True},
                              {"cas":"2921-88-2","cid":2730,"title":"Chlorpyrifos","verified":True,"synonyms":[],"ko_syn":[],"ghs":["H301"]},
                              {"cas":"108-88-3","cid":1140,"title":"Toluene","verified":True,"synonyms":["methylbenzene"],"ko_syn":[],"ghs":["H225"]},
                              {"cas":"71-43-2","cid":241,"title":"Benzene","verified":False}]:
                        f.write(json.dumps(r, ensure_ascii=False)+"\n")
                rep = BD.build("core.json","k.csv","p.jsonl","ext.json",None,None)
                with open("ext.json", encoding="utf-8") as fh: j = json.load(fh)
                cas = [r[0] for r in j["rows"]]
                self.assertNotIn("67-64-1", cas)                       # 기존 수록 물질은 제외
                self.assertEqual(sorted(cas), ["108-88-3","2921-88-2","50-00-0","7647-14-5"])
                byc = {r[0]: r for r in j["rows"]}
                self.assertEqual(byc["7647-14-5"][1:5], ["염화나트륨","Sodium chloride","KPH","k"])   # KOSHA 우선
                self.assertEqual(byc["108-88-3"][1], "톨루엔"); self.assertEqual(byc["108-88-3"][4], "r")
                self.assertEqual(byc["2921-88-2"][1], ""); self.assertEqual(byc["2921-88-2"][4], "")  # 규칙·AI 모두 못하면 영문명만
                self.assertEqual(byc["50-00-0"][2], "")                  # PubChem 미확인/없음 -> 영문명 없음
                self.assertEqual(rep["kosha_rows_invalid_cas_dropped"], 1)
                self.assertTrue(os.path.exists("ko_review.csv"))
            finally: os.chdir(cwd)

    def test_build_ai_alt(self):
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try:
                with open("core.json","w",encoding="utf-8") as fh: json.dump([], fh)
                with open("p.jsonl","w",encoding="utf-8") as f:
                    for r in [{"cas":"141-78-6","cid":8857,"title":"Ethyl acetate","verified":True,"synonyms":[],"ko_syn":[],"ghs":[]},
                              {"cas":"2921-88-2","cid":2730,"title":"Chlorpyrifos","verified":True,"synonyms":[],"ko_syn":[],"ghs":[]}]:
                        f.write(json.dumps(r, ensure_ascii=False)+"\n")
                def fake(prompt):
                    items = json.loads(prompt.split("입력:\n", 1)[1])
                    ans = {"Ethyl acetate": "초산에틸", "Chlorpyrifos": "클로르피리포스"}
                    return json.dumps([{"i": it["i"], "ko": ans[it["en"]], "conf": "high"} for it in items], ensure_ascii=False)
                BD.build("core.json", None, "p.jsonl", "ext.json", None, fake, ai_cache="c.json", ai_alt=True)
                with open("ext.json", encoding="utf-8") as fh: rows = {r[0]: r for r in json.load(fh)["rows"]}
                self.assertEqual((rows["141-78-6"][1], rows["141-78-6"][4], rows["141-78-6"][9]), ("아세트산에틸", "r", "초산에틸"))   # 규칙 이름 + AI 다른 표기
                self.assertEqual((rows["2921-88-2"][1], rows["2921-88-2"][4], rows["2921-88-2"][9]), ("클로르피리포스", "a", ""))   # 규칙 불가 -> AI
                BD.build("core.json", None, "p.jsonl", "ext2.json", None, fake, ai_cache="c.json", ai_alt=False)
                with open("ext2.json", encoding="utf-8") as fh: rows2 = {r[0]: r for r in json.load(fh)["rows"]}
                self.assertEqual(rows2["141-78-6"][9], "")                                            # ai_alt 끄면 대안 없음
            finally: os.chdir(cwd)

    def test_restricted_agents_excluded_by_default(self):
        with tempfile.TemporaryDirectory() as d:
            cwd = os.getcwd(); os.chdir(d)
            try:
                with open("core.json","w",encoding="utf-8") as fh: json.dump([], fh)
                with open("p.jsonl","w",encoding="utf-8") as f:
                    for r in [{"cas":"107-44-8","cid":7871,"title":"Sarin","verified":True,"synonyms":[],"ko_syn":[],"ghs":[]},
                              {"cas":"67-64-1","cid":180,"title":"Acetone","verified":True,"synonyms":[],"ko_syn":[],"ghs":[]}]:
                        f.write(json.dumps(r)+"\n")
                rep = BD.build("core.json", None, "p.jsonl", "ext.json", None, None)
                with open("ext.json", encoding="utf-8") as fh: self.assertEqual([r[0] for r in json.load(fh)["rows"]], ["67-64-1"])
                self.assertEqual(rep["excluded_restricted_agents"], 1)
                rep = BD.build("core.json", None, "p.jsonl", "ext.json", None, None, include_restricted=True)
                self.assertEqual(rep["total_ext_rows"], 2)
            finally: os.chdir(cwd)

if __name__ == "__main__":
    unittest.main(verbosity=2)
