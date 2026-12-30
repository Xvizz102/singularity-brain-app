#!/usr/bin/env python3
"""Сверка пар <slug>.md / <slug>.ru.md: числа, код, ссылки, единицы. python3 scripts/compare-pairs.py [папка]"""
import collections, pathlib, re, sys

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'knowledge')
UNITS = r'(?:px|ms|мс|rem|em|pt|dp|s|fps|КБ|KB|МБ|MB|ГБ|GB|%)'
RU_UNITS = {'мс': 'ms', 'КБ': 'KB', 'МБ': 'MB', 'ГБ': 'GB'}

def body(path):
    return re.sub(r'^---\n.*?\n---\n', '', path.read_text(encoding='utf-8'), flags=re.S)

def facts(text):
    code = collections.Counter(re.findall(r'```.*?```|`[^`\n]+`', text, re.S))
    prose = re.sub(r'```.*?```|`[^`\n]+`', ' ', text, flags=re.S)
    links = collections.Counter(u.rstrip('.,)') for u in re.findall(r'https?://[^\s`)»"]+', text))
    prose = re.sub(r'https?://\S+', ' ', prose)
    prose = re.sub(r'(?<=\d)[ \u00a0,](?=\d{3}(?!\d))', '', prose)
    prose = re.sub(r'(?<=\d),(?=\d)', '.', prose)
    numbers = collections.Counter(re.findall(r'\d+(?:\.\d+)?', prose))
    units = collections.Counter(
        n + RU_UNITS.get(u, u) for n, u in re.findall(rf'(\d+(?:\.\d+)?) ?({UNITS})(?![\wа-яё])', prose))
    return {'код': code, 'ссылки': links, 'числа': numbers, 'единицы': units}

problems = []
pairs = 0
for en in sorted(root.glob('*/*.md')):
    if en.name.endswith('.ru.md'):
        continue
    ru = en.with_name(en.stem + '.ru.md')
    if not ru.exists():
        problems.append(f'{en.stem}: нет {ru.name}')
        continue
    pairs += 1
    a, b = facts(body(ru)), facts(body(en))
    for key in a:
        if a[key] != b[key]:
            problems.append(f'{en.stem}: {key}: только ru {dict(a[key] - b[key])}, только en {dict(b[key] - a[key])}')
for p in problems:
    print(p)
print(f'пар {pairs}, расхождений {len(problems)}')
sys.exit(1 if problems else 0)
