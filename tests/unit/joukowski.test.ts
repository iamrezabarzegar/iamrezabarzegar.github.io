import { describe, expect, it } from 'vitest';
import { circulation, liftCoefficient, makeSection, surface, velocity, traceStreamline } from '../../src/lib/joukowski';
import { resampleLoop, solvePanels } from '../../src/lib/aero';
import { sampleFlow, C4 } from '../../src/lib/heroflow';
import type { Point } from '../../src/lib/naca';

const s = makeSection(-0.1, 0.08, 1);
const deg = Math.PI / 180;

describe('exact Joukowski flow', () => {
  it('has zero circulation at the zero-lift angle', () => {
    expect(Math.abs(circulation(s, -s.beta))).toBeLessThan(1e-12);
    expect(liftCoefficient(s, 5 * deg)).toBeGreaterThan(0);
  });

  it('satisfies the Kutta condition: finite, matching speed on both sides of the trailing edge', () => {
    const a = 6 * deg;
    const up = velocity(s, a, 2 - 2e-3, 1.2e-3)!;
    const lo = velocity(s, a, 2 - 2e-3, -1.2e-3)!;
    const su = Math.hypot(up[0], up[1]);
    const sl = Math.hypot(lo[0], lo[1]);
    expect(Number.isFinite(su)).toBe(true);
    expect(Math.abs(su - sl) / su).toBeLessThan(0.05);
  });

  it('allows no flow through the surface', () => {
    const a = 4 * deg;
    const loop = surface(s, 400);
    let worst = 0;
    for (let i = 20; i < 380; i += 7) {
      const [x0, y0] = loop[i - 1];
      const [x1, y1] = loop[i + 1];
      const tx = x1 - x0;
      const ty = y1 - y0;
      const len = Math.hypot(tx, ty);
      // outward normal of a counter-clockwise loop
      const nx = ty / len;
      const ny = -tx / len;
      const p = loop[i];
      const v = velocity(s, a, p[0] + 1e-6 * nx, p[1] + 1e-6 * ny);
      if (!v) continue;
      const vn = Math.abs(v[0] * nx + v[1] * ny) / Math.max(1e-9, Math.hypot(v[0], v[1]));
      worst = Math.max(worst, vn);
    }
    expect(worst).toBeLessThan(0.02);
  });

  it('tends to the free stream far away', () => {
    const v = velocity(s, 3 * deg, -400, 300)!;
    expect(Math.abs(v[0] - Math.cos(3 * deg))).toBeLessThan(1e-3);
    expect(Math.abs(v[1] - Math.sin(3 * deg))).toBeLessThan(1e-3);
  });

  it('uses a zero pressure coefficient in the far-field limit and masks the solid', () => {
    const far = sampleFlow(4 * deg, -4000, 3000)!;
    expect(far.speed).toBeCloseTo(1, 3);
    expect(far.pressure).toBeCloseTo(0, 3);
    expect(sampleFlow(4 * deg, ...C4)).toBeNull();
  });

  it('moves upper-surface parcels past the section faster than lower-surface ones', () => {
    const a = 5 * deg;
    const opts = { h: 0.02, xEnd: 2.4, maxSteps: 4000 };
    const up = traceStreamline(s, a, -6, 0.55, opts);
    const lo = traceStreamline(s, a, -6, -0.35, opts);
    const tAt = (l: { pts: [number, number][]; t: number[] }, x: number) => {
      const i = l.pts.findIndex((p) => p[0] >= x);
      return l.t[i];
    };
    expect(tAt(up, 2.3)).toBeLessThan(tAt(lo, 2.3));
  });
});

describe('panel method against the exact solution', () => {
  const loop = surface(s, 2000).map(([x, y]) => [(x - s.le[0]) / s.chord, (y - s.le[1]) / s.chord] as Point);
  const a = 4 * deg;
  const exactCl = liftCoefficient(s, a);
  const err = (n: number) => Math.abs(solvePanels(resampleLoop(loop, n), a).cl - exactCl) / exactCl;

  it('is within 3 % at 130 panels and converges with refinement', () => {
    const e60 = err(60);
    const e130 = err(130);
    const e260 = err(260);
    expect(e130).toBeLessThan(0.03);
    expect(e260).toBeLessThan(e130);
    expect(e130).toBeLessThan(e60);
  });
});
