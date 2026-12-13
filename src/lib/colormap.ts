/** Perceptually uniform sequential map (viridis, 9 stops) and a diverging map for signed data. */
const VIRIDIS = [
  [68, 1, 84], [71, 44, 122], [59, 81, 139], [44, 113, 142], [33, 144, 141],
  [39, 173, 129], [92, 200, 99], [170, 220, 50], [253, 231, 37],
];
const DIVERGING = [
  [33, 102, 172], [67, 147, 195], [146, 197, 222], [209, 229, 240], [247, 247, 247],
  [253, 219, 199], [244, 165, 130], [214, 96, 77], [178, 24, 43],
];

function sample(lut: number[][], t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (lut.length - 1);
  const i = Math.min(lut.length - 2, Math.floor(x));
  const f = x - i;
  const a = lut[i];
  const b = lut[i + 1];
  return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
}

export const viridis = (t: number) => sample(VIRIDIS, t);
export const diverging = (t: number) => sample(DIVERGING, t);
// Color stops for pressure coefficients −2.4, 0 and +1 in both airfoil views.
export const pressureColor = (cp: number) => diverging(0.5 + cp / (cp < 0 ? 4.8 : 2));
export const css = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(v)).join(',')})`;
export const gradientStops = (f: (t: number) => [number, number, number], n = 9) =>
  Array.from({ length: n }, (_, i) => `${css(f(i / (n - 1)))} ${((100 * i) / (n - 1)).toFixed(0)}%`).join(', ');
