/**
 * Код ошибки для экрана: через invoke до страницы доходит только message, поэтому код стоит в начале, «[код] текст».
 * Порядок важен: обёртки установки содержат причину внутри себя и проверяются первыми.
 */
const CODES: [string, RegExp][] = [
  ['install-failed-broken', /^Install failed \(.*and so did the restore/s],
  ['install-failed-restored', /^Install aborted, project restored/],
  ['plan-expired', /^Plan expired/],
  ['preview-expired', /^Preview expired/],
  ['needs-scripts', /without running its scripts/],
  ['no-godot', /No project\.godot/],
  ['no-addons', /no addons\/ folder/],
  ['not-npm', /only npm is supported/],
  ['server-exists', /already exists in \.mcp\.json/],
  ['bad-url', /^Expected https:\/\/github\.com/],
  ['repo-missing', /Repository is empty or unavailable|No branch or tag|^(codeload\.)?github\.com returned 404/],
  ['too-big', /too large|too much|Too many files|^Response exceeds|Oversized/],
  ['archive-bad', /in archive|Corrupt (tar|zip)|Truncated archive|Not a zip|Encrypted archive|decompression bomb|[Zz]ip (compression|file size)/],
  ['offline', /fetch failed|aborted due to timeout|ENOTFOUND|ECONNREFUSED|EAI_AGAIN/],
  ['not-found', /returned 404|has no version|^No such|^No file /],
];

export const errorCode = (message: string): string | undefined => CODES.find(([, pattern]) => pattern.test(message))?.[0];
export const withCode = (error: unknown): Error => {
  const message = error instanceof Error ? error.message : String(error);
  const code = errorCode(message);
  return new Error(code ? `[${code}] ${message}` : message);
};
