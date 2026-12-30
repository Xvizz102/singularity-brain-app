---
id: ref-game-hud
title: "Reference: mobile game HUD"
category: 17-game-art
kind: reference
tags: ["reference", "games"]
links: ["game-hud-minimal", "game-ui-readable", "game-safe-area", "thumb-zone", "touch-target-44"]
sources: []
---

## Structure, top to bottom
Health top left, pause top right; playfield; joystick bottom left, actions bottom right.

## Sizes and spacing
16px margins plus safe area; joystick 112px, main button 72px, second 56px.

## Fonts
16px bold on a plate.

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
Low health: number, icon and the word "low". The contextual button appears and disappears.

## Phone and desktop
375: as described. 1440: key hints instead of touch buttons, HUD in the corners of the playfield.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>HUD мобильной игры</title>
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
.hud{position:fixed;inset:0;padding:max(1rem,env(safe-area-inset-top)) max(1rem,env(safe-area-inset-right)) max(1rem,env(safe-area-inset-bottom)) max(1rem,env(safe-area-inset-left));display:flex;flex-direction:column;justify-content:space-between}
.plate{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:var(--s2) var(--s3);font-weight:700}
.stick,.act{border-radius:50%;border:2px solid var(--line);background:var(--panel);color:var(--text);display:grid;place-items:center}
.stick{width:7rem;height:7rem}.act{width:4.5rem;height:4.5rem;font:inherit}.act.small{width:3.5rem;height:3.5rem}.act:active{transform:scale(.92);border-color:var(--accent)}
.keys{display:none}@media(min-width:60rem){.stick,.act{display:none}.keys{display:block}}
</style>
<div class="hud">
  <div class="row between"><div class="plate">♥ 24 / 100 · мало</div><button class="btn ghost" aria-label="Пауза">❚❚</button></div>
  <div class="row between end"><div class="stick" role="img" aria-label="Джойстик движения">✥</div>
    <div class="row end"><p class="keys plate">WASD движение · Пробел прыжок · J удар · Esc пауза</p><button class="act small" aria-label="Прыжок">⤒</button><button class="act" aria-label="Удар">⚔</button></div></div>
</div>
</html>
```

## How to check
Everything is readable in grayscale.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
