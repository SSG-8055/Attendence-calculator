"""Turn raw/*.txt curriculum extracts into data/curricula/<collegeId>.json + index.json."""
import json, os, re, sys, glob
RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "data", "colleges.js")).read()
TYPES = {"IITS": "IIT", "NITS": "NIT", "IIITS": "IIIT", "BITS": "BITS", "GFTIS": "GFTI", "STATE_AND_PRIVATE": "Top State / Private"}
ids = {}
for var, typ in TYPES.items():
    block = re.search(r"const %s = \[(.*?)\n\];" % var, src, re.S).group(1)
    for name in re.findall(r'\["([^"]+)",', block):
        ids[name] = re.sub(r"(^-|-$)", "", re.sub(r"[^a-z0-9]+", "-", (typ + "-" + name).lower()))

def kind(title, given=None):
    if given in ("T", "L", "P", "E"): return given
    t = title.lower()
    if re.search(r"elective|basket|open course|minor", t): return "E"
    if re.search(r"\blab\b|laborator|workshop|practical|practice|drawing lab", t): return "L"
    if re.search(r"project|internship|training|seminar|viva|thesis|industrial lecture", t): return "P"
    return "T"

data = {}
for f in sorted(glob.glob(os.path.join(RAW, "*.txt"))):
    college = url = batch = None; br = None; bdefault = {}
    for line in open(f, encoding="utf-8"):
        p = [x.strip() for x in line.rstrip("\n").split("|")]
        if not p or not p[0]: continue
        tag = p[0]
        if tag == "COLLEGE": college = p[1]
        elif tag == "URL": url = p[1]
        elif tag == "BATCH": batch = p[1]
        elif tag == "B":
            if college not in ids: sys.exit(f"{f}: unknown college {college!r}")
            c = data.setdefault(ids[college], {"college": college, "branches": {}})
            blk = {"url": p[3] if len(p) > 3 and p[3] else url, "batch": batch}
            br = c["branches"].setdefault(p[1], {"name": p[2], "source": blk, "sems": {}, "pool": []})
        elif re.match(r"^S\d+$", tag):
            code = None if p[1] in ("-", "") else p[1]
            cr = p[3] if len(p) > 3 else ""
            try: cr = float(cr); cr = int(cr) if cr == int(cr) else cr
            except ValueError: cr = None
            if blk != br["source"]: br.setdefault("semSource", {})[tag[1:]] = blk
            br["sems"].setdefault(tag[1:], []).append({"code": code, "name": p[2], "kind": kind(p[2], p[4] if len(p) > 4 else None), "credits": cr})
        elif tag == "POOL":
            br["pool"].append({"code": None if p[1] == "-" else p[1], "name": p[2]})
index = {}
for cid, c in data.items():
    json.dump(c, open(os.path.join(OUT, cid + ".json"), "w"), ensure_ascii=False, separators=(",", ":"))
    index[cid] = {k: v["name"] for k, v in c["branches"].items()}
json.dump(index, open(os.path.join(OUT, "index.json"), "w"), ensure_ascii=False, indent=0)
n = sum(len(v) for v in index.values())
print(f"{len(index)} colleges, {n} branch curricula")
