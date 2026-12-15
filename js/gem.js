/*
 * The Gem of Courage: a pixel-art diamond cut into 8 triangular facets
 * ("courage bits"), one per stage boss. Facet 0 is the top-right-upper
 * triangle; facets go clockwise from there.
 */
(function () {
  'use strict';

  const N = 33;   // canvas size in pixels (odd, so there is a centre pixel)
  const C = 16;   // centre
  const RX = 12;  // half-width of the diamond
  const RY = 16;  // half-height of the diamond
  const BITS = 8;

  const RIM = '#f8b800';
  const RIM_DK = '#ac7c00';
  const LINE = '#000000';
  const SPARKLE = '#fcfcfc';
  // Facet shading for a light source at the top left (facets 7 and 0 face it).
  const FULL = ['#58d854', '#00a800', '#007800', '#005800', '#007800', '#00a800', '#58d854', '#b8f8b8'];
  const EMPTY = ['#24244a', '#1c1c3c', '#16162e', '#12122a', '#16162e', '#1c1c3c', '#24244a', '#2c2c56'];

  function sectorAt(x, y) {
    const u = (x - C) / RX;
    const v = (y - C) / RY;
    if (Math.abs(u) + Math.abs(v) > 1) return -1;
    let a = Math.atan2(u, -v); // 0 = straight up, increasing clockwise
    if (a < 0) a += 2 * Math.PI;
    return Math.min(BITS - 1, Math.floor(a / (Math.PI / 4)));
  }

  // Facet dividing lines: centre to the 4 tips and to the 4 edge midpoints.
  // One diagonal is rasterised and mirrored so the gem stays symmetric.
  function lineCells() {
    const cells = new Set();
    const add = (x, y) => cells.add(x + ',' + y);
    for (let i = -RY; i <= RY; i++) add(C, C + i);
    for (let i = -RX; i <= RX; i++) add(C + i, C);
    const tx = RX / 2;
    const ty = RY / 2;
    const steps = Math.max(tx, ty);
    for (let i = 0; i <= steps; i++) {
      const dx = Math.round((tx * i) / steps);
      const dy = Math.round((ty * i) / steps);
      add(C + dx, C - dy); add(C - dx, C - dy); add(C + dx, C + dy); add(C - dx, C + dy);
    }
    return cells;
  }

  // Precompute what every pixel is: null (outside), 'rim', 'line' or a facet index.
  const MAP = (() => {
    const lines = lineCells();
    const map = [];
    for (let y = 0; y < N; y++) {
      const row = [];
      for (let x = 0; x < N; x++) {
        const s = sectorAt(x, y);
        if (s < 0) { row.push(null); continue; }
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => sectorAt(x + dx, y + dy) < 0);
        if (edge) row.push((x - C) / RX + (y - C) / RY < 0 ? 'rim' : 'rimdk');
        else if (lines.has(x + ',' + y)) row.push('line');
        else row.push(s);
      }
      map.push(row);
    }
    return map;
  })();

  const SPARKLES = [[C - 3, C - 9], [C - 4, C - 8], [C - 2, C - 11]];

  function draw(ctx, filled, t, opts) {
    ctx.clearRect(0, 0, N, N);
    const blinkOff = opts.newBit != null && t < opts.blinkUntil && Math.floor(t / 140) % 2 === 0;
    const isOn = (s) => filled[s] && !(blinkOff && s === opts.newBit);
    const whole = filled.every(Boolean);
    // A diagonal band of light that sweeps across a completed gem.
    const sweep = whole && opts.shine ? ((t / 22) % 140) - 20 : -999;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const m = MAP[y][x];
        if (m === null) continue;
        let color;
        if (m === 'rim') color = RIM;
        else if (m === 'rimdk') color = RIM_DK;
        else if (m === 'line') color = LINE;
        else {
          color = isOn(m) ? FULL[m] : EMPTY[m];
          const d = x + y - sweep;
          if (isOn(m) && d >= 0 && d < 4) color = d < 2 ? SPARKLE : FULL[7];
        }
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (isOn(7)) {
      ctx.fillStyle = SPARKLE;
      SPARKLES.forEach(([x, y]) => ctx.fillRect(x, y, 1, 1));
    }
  }

  /**
   * Build a gem canvas.
   *   filled  array of 8 booleans
   *   opts.scale   CSS pixels per gem pixel
   *   opts.newBit  facet index to blink (a freshly earned bit)
   *   opts.shine   animate a shine across the gem once it is whole
   * Returns { el, destroy }.
   */
  function create(filled, opts = {}) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('canvas');
    el.width = N;
    el.height = N;
    el.className = 'sprite gem';
    if (opts.scale) {
      el.style.width = N * opts.scale + 'px';
      el.style.height = N * opts.scale + 'px';
    }
    const count = filled.filter(Boolean).length;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `Gem of Courage: ${count} of ${BITS} courage bits`);
    const ctx = el.getContext('2d');

    const o = {
      newBit: opts.newBit,
      shine: !!opts.shine && !reduced,
      blinkUntil: reduced ? 0 : performance.now() + 1800,
    };
    const animated = !reduced && (o.newBit != null || (o.shine && filled.every(Boolean)));
    let raf = 0;
    const frame = (t) => {
      draw(ctx, filled, t, o);
      const stillBlinking = t < o.blinkUntil;
      if (o.shine && filled.every(Boolean)) raf = requestAnimationFrame(frame);
      else if (stillBlinking) raf = requestAnimationFrame(frame);
      else draw(ctx, filled, Infinity, o);
    };
    draw(ctx, filled, animated ? performance.now() : Infinity, o);
    if (animated) raf = requestAnimationFrame(frame);

    return { el, destroy: () => cancelAnimationFrame(raf) };
  }

  window.GEM = { create, BITS };
})();
