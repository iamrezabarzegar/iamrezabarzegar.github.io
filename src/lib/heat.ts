/** Excess temperature on a 1 m square with all four walls held at the reference temperature. */
export function heatModes(diffusivity: number, time: number, mix: number) {
  return [
    20 * (1 - mix) * Math.exp(-2 * Math.PI ** 2 * diffusivity * time),
    20 * mix * Math.exp(-13 * Math.PI ** 2 * diffusivity * time),
  ] as const;
}

export function thermalBasis(x: number, y: number) {
  if (x <= 0 || x >= 1 || y <= 0 || y >= 1) return [0, 0] as const;
  return [
    Math.sin(Math.PI * x) * Math.sin(Math.PI * y),
    Math.sin(3 * Math.PI * x) * Math.sin(2 * Math.PI * y),
  ] as const;
}

export function temperatureAt(x: number, y: number, modes: readonly [number, number]): number {
  const [first, second] = thermalBasis(x, y);
  return modes[0] * first + modes[1] * second;
}
