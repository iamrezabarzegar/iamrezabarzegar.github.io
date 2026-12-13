import { expect, test } from 'vitest';
import { heatModes, temperatureAt } from '../../src/lib/heat';

test('the heat plate walls stay fixed for any supported mode mixture', () => {
  const modes = heatModes(0.004, 12, 0.61);
  for (const [x, y] of [[0, 0.7], [1, 0.2], [0.2, 0], [0.8, 1]]) {
    expect(temperatureAt(x, y, modes)).toBe(0);
  }
  expect(temperatureAt(0.5, 0.5, heatModes(0.0015, 0, 0.4))).toBeCloseTo(12, 12);
});

test('both thermal mode amplitudes follow their analytical half-lives', () => {
  const a = 0.0015;
  const half = Math.log(2) / (a * 2 * Math.PI ** 2);
  expect(heatModes(a, half, 0.4)[0]).toBeCloseTo(6, 12);
  expect(heatModes(a, half / 6.5, 0.4)[1]).toBeCloseTo(4, 12);
  expect(heatModes(0, 120, 0.4)).toEqual(heatModes(0, 0, 0.4));
});

test('centered differences satisfy the heat equation at interior sample points', () => {
  const a = 0.002;
  const h = 1e-4;
  const time = 7;
  const sample = (x: number, y: number, t: number) => temperatureAt(x, y, heatModes(a, t, 0.6));
  for (const [x, y] of [[0.15, 0.35], [0.28, 0.72], [0.75, 0.6]]) {
    const center = sample(x, y, time);
    const laplacian = (sample(x + h, y, time) + sample(x - h, y, time) + sample(x, y + h, time) + sample(x, y - h, time) - 4 * center) / h ** 2;
    const derivative = (sample(x, y, time + h) - sample(x, y, time - h)) / (2 * h);
    expect(derivative).toBeCloseTo(a * laplacian, 6);
  }
});
