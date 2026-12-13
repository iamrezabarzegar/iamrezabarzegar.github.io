import { describe, expect, it } from 'vitest';
import { integrateLoads, resampleLoop, solvePanels } from '../../src/lib/aero';
import { generateNaca4, parseNaca4, thinAirfoilZeroLift } from '../../src/lib/naca';

const deg = Math.PI / 180;
const loopOf = (code: string, n = 130) => resampleLoop(generateNaca4(parseNaca4(code)), n);

describe('Hess–Smith panel method', () => {
  it('gives no lift on a symmetric section at zero incidence', () => {
    expect(Math.abs(solvePanels(loopOf('0012'), 0).cl)).toBeLessThan(1e-6);
  });

  it('agrees between circulation and pressure integration', () => {
    const sol = solvePanels(loopOf('4412'), 5 * deg);
    const { cl } = integrateLoads(sol);
    expect(Math.abs(cl - sol.cl) / sol.cl).toBeLessThan(0.02);
  });

  it('puts the NACA 4412 zero-lift angle near thin-airfoil theory', () => {
    const loop = loopOf('4412');
    const c1 = solvePanels(loop, -6 * deg).cl;
    const c2 = solvePanels(loop, -2 * deg).cl;
    const a0 = -6 + (-c1 / (c2 - c1)) * 4;
    const thin = thinAirfoilZeroLift(parseNaca4('4412')) / deg;
    expect(thin).toBeCloseTo(-4.15, 1);
    expect(Math.abs(a0 - -4.3)).toBeLessThan(0.1);
  });

  it('has a lift slope near 2 pi (1 + 0.77 t/c) for NACA 0012', () => {
    const loop = loopOf('0012');
    const slope = (solvePanels(loop, 4 * deg).cl - solvePanels(loop, 0).cl) / (4 * deg);
    const ref = 2 * Math.PI * (1 + 0.77 * 0.12);
    expect(Math.abs(slope - ref) / ref).toBeLessThan(0.05);
  });
});
