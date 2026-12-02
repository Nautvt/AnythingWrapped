import json, sys
w = json.load(open(sys.argv[1])); out = sys.argv[2]
CONT = {"Africa":"AF","Antarctica":"AN","Asia":"AS","Europe":"EU","North America":"NA","Oceania":"OC","South America":"SA","Seven seas (open ocean)":"--"}
lines = []
for f in w["feats"]:
    names = []
    for k in ("en","name","long","admin","unit","nl","de","fr","es"):
        n = (f[k] or "").strip()
        if n and n != "NA" and n not in names: names.append(n)
    codes = [c for c in (f["a2"], f["a3"], f["code"]) if c and c not in ("NA","-99")]
    if f["a2"] == "NA" and f["code"] == "NAM": codes.insert(0, "NA")
    rings = " ".join(("!" if k > 1 else "") + ",".join(map(str, ids)) for k, ids, a in f["arcs"])
    lines.append("|".join([f["code"], ",".join(dict.fromkeys(codes)), "/".join(names), CONT[f["cont"]], rings]))
text = "\n".join(lines)
assert "`" not in text and "\\" not in text and "${" not in text
arcs = w["arcs"]; assert "`" not in arcs and "\\" not in arcs and '"' not in arcs
with open(out, "w", encoding="utf-8") as o:
    o.write("// Made by src/geo/make/pack.py from Natural Earth, 1:50 million (public domain). Do not edit.\n")
    o.write("// One line per country: code | other codes | names | continent | outlines (numbers of the lines below, a minus means backwards, ! is a hole).\n")
    o.write("export const countries = `" + text + "`;\n")
    o.write("// Every border once. The code that reads it is in index.ts.\n")
    o.write('export const borders = "' + arcs + '";\n')
    o.write('export const abc = "' + w["abc"] + '";\n')
print(len(text), len(arcs))
