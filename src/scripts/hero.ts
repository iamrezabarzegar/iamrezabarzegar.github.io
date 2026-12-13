import { computeFlow, positionAt, pathOf, sampleFlow, VIEW, type Flow } from '../lib/heroflow';
import { diverging, viridis, pressureColor, gradientStops } from '../lib/colormap';
import { simplify, inside } from '../lib/geometry';

const RELEASE = 0.8;
const MAX_AGE = 11.5;
const SPEED = 0.85;

export function initHero(root: HTMLElement): void {
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')!;
  const streams = root.querySelector<SVGGElement>('[data-streams]')!;
  const bodyPath = root.querySelector<SVGPathElement>('[data-body]')!;
  const slider = root.querySelector<HTMLInputElement>('[data-alpha]')!;
  const alphaOut = root.querySelector<HTMLElement>('[data-alpha-out]')!;
  const clOut = root.querySelector<HTMLElement>('[data-cl-out]')!;
  const probe = root.querySelector<HTMLElement>('[data-probe]')!;
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-pause]')!;
  const modeBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const legend = root.querySelector<HTMLElement>('[data-legend]')!;
  const reset = root.querySelector<HTMLButtonElement>('[data-reset-flow]')!;
  const announcement = root.querySelector<HTMLElement>('[data-flow-announcement]')!;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 720px)');
  let flow: Flow | null = null;
  let mode: 'timelines' | 'pressure' | 'speed' = 'timelines';
  let playing = !reduce.matches;
  let visible = true;
  let clock = 2.4;
  let last = 0;
  let raf = 0;
  let pending = 0;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let scale = 1;
  let fieldCanvas: HTMLCanvasElement | null = null;
  let pointer: [number, number] | null = null;
  let colors = { accent: '#82d9e5', text: '#e8eef5' };

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    colors = {
      accent: cs.getPropertyValue('--accent').trim() || colors.accent,
      text: cs.getPropertyValue('--text').trim() || colors.text,
    };
  };

  const toPx = (x: number, y: number): [number, number] => [
    W / 2 + (x - (VIEW.x0 + VIEW.x1) / 2) * scale,
    H / 2 - (y - (VIEW.y0 + VIEW.y1) / 2) * scale,
  ];
  const toWorld = (px: number, py: number): [number, number] => [
    (px - W / 2) / scale + (VIEW.x0 + VIEW.x1) / 2,
    -(py - H / 2) / scale + (VIEW.y0 + VIEW.y1) / 2,
  ];

  const resize = () => {
    const r = stage.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    scale = Math.max(W / (VIEW.x1 - VIEW.x0), H / (VIEW.y1 - VIEW.y0));
    fieldCanvas = null;
    draw();
  };

  const rebuild = () => {
    const a = Number(slider.value);
    slider.setAttribute('aria-valuetext', `${a} degrees`);
    flow = computeFlow(a, narrow.matches ? 22 : 32);
    alphaOut.textContent = `${a.toFixed(1)}°`;
    clOut.textContent = flow.cl.toFixed(2);
    streams.replaceChildren(
      ...flow.lines.map((l) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', pathOf(simplify(l.pts, 0.008)));
        return p;
      }),
    );
    bodyPath.setAttribute('d', pathOf(flow.body, true));
    pointer = null;
    probe.hidden = true;
    fieldCanvas = null;
    draw();
  };

  const buildField = () => {
    if (!flow) return null;
    const gw = Math.max(40, Math.min(196, Math.round(W / 5)));
    const gh = Math.max(24, Math.min(120, Math.round(H / 5)));
    const c = document.createElement('canvas');
    c.width = gw;
    c.height = gh;
    const g = c.getContext('2d')!;
    const img = g.createImageData(gw, gh);
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const [x, y] = toWorld(((i + 0.5) / gw) * W, ((j + 0.5) / gh) * H);
        const sample = sampleFlow(flow.alphaFs, x, y);
        if (!sample) continue;
        const k = 4 * (j * gw + i);
        const [r, g, b] = mode === 'speed' ? viridis(sample.speed / 2) : pressureColor(sample.pressure);
        img.data[k] = r;
        img.data[k + 1] = g;
        img.data[k + 2] = b;
        img.data[k + 3] = 192;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  };

  const drawTimelines = (ages: number[]) => {
    if (!flow) return;
    ctx.lineWidth = 1.25;
    for (const age of ages) {
      const fade = Math.min(1, age / 0.7);
      const pos = flow.lines.map((l) => positionAt(l, l.tRel + age));
      ctx.strokeStyle = colors.accent;
      ctx.fillStyle = colors.accent;
      for (let i = 0; i < pos.length; i++) {
        const p = pos[i];
        if (!p) continue;
        const edge = Math.max(0, Math.min(1, (VIEW.x1 + 0.6 - p[0]) / 1.2));
        ctx.globalAlpha = 0.9 * fade * edge;
        const [px, py] = toPx(p[0], p[1]);
        ctx.beginPath();
        ctx.arc(px, py, 1.7, 0, Math.PI * 2);
        ctx.fill();
        const q = pos[i + 1];
        if (!q || flow.lines[i].side !== flow.lines[i + 1].side) continue;
        if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 3.2 * flow.spacing) continue;
        if (inside(flow.body, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
        const [qx, qy] = toPx(q[0], q[1]);
        ctx.globalAlpha = 0.55 * fade * edge;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(qx, qy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };

  function draw() {
    if (!flow || !W) return;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, W, H);
    if (mode !== 'timelines') {
      fieldCanvas ??= buildField();
      if (fieldCanvas) {
        ctx!.imageSmoothingEnabled = true;
        ctx!.drawImage(fieldCanvas, 0, 0, W, H);
      }
    } else {
      const ages: number[] = [];
      for (let a = clock % RELEASE; a < MAX_AGE; a += RELEASE) ages.push(a);
      drawTimelines(ages);
    }
    if (pointer) {
      const [px, py] = toPx(pointer[0], pointer[1]);
      ctx!.strokeStyle = colors.text;
      ctx!.globalAlpha = 0.8;
      ctx!.lineWidth = 1;
      ctx!.beginPath();
      ctx!.arc(px, py, 5, 0, Math.PI * 2);
      ctx!.moveTo(px - 10, py);
      ctx!.lineTo(px - 6, py);
      ctx!.moveTo(px + 6, py);
      ctx!.lineTo(px + 10, py);
      ctx!.stroke();
      ctx!.globalAlpha = 1;
    }
  }

  const loop = (now: number) => {
    raf = 0;
    if (!playing || !visible || document.hidden) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt * SPEED;
    draw();
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!raf && playing && visible && !document.hidden && mode === 'timelines') {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const setPlaying = (p: boolean) => {
    playing = p;
    pauseBtn.textContent = p ? 'Pause' : 'Play';
    if (p) start();
    else {
      stop();
      draw();
    }
  };

  const setMode = (next: typeof mode) => {
    mode = next;
    fieldCanvas = null;
    modeBtns.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    legend.hidden = mode === 'timelines';
    if (next !== 'timelines') {
      legend.textContent = next === 'speed' ? '|V|/U∞  0 · 1 · 2+' : 'Cₚ  −2.4 or less · 0 · +1';
      legend.style.setProperty('--legend-ramp', `linear-gradient(90deg, ${gradientStops(next === 'speed' ? viridis : diverging)})`);
    }
    root.classList.toggle('is-field', next !== 'timelines');
    pauseBtn.disabled = next !== 'timelines';
    if (mode === 'timelines') start();
    else stop();
    draw();
  };

  slider.addEventListener('input', () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(rebuild);
  });
  pauseBtn.addEventListener('click', () => setPlaying(!playing));
  modeBtns.forEach((button) => button.addEventListener('click', () => {
    setMode(button.dataset.mode as typeof mode);
  }));
  reset.addEventListener('click', () => {
    cancelAnimationFrame(pending);
    slider.value = slider.defaultValue;
    clock = 2.4;
    setMode('timelines');
    setPlaying(!reduce.matches);
    rebuild();
    announcement.textContent = `Reset to ${slider.value} degrees. Lift coefficient ${clOut.textContent}.`;
  });

  const showProbe = (px: number, py: number, announce: boolean) => {
    if (!flow) return;
    const point = toWorld(px, py);
    const sample = sampleFlow(flow.alphaFs, ...point);
    pointer = point;
    probe.hidden = false;
    probe.textContent = sample
      ? `|V|/U∞ ${sample.speed.toFixed(2)} · Cₚ ${sample.pressure.toFixed(2)}`
      : 'Inside the airfoil';
    if (announce) announcement.textContent = probe.textContent;
    if (!raf) draw();
  };

  const probeAtPointer = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    showProbe(e.clientX - r.left - stage.clientLeft, e.clientY - r.top - stage.clientTop, false);
  };
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') probeAtPointer(e);
  });
  stage.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') probeAtPointer(e);
  });

  const clearProbe = () => {
    pointer = null;
    probe.hidden = true;
    if (!raf) draw();
  };
  stage.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') clearProbe();
  });
  stage.addEventListener('blur', clearProbe);
  stage.addEventListener('keydown', (e) => {
    const delta: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
    const movement = delta[e.key];
    if (!movement) return;
    e.preventDefault();
    const [px, py] = pointer ? toPx(...pointer) : [W * 0.24, H * 0.25];
    showProbe(Math.max(4, Math.min(W - 4, px + movement[0])), Math.max(4, Math.min(H - 4, py + movement[1])), true);
  });
  stage.tabIndex = 0;
  stage.setAttribute('aria-describedby', 'flow-note');

  new ResizeObserver(() => resize()).observe(stage);
  new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true;
    if (visible) start();
    else stop();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduce.addEventListener('change', () => setPlaying(!reduce.matches));
  narrow.addEventListener('change', rebuild);
  window.addEventListener('themechange', () => {
    readColors();
    fieldCanvas = null;
    draw();
  });

  readColors();
  setPlaying(playing);
  rebuild();
  resize();
  root.classList.add('is-live');
  start();
}
