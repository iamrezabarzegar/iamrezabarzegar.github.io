/// <reference lib="webworker" />
import { CahnHilliard, nextDt } from '../lib/cahnHilliard';

export interface DropRun {
  type: 'run';
  id: number;
  n: number;
  eps: number;
  r1: number;
  r2: number;
  gap: number;
  dtMax: number;
  tEnd: number;
  frames: number;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let current = 0;

scope.onmessage = (ev: MessageEvent<DropRun | { type: 'stop' }>) => {
  const m = ev.data;
  if (m.type === 'stop') {
    current = -1;
    return;
  }
  current = m.id;
  const ch = new CahnHilliard({ n: m.n, eps: m.eps });
  ch.initDrops({ r1: m.r1, r2: m.r2, gap: m.gap });
  let dt = 2e-6;
  let k = 0;
  let maxDrift = 0;
  let lastE = Infinity;
  let monotone = true;
  const emit = () => {
    const q = new Uint8Array(m.n * m.n);
    for (let i = 0; i < q.length; i++) q[i] = Math.max(0, Math.min(255, Math.round((ch.phi[i] + 1) * 127.5)));
    const e = ch.energy();
    if (e > lastE * (1 + 1e-12)) monotone = false;
    lastE = e;
    maxDrift = Math.max(maxDrift, Math.abs(ch.massDrift()));
    scope.postMessage({ type: 'frame', id: m.id, k, t: ch.time, steps: ch.steps, energy: e, drift: maxDrift, monotone, neck: ch.neckWidth(), length: ch.length(), phi: q, done: k >= m.frames }, [q.buffer]);
  };
  emit();
  const next = () => {
    if (current !== m.id) return;
    k++;
    const target = m.tEnd * (k / m.frames) ** 2;
    while (ch.time < target) {
      ch.step(Math.min(dt, target - ch.time + 1e-12));
      dt = nextDt(dt, m.dtMax);
    }
    emit();
    if (k < m.frames) setTimeout(next, 0);
  };
  setTimeout(next, 0);
};
