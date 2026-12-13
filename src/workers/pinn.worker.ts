/// <reference lib="webworker" />
import { Pinn, forcing } from '../lib/pinn';

export interface PinnStart {
  type: 'start';
  width: number;
  points: number;
  icWeight: number;
  seed: number;
  optimizer: 'adam' | 'sgd';
  lr: number;
  epochs: number;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let net: Pinn | null = null;
let cfg: PinnStart | null = null;
let epoch = 0;
let running = false;
let run = 0;

function report() {
  if (!net || !cfg) return;
  const l = net.loss();
  const e = net.error();
  const curve = new Float64Array(101);
  for (let i = 0; i <= 100; i++) curve[i] = net.predict(i / 100)[0];
  const resid = new Float64Array(net.ts.length);
  net.ts.forEach((t, i) => (resid[i] = net!.predict(t)[1] - forcing(t)));
  scope.postMessage({ type: 'progress', epoch, loss: l.total, residual: l.residual, ic: l.ic, rmse: e.rmse, max: e.max, curve, resid, ts: net.ts, done: epoch >= cfg.epochs });
}

function loop(id: number) {
  if (!running || !net || !cfg || id !== run) return;
  const chunk = 25;
  for (let k = 0; k < chunk && epoch < cfg.epochs; k++) {
    if (cfg.optimizer === 'adam') net.stepAdam(cfg.lr);
    else net.stepSgd(cfg.lr);
    epoch++;
  }
  report();
  if (epoch >= cfg.epochs) {
    running = false;
    return;
  }
  setTimeout(() => loop(id), 0);
}

scope.onmessage = (ev: MessageEvent) => {
  const m = ev.data;
  if (m.type === 'start') {
    cfg = m as PinnStart;
    net = new Pinn({ width: cfg.width, depth: 2, seed: cfg.seed, points: cfg.points, icWeight: cfg.icWeight });
    epoch = 0;
    running = true;
    run++;
    report();
    loop(run);
  } else if (m.type === 'pause') {
    running = false;
  } else if (m.type === 'resume') {
    if (net && cfg && epoch < cfg.epochs) {
      running = true;
      run++;
      loop(run);
    }
  }
};
