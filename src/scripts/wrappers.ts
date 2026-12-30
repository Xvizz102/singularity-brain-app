import type { ToolSpec } from '../shared/types';

type Schema = Record<string, any>;

function tsType(schema: Schema | undefined, depth = 0): string {
  if (!schema || typeof schema !== 'object' || depth > 4) return 'unknown';
  if (Array.isArray(schema.enum)) return schema.enum.map((v: unknown) => JSON.stringify(v)).join(' | ');
  const union = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(union)) return union.map((s: Schema) => tsType(s, depth + 1)).join(' | ');
  if (Array.isArray(schema.type)) return schema.type.map((t: string) => tsType({ ...schema, type: t }, depth)).join(' | ');
  switch (schema.type) {
    case 'string': return 'string';
    case 'number':
    case 'integer': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'array': return `Array<${tsType(schema.items, depth + 1)}>`;
    case 'object': {
      const required = new Set<string>(schema.required ?? []);
      const fields = Object.entries<Schema>(schema.properties ?? {}).map(
        ([key, value]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}${required.has(key) ? '' : '?'}: ${tsType(value, depth + 1)}`,
      );
      return fields.length ? `{ ${fields.join('; ')} }` : 'Record<string, unknown>';
    }
    default: return 'unknown';
  }
}

/** Типы обёрток, которые модель видит перед написанием скрипта. */
export function describeWrappers(servers: Record<string, ToolSpec[]>): string {
  const lines: string[] = [];
  for (const [server, specs] of Object.entries(servers)) {
    for (const spec of specs) {
      const about = spec.description.replace(/\s+/g, ' ').replaceAll('*/', '* /').slice(0, 160);
      const access = /^[A-Za-z_]\w*$/.test(spec.name) ? `.${spec.name}` : `[${JSON.stringify(spec.name)}]`;
      lines.push(`/** ${about} */\ntools.${server}${access}(args: ${tsType(spec.inputSchema)}): Promise<unknown>`);
    }
  }
  return lines.join('\n');
}
