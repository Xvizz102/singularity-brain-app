import { AdditiveBlending, type Color, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, type PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import { quad } from './agents';
import type { Shared } from './build';
import { type Layout, seeded } from './layout';
import { moonFrag, moonVert, orbitFrag, orbitVert } from './shaders';

const STARS = 22;
/** Больше стольких разделов у звезды не рисуем: орбиты слились бы. */
export const MOONS = 12;
export type Moon = { node: number; section: number; at: Vector3; show: number };
type Plane = { u: Vector3; v: Vector3; phase: number };

/** Радиус орбиты k-го раздела у звезды такого размера. */
export const orbitOf = (size: number, k: number) => size * 0.30 + k * Math.max(size * 0.058, 0.3);

/** Разделы скилла: спутники звезды. Видны только у ближайших звёзд, издалека их нет. */
export class Moons {
  readonly shown: Moon[] = [];
  private body = quad(STARS * MOONS, { aAt: 3, aSun: 3, aColor: 3, aInfo: 2 });
  private rings = quad(STARS, { aAt: 3, aU: 3, aV: 3, aColor: 3, aInfo: 4 });
  readonly meshes: Mesh[];
  private planes = new Map<string, Plane>();
  private spots = new Map<string, Vector3>();
  private p = new Vector3();

  constructor(shared: Shared) {
    const common = { uniforms: shared, transparent: true, depthTest: false, depthWrite: false };
    this.meshes = [
      new Mesh(this.rings.geometry, new ShaderMaterial({ ...common, vertexShader: orbitVert, fragmentShader: orbitFrag, blending: AdditiveBlending, side: 2 })),
      new Mesh(this.body.geometry, new ShaderMaterial({ ...common, vertexShader: moonVert, fragmentShader: moonFrag, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })),
    ];
    for (const m of this.meshes) m.frustumCulled = false;
  }

  private plane(id: string): Plane {
    let k = this.planes.get(id);
    if (!k) {
      const r = seeded('moons:' + id), n = new Vector3((r() - 0.5) * 0.8, 1, (r() - 0.5) * 0.8).normalize();
      const u = new Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
      this.planes.set(id, k = { u, v: n.cross(u), phase: r() * 6.283 });
    }
    return k;
  }
  private spot(key: string): Vector3 { let v = this.spots.get(key); if (!v) this.spots.set(key, v = new Vector3()); return v; }

  /** scale: пикселей CSS на единицу на расстоянии 1. lit: разделы, которые сейчас читают. */
  step(l: Layout, anchors: Vector3[], camera: PerspectiveCamera, focus: number, time: number, scale: number, colorOf: (i: number) => Color, lit: ReadonlyMap<string, number>): void {
    const near: { i: number; px: number }[] = [];
    this.shown.length = 0;
    l.nodes.forEach((n, i) => {
      if (!n.sections.length) return;
      this.p.copy(anchors[i]).applyMatrix4(camera.matrixWorldInverse);
      const px = (n.size * scale) / Math.max(-this.p.z, 0.1);
      if (this.p.z < -2 && px > 44 && (focus < 0 || focus === i)) near.push({ i, px: i === focus ? 1e6 : px });
    });
    near.sort((a, b) => b.px - a.px).splice(STARS);
    const { body, rings } = this;
    let k = 0, r = 0;
    for (const { i, px } of near) {
      const n = l.nodes[i], plane = this.plane(n.id), sun = anchors[i], c = colorOf(i), count = Math.min(n.sections.length, MOONS);
      // У выбранного скилла чужие орбиты только путали бы, поэтому их нет.
      const show = Math.min(Math.max((px - 44) / 46, 0), 1);
      const base = orbitOf(n.size, 0), step = orbitOf(n.size, 1) - base, edge = orbitOf(n.size, count - 1) + step * 0.5;
      rings.fields.aAt.setXYZ(r, sun.x, sun.y, sun.z);
      rings.fields.aU.setXYZ(r, plane.u.x * edge, plane.u.y * edge, plane.u.z * edge); rings.fields.aV.setXYZ(r, plane.v.x * edge, plane.v.y * edge, plane.v.z * edge);
      rings.fields.aColor.setXYZ(r, c.r, c.g, c.b); rings.fields.aInfo.setXYZW(r, base / edge, step / edge, count, show);
      r++;
      for (let j = 0; j < count; j++) {
        const id = n.id + '#' + n.sections[j].id, at = this.spot(id), a = plane.phase + j * 2.399963 + time * 0.16 / (1 + j * 0.22), R = orbitOf(n.size, j), glow = lit.has(id) ? 1 : 0;
        at.copy(sun).addScaledVector(plane.u, Math.cos(a) * R).addScaledVector(plane.v, Math.sin(a) * R);
        body.fields.aAt.setXYZ(k, at.x, at.y, at.z); body.fields.aSun.setXYZ(k, sun.x, sun.y, sun.z); body.fields.aColor.setXYZ(k, c.r, c.g, c.b);
        body.fields.aInfo.setXY(k, Math.max(n.size * 0.05, 0.24) * (1 + glow * 0.5), show * (1 + glow));
        this.shown.push({ node: i, section: j, at, show });
        k++;
      }
    }
    body.geometry.instanceCount = k; rings.geometry.instanceCount = r;
    for (const f of [...Object.values(body.fields), ...Object.values(rings.fields)]) f.needsUpdate = true;
  }
  /** Место раздела, если его спутник сейчас виден. */
  find(node: number, section: string, l: Layout): Vector3 | null {
    return this.shown.find((m) => m.node === node && l.nodes[node].sections[m.section].id === section)?.at ?? null;
  }
  clear(): void { this.shown.length = 0; this.spots.clear(); this.planes.clear(); this.body.geometry.instanceCount = this.rings.geometry.instanceCount = 0; }
}
