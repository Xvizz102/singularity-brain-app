import { posix } from 'node:path';
import type { Entry } from './archive';

export interface Detected {
  license: string;
  licenseFile?: string;
  skills: string[];
  mcp: string[];
  kinds: ('skills' | 'mcp' | 'plugin' | 'library')[];
  godot: string[];
  scripts: string[];
  packages: string[];
}

const TEXT = /\.(md|mdx|rst|adoc|txt|h|hpp|hh|hxx|inl|c|cc|cpp|cs|gd|gdextension|cfg|godot|py|pyi|js|mjs|cjs|ts|tsx|rs|go|java|kt|lua|swift|json|toml|yaml|yml|xml|cmake|sh|ps1|bat|gdshader|glsl)$/i;
const NOISE = /(^|\/)(node_modules|third_?party|thirdparty|vendor|dist|build|\.github)\//i;

export const isText = (path: string): boolean =>
  TEXT.test(path) || /(^|\/)(LICENSE|LICENCE|COPYING|README|SConstruct|SCsub|Makefile)[^/.]*$/i.test(path);
export const keepText = (path: string): boolean => isText(path) && !NOISE.test(path) && !/(package-lock|yarn\.lock|\.min\.)/.test(path);

export const isScript = (path: string): boolean => /\.(sh|ps1|bat|cmd|py|js|mjs|cjs|rb|pl|exe)$/i.test(path);

export function detectLicense(text: string): string {
  const t = text.replace(/\s+/g, ' ');
  if (/GNU AFFERO GENERAL PUBLIC LICENSE/i.test(t)) return 'AGPL';
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(t)) return 'LGPL';
  if (/GNU GENERAL PUBLIC LICENSE/i.test(t)) return 'GPL';
  if (/Mozilla Public License/i.test(t)) return 'MPL-2.0';
  if (/Apache License,? Version 2\.0/i.test(t)) return 'Apache-2.0';
  if (/Redistribution and use in source and binary forms/i.test(t)) return /neither the name/i.test(t) ? 'BSD-3-Clause' : 'BSD-2-Clause';
  if (/Permission is hereby granted, free of charge, to any person obtaining a copy/i.test(t)) return 'MIT';
  if (/Permission to use, copy, modify, and\/or distribute/i.test(t)) return 'ISC';
  if (/This is free and unencumbered software/i.test(t)) return 'Unlicense';
  return 'не распознана';
}

export function detect(entries: Entry[]): Detected {
  const text = (e?: Entry) => e?.data?.toString('utf8') ?? '';
  const clean = entries.filter((e) => !NOISE.test(e.path));
  const licenseEntry = clean
    .filter((e) => /^(LICENSE|LICENCE|COPYING)[^/]*$/i.test(e.path))
    .sort((a, b) => a.path.length - b.path.length)[0];
  const skills = clean.filter((e) => posix.basename(e.path) === 'SKILL.md').map((e) => e.path);
  const mcp = clean
    .filter((e) => {
      const name = posix.basename(e.path);
      if (name === '.mcp.json' || (name === 'server.json' && /modelcontextprotocol/.test(text(e)))) return true;
      return name === 'package.json' && /"@modelcontextprotocol\/sdk"|"mcpName"/.test(text(e));
    })
    .map((e) => e.path);
  const plugin = clean.some((e) => /(^|\/)plugin\.cfg$|\.gdextension$/.test(e.path));
  const manifests = clean.filter((e) => /^(package\.json|pyproject\.toml|setup\.py|Cargo\.toml|CMakeLists\.txt|SConstruct|go\.mod)$/.test(posix.basename(e.path)));
  const packages = manifests.map((e) => e.path).slice(0, 20);
  const godot = new Set<string>();
  for (const e of clean) {
    if (/\.gdextension$/.test(e.path)) for (const m of text(e).matchAll(/compatibility_(?:minimum|maximum)\s*=\s*"?([\d.]+)/g)) godot.add(m[1]);
    if (/(^|\/)(project\.godot)$/.test(e.path)) for (const m of text(e).matchAll(/config\/features=PackedStringArray\("(\d\.\d)"/g)) godot.add(m[1]);
  }
  const kinds: Detected['kinds'] = [];
  if (skills.length) kinds.push('skills');
  if (mcp.length) kinds.push('mcp');
  if (plugin) kinds.push('plugin');
  if (packages.length || !kinds.length) kinds.push('library');
  return {
    license: licenseEntry ? detectLicense(text(licenseEntry)) : 'файла лицензии нет',
    licenseFile: licenseEntry?.path,
    skills, mcp, kinds, packages,
    godot: [...godot].sort(),
    scripts: clean.filter((e) => isScript(e.path) && skills.some((s) => e.path.startsWith(`${posix.dirname(s)}/`))).map((e) => e.path),
  };
}
