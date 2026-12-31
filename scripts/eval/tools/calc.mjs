// Считает по строкам из stdin. Ответ: «строка = результат». Только локальные вычисления.
const MS = 86400000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const date = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/.exec(s); if (!m) throw new Error(`bad date ${s}`); return Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)); };
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const show = (t) => `${iso(t)} (${WEEKDAYS[new Date(t).getUTCDay()]})`;
const clock = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

function run(line) {
  const [cmd, a, b] = line.split(/\s+/);
  if (cmd === 'weekday') return show(date(a));
  if (/^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(line)) return show(date(line));
  if (cmd === 'days') return `${(date(b) - date(a)) / MS} days (${show(date(a))} to ${show(date(b))}); ${(date(b) - date(a)) / MS + 1} counting both ends`;
  if (cmd === 'hours') return `${(date(b) - date(a)) / 3600000} hours`;
  if (cmd === 'add') {
    const [, n, unit] = /^(-?\d+)(d|w|m|wd)$/.exec(b) ?? [];
    if (!unit) throw new Error('add DATE 14d|2w|1m|5wd');
    let t = date(a);
    if (unit === 'm') { const d = new Date(t); const day = d.getUTCDate(); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + +n + 1, 0)); t = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), Math.min(day, last.getUTCDate())); }
    else if (unit === 'wd') { let left = Math.abs(+n); while (left) { t += Math.sign(+n) * MS; if (![0, 6].includes(new Date(t).getUTCDay())) left--; } }
    else t += +n * (unit === 'w' ? 7 : 1) * MS;
    return show(t);
  }
  if (cmd === 'clock') { const total = clock(a) + (b.includes(':') ? clock(b) : parseInt(b, 10)); const t = ((total % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }
  if (/^[\d\s.+\-*/()%,]+$/.test(line)) {
    const value = Function(`"use strict";return (${line.replace(/,/g, '').replace(/(\d+(\.\d+)?)%/g, '($1/100)')})`)();
    return String(Math.round(value * 10000) / 10000);
  }
  throw new Error('unknown command');
}

let input = '';
for await (const chunk of process.stdin) input += chunk;
for (const line of input.split('\n').map((l) => l.trim()).filter(Boolean)) {
  try { console.log(`${line} = ${run(line)}`); } catch (error) { console.log(`${line} -> ERROR: ${error.message}`); }
}
