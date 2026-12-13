import { FFT } from './fft';

/**
 * Cahn–Hilliard equation on a periodic unit square,
 *
 *   d(phi)/dt = M lap(mu),   mu = phi^3 - phi - eps^2 lap(phi),
 *
 * advanced with a stabilised semi-implicit Fourier scheme:
 *
 *   (1 + dt M (eps^2 k^4 + S k^2)) phi^{n+1} = (1 + dt M S k^2) phi^n - dt M k^2 F[phi^3 - phi]^n.
 *
 * The k = 0 mode is untouched, so the mean of phi (the mass) is conserved to round-off,
 * and with S = 2 the discrete free energy does not increase in practice.
 * There is no velocity field: shapes change by diffusion driven by interfacial energy.
 */

export interface CHParams {
  n: number;
  eps: number;
  mobility?: number;
  stabiliser?: number;
}

export interface DropSetup {
  /** Radii of the left and right drop. */
  r1: number;
  r2: number;
  /** Distance between the two surfaces; negative values overlap. */
  gap: number;
}

export class CahnHilliard {
  readonly n: number;
  readonly eps: number;
  readonly m: number;
  readonly s: number;
  readonly h: number;
  phi: Float64Array;
  time = 0;
  steps = 0;
  private readonly fft: FFT;
  private readonly k2: Float64Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private mass0 = 0;

  constructor(p: CHParams) {
    this.n = p.n;
    this.eps = p.eps;
    this.m = p.mobility ?? 1;
    this.s = p.stabiliser ?? 2;
    this.h = 1 / p.n;
    this.fft = new FFT(p.n);
    this.phi = new Float64Array(p.n * p.n);
    this.re = new Float64Array(p.n * p.n);
    this.im = new Float64Array(p.n * p.n);
    this.k2 = new Float64Array(p.n * p.n);
    const n = p.n;
    for (let j = 0; j < n; j++) {
      const ky = 2 * Math.PI * (j <= n / 2 ? j : j - n);
      for (let i = 0; i < n; i++) {
        const kx = 2 * Math.PI * (i <= n / 2 ? i : i - n);
        this.k2[j * n + i] = kx * kx + ky * ky;
      }
    }
  }

  /** Two drops on a horizontal line, surfaces `gap` apart around x = 0.5, tanh profiles. */
  initDrops(d: DropSetup): void {
    const n = this.n;
    const w = Math.SQRT2 * this.eps;
    const xl = 0.5 - d.gap / 2 - d.r1;
    const xr = 0.5 + d.gap / 2 + d.r2;
    for (let j = 0; j < n; j++) {
      const y = (j + 0.5) * this.h;
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * this.h;
        const s1 = d.r1 - Math.hypot(x - xl, y - 0.5);
        const s2 = d.r2 - Math.hypot(x - xr, y - 0.5);
        this.phi[j * n + i] = Math.tanh(Math.max(s1, s2) / w);
      }
    }
    this.time = 0;
    this.steps = 0;
    this.mass0 = this.mass();
  }

  mass(): number {
    let s = 0;
    for (let i = 0; i < this.phi.length; i++) s += this.phi[i];
    return s / this.phi.length;
  }

  massDrift(): number {
    return this.mass() - this.mass0;
  }

  /** Discrete free energy: bulk term in physical space, gradient term by Parseval. */
  energy(): number {
    const n = this.n;
    const re = this.re;
    const im = this.im;
    let bulk = 0;
    for (let i = 0; i < n * n; i++) {
      const p = this.phi[i];
      bulk += 0.25 * (p * p - 1) * (p * p - 1);
      re[i] = p;
      im[i] = 0;
    }
    this.fft.transform2d(re, im, false);
    let grad = 0;
    for (let i = 0; i < n * n; i++) grad += this.k2[i] * (re[i] * re[i] + im[i] * im[i]);
    grad /= n * n;
    return (bulk + 0.5 * this.eps * this.eps * grad) * this.h * this.h;
  }

  step(dt: number): void {
    const n = this.n;
    const N = n * n;
    const re = this.re;
    const im = this.im;
    // Pack phi (real) and the nonlinear term (imaginary) into one complex transform.
    for (let i = 0; i < N; i++) {
      const p = this.phi[i];
      re[i] = p;
      im[i] = p * p * p - p;
    }
    this.fft.transform2d(re, im, false);
    const e2 = this.eps * this.eps;
    const M = this.m;
    const S = this.s;
    // Unpack with Hermitian symmetry: A_k = (Z_k + conj Z_{-k}) / 2, B_k = (Z_k - conj Z_{-k}) / 2i.
    const outR = new Float64Array(N);
    const outI = new Float64Array(N);
    for (let j = 0; j < n; j++) {
      const jm = (n - j) % n;
      for (let i = 0; i < n; i++) {
        const im_ = (n - i) % n;
        const k = j * n + i;
        const km = jm * n + im_;
        const ar = 0.5 * (re[k] + re[km]);
        const ai = 0.5 * (im[k] - im[km]);
        const br = 0.5 * (im[k] + im[km]);
        const bi = -0.5 * (re[k] - re[km]);
        const k2 = this.k2[k];
        const denom = 1 + dt * M * (e2 * k2 * k2 + S * k2);
        const num = 1 + dt * M * S * k2;
        outR[k] = (num * ar - dt * M * k2 * br) / denom;
        outI[k] = (num * ai - dt * M * k2 * bi) / denom;
      }
    }
    this.fft.transform2d(outR, outI, true);
    for (let i = 0; i < N; i++) this.phi[i] = outR[i];
    this.time += dt;
    this.steps += 1;
  }

  /** Width of the phi > 0 region along the vertical line through x = 0.5 (the neck). */
  neckWidth(): number {
    const n = this.n;
    const i = Math.floor(n / 2);
    let c = 0;
    for (let j = 0; j < n; j++) if (this.phi[j * n + i] > 0) c++;
    return c * this.h;
  }

  /** Length of the phi > 0 region along the horizontal centre line. */
  length(): number {
    const n = this.n;
    const j = Math.floor(n / 2);
    let c = 0;
    for (let i = 0; i < n; i++) if (this.phi[j * n + i] > 0) c++;
    return c * this.h;
  }
}

/** Time-step schedule: geometric growth from dt0 to dtMax. */
export function nextDt(dt: number, dtMax: number, growth = 1.02): number {
  return Math.min(dtMax, dt * growth);
}
