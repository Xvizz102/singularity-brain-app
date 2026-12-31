/**
 * Что на компьютере закрыто всегда, какие бы разрешения ни выдал человек.
 * Правило по классам, а не по списку программ: всё скрытое в домашней папке, AppData и Library
 * закрыто целиком, там лежат ключи, профили браузеров, менеджеры паролей и автозагрузка.
 */
import { lstatSync, realpathSync } from 'node:fs';
import { posix, win32 } from 'node:path';

export interface PathEnv {
  platform: NodeJS.Platform;
  home: string;
  /** Папки самого приложения: данные, ключи, общая папка. */
  appDirs: string[];
}

const lib = (env: PathEnv) => (env.platform === 'win32' ? win32 : posix);
/** Windows и macOS по умолчанию не различают регистр. */
const fold = (env: PathEnv, p: string) => (env.platform === 'linux' ? p : p.toLowerCase());

export function contains(env: PathEnv, root: string, target: string): boolean {
  const { relative, isAbsolute, sep } = lib(env);
  const rel = relative(fold(env, root), fold(env, target));
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

const SECRET_FILE = /^(\.env(\..*)?|id_(rsa|dsa|ecdsa|ed25519)(\..*)?|.*\.(pem|key|ppk|pfx|p12|kdbx|keychain(-db)?)|wallet\.dat|\.credentials\.json|\.netrc|_netrc|\.git-credentials|\.npmrc|\.pypirc)$/i;
const SECRET_DIR = /^(\.ssh|\.aws|\.gnupg|\.azure|\.kube|\.docker|\.password-store)$/i;

const UNIX_SYSTEM = ['/etc', '/private/etc', '/usr', '/bin', '/sbin', '/lib', '/lib64', '/boot', '/sys', '/proc', '/dev', '/root/.ssh', '/var', '/private/var/db', '/run', '/System', '/Library', '/Applications', '/opt'];

/** Причина отказа или undefined. Путь должен быть уже настоящим (без ссылок). */
export function closed(env: PathEnv, path: string, write = false): string | undefined {
  const { sep, parse, join, basename, normalize } = lib(env);
  path = normalize(path);
  if (env.appDirs.some((d) => contains(env, d, path))) return 'This is the app own folder';
  const parts = path.slice(parse(path).root.length).split(sep).filter(Boolean);
  if (parts.some((p) => SECRET_DIR.test(p)) || SECRET_FILE.test(basename(path))) return 'Keys and passwords are always closed';
  // Скрытое в домашней папке на любой системе: там токены CLI (.claude, .codex, .config) и файлы запуска оболочки.
  if (contains(env, env.home, path) && lib(env).relative(fold(env, env.home), fold(env, path)).split(sep).some((p) => p.startsWith('.'))) {
    return 'Hidden files in the home folder are closed';
  }
  if (env.platform === 'win32') {
    const low = parts.map((p) => p.toLowerCase());
    if (['windows', 'program files', 'program files (x86)', 'programdata', '$recycle.bin', 'system volume information', 'recovery', 'boot'].includes(low[0])) return 'System folders are closed';
    if (low.includes('appdata') || low.includes('application data') || low.includes('local settings')) return 'AppData is closed';
    if (low.includes('startup') && low.includes('start menu')) return 'Autostart is closed';
    if (contains(env, join(env.home, 'Documents', 'WindowsPowerShell'), path) || contains(env, join(env.home, 'Documents', 'PowerShell'), path)) return 'Shell startup files are closed';
    // Documents часто переезжает в OneDrive, поэтому профиль узнаётся и по имени.
    if (/[\\/](windows)?powershell[\\/]([^\\/]*profile\.ps1)$/i.test(path)) return 'Shell startup files are closed';
  } else {
    if (UNIX_SYSTEM.some((d) => contains(env, d, path))) return 'System folders are closed';
    if (contains(env, join(env.home, 'Library'), path)) return 'Library is closed';
  }
  if (write && parts.some((p) => /^(\.git|git~\d+)$/i.test(p))) return 'Writing into .git is forbidden';
  return undefined;
}

/**
 * Настоящий путь по тому, что написала модель: абсолютный или от домашней папки.
 * Бросает, если путь странный или ведёт в закрытое место.
 */
export function resolveAnywhere(env: PathEnv, raw: string, write = false): string {
  const { isAbsolute, join, parse, sep, resolve } = lib(env);
  if (raw.includes('\0')) throw new Error('Bad path');
  let text = raw === '~' || /^~[\\/]/.test(raw) ? join(env.home, raw.slice(1)) : raw;
  if (env.platform === 'win32') {
    text = text.replace(/\//g, '\\');
    if (text.startsWith('\\\\')) throw new Error('Network and device paths are not supported');
    if (!/^[a-z]:\\/i.test(text)) throw new Error('Use a full path like C:\\folder\\file or ~/folder');
  } else if (!isAbsolute(text)) throw new Error('Use a full path or ~/folder');
  if (text.split(/[\\/]/).includes('..')) throw new Error('".." is not allowed');
  text = resolve(text);
  const root = parse(text).root;
  const parts = text.slice(root.length).split(sep).filter(Boolean);
  if (env.platform === 'win32') {
    for (const p of parts) if (p.includes(':') || /[. ]$/.test(p) || /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(p)) throw new Error(`Forbidden name in path: ${p}`);
  }
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    const next = join(current, parts[i]);
    let link: boolean;
    try {
      link = lstatSync(next).isSymbolicLink();
    } catch {
      const rest = parts.slice(i);
      // Короткое имя несуществующего файла нечем развернуть.
      if (env.platform === 'win32' && rest.some((p) => /~\d/.test(p))) throw new Error('Short 8.3 names are not allowed');
      current = join(current, ...rest);
      break;
    }
    try {
      current = realpathSync.native(next);
    } catch {
      throw new Error(link ? 'Dangling link' : 'Path is not accessible');
    }
  }
  const why = closed(env, current, write);
  if (why) throw new Error(why);
  return current;
}

/** Расширения, которые при открытии или двойном щелчке запускают код. */
export const EXECUTABLE = /\.(exe|bat|cmd|com|scr|pif|msi|msp|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|cpl|jar|lnk|url|reg|inf|sh|bash|zsh|command|app|desktop|appimage|py|pyw|rb|pl|scpt|applescript|workflow|terminal|ahk|psd1|scf|sct|wsc|msc|settingcontent-ms|prefpane|plugin|kext|qlgenerator|saver)$/i;
/** Что можно открыть программой по умолчанию. Всё прочее не открывается. */
export const DOCUMENT = /\.(txt|md|log|csv|tsv|json|xml|yaml|yml|pdf|png|jpe?g|gif|webp|bmp|svg|mp3|wav|ogg|flac|mp4|mkv|webm|mov|avi|docx?|xlsx?|pptx?|odt|ods|odp|rtf|zip)$/i;

/** Установленная программа: то, что лежит там, куда обычный пользователь писать не может. */
export function installedProgram(env: PathEnv, path: string): boolean {
  if (env.platform === 'win32') return /^[a-z]:\\program files( \(x86\))?\\.+\.exe$/i.test(path);
  if (env.platform === 'darwin') return /^(\/System)?\/Applications\/(.+\/)?[^/]+\.app$/.test(path);
  return /^\/(usr\/(local\/)?bin|opt)\/[^.]+$/.test(path);
}

export const SENSITIVE_WINDOW = /1password|bitwarden|keepass|lastpass|dashlane|enpass|proton pass|passwords|keychain|пароли|связка ключей|\bbank\b|банк|paypal|windows security|безопасность windows|user account control/i;
