import { crc32, deflateRawSync, gzipSync } from 'node:zlib';

export function tar(files: { name: string; data?: string | Buffer; type?: string }[]): Buffer {
  const blocks = files.flatMap(({ name, data = '', type = '0' }) => {
    const body = Buffer.from(data);
    const h = Buffer.alloc(512);
    h.write(name, 0);
    h.write(body.length.toString(8).padStart(11, '0'), 124);
    h.write(type, 156);
    return [h, body, Buffer.alloc((512 - (body.length % 512)) % 512)];
  });
  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

export function zip(files: { name: string; data: string; claim?: number; mode?: number }[]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const f of files) {
    const data = Buffer.from(f.data);
    const packed = deflateRawSync(data);
    const name = Buffer.from(f.name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc32(data), 16);
    c.writeUInt32LE(packed.length, 20);
    c.writeUInt32LE(f.claim ?? data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(((f.mode ?? 0o100644) << 16) >>> 0, 38);
    c.writeUInt32LE(at, 42);
    parts.push(local, name, packed);
    central.push(c, name);
    at += 30 + name.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
