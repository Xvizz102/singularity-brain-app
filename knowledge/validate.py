#!/usr/bin/env python3
"""Проверка базы знаний: python3 knowledge/validate.py"""
import json, re, sys, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FIELDS = ["id", "title", "category", "kind", "tags", "links", "sources"]
KINDS = {"do", "dont", "reference", "checklist"}
errors, notes, seen, titles = [], [], {}, {}

def read_ru(path, rel):
    ru = path.with_name(f"{path.stem}.ru.md")
    if not ru.exists():
        errors.append(f"{rel}: нет пары .ru.md"); return
    m = re.match(r"---\ntitle: (.*?)\n---\n(.*)", ru.read_text(encoding="utf-8"), re.S)
    if not m or not m[2].strip():
        errors.append(f"{rel}: в .ru.md нужны title и тело")

for ru in sorted(ROOT.glob("*/*.ru.md")):
    if not ru.with_name(ru.name[:-6] + ".md").exists():
        errors.append(f"{ru.relative_to(ROOT).as_posix()}: нет английской пары")

for path in sorted(p for p in ROOT.glob("*/*.md") if not p.name.endswith(".ru.md")):
    rel = path.relative_to(ROOT).as_posix()
    m = re.match(r"---\n(.*?)\n---\n(.*)", path.read_text(encoding="utf-8"), re.S)
    if not m:
        errors.append(f"{rel}: нет frontmatter"); continue
    read_ru(path, rel)
    meta = dict(line.split(": ", 1) for line in m[1].splitlines() if ": " in line)
    missing = [f for f in FIELDS if f not in meta]
    if missing:
        errors.append(f"{rel}: нет полей {missing}"); continue
    try:
        for f in ("title", "tags", "links", "sources"):
            meta[f] = json.loads(meta[f])
    except ValueError as e:
        errors.append(f"{rel}: {e}"); continue
    i = meta["id"]
    if i in seen: errors.append(f"{rel}: дубль id {i} ({seen[i]})")
    seen[i] = rel
    if meta["title"] in titles: errors.append(f"{rel}: дубль title ({titles[meta['title']]})")
    titles[meta["title"]] = rel
    if i != path.stem: errors.append(f"{rel}: id не равен имени файла")
    if meta["category"] != path.parent.name: errors.append(f"{rel}: category не равна папке")
    if meta["kind"] not in KINDS: errors.append(f"{rel}: неизвестный kind")
    if not meta["title"] or not meta["tags"] or not m[2].strip(): errors.append(f"{rel}: пустой title, tags или тело")
    if any(not u.startswith("https://") for u in meta["sources"]): errors.append(f"{rel}: источник не https")
    notes.append(meta)

for n in notes:
    for link in n["links"]:
        if link not in seen: errors.append(f"{seen[n['id']]}: битая ссылка {link}")
        if link == n["id"]: errors.append(f"{seen[n['id']]}: ссылка на себя")
    if len(n["links"]) != len(set(n["links"])): errors.append(f"{seen[n['id']]}: повтор в links")
    if not n["links"]: errors.append(f"{seen[n['id']]}: нет связей")

by_cat = collections.defaultdict(list)
for n in notes: by_cat[n["category"]].append(n)
for cat, items in sorted(by_cat.items()):
    if sum(n["kind"] == "checklist" for n in items) != 1:
        errors.append(f"{cat}: нужен ровно один чек-лист")
    print(f"{cat}: {sum(n['kind'] != 'checklist' for n in items)} + чек-лист")
try:
    cats = json.loads((ROOT / "categories.json").read_text(encoding="utf-8"))
except (OSError, ValueError) as e:
    cats = {}; errors.append(f"categories.json: {e}")
folders = {p.name for p in ROOT.iterdir() if p.is_dir() and re.match(r"\d\d-", p.name)}
for cat in sorted(folders - cats.keys()): errors.append(f"categories.json: нет записи для {cat}")
for cat in sorted(cats.keys() - folders): errors.append(f"categories.json: нет папки {cat}")
for cat, c in cats.items():
    if not c.get("title") or not c.get("titleRu") or not re.fullmatch(r"#[0-9a-f]{6}", c.get("color", "")):
        errors.append(f"categories.json: {cat}: нужны title, titleRu и color #rrggbb")

rules = [n for n in notes if n["kind"] != "checklist"]
print(f"категорий {len(by_cat)}, заметок {len(rules)}, dont {sum(n['kind'] == 'dont' for n in rules)}, "
      f"без источника {sum(not n['sources'] for n in rules)}, всего файлов {len(notes)}")
for e in errors: print("ОШИБКА:", e)
sys.exit(1 if errors else 0)
