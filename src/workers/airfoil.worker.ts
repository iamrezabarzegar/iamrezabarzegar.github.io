/// <reference lib="webworker" />
import { integrateLoads, resampleLoop, rotateLoop, sampleField, solvePanels, traceStreamlines } from '../lib/aero';
import type { Point } from '../lib/naca';

export type AirfoilRequest =
  | { kind: 'field'; token: number; points: Point[]; alphaDeg: number; panels: number; width: number; height: number; bounds: { x0: number; x1: number; y0: number; y1: number } }
  | { kind: 'polar'; token: number; points: Point[]; panels: number; alphas: number[] }
  | { kind: 'convergence'; token: number; points: Point[]; alphaRad: number; counts: number[] };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<AirfoilRequest>) => {
  const r = event.data;
  const t0 = performance.now();
  if (r.kind === 'field') {
    const loop = rotateLoop(resampleLoop(r.points, Math.min(r.panels, 130)), r.alphaDeg);
    const sol = solvePanels(loop, 0);
    const field = sampleField(sol, loop, r.width, r.height, r.bounds);
    const seeds = Array.from({ length: 23 }, (_, i) => r.bounds.y0 + 0.04 + ((r.bounds.y1 - r.bounds.y0 - 0.08) * (i + 0.37)) / 23);
    const lines = traceStreamlines(sol, loop, { seeds, startX: r.bounds.x0, endX: r.bounds.x1, step: 0.01, maxSteps: 400 });
    scope.postMessage(
      { kind: 'field', token: r.token, width: r.width, height: r.height, bounds: r.bounds, speed: field.speed, cp: field.cp, body: loop, lines, ms: performance.now() - t0 },
      [field.speed.buffer, field.cp.buffer],
    );
  } else if (r.kind === 'polar') {
    const loop = resampleLoop(r.points, r.panels);
    const cl: number[] = [];
    const cm: number[] = [];
    for (const a of r.alphas) {
      const sol = solvePanels(loop, (a * Math.PI) / 180);
      cl.push(sol.cl);
      cm.push(integrateLoads(sol).cm);
    }
    scope.postMessage({ kind: 'polar', token: r.token, alphas: r.alphas, cl, cm, ms: performance.now() - t0 });
  } else {
    const cl = r.counts.map((n) => solvePanels(resampleLoop(r.points, n), r.alphaRad).cl);
    scope.postMessage({ kind: 'convergence', token: r.token, counts: r.counts, cl, ms: performance.now() - t0 });
  }
};
