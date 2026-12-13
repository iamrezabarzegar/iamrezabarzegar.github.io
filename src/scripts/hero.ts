import { computeFlow, positionAt, pathOf, VIEW, SECTION, C4, type Flow } from '../lib/heroflow';
import { rotate, velocity } from '../lib/joukowski';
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
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 720px)');
  let flow: Flow | null = null;
  let mode: 'timelines' | 'pressure' = 'timelines';
  let playing = !reduce.matches;
  let visible = true;
  let clock = 2.4;
  let last = 0;
  let raf = 0;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let scale = 1;
  let cp: HTMLCanvasElement | null = null;
  let pointer: [number, number] | null = null;
  let colors = { accent: '#82d9e5', warm: '#e3b26b', text: '#e8eef5' };

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    colors = {
      accent: cs.getPropertyValue('--accent').trim() || colors.accent,
      warm: cs.getPropertyValue('--warm').trim() || colors.warm,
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
    cp = null;
    draw();
  };

  const rebuild = () => {
    const a = Number(slider.value);
    flow = computeFlow(a, narrow.matches ? 26 : 40);
    alphaOut.textContent = `${a.toFixed(1)}°`;
    clOut.textContent = flow.cl.toFixed(2);
    streams.replaceChildren(
      ...flow.lines.map((l) => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', pathOf(simplify(l.pts, 0.006)));
        return p;
      }),
    );
    bodyPath.setAttribute('d', pathOf(flow.body, true));
    cp = null;
    draw();
  };

  const buildPressure = () => {
    if (!flow) return null;
    const gw = Math.max(40, Math.round(W / 5));
    const gh = Math.max(24, Math.round(H / 5));
    const c = document.createElement('canvas');
    c.width = gw;
    c.height = gh;
    const g = c.getContext('2d')!;
    const img = g.createImageData(gw, gh);
    const hex = (s: string) => {
      const m = s.replace('#', '');
      return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
    };
    const suction = hex(colors.accent);
    const stag = hex(colors.warm);
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const [x, y] = toWorld(((i + 0.5) / gw) * W, ((j + 0.5) / gh) * H);
        const pb = rotate([x, y], flow.alphaFs, C4);
        const v = velocity(SECTION, flow.alphaFs, pb[0], pb[1]);
        const k = 4 * (j * gw + i);
        if (!v) continue;
        const cpv = 1 - (v[0] * v[0] + v[1] * v[1]);
        const col = cpv < 0 ? suction : stag;
        const a = cpv < 0 ? Math.min(1, -cpv / 2.4) : Math.min(1, cpv);
        img.data[k] = col[0];
        img.data[k + 1] = col[1];
        img.data[k + 2] = col[2];
        img.data[k + 3] = Math.round(a * 150);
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
    if (mode === 'pressure') {
      if (!cp) cp = buildPressure();
      if (cp) {
        ctx!.imageSmoothingEnabled = true;
        ctx!.drawImage(cp, 0, 0, W, H);
      }
    } else if (playing) {
      const ages: number[] = [];
      for (let a = clock % RELEASE; a < MAX_AGE; a += RELEASE) ages.push(a);
      drawTimelines(ages);
    } else {
      drawTimelines([1.6, 3.2, 4.8, 6.4, 8.0]);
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
    pauseBtn.setAttribute('aria-pressed', String(!p));
    pauseBtn.textContent = p ? 'Pause' : 'Play';
    if (p) start();
    else {
      stop();
      draw();
    }
  };

  slider.addEventListener('input', () => {
    requestAnimationFrame(rebuild);
  });
  pauseBtn.addEventListener('click', () => setPlaying(!playing));
  modeBtns.forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode as typeof mode;
      modeBtns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      legend.hidden = mode !== 'pressure';
      root.classList.toggle('is-pressure', mode === 'pressure');
      if (mode === 'pressure') stop();
      else start();
      draw();
    }),
  );

  stage.addEventListener('pointermove', (e) => {
    if (!flow) return;
    const r = stage.getBoundingClientRect();
    const [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top);
    const pb = rotate([x, y], flow.alphaFs, C4);
    const v = velocity(SECTION, flow.alphaFs, pb[0], pb[1]);
    if (!v) {
      pointer = null;
      probe.hidden = true;
    } else {
      pointer = [x, y];
      const sp = Math.hypot(v[0], v[1]);
      probe.hidden = false;
      probe.textContent = `x/c ${((x - SECTION.le[0]) / SECTION.chord).toFixed(2)}  |V|/U∞ ${sp.toFixed(2)}  Cp ${(1 - sp * sp).toFixed(2)}`;
    }
    if (!raf) draw();
  });
  stage.addEventListener('pointerleave', () => {
    pointer = null;
    probe.hidden = true;
    if (!raf) draw();
  });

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
    cp = null;
    draw();
  });

  readColors();
  setPlaying(playing);
  rebuild();
  resize();
  root.classList.add('is-live');
  start();
}
