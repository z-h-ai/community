#!/usr/bin/env python3
"""Print local, line-level static evidence for exactly one Next.js page template."""
import argparse
import re
import json
from collections import deque
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path, help="community worktree root")
parser.add_argument("page", help="exact route, e.g. /events/[eventId], or P001..P110 for this snapshot")
parser.add_argument("--depth", type=int, default=3)
args = parser.parse_args()
root = args.root.resolve()
src = root / "apps/web/src"
app = src / "app"
aliases = {"@/": src, "@shared/": src/"modules/shared", "@account/": src/"modules/account",
           "@dashboard/": src/"modules/account", "@marketing/": src/"modules/marketing",
           "@i18n/": src/"modules/i18n"}
pages = []
for i, page in enumerate(sorted(app.rglob("page.tsx")), 1):
    parts = [p for p in page.parent.relative_to(app).parts if not p.startswith("(")]
    pages.append((f"P{i:03}", "/" + "/".join(parts), page))
manifest = Path(__file__).resolve().parents[1]/'pages/manifest.json'
if manifest.exists():
    pages = [(p['id'], p['route'], root/p['entry']) for p in json.loads(manifest.read_text())['pages']]
selected = next((r for r in pages if args.page in r[:2]), None)
if not selected:
    parser.error("no matching page; use the exact URL template or current snapshot ID")
pid, route, page = selected
print(f"# {pid} {route}\nStatic candidates only. Small import depth can omit edges. Branches require runtime verification.")
queue = deque([(page, 0)])
seen = set()
rules = {
    "NAV": r"href\s*=|router\.(?:push|replace)\(|redirect\(|notFound\(|window\.open\(|location\.(?:assign|replace)\(|location\.href\s*=|href\s*:\s*[\x22\x27\x60]",
    "DATA": r"\b(?:fetch|useQuery|useMutation|use[A-Z]\w*(?:Query|Mutation)|getSession|useSession)\(|\bdb\.\w+\.|/api/",
}
patterns = {name: re.compile(rx) for name, rx in rules.items()}
while queue:
    path, depth = queue.popleft()
    if path in seen or not path.is_relative_to(src):
        continue
    seen.add(path)
    data = path.read_text(encoding="utf-8")
    hits = []
    for number, line in enumerate(data.splitlines(), 1):
        kinds = [kind for kind, pattern in patterns.items() if pattern.search(line)]
        if kinds:
            hits.append(f"{number} [{'+'.join(kinds)}] {line.strip()[:170]}")
    if hits:
        print(f"\n## {path.relative_to(root)}\n" + "\n".join(hits))
    if depth >= args.depth:
        continue
    for name in re.findall(r'(?:from\s*|import\(\s*)["\x27]([^"\x27]+)', data):
        base = path.parent / name if name.startswith(".") else None
        for prefix, local in aliases.items():
            if name.startswith(prefix):
                base = local / name[len(prefix):]
                break
        if not base:
            continue
        for suffix in [".tsx", ".ts", "/index.tsx", "/index.ts"]:
            dest = Path(str(base) + suffix).resolve()
            if dest.is_file():
                queue.append((dest, depth + 1))
                break
