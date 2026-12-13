import { diverging } from '../lib/colormap';
import { heatModes, thermalBasis } from '../lib/heat';

export function initHeat(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const diff = root.querySelector<HTMLInputElement>('[data-diff]')!;
  const mix = root.querySelector<HTMLInputElement>('[data-mix]')!;
  const time = root.querySelector<HTMLInputElement>('[data-time]')!;
  const diffOut = root.querySelector<HTMLOutputElement>('[data-diff-out]')!;
  const mixOut = root.querySelector<HTMLOutputElement>('[data-mix-out]')!;
  const timeOut = root.querySelector<HTMLOutputElement>('[data-time-out]')!;
  const firstOut = root.querySelector<HTMLElement>('[data-mode-first]')!;
  const secondOut = root.querySelector<HTMLElement>('[data-mode-second]')!;
  const play = root.querySelector<HTMLButtonElement>('[data-heat-play]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-heat-reset]')!;
  const status = root.querySelector<HTMLElement>('[data-heat-status]')!;
  const size = 96;
  canvas.width = canvas.height = size;
  const pixels = ctx.createImageData(size, size);
  const basis = Array.from({ length: size * size }, (_, i) => thermalBasis((i % size) / (size - 1), 1 - Math.floor(i / size) / (size - 1)));
  const ramp = Array.from({ length: 256 }, (_, i) => diverging(i / 255));
  let elapsed = 0;
  let playing = false;
  let raf = 0;
  let last = 0;
  let visible = true;

  const render = () => {
    const [first, second] = heatModes(Number(diff.value) / 1000, elapsed, Number(mix.value) / 100);
    for (let i = 0; i < basis.length; i++) {
      const [a, b] = basis[i];
      const index = Math.round(255 * (0.5 + (first * a + second * b) / 40));
      const [r, g, bChannel] = ramp[index];
      const k = 4 * i;
      pixels.data[k] = r;
      pixels.data[k + 1] = g;
      pixels.data[k + 2] = bChannel;
      pixels.data[k + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    diffOut.value = `${diff.value} × 10⁻³ m²/s`;
    mixOut.value = `${mix.value}%`;
    const displayedTime = elapsed.toFixed(1);
    time.value = displayedTime;
    timeOut.value = `${displayedTime} s`;
    diff.setAttribute('aria-valuetext', `${diff.value} times ten to the minus three square meters per second`);
    mix.setAttribute('aria-valuetext', mixOut.value);
    time.setAttribute('aria-valuetext', `${displayedTime} seconds`);
    firstOut.textContent = `${first.toFixed(2)} K`;
    secondOut.textContent = `${second.toFixed(2)} K`;
  };

  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };
  const setPlaying = (next: boolean) => {
    playing = next;
    play.textContent = next ? 'Pause' : elapsed >= Number(time.max) ? 'Replay' : 'Play';
    if (next) start();
    else stop();
  };
  const advance = (now: number) => {
    raf = 0;
    if (!last) last = now;
    if (now - last >= 42) {
      elapsed = Math.min(Number(time.max), elapsed + Math.min(now - last, 100) * 0.012);
      last = now;
      render();
    }
    if (elapsed < Number(time.max)) start();
    else {
      setPlaying(false);
      status.textContent = 'Playback finished at 120 seconds.';
    }
  };
  const start = () => {
    if (!raf && playing && visible && !document.hidden) raf = requestAnimationFrame(advance);
  };

  for (const control of [diff, mix]) control.addEventListener('input', render);
  time.addEventListener('input', () => {
    elapsed = Number(time.value);
    setPlaying(false);
    render();
  });
  play.addEventListener('click', () => {
    if (elapsed >= Number(time.max)) elapsed = 0;
    setPlaying(!playing);
  });
  reset.addEventListener('click', () => {
    diff.value = diff.defaultValue;
    mix.value = mix.defaultValue;
    elapsed = Number(time.defaultValue);
    setPlaying(false);
    render();
    status.textContent = 'Default plate settings restored.';
  });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else stop();
  }).observe(canvas);

  render();
  canvas.hidden = false;
  root.querySelector('[data-heat-static]')?.setAttribute('hidden', '');
  root.querySelector<HTMLElement>('[data-heat-controls]')!.hidden = false;
}
