# -*- coding: utf-8 -*-
"""
ko_names.py - 영문 화학물질명 -> 한글명 자동 변환 (표준 라이브러리만 사용)

변환 우선순위 (resolve_ko)
  1. kosha    : KOSHA MSDS 목록의 국문명 (CAS 일치) - 공식 원문, 변환 아님
  2. curated  : 센터가 직접 검토한 수록명 (curated_core.json)
  3. pubchem  : PubChem 동의어에 한글 표기가 이미 있는 경우
  4. rule     : 사전+규칙 변환. 사전 조각으로 이름 전체가 100% 설명될 때만 출력 (결정적, 재현 가능)
  5. ai       : LLM 번역 (선택). 신뢰도 high/medium 만 채택, 형식 검증 통과분만
  6. (없음)   : 영문명만 표시

4~5단계 결과는 '자동 변환(미검증)'으로 표시해야 합니다. 검색용 보조 이름이며,
CAS 번호와 영문명을 반드시 함께 보여 주세요.
"""
import json, os, re, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

HANGUL = re.compile(r"[가-힣]")
LATIN = re.compile(r"[A-Za-z]")

def norm_key(s):
    """공백/하이픈/대소문자 무시 비교용 키"""
    return re.sub(r"[\s\-_·,]", "", (s or "").lower())


# 표기 변이 통일 (검색·대조용). 사이트(index.html)의 nk() 와 같은 규칙을 유지하세요.
KO_VAR = [("폼","포름"),("하이드","히드"),("아마이드","아미드"),("트라이","트리"),("다이","디"),("아이소","이소"),
          ("뷰","부"),("싸이","사이"),("에터","에테르"),("알콜","알코올"),("크로뮴","크롬"),("망가니즈","망간"),
          ("소듐","나트륨"),("포타슘","칼륨"),("술폰","설폰"),("플루오린","불")]

def ko_search_key(s):
    x = re.sub(r"[\s\-_·,()\[\]/]", "", (s or "").lower())
    for a, b in KO_VAR: x = x.replace(a, b)
    return x

# ----------------------------------------------------------------------------
# 4. 규칙 기반 변환
# ----------------------------------------------------------------------------
CATIONS = {
 "sodium":"나트륨","potassium":"칼륨","calcium":"칼슘","magnesium":"마그네슘","lithium":"리튬","ammonium":"암모늄",
 "copper":"구리","zinc":"아연","lead":"납","iron":"철","nickel":"니켈","cobalt":"코발트","chromium":"크롬",
 "manganese":"망간","mercury":"수은","cadmium":"카드뮴","silver":"은","tin":"주석","aluminium":"알루미늄",
 "aluminum":"알루미늄","barium":"바륨","strontium":"스트론튬","cesium":"세슘","rubidium":"루비듐",
 "titanium":"티타늄","vanadium":"바나듐","molybdenum":"몰리브덴","tungsten":"텅스텐","zirconium":"지르코늄",
 "beryllium":"베릴륨","thallium":"탈륨","antimony":"안티몬","bismuth":"비스무트","gold":"금","platinum":"백금",
}
SALT_ANIONS = {
 "chloride":"염화","bromide":"브롬화","iodide":"요오드화","fluoride":"불화","sulfate":"황산","sulphate":"황산",
 "sulfide":"황화","sulfite":"아황산","nitrate":"질산","nitrite":"아질산","phosphate":"인산","carbonate":"탄산",
 "bicarbonate":"탄산수소","hydroxide":"수산화","oxide":"산화","peroxide":"과산화","cyanide":"시안화",
 "hypochlorite":"차아염소산","chlorate":"염소산","chlorite":"아염소산","perchlorate":"과염소산",
 "permanganate":"과망간산","chromate":"크롬산","dichromate":"중크롬산","arsenate":"비산","arsenite":"아비산",
 "borate":"붕산","silicate":"규산","thiosulfate":"티오황산","percarbonate":"과탄산","persulfate":"과황산",
}
ORG_ANIONS = {   # 유기산 음이온 -> 산 이름 (에스터/염: 산 + 알킬/양이온)
 "acetate":"아세트산","formate":"포름산","propionate":"프로피온산","butyrate":"부티르산","benzoate":"벤조산",
 "acrylate":"아크릴산","methacrylate":"메타크릴산","oxalate":"옥살산","citrate":"시트르산","phthalate":"프탈산",
 "lactate":"락트산","stearate":"스테아르산","oleate":"올레산","salicylate":"살리실산","adipate":"아디프산",
 "maleate":"말레산","succinate":"숙신산","tartrate":"타르타르산","palmitate":"팔미트산","laurate":"라우르산",
 "glycolate":"글리콜산","carbamate":"카르밤산","terephthalate":"테레프탈산","isophthalate":"이소프탈산",
}
ELEMENTS = {"hydrogen":"수소","carbon":"탄소","nitrogen":"질소","oxygen":"산소","sulfur":"황","phosphorus":"인",
 "chlorine":"염소","fluorine":"불소","bromine":"브롬","iodine":"요오드","boron":"붕소","silicon":"규소",
 "arsenic":"비소","selenium":"셀레늄","radon":"라돈","helium":"헬륨","neon":"네온","argon":"아르곤"}
ELEMENTS.update(CATIONS)
BINARY_MULT = {"mono":"일","di":"이","tri":"삼","tetra":"사","penta":"오","hexa":"육"}
ACIDS = {
 "acetic":"아세트산","formic":"포름산","propionic":"프로피온산","butyric":"부티르산","benzoic":"벤조산","oxalic":"옥살산",
 "citric":"시트르산","lactic":"락트산","salicylic":"살리실산","acrylic":"아크릴산","methacrylic":"메타크릴산",
 "stearic":"스테아르산","oleic":"올레산","palmitic":"팔미트산","boric":"붕산","sulfuric":"황산","nitric":"질산",
 "phosphoric":"인산","hydrochloric":"염산","hydrofluoric":"불산","hydrobromic":"브롬화수소산","carbonic":"탄산",
 "chromic":"크롬산","perchloric":"과염소산","hypochlorous":"차아염소산","nitrous":"아질산","sulfurous":"아황산",
 "phthalic":"프탈산","maleic":"말레산","adipic":"아디프산","tartaric":"타르타르산","succinic":"숙신산",
 "fumaric":"푸마르산","malic":"말산","glycolic":"글리콜산","picric":"피크르산","tannic":"탄닌산",
 "ascorbic":"아스코르브산","peracetic":"과아세트산","performic":"과포름산","perbenzoic":"과벤조산","perfluorooctanoic":"과불화옥탄산","perfluorooctanesulfonic":"과불화옥탄설폰산",
 "cyanuric":"시아누르산","uric":"요산","folic":"엽산","arsenic":"비산","silicic":"규산",
}
WHOLE = {   # 통용명 전체 사전
 "benzene":"벤젠","toluene":"톨루엔","xylene":"자일렌","styrene":"스티렌","phenol":"페놀","aniline":"아닐린",
 "acetone":"아세톤","chloroform":"클로로포름","naphthalene":"나프탈렌","pyridine":"피리딘","ammonia":"암모니아",
 "methanol":"메탄올","ethanol":"에탄올","glycerol":"글리세롤","glycerin":"글리세린","urea":"요소","formaldehyde":"폼알데하이드",
 "acetaldehyde":"아세트알데히드","acrolein":"아크롤레인","acrylonitrile":"아크릴로니트릴","acrylamide":"아크릴아마이드",
 "hydrazine":"하이드라진","phosgene":"포스겐","ozone":"오존","dioxane":"다이옥산","thiourea":"티오요소",
 "caffeine":"카페인","nicotine":"니코틴","morphine":"모르핀","codeine":"코데인","ethylene":"에틸렌","propylene":"프로필렌",
 "butadiene":"부타디엔","isoprene":"이소프렌","cyclohexane":"시클로헥산","cyclohexanone":"시클로헥사논",
 "cresol":"크레졸","catechol":"카테콜","resorcinol":"레조르시놀","hydroquinone":"하이드로퀴논","anthracene":"안트라센",
 "phenanthrene":"페난트렌","pyrene":"피렌","biphenyl":"바이페닐","melamine":"멜라민","quinoline":"퀴놀린",
 "asbestos":"석면","kerosene":"등유","gasoline":"휘발유","diesel":"경유","limonene":"리모넨","camphor":"장뇌",
 "menthol":"멘톨","sucrose":"자당","glucose":"포도당","water":"물","ethylene glycol":"에틸렌글리콜",
 "propylene glycol":"프로필렌글리콜","diethylene glycol":"디에틸렌글리콜","triethylene glycol":"트리에틸렌글리콜",
}
CHAINS = [  # (영문 어근, 알케인 한글, 알킬 한글, 알켄 한글)
 ("meth","메탄","메틸","메텐"),("eth","에탄","에틸","에텐"),("prop","프로판","프로필","프로펜"),("but","부탄","부틸","부텐"),
 ("pent","펜탄","펜틸","펜텐"),("hex","헥산","헥실","헥센"),("hept","헵탄","헵틸","헵텐"),("oct","옥탄","옥틸","옥텐"),
 ("non","노난","노닐","노넨"),("dec","데칸","데실","데센"),("undec","운데칸","운데실","운데센"),("dodec","도데칸","도데실","도데센"),
]
FRAG = {
 # 곱수
 "mono":"모노","di":"디","tri":"트리","tetra":"테트라","penta":"펜타","hexa":"헥사","hepta":"헵타","octa":"옥타",
 "bis":"비스","tris":"트리스",
 # 치환기
 "fluoro":"플루오로","chloro":"클로로","bromo":"브로모","iodo":"요오도","nitro":"니트로","nitroso":"니트로소",
 "amino":"아미노","hydroxy":"하이드록시","methoxy":"메톡시","ethoxy":"에톡시","propoxy":"프로폭시","butoxy":"부톡시",
 "phenoxy":"페녹시","acetyl":"아세틸","benzoyl":"벤조일","carboxy":"카르복시","cyano":"시아노","oxo":"옥소",
 "thio":"티오","mercapto":"머캅토","sulfo":"설포","phospho":"포스포","oxy":"옥시","hydro":"하이드로",
 "per":"퍼",
 # 기
 "phenyl":"페닐","benzyl":"벤질","vinyl":"비닐","allyl":"알릴","cyclo":"시클로","iso":"이소","neo":"네오",
 "benzo":"벤조","naphthyl":"나프틸","tolyl":"톨릴","xylyl":"자일릴","pyridyl":"피리딜","ethylene":"에틸렌",
 "propylene":"프로필렌","butylene":"부틸렌","methylene":"메틸렌","benzalkonium":"벤잘코늄","ammonium":"암모늄",
 # 모체/관능기
 "benzene":"벤젠","naphthalene":"나프탈렌","phenol":"페놀","aniline":"아닐린","pyridine":"피리딘","toluene":"톨루엔",
 "pyrene":"피렌","anthracene":"안트라센","amine":"아민","amide":"아미드","imide":"이미드","nitrile":"니트릴",
 "aldehyde":"알데히드","ketone":"케톤","alcohol":"알코올","ether":"에테르","glycol":"글리콜","formamide":"포름아미드",
 "acetamide":"아세트아미드","carbonate":"카보네이트","sulfonate":"설포네이트","sulfone":"설폰","sulfoxide":"설폭사이드",
 "thiol":"티올","mercaptan":"머캅탄","peroxide":"퍼옥사이드","hydroperoxide":"하이드로퍼옥사이드",
 "oxide":"옥사이드","chloride":"클로라이드","bromide":"브로마이드","fluoride":"플루오라이드","cyanide":"시아나이드",
 "azide":"아지드","oxirane":"옥시란","furan":"푸란","thiophene":"티오펜","pyrrole":"피롤","pyrrolidone":"피롤리돈",
 "morpholine":"모르폴린","piperidine":"피페리딘","piperazine":"피페라진","imidazole":"이미다졸","triazole":"트리아졸",
 "thiazole":"티아졸","oxazole":"옥사졸","pyrazole":"피라졸","benzoate":"벤조에이트","acetate":"아세테이트",
 "acrylate":"아크릴레이트","methacrylate":"메타크릴레이트","phthalate":"프탈레이트","phosphate":"포스페이트",
 "phosphite":"포스파이트","phosphonate":"포스포네이트","sulfate":"설페이트","nitrate":"나이트레이트",
 "silane":"실란","siloxane":"실록산","phosphine":"포스핀","guanidine":"구아니딘","poly":"폴리",
 "para":"파라","ortho":"오르토","meta":"메타","alpha":"알파","beta":"베타","gamma":"감마",
 # 산 어간 ('...ic acid' 에서 마지막에 '산' 을 붙임)
 "acetic":"아세트","formic":"포름","propionic":"프로피온","butyric":"부티르","benzoic":"벤조","carboxylic":"카르복실",
 "sulfonic":"설폰","phosphonic":"포스폰",
 # 접미사(첫 위치 금지). ane/ene/yl 등은 어근별 조각(아래 CHAINS)으로만 허용해 오분절을 막는다.
 "ol":"올","al":"알","one":"온","oic":"산",
}
SUFFIX_ONLY = {"ol","al","one","oic"}
for en, ane, yl, ene in CHAINS:
    FRAG[en+"yl"] = yl
    FRAG[en+"ane"] = ane
    FRAG[en+"an"] = ane
    FRAG[en+"anol"] = ane+"올"
    FRAG[en+"ene"] = ene
    FRAG[en+"en"] = ene
    FRAG[en+"ylene"] = {"eth":"에틸렌","prop":"프로필렌","but":"부틸렌","meth":"메틸렌"}.get(en, yl[:-1]+"렌")
WHOLE.update({k: v for k, v in ELEMENTS.items()})
WHOLE["formaldehyde"] = "포름알데히드"
WHOLE.update({"acetylene":"아세틸렌","isopropanol":"이소프로판올","isopropyl alcohol":"이소프로필알코올","nitrous oxide":"아산화질소",
              "carbon monoxide":"일산화탄소","hydrochloric acid":"염산","hydrofluoric acid":"불산"})

_KEEP_LOW = {"n","sec","tert","t","o","m","p","cis","trans","d","l","dl","e","z","r","s","a","b"}
_ROMAN = re.compile(r"\((i{1,3}|iv|v|vi{0,3}|ix|x)\)", re.I)

def _seg(w, suffix_ok=False):
    """소문자 알파벳 단어를 FRAG 사전으로 100% 분절 (조각 수 최소). 실패시 None.
    suffix_ok: 하이픈 뒤(예: propan-2-ol 의 'ol')라 접미사가 맨 앞에 와도 허용.
    접미사(ol/al/one/oic)는 알칸·알켄 어간(…an/ane/en/ene/yn/yne) 바로 뒤에서만 허용한다.
    (그렇지 않으면 'methylone'(약물) = methyl+one 같은 오분절이 생긴다)"""
    if not w: return ""
    if w in WHOLE: return WHOLE[w]
    n = len(w)
    best = [None]*(n+1); best[0] = (0, [])
    for i in range(n):
        if best[i] is None: continue
        for j in range(i+2, min(n, i+22)+1):
            piece = w[i:j]; ko = FRAG.get(piece)
            if ko is None: continue
            if piece in SUFFIX_ONLY and not suffix_ok:
                if i == 0: continue
                prev = best[i][1][-1][0] if best[i][1] else ""
                if not prev.endswith(("an", "ane", "en", "ene", "yn", "yne")): continue
            cost = best[i][0] + 1
            if best[j] is None or cost < best[j][0]:
                best[j] = (cost, best[i][1] + [(piece, ko)])
    if best[n] is None or best[n][0] > 7: return None
    return "".join(k for _, k in best[n][1])

def _seg_word(word):
    """공백 없는 한 단어를 변환. 숫자·위치기호·괄호·하이픈은 그대로, 알파벳 덩어리만 변환."""
    w = word.strip()
    if not w: return ""
    if re.fullmatch(r"[A-Z]{1,3}|\d+", w): return w
    out, pos = [], 0
    for m in re.finditer(r"[A-Za-z]+", w):
        out.append(w[pos:m.start()]); pos = m.end()
        run, low = m.group(0), m.group(0).lower()
        prev = w[m.start()-1] if m.start() > 0 else ""
        nxt = w[m.end()] if m.end() < len(w) else ""
        if run in ("O", "M", "P") and nxt == "-" and m.start() == 0:      # 'O-Xylene' 처럼 대문자로 쓴 o-/m-/p- (오르토·메타·파라)
            out.append(run.lower()); continue
        # 위치기호 N, N' / 접두 n-, tert-, p-, D- / 괄호 안 [a]
        if re.fullmatch(r"[NOS]", run) and (nxt in (",", "-", "'", "\u2032", "") ) and (prev in ("", ",", "-", "'", "\u2032", "(")):
            out.append(run); continue
        if low in _KEEP_LOW and nxt == "-":
            out.append(low if (low in ("o", "m", "p", "tert", "sec", "cis", "trans") and (m.start() == 0 or low in ("tert", "sec", "cis", "trans"))) else run); continue
        if prev == "[" and nxt == "]" and len(run) == 1:
            out.append(run); continue
        k = _seg(low, suffix_ok=(prev == "-"))
        if k is None: return None
        out.append(k)
    out.append(w[pos:])
    return "".join(out)

_BIN = {"oxide":"산화","chloride":"염화","fluoride":"불화","bromide":"브롬화","iodide":"요오드화","sulfide":"황화",
        "nitride":"질화","peroxide":"과산화","cyanide":"시안화"}
_NONMETAL = {"hydrogen","carbon","nitrogen","sulfur","phosphorus","oxygen","chlorine","boron","silicon","arsenic","selenium"}

def rule_translate(en):
    """영문 화학물질명 -> 한글명 (사전으로 이름 전체를 설명할 수 있을 때만). 못 하면 None."""
    if not en or HANGUL.search(en): return None
    name = re.sub(r"\s+", " ", en.strip())
    low = name.lower()
    if low in WHOLE: return WHOLE[low]
    roman = ""
    mr = _ROMAN.search(name)
    if mr:
        roman = "(" + mr.group(1).upper() + ")"
        name = re.sub(r"\s+", " ", (name[:mr.start()] + name[mr.end():]).strip())
        low = name.lower()
        if low in WHOLE: return WHOLE[low] + roman
    words_o = name.split(" "); words = [w.lower() for w in words_o]
    # (1) 'X acid'
    if len(words) >= 2 and words[-1] == "acid":
        if len(words) == 2 and words[0] in ACIDS: return ACIDS[words[0]]
        head = _seg_word("".join(words_o[:-1])) if len(words) == 2 else None
        if head and re.search(r"(아세트|포름|벤조|프로피온|부티르|카르복실|설폰|포스폰)$", head): return head + "산"
        return None
    # (2) 공유결합 이원화합물
    if len(words) == 2 and words[0] in _NONMETAL and not roman:
        mm = re.fullmatch(r"(mono|di|tri|tetra|penta|hexa)?(oxide|chloride|fluoride|bromide|iodide|sulfide|nitride|peroxide|cyanide)", words[1])
        if mm:
            an = _BIN[mm.group(2)]
            if words[0] == "hydrogen":
                return an + ELEMENTS["hydrogen"]
            if mm.group(1):
                return BINARY_MULT[mm.group(1)] + an + ELEMENTS[words[0]]
            return None
    # (3) 염 / 에스터 / 유기 할로젠화물: '<양이온 또는 알킬> <음이온>'
    if len(words) >= 2:
        last, head_w, head_o = words[-1], words[:-1], words_o[:-1]
        an = SALT_ANIONS.get(last) or ORG_ANIONS.get(last)
        if an:
            cat_re = re.compile(r"(di|tri|tetra)?(%s)" % "|".join(sorted(CATIONS, key=len, reverse=True)))
            cats = [cat_re.fullmatch(h) for h in head_w]
            if all(cats):
                return an + "".join({"di":"이","tri":"삼","tetra":"사"}.get(c.group(1) or "", "") + CATIONS[c.group(2)] for c in cats) + roman
            alk = [_seg_word(h) for h in head_o]
            if all(a is not None for a in alk):
                return an + "".join(alk) + roman
            return None
    # (4) 일반 유기명: 단어를 붙여 쓰고, 한 글자 약어(A, B)는 앞에 공백
    out = ""
    for wo in words_o:
        if re.fullmatch(r"[A-Za-z]", wo) and out:
            out += " " + wo.upper(); continue
        k = _seg_word(wo)
        if k is None: return None
        out += k
    return (out + roman) if out else None

# ----------------------------------------------------------------------------
# 5. LLM 번역 (선택)
# ----------------------------------------------------------------------------
_ALLOWED_LATIN = re.compile(r"^[A-Za-z]{1,4}$")

def valid_ko(ko):
    """LLM/외부 출력 검증: 한글 포함, 길이 제한, 라틴 문자는 locant/약어 수준만."""
    if not ko or not isinstance(ko, str): return False
    ko = ko.strip()
    if not (2 <= len(ko) <= 80): return False
    if not HANGUL.search(ko): return False
    if re.search(r"[<>{}\\\n\t]", ko): return False
    for tok in re.findall(r"[A-Za-z]+", ko):
        if not _ALLOWED_LATIN.match(tok): return False
    return True

PROMPT = (
 "당신은 한국의 산업안전·독성학 문서에 쓰이는 화학물질 용어 전문가입니다.\n"
 "아래 JSON 배열의 각 항목(영문명, CAS 번호)에 대해 한글 물질명을 제시하세요.\n"
 "표기 원칙: 대한화학회 신(新) 표기(예: 프로페인, 스타이렌, 뷰테인, 플루오린화수소, 다이메틸)가 아니라, "
 "KOSHA 물질안전보건자료·화학물질관리법 고시·식약처 성분명에서 쓰이는 관용 표기"
 "(예: 프로판, 스티렌, 부탄, 불화수소, 디메틸, 염화비닐, 포름알데히드)를 사용합니다.\n"
 "규칙: (1) 한국 공식 문서에서 쓰이는 이름을 확실히 알면 conf='high'. (2) 명명 규칙으로 조합한 이름이면 conf='medium'. "
 "(3) 단순 음역이거나 확신이 없으면 conf='low'. (4) 모르는 물질이면 ko=null. 이름을 지어내지 마세요. "
 "(5) 위치번호·접두기호(N, n-, tert-, o-, p-, (E)- 등)는 그대로 둡니다. (6) 약어나 괄호 설명은 붙이지 않습니다.\n"
 "출력은 JSON 배열만: [{\"i\":0,\"ko\":\"...\",\"conf\":\"high\"}, ...]\n\n입력:\n"
)

def _parse_json_array(text):
    text = text.strip()
    a, b = text.find("["), text.rfind("]")
    if a < 0 or b < 0: return []
    try: return json.loads(text[a:b+1])
    except Exception: return []

class LLMTranslator:
    """call(prompt:str)->str 를 주입받아 배치 번역. 결과는 캐시 파일에 보존(재개 가능). workers>1 이면 배치를 병렬 호출."""
    def __init__(self, call, cache_path="ko_ai_cache.json", batch=40, accept=("high", "medium"), workers=1):
        self.call, self.batch, self.accept, self.workers = call, batch, set(accept), max(1, workers)
        self.cache_path = cache_path
        self.cache = {}
        self._lock = threading.Lock()
        if cache_path and os.path.exists(cache_path):
            with open(cache_path, encoding="utf-8") as fh: self.cache = json.load(fh)
    def _key(self, cas, en): return f"{cas}|{en}"
    def prompt_for(self, chunk):
        return PROMPT + json.dumps([{"i": i, "en": e, "cas": c} for i, (c, e) in enumerate(chunk)], ensure_ascii=False)
    def _one(self, chunk):
        try: text = self.call(self.prompt_for(chunk))
        except Exception as ex:
            text = ""; print("LLM 호출 실패:", type(ex).__name__, str(ex)[:80])
        return self.build_result(chunk, text)
    def build_result(self, chunk, text):
        """모델 응답 텍스트 -> 캐시 항목들 (외부에서 병렬 호출한 응답을 넣을 때도 사용)"""
        try: rows = _parse_json_array(text)
        except Exception: rows = []
        got = {r.get("i"): r for r in rows if isinstance(r, dict)}
        res = {}
        for i, (c, e) in enumerate(chunk):
            r = got.get(i) or {}
            ko, conf = r.get("ko"), r.get("conf")
            res[self._key(c, e)] = [ko if valid_ko(ko) else None, conf if isinstance(conf, str) else None]
        return res
    def translate(self, items, progress=None):
        """items: [(cas, en)] -> {(cas,en): (ko, conf)} (캐시 포함, 검증 통과분만)"""
        todo = [(c, e) for c, e in items if self._key(c, e) not in self.cache]
        chunks = [todo[k:k+self.batch] for k in range(0, len(todo), self.batch)]
        done = 0
        def finish(res):
            nonlocal done
            with self._lock:
                self.cache.update(res); done += 1
                if self.cache_path:
                    with open(self.cache_path, "w", encoding="utf-8") as fh: json.dump(self.cache, fh, ensure_ascii=False)
                if progress: progress(min(done * self.batch, len(todo)), len(todo))
        if self.workers == 1:
            for ch in chunks: finish(self._one(ch))
        else:
            with ThreadPoolExecutor(max_workers=self.workers) as ex:
                for fu in as_completed([ex.submit(self._one, ch) for ch in chunks]): finish(fu.result())
        out = {}
        for c, e in items:
            ko, conf = self.cache.get(self._key(c, e), [None, None])
            if ko and conf in self.accept: out[(c, e)] = (ko, conf)
        return out

def anthropic_call(model, api_key=None, max_tokens=4096):
    """사용자 PC용 어댑터 (표준 라이브러리). 환경변수 ANTHROPIC_API_KEY 사용. model 은 반드시 직접 지정."""
    key = api_key or os.environ.get("ANTHROPIC_API_KEY")
    if not key: raise RuntimeError("ANTHROPIC_API_KEY 가 필요합니다")
    def call(prompt):
        body = json.dumps({"model": model, "max_tokens": max_tokens,
                           "messages": [{"role": "user", "content": prompt}]}).encode()
        req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, method="POST",
              headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as r:
            j = json.load(r)
        return "".join(b.get("text", "") for b in j.get("content", []))
    return call

# ----------------------------------------------------------------------------
# 통합 해석기
# ----------------------------------------------------------------------------
def pubchem_hangul(synonyms):
    """PubChem 동의어 중 한글 표기가 있으면 가장 짧은 유효 항목"""
    cands = [x for x in (synonyms or []) if isinstance(x, str) and valid_ko(x) and not LATIN.search(x)]
    return min(cands, key=len) if cands else None

def resolve_ko(cas, en, kosha_ko=None, curated_ko=None, synonyms=None, ai=None):
    """-> (ko or None, source or None). ai: LLMTranslator.translate 결과 dict"""
    if kosha_ko and HANGUL.search(kosha_ko): return kosha_ko.strip(), "kosha"
    if curated_ko: return curated_ko, "curated"
    h = pubchem_hangul(synonyms)
    if h: return h, "pubchem"
    r = rule_translate(en)
    if r and valid_ko(r): return r, "rule"
    if ai and (cas, en) in ai: return ai[(cas, en)][0], "ai"
    return None, None
