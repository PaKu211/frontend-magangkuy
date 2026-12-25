"""Run with Python 3 from any directory. No external packages needed."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def read(name):
    return (root / name).read_text(encoding="utf-8")

files = [root / f for f in ("README.md", "AGENTS.md", "AGENT.md", "DESIGN.md", "HANDOFF.md", "MAGANGKUY.md")]
files += list((root / "docs").glob("*.md"))
for path in files:
    body = path.read_text(encoding="utf-8")
    assert body.count("~~~") % 2 == 0, path
    for link in re.findall(r"\]\(([^)]+)\)", body):
        if not link.startswith(("https://", "#")):
            assert (path.parent / link.split("#")[0]).is_file(), (path, link)
tables = set(re.findall(r"CREATE TABLE mk\.(\w+)", "\n".join(
    p.read_text() for p in (root / "packages/db").glob("0*.sql"))))
schema = read("docs/SCHEMA.md")
assert tables == set(re.findall(r"^### (\w+)$", schema, re.M)), "Incomplete schema dictionary"
assert schema.count("FOREIGN KEY (") == schema.count(" -->|") == 44
assert all(f"`{t}`" in read("docs/DATABASE-GUIDE.md") for t in tables)
for name in ("SRS", "QA", "API"):
    codes = set(re.findall(r"\bF\d{2}\b", read("docs/" + name + ".md")))
    assert codes == {f"F{i:02}" for i in range(1, 19)}, (name, codes)
for name in ("SRS", "QA"):
    assert set(re.findall(r"\bN\d{2}\b", read("docs/" + name + ".md"))) == {f"N{i:02}" for i in range(1,9)}
colors = dict(re.findall(r"--mk-([a-z]+): #([0-9a-f]{6})", read("docs/tokens.css")))
def luminance(name):
    rgb = [v / 255 for v in bytes.fromhex(colors[name])]
    linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb]
    return sum(v*w for v,w in zip(linear,(.2126,.7152,.0722)))
def check(a,b,minimum):
    low, high = sorted((luminance(a),luminance(b)))
    ratio = (high+.05)/(low+.05)
    assert ratio >= minimum, (a,b,ratio)
for fg in "brand hover pressed ink muted warning success danger info".split():
    check(fg,"surface",4.5)
for bg in ("canvas","tint","accent"):
    check("ink",bg,4.5)
check("muted","canvas",4.5)
for fg in ("control","focus"):
    check(fg,"surface",3)
print(f"OK: {len(files)} Markdown files, local links, requirement IDs, selected contrast pairs")
