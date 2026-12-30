/** Текст для диалога подтверждения: невидимые символы видны, у длинного есть начало и конец. */
export function preview(text: string, max = 3000): string {
  const visible = text.replace(/[\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  if (visible.length <= max) return visible;
  const half = Math.floor(max / 2);
  return `${visible.slice(0, half)}\n\n… НЕ ПОКАЗАНО ${visible.length - half * 2} символов …\n\n${visible.slice(-half)}`;
}
