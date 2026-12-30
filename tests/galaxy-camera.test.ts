import assert from 'node:assert/strict';
import { test } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { CameraRig } from '../src/renderer/galaxy/camera';

const make = () => {
  const camera = new PerspectiveCamera(45, 1.6, 0.5, 2000), rig = new CameraRig(camera);
  rig.limits = { maxRadius: 300, extent: 110, height: 900, tan: 0.414 };
  rig.go(new Vector3(40, 80, 200), new Vector3(), 'now');
  rig.step(1 / 60, 0);
  return { camera, rig };
};
const run = (rig: CameraRig, s: number, hz: number, each = () => {}) => { for (let i = 0; i < Math.round(s * hz); i++) { rig.step(1 / hz, 0); each(); } };
const near = (a: Vector3, b: Vector3, eps: number) => assert.ok(a.distanceTo(b) < eps, `${a.toArray()} и ${b.toArray()}`);

test('перелёт и полёт одинаковы при 60 и 144 кадрах', () => {
  const ends = [60, 144].map((hz) => {
    const { camera, rig } = make();
    rig.go(new Vector3(-90, 30, -60), new Vector3(-70, 20, -40), 'flight');
    run(rig, 0.5, hz);
    const middle = camera.position.clone();
    rig.setMode('free', new Vector3());
    rig.key('KeyW', true); rig.key('KeyD', true); run(rig, 1, hz); rig.letGo(); run(rig, 1, hz);
    return [middle, camera.position.clone()];
  });
  near(ends[0][0], ends[1][0], 0.5);
  near(ends[0][1], ends[1][1], 1);
});

test('сквозь дыру не пролететь и далеко не улететь', () => {
  const { camera, rig } = make();
  rig.setMode('free', new Vector3());
  rig.key('KeyW', true); rig.key('ShiftLeft', true);
  let min = Infinity, max = 0;
  run(rig, 12, 60, () => { min = Math.min(min, camera.position.length()); max = Math.max(max, camera.position.length()); });
  assert.ok(min >= 36.9, String(min));
  rig.letGo(); rig.key('KeyS', true); rig.key('ShiftLeft', true);
  run(rig, 30, 60, () => { max = Math.max(max, camera.position.length()); });
  assert.ok(max < 340, String(max));
});

test('перелёт через дыру обходит её', () => {
  const { camera, rig } = make();
  rig.go(new Vector3(95, 10, 5), new Vector3(70, 0, 0), 'now'); rig.step(1 / 60, 0);
  rig.go(new Vector3(-95, 10, -5), new Vector3(-70, 0, 0), 'flight');
  let min = Infinity;
  run(rig, 4, 60, () => { min = Math.min(min, camera.position.length()); });
  assert.ok(min >= 36.9, String(min));
  near(camera.position, new Vector3(-95, 10, -5), 0.5);
});

test('смена режима и прерывание не дают скачка', () => {
  const { camera, rig } = make();
  const step = () => { const p = camera.position.clone(), q = camera.quaternion.clone(); rig.step(1 / 60, 0); return [camera.position.distanceTo(p), camera.quaternion.angleTo(q)]; };
  rig.go(new Vector3(-90, 30, -60), new Vector3(-70, 20, -40), 'flight');
  run(rig, 0.4, 60);
  const [v] = step();
  rig.grab();
  const [after] = step();
  assert.ok(Math.abs(after - v) < v * 0.35 + 0.05, `${v} и ${after}`);
  run(rig, 1, 60);
  for (const mode of ['free', 'orbit', 'cinema', 'orbit', 'free', 'follow'] as const) {
    rig.setMode(mode, new Vector3());
    const [d, a] = step();
    assert.ok(d < 1.5 && a < 0.03, `${mode}: ${d} ${a}`);
    if (mode === 'free') { rig.key('KeyA', true); rig.turn(0.8, 0.1); }
    run(rig, 0.7, 60);
  }
});

test('зум оставляет точку под курсором', () => {
  const { camera, rig } = make();
  camera.updateMatrixWorld();
  const mark = () => new Vector3(50, 0, 0);
  const at = (p: Vector3) => { camera.updateMatrixWorld(); const v = p.clone().project(camera); return [(v.x * 1440) / 2, (-v.y * 900) / 2]; };
  camera.aspect = 1.6; camera.updateProjectionMatrix();
  const [x, y] = at(mark());
  rig.zoom(0.8, x, y);
  run(rig, 2, 60);
  const [x2, y2] = at(mark());
  assert.ok(Math.hypot(x - x2, y - y2) < 25, `${x},${y} и ${x2},${y2}`);
});
