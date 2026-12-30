---
id: ref-chat
title: "Reference: chat with a model"
category: 05-components
kind: reference
tags: ["reference", "web"]
links: ["loading-feedback", "markdown-sanitize", "status-messages", "keyboard-all", "no-scroll-hijack"]
sources: []
---

## Structure, top to bottom
Header with model picker, message log, reply indicator, input and "Send" at the bottom.

## Sizes and spacing
Log up to 44rem, message padding 12px 16px, gap 12px.

## Fonts
16px, line-height 1.5.

## Colors
Light theme.
| Color | Background | Contrast | Required |
|---|---|---|---|
| `--text` #1f2328 | `--bg` #ffffff | 15.80:1 | 4.5:1 |
| `--text` #1f2328 | `--surface` #f6f8fa | 14.84:1 | 4.5:1 |
| `--muted` #59636e | `--bg` #ffffff | 6.11:1 | 4.5:1 |
| `--muted` #59636e | `--surface` #f6f8fa | 5.74:1 | 4.5:1 |
| `--on-accent` #ffffff | `--accent` #0b57d0 | 6.39:1 | 4.5:1 |
| `--accent` #0b57d0 | `--bg` #ffffff | 6.39:1 | 4.5:1 |
| `--danger` #b3261e | `--bg` #ffffff | 6.54:1 | 4.5:1 |
| `--success` #146c2e | `--bg` #ffffff | 6.53:1 | 4.5:1 |
| `--line` #818b98 | `--bg` #ffffff | 3.45:1 | 3:1 |

## States
Empty: 2-3 sample prompts. The reply streams, with a "Stop" button. Error: the message stays, "Retry".

## Phone and desktop
375: input pinned to the bottom, respecting the safe area. 1440: centered column.

## Snippet
```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>чат с моделью</title>
<style>
:root{--bg:#ffffff;--surface:#f6f8fa;--panel:#f6f8fa;--text:#1f2328;--muted:#59636e;--border:#d1d9e0;--line:#818b98;--accent:#0b57d0;--on-accent:#ffffff;--danger:#b3261e;--success:#146c2e;--radius:8px;--s2:.5rem;--s3:.75rem;--s4:1rem;--s5:1.5rem;--s6:2rem;--s7:3rem;color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:1rem/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1{font-size:1.75rem;line-height:1.2;margin:0}h2{font-size:1.25rem;line-height:1.25;margin:0}p,ul{margin:0}a{color:var(--accent)}
.wrap{max-width:72rem;margin:auto;padding:var(--s4)}.stack>*+*{margin-top:var(--s4)}.row{display:flex;flex-wrap:wrap;gap:var(--s3);align-items:center}.between{justify-content:space-between}.end{align-items:flex-end}
.btn{min-height:44px;min-width:44px;padding:0 var(--s4);border:1px solid var(--accent);border-radius:var(--radius);background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600}
.ghost{background:transparent;color:var(--accent)}.danger{background:var(--bg);border-color:var(--danger);color:var(--danger)}
.field{display:flex;flex-direction:column;gap:.25rem}input,select,textarea{min-height:44px;max-width:100%;padding:0 var(--s3);border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);font:inherit}textarea{padding-block:var(--s2)}
.card{border:1px solid var(--border);border-radius:var(--radius);padding:var(--s4)}.muted{color:var(--muted);font-size:.875rem}.ok{color:var(--success)}.alert-text{color:var(--danger);font-size:.875rem}.alert{border-left:4px solid var(--danger);padding:var(--s3) var(--s4);color:var(--danger)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.chat{max-width:44rem;margin:auto;display:flex;flex-direction:column;min-height:100dvh;padding:var(--s4)}
.log{flex:1;display:flex;flex-direction:column;gap:var(--s3)}
.msg{padding:var(--s3) var(--s4);border-radius:var(--radius);background:var(--surface);max-width:85%}
.me{align-self:flex-end;border:1px solid var(--border)}
.compose{display:flex;gap:var(--s2);padding-bottom:env(safe-area-inset-bottom)}.compose textarea{flex:1;min-width:0}
</style>
<main class="chat stack">
  <div class="row between"><h1>Чат</h1><label class="field">Модель<select><option>Claude</option><option>Локальная</option></select></label></div>
  <div class="log" role="log">
    <p class="msg me">Проверь контраст #999 на белом.</p>
    <p class="msg">Около 2.8:1, для обычного текста нужно 4.5:1.</p>
    <p class="muted" role="status">Печатает… <button class="btn ghost">Остановить</button></p>
  </div>
  <form class="compose"><textarea aria-label="Сообщение" rows="2"></textarea><button class="btn">Отправить</button></form>
</main>
<script>{const t=document.querySelector('textarea');t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();t.form.requestSubmit()}}}</script>
</html>
```

## How to check
Enter sends, Shift+Enter breaks the line; the log does not jump if the user has scrolled up.

## Source
Template built from the rules in `links`; it is a team sample, not a standard.
