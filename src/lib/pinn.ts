import { mulberry32 } from './rng';

/**
 * A small physics-informed network for the initial-value problem
 *   du/dt = cos(2 pi t),  u(0) = 1,  0 <= t <= 1,
 * whose exact solution is u = 1 + sin(2 pi t) / (2 pi). Only the equation and the
 * initial condition enter the loss. The derivative du/dt is carried forward through
 * the network exactly (forward mode), and the loss gradient is propagated back through
 * both the value and the derivative (reverse mode), so no finite differences are used.
 */

export interface Layer {
  w: Float64Array; // out x in, row-major
  b: Float64Array;
  inp: number;
  out: number;
}

export interface PinnConfig {
  width: number;
  depth: number;
  seed: number;
  points: number;
  icWeight: number;
}

export const exact = (t: number): number => 1 + Math.sin(2 * Math.PI * t) / (2 * Math.PI);
export const forcing = (t: number): number => Math.cos(2 * Math.PI * t);

export class Pinn {
  layers: Layer[];
  readonly cfg: PinnConfig;
  readonly ts: Float64Array;
  private mW: Float64Array[];
  private vW: Float64Array[];
  private mB: Float64Array[];
  private vB: Float64Array[];
  private gW: Float64Array[];
  private gB: Float64Array[];
  private t = 0;

  constructor(cfg: PinnConfig) {
    this.cfg = cfg;
    const rnd = mulberry32(cfg.seed);
    const sizes = [1, ...Array(cfg.depth).fill(cfg.width), 1];
    this.layers = [];
    for (let l = 0; l < sizes.length - 1; l++) {
      const inp = sizes[l];
      const out = sizes[l + 1];
      // PyTorch's default Linear initialisation: U(-1/sqrt(fan_in), 1/sqrt(fan_in)).
      const bound = 1 / Math.sqrt(inp);
      const w = new Float64Array(out * inp).map(() => (2 * rnd() - 1) * bound);
      const b = new Float64Array(out).map(() => (2 * rnd() - 1) * bound);
      this.layers.push({ w, b, inp, out });
    }
    const z = () => this.layers.map((L) => new Float64Array(L.w.length));
    const zb = () => this.layers.map((L) => new Float64Array(L.b.length));
    this.mW = z();
    this.vW = z();
    this.gW = z();
    this.mB = zb();
    this.vB = zb();
    this.gB = zb();
    this.ts = new Float64Array(cfg.points).map((_, i) => i / (cfg.points - 1));
  }

  paramCount(): number {
    return this.layers.reduce((s, L) => s + L.w.length + L.b.length, 0);
  }

  /** Value and time derivative at t. */
  predict(t: number): [number, number] {
    let a = [t];
    let at = [1];
    for (let l = 0; l < this.layers.length; l++) {
      const L = this.layers[l];
      const last = l === this.layers.length - 1;
      const na: number[] = new Array(L.out);
      const nat: number[] = new Array(L.out);
      for (let o = 0; o < L.out; o++) {
        let z = L.b[o];
        let zt = 0;
        for (let i = 0; i < L.inp; i++) {
          z += L.w[o * L.inp + i] * a[i];
          zt += L.w[o * L.inp + i] * at[i];
        }
        if (last) {
          na[o] = z;
          nat[o] = zt;
        } else {
          const h = Math.tanh(z);
          na[o] = h;
          nat[o] = (1 - h * h) * zt;
        }
      }
      a = na;
      at = nat;
    }
    return [a[0], at[0]];
  }

  /** Accumulate gradients for one sample with output adjoints (gu, gut). */
  private backprop(t: number, gu: number, gut: number): void {
    const acts: number[][] = [[t]];
    const actsT: number[][] = [[1]];
    const pre: number[][] = [];
    const preT: number[][] = [];
    for (let l = 0; l < this.layers.length; l++) {
      const L = this.layers[l];
      const a = acts[l];
      const at = actsT[l];
      const z: number[] = new Array(L.out);
      const zt: number[] = new Array(L.out);
      for (let o = 0; o < L.out; o++) {
        let s = L.b[o];
        let st = 0;
        for (let i = 0; i < L.inp; i++) {
          s += L.w[o * L.inp + i] * a[i];
          st += L.w[o * L.inp + i] * at[i];
        }
        z[o] = s;
        zt[o] = st;
      }
      pre.push(z);
      preT.push(zt);
      if (l === this.layers.length - 1) {
        acts.push(z);
        actsT.push(zt);
      } else {
        const h = z.map(Math.tanh);
        acts.push(h);
        actsT.push(h.map((v, o) => (1 - v * v) * zt[o]));
      }
    }
    let ga = [gu];
    let gat = [gut];
    for (let l = this.layers.length - 1; l >= 0; l--) {
      const L = this.layers[l];
      const last = l === this.layers.length - 1;
      const gz: number[] = new Array(L.out);
      const gzt: number[] = new Array(L.out);
      for (let o = 0; o < L.out; o++) {
        if (last) {
          gz[o] = ga[o];
          gzt[o] = gat[o];
        } else {
          const h = acts[l + 1][o];
          const d = 1 - h * h;
          gz[o] = ga[o] * d - 2 * h * d * preT[l][o] * gat[o];
          gzt[o] = d * gat[o];
        }
      }
      const a = acts[l];
      const at = actsT[l];
      const gW = this.gW[l];
      const gB = this.gB[l];
      const nga: number[] = new Array(L.inp).fill(0);
      const ngat: number[] = new Array(L.inp).fill(0);
      for (let o = 0; o < L.out; o++) {
        gB[o] += gz[o];
        for (let i = 0; i < L.inp; i++) {
          gW[o * L.inp + i] += gz[o] * a[i] + gzt[o] * at[i];
          nga[i] += L.w[o * L.inp + i] * gz[o];
          ngat[i] += L.w[o * L.inp + i] * gzt[o];
        }
      }
      ga = nga;
      gat = ngat;
    }
  }

  /** Loss terms at the current parameters. */
  loss(): { total: number; residual: number; ic: number } {
    let res = 0;
    for (const t of this.ts) {
      const [, ut] = this.predict(t);
      const r = ut - forcing(t);
      res += r * r;
    }
    res /= this.ts.length;
    const u0 = this.predict(0)[0] - 1;
    const ic = u0 * u0;
    return { total: res + this.cfg.icWeight * ic, residual: res, ic };
  }

  /** Full-batch gradient of the loss into gW and gB. */
  gradient(): void {
    for (const g of this.gW) g.fill(0);
    for (const g of this.gB) g.fill(0);
    const n = this.ts.length;
    for (const t of this.ts) {
      const [, ut] = this.predict(t);
      this.backprop(t, 0, (2 * (ut - forcing(t))) / n);
    }
    const u0 = this.predict(0)[0];
    this.backprop(0, 2 * this.cfg.icWeight * (u0 - 1), 0);
  }

  grads(): { w: Float64Array[]; b: Float64Array[] } {
    return { w: this.gW, b: this.gB };
  }

  stepSgd(lr: number): void {
    this.gradient();
    this.layers.forEach((L, l) => {
      for (let i = 0; i < L.w.length; i++) L.w[i] -= lr * this.gW[l][i];
      for (let i = 0; i < L.b.length; i++) L.b[i] -= lr * this.gB[l][i];
    });
  }

  stepAdam(lr: number, b1 = 0.9, b2 = 0.999, eps = 1e-8): void {
    this.gradient();
    this.t += 1;
    const c1 = 1 - b1 ** this.t;
    const c2 = 1 - b2 ** this.t;
    const upd = (p: Float64Array, g: Float64Array, m: Float64Array, v: Float64Array) => {
      for (let i = 0; i < p.length; i++) {
        m[i] = b1 * m[i] + (1 - b1) * g[i];
        v[i] = b2 * v[i] + (1 - b2) * g[i] * g[i];
        p[i] -= (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + eps);
      }
    };
    this.layers.forEach((L, l) => {
      upd(L.w, this.gW[l], this.mW[l], this.vW[l]);
      upd(L.b, this.gB[l], this.mB[l], this.vB[l]);
    });
  }

  /** Error against the exact solution at m equally spaced points. */
  error(m = 200): { rmse: number; max: number } {
    let s = 0;
    let mx = 0;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1);
      const e = this.predict(t)[0] - exact(t);
      s += e * e;
      mx = Math.max(mx, Math.abs(e));
    }
    return { rmse: Math.sqrt(s / m), max: mx };
  }
}

/**
 * Error growth from a residual: if u' = lambda u + q and an approximation leaves the
 * residual r(t) = delta sin(omega t) with exact initial data, its error obeys
 * e' = lambda e + r, so e(t) = delta (omega e^{lambda t} - lambda sin(omega t) - omega cos(omega t)) / (lambda^2 + omega^2).
 */
export function residualError(lambda: number, omega: number, delta: number, t: number): number {
  return (delta * (omega * Math.exp(lambda * t) - lambda * Math.sin(omega * t) - omega * Math.cos(omega * t))) / (lambda * lambda + omega * omega);
}
