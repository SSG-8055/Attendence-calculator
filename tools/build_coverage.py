"""Regenerate COVERAGE.md from data/curricula/*.json."""
import json, glob, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
rows = []
for f in sorted(glob.glob(os.path.join(root, "data", "curricula", "*.json"))):
    if f.endswith("index.json"): continue
    d = json.load(open(f, encoding="utf-8"))
    for b in d["branches"].values():
        sems = sorted(int(s) for s in b["sems"])
        span = f"{sems[0]}–{sems[-1]}" if sems == list(range(sems[0], sems[-1] + 1)) else ", ".join(map(str, sems))
        src = b["source"]; batch = (src.get("batch") or "Official curriculum").split(".")[0].replace("|", "/")
        if len(batch) > 90: batch = batch[:87] + "..."
        link = f"[{batch}]({src['url']})" if src.get("url") else batch
        rows.append(f"| {d['college']} | {b['name']} | {span} | {link} |")
out = ["# Official subject lists included", "",
       "Every list below was read from the college's own published curriculum, with credits as printed there. "
       "An elective slot shows no credits when the college lets each option carry different credits. "
       "Colleges and branches not listed here fall back to the standard B.Tech list, which students can edit.", "",
       f"**{len({r.split(' | ')[0] for r in rows})} colleges, {len(rows)} branch lists.**", "",
       "| College | Branch | Semesters | Source |", "|---|---|---|---|"] + rows
open(os.path.join(root, "COVERAGE.md"), "w", encoding="utf-8").write("\n".join(out) + "\n")
print(len(rows), "rows")
