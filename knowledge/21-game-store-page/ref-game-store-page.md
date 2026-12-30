---
id: ref-game-store-page
title: "Reference: game store page"
category: 21-game-store-page
kind: reference
tags: ["reference", "games"]
links: ["store-screens-gameplay", "store-first-three-screens", "store-video-short", "store-no-rank-claims", "store-name-limits"]
sources: []
---

## Structure, top to bottom
Icon, name up to 30 characters, subtitle, "Get"; 3 gameplay screenshots (loop, progress, special feature); what you do in the game; what costs money; age rating and accessibility.

## Sizes and spacing
9:16 screenshots in a scrolling strip; for the store upload the sizes from its documentation.

## Fonts
Large screenshot captions, up to 5 words.

## Colors
Dark game theme.
| Color | Background | Contrast | Required |
|---|---|---|---|
| `--text` #f2f4f8 | `--bg` #12151c | 16.59:1 | 4.5:1 |
| `--text` #f2f4f8 | `--surface` #1e2430 | 14.12:1 | 4.5:1 |
| `--muted` #b4bccb | `--bg` #12151c | 9.56:1 | 4.5:1 |
| `--muted` #b4bccb | `--surface` #1e2430 | 8.14:1 | 4.5:1 |
| `--on-accent` #1a1400 | `--accent` #ffd166 | 12.73:1 | 4.5:1 |
| `--accent` #ffd166 | `--bg` #12151c | 12.67:1 | 4.5:1 |
| `--danger` #ff8a80 | `--bg` #12151c | 8.00:1 | 4.5:1 |
| `--success` #7ee2a0 | `--bg` #12151c | 11.54:1 | 4.5:1 |
| `--line` #76819c | `--bg` #12151c | 4.69:1 | 3:1 |

## States
A demo is labeled with a word; no ratings, "#1" or discounts in the art.

## Phone and desktop
375: the strip scrolls. 1440: three in a row.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>страница игры в сторе</title>
<style>
:root{--bg:#12151c;--surface:#1e2430;--panel:#1e2430;--text:#f2f4f8;--muted:#b4bccb;--border:#3a4254;--line:#76819c;--accent:#ffd166;--on-accent:#1a1400;--danger:#ff8a80;--success:#7ee2a0;--radius:8px;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1{font-size:1.75rem;line-height:1.2;margin:0}h2{font-size:1.25rem;line-height:1.25;margin:0}p,ul{margin:0}a{color:var(--accent)}
.wrap{max-width:72rem;margin:auto;padding:var(--s4)}.stack>*+*{margin-top:var(--s4)}.row{display:flex;flex-wrap:wrap;gap:var(--s3);align-items:center}.between{justify-content:space-between}.end{align-items:flex-end}
.btn{min-height:44px;min-width:44px;padding:0 var(--s4);border:1px solid var(--accent);border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600}
.ghost{background:transparent;color:var(--accent)}.danger{background:var(--bg);border-color:var(--danger);color:var(--danger)}
.field{display:flex;flex-direction:column;gap:.25rem}input,select,textarea{min-height:44px;max-width:100%;padding:0 var(--s3);border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);font:inherit}textarea{padding-block:var(--s2)}
.card{border:1px solid var(--border);border-radius:var(--radius);padding:var(--s4)}.muted{color:var(--muted);font-size:.875rem}.ok{color:var(--success)}.alert-text{color:var(--danger);font-size:.875rem}.alert{border-left:4px solid var(--danger);padding:var(--s3) var(--s4);color:var(--danger)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.shots{display:flex;gap:var(--s3);overflow-x:auto}.sh{flex:0 0 11rem;aspect-ratio:9/16;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:var(--s3);font-weight:700}
</style>
<main class="wrap stack"><h1>Пруд: рыбалка</h1><p class="muted">Лови, продавай, улучшай</p><div><button class="btn">Получить</button></div>
  <div class="shots" tabindex="0" role="region" aria-label="Скриншоты"><div class="sh">Тяни рыбу в нужный момент</div><div class="sh">Покупай удочки получше</div><div class="sh">Открывай новые пруды</div></div>
  <h2>Что вы делаете</h2><p>Забрасываете удочку, вываживаете, продаёте улов.</p><p class="muted">Покупки: косметика и сундуки, шансы указаны.</p></main>
</html>
```

## How to check
From three frames it is clear what to do in the game.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
