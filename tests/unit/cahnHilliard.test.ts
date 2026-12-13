import { describe, expect, it } from 'vitest';
import { FFT } from '../../src/lib/fft';
import { CahnHilliard, nextDt } from '../../src/lib/cahnHilliard';

describe('FFT', () => {
  it('matches a direct DFT and inverts', () => {
    const n = 16;
    const re = new Float64Array(n).map((_, i) => Math.sin(i * 0.7) + 0.3 * i);
    const im = new Float64Array(n).map((_, i) => Math.cos(i * 1.3));
    const r0 = re.slice();
    const i0 = im.slice();
    const f = new FFT(n);
    f.transform(re, im, 0, 1, false);
    for (let k = 0; k < n; k++) {
      let sr = 0;
      let si = 0;
      for (let j = 0; j < n; j++) {
        const a = (-2 * Math.PI * j * k) / n;
        sr += r0[j] * Math.cos(a) - i0[j] * Math.sin(a);
        si += r0[j] * Math.sin(a) + i0[j] * Math.cos(a);
      }
      expect(re[k]).toBeCloseTo(sr, 10);
      expect(im[k]).toBeCloseTo(si, 10);
    }
    f.transform(re, im, 0, 1, true);
    for (let j = 0; j < n; j++) expect(re[j] / n).toBeCloseTo(r0[j], 12);
  });
});

describe('Cahn–Hilliard scheme', () => {
  const run = (tEnd: number) => {
    const ch = new CahnHilliard({ n: 128, eps: 0.012 });
    ch.initDrops({ r1: 0.15, r2: 0.11, gap: -0.01 });
    let dt = 2e-6;
    let e = ch.energy();
    let monotone = true;
    let maxDrift = 0;
    while (ch.time < tEnd) {
      ch.step(dt);
      dt = nextDt(dt, 1e-3);
      if (ch.steps % 10 === 0) {
        const en = ch.energy();
        if (en > e * (1 + 1e-12)) monotone = false;
        e = en;
        maxDrift = Math.max(maxDrift, Math.abs(ch.massDrift()));
      }
    }
    return { ch, monotone, maxDrift };
  };

  it('conserves mass, never raises the free energy and grows the neck', () => {
    const { ch, monotone, maxDrift } = run(0.05);
    expect(maxDrift).toBeLessThan(1e-12);
    expect(monotone).toBe(true);
    // Independent NumPy implementation of the same scheme gives 0.219 at t = 0.05.
    expect(Math.abs(ch.neckWidth() - 0.219)).toBeLessThanOrEqual(1 / 128 + 1e-9);
  });
});
