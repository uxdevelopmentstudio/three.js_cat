/* ------------------------------------------------------------------
 * util.js – kleine Hilfsfunktionen (Mathe, Zufall, Rauschen)
 * Alles als klassisches Script (kein ES-Modul), damit index.html
 * direkt per Doppelklick (file://) ohne Server funktioniert.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = (K.util = {});

  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smoothstep = (a, b, x) => {
    const t = U.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  U.wrapAngle = (a) => {
    a = (a + Math.PI) % (Math.PI * 2);
    if (a < 0) a += Math.PI * 2;
    return a - Math.PI;
  };
  U.angleDiff = (a, b) => U.wrapAngle(b - a);
  U.dampAngle = (cur, target, lambda, dt) => cur + U.angleDiff(cur, target) * (1 - Math.exp(-lambda * dt));
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  U.easeOut = (t) => 1 - (1 - t) * (1 - t);
  U.easeIn = (t) => t * t;

  U.mulberry32 = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* periodisches 2D-Value-Noise (tilebar für Canvas-Texturen) */
  U.makeNoise2D = function (seed, N) {
    N = N || 256;
    const rnd = U.mulberry32(seed);
    const lat = new Float32Array(N * N);
    for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    const mask = N - 1;
    const at = (x, y) => lat[((y & mask) * N) + (x & mask)];
    return function (x, y, px, py) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
      if (px) { x0 = ((x0 % px) + px) % px; x1 = ((x1 % px) + px) % px; }
      if (py) { y0 = ((y0 % py) + py) % py; y1 = ((y1 % py) + py) % py; }
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = at(x0, y0), b = at(x1, y0), c = at(x0, y1), d = at(x1, y1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  };

  U.hex = (h) => new THREE.Color(h);
})();
