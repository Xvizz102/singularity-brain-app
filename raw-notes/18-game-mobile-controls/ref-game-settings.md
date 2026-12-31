---
id: ref-game-settings
title: "Reference: game settings"
category: 18-game-mobile-controls
kind: reference
tags: ["reference", "games"]
links: ["game-remap-settings", "game-save-everything", "game-difficulty-options", "game-push-optin"]
sources: []
---

## Structure, top to bottom
Sound (music, effects, speech separately), controls, accessibility (subtitles, less shake, difficulty), notifications.

## Sizes and spacing
Row at least 44px, column 32rem, groups 24px.

## Fonts
16px.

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
Applied immediately and saved; "Restore defaults".

## Phone and desktop
One column everywhere.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>настройки игры</title>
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
.narrow{max-width:32rem}.line{display:flex;justify-content:space-between;align-items:center;gap:var(--s3);min-height:44px}.line input[type=range]{flex:1;max-width:14rem;min-width:0}.line input[type=checkbox]{flex:none;width:24px;height:24px;min-height:0}
</style>
<main class="wrap narrow stack"><h1>Настройки</h1><h2>Звук</h2><label class="line">Музыка<input type="range" value="60"></label><label class="line">Эффекты<input type="range" value="80"></label><label class="line">Речь<input type="range" value="100"></label>
  <h2>Доступность</h2><label class="line">Субтитры<input type="checkbox" checked></label><label class="line">Меньше тряски<input type="checkbox"></label><label class="line">Сложность<select><option>Легко</option><option selected>Обычно</option></select></label>
  <h2>Управление</h2><button class="btn ghost">Переставить кнопки</button><h2>Уведомления</h2><label class="line">Новости и акции<input type="checkbox"></label><button class="btn ghost">Вернуть по умолчанию</button></main>
</html>
```

## How to check
Restart the game: settings are still there.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
