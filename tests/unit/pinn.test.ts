import { describe, expect, it } from 'vitest';
import { Pinn, residualError } from '../../src/lib/pinn';

describe('physics-informed network', () => {
  it('back-propagates exact gradients through the value and the derivative', () => {
    const net = new Pinn({ width: 8, depth: 2, seed: 3, points: 12, icWeight: 1.7 });
    net.gradient();
    const g = net.grads();
    const h = 1e-6;
    let worst = 0;
    net.layers.forEach((L, l) => {
      for (const i of [0, Math.floor(L.w.length / 2), L.w.length - 1]) {
        const keep = L.w[i];
        L.w[i] = keep + h;
        const fp = net.loss().total;
        L.w[i] = keep - h;
        const fm = net.loss().total;
        L.w[i] = keep;
        const fd = (fp - fm) / (2 * h);
        worst = Math.max(worst, Math.abs(fd - g.w[l][i]) / Math.max(1e-6, Math.abs(fd)));
      }
    });
    expect(worst).toBeLessThan(1e-5);
  });

  it('learns the solution from the equation alone', () => {
    const net = new Pinn({ width: 20, depth: 2, seed: 0, points: 50, icWeight: 1 });
    for (let k = 0; k < 2500; k++) net.stepAdam(0.01);
    expect(net.loss().total).toBeLessThan(1e-3);
    expect(net.error().rmse).toBeLessThan(1e-2);
  });

  it('gives the closed-form error of a residual-driven perturbation', () => {
    const lam = 1.8;
    const om = 9;
    const d = 1e-3;
    let e = 0;
    let t = 0;
    const dt = 1e-4;
    const f = (tt: number, ee: number) => lam * ee + d * Math.sin(om * tt);
    while (t < 2 - 1e-12) {
      const k1 = f(t, e);
      const k2 = f(t + dt / 2, e + (dt / 2) * k1);
      const k3 = f(t + dt / 2, e + (dt / 2) * k2);
      const k4 = f(t + dt, e + dt * k3);
      e += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      t += dt;
    }
    expect(residualError(lam, om, d, 2)).toBeCloseTo(e, 9);
  });
});
