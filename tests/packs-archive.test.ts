import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LIMITS, untar, unzip } from '../src/packs/archive';
import { request } from '../src/packs/net';
import { parseRepo } from '../src/packs/github';
import { tar, zip } from './archives';

const all = () => true;

describe('вредоносные архивы', () => {
  it.each(['../evil', 'a/../../evil', '/etc/passwd', 'a\\..\\b', 'C:/x', 'a/.git/hooks/post-checkout', 'a/CON', 'a/x. '])('tar отклоняет путь %s', async (name) => {
    await expect(untar(tar([{ name, data: 'x' }]), all)).rejects.toThrow('Опасный путь');
    expect(() => unzip(zip([{ name, data: 'x' }]), all)).toThrow('Опасный путь');
  });
  it('ссылки не становятся файлами', async () => {
    expect(await untar(tar([{ name: 'r/link', type: '2' }, { name: 'r/a', data: 'x' }]), all)).toMatchObject({ skippedLinks: ['r/link'], entries: [{ path: 'r/a' }] });
    expect(unzip(zip([{ name: 'link', data: '/etc', mode: 0o120777 }]), all)).toMatchObject({ entries: [], skippedLinks: ['link'] });
  });
  it('устройства и каналы отклоняются', async () => {
    await expect(untar(tar([{ name: 'r/dev', type: '3' }]), all)).rejects.toThrow('тип записи');
  });
  it('распаковочные бомбы', async () => {
    const big = Buffer.alloc(30e6);
    await expect(untar(tar([{ name: 'r/a', data: big }]), all)).rejects.toThrow('слишком большой объём');
    expect(() => unzip(zip([{ name: 'a', data: 'a'.repeat(5e6) }]), all)).toThrow('бомбу');
    // Заявленный размер меньше настоящего.
    expect(() => unzip(zip([{ name: 'a', data: 'a'.repeat(100_000), claim: 10 }]), all)).toThrow();
  });
  it('пределы числа файлов и оборванный архив', async () => {
    await expect(untar(tar([{ name: 'a' }, { name: 'b' }]), all, { ...LIMITS, files: 1 })).rejects.toThrow('слишком много файлов');
    await expect(untar(gzipSync(Buffer.alloc(100, 1)), all)).rejects.toThrow('оборван');
  });
});

describe('адреса', () => {
  it('принимает только репозитории GitHub', () => {
    expect(parseRepo('https://github.com/a/b.git')).toMatchObject({ owner: 'a', repo: 'b' });
    expect(parseRepo('a/b/tree/v1.0')).toMatchObject({ ref: 'v1.0' });
    for (const bad of ['http://github.com/a/b', 'https://evil.com/a/b', 'a/..', 'https://github.com/a/b?x=1']) expect(() => parseRepo(bad)).toThrow();
  });
  it('не ходит на чужие хосты, в том числе по переадресации', async () => {
    const hop = (async () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/' } })) as unknown as typeof fetch;
    await expect(request('https://github.com/a', {}, hop)).rejects.toThrow('не разрешён');
    await expect(request('https://localhost/', {}, hop)).rejects.toThrow('не разрешён');
  });
});
