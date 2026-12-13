export type P = [number, number];

/** Ramer–Douglas–Peucker polyline simplification. */
export function simplify(pts: P[], tol: number): P[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1e-12;
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / len;
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Point-in-polygon test (even-odd rule). */
export function inside(poly: P[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * Marching squares for the zero level set of a periodic n-by-n field sampled at cell
 * centres. Returns segments in unit-square coordinates.
 */
export function zeroContour(f: ArrayLike<number>, n: number): [number, number, number, number][] {
  const segs: [number, number, number, number][] = [];
  const h = 1 / n;
  const at = (i: number, j: number) => f[((j + n) % n) * n + ((i + n) % n)];
  const lerp = (a: number, b: number) => a / (a - b);
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const v0 = at(i, j);
      const v1 = at(i + 1, j);
      const v2 = at(i + 1, j + 1);
      const v3 = at(i, j + 1);
      const pts: [number, number][] = [];
      const x0 = (i + 0.5) * h;
      const y0 = (j + 0.5) * h;
      if (v0 > 0 !== v1 > 0) pts.push([x0 + lerp(v0, v1) * h, y0]);
      if (v1 > 0 !== v2 > 0) pts.push([x0 + h, y0 + lerp(v1, v2) * h]);
      if (v2 > 0 !== v3 > 0) pts.push([x0 + h - lerp(v2, v3) * h, y0 + h]);
      if (v3 > 0 !== v0 > 0) pts.push([x0, y0 + h - lerp(v3, v0) * h]);
      if (pts.length === 2) segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
      else if (pts.length === 4) {
        segs.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
        segs.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
      }
    }
  }
  return segs;
}
