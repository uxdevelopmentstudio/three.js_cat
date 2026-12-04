/* ------------------------------------------------------------------
 * textures.js – alle Texturen werden zur Laufzeit per Canvas erzeugt.
 * (Bilddateien würden unter file:// von WebGL wegen CORS blockiert.)
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = K.util;
  const T = THREE;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return { c, g: c.getContext('2d') };
  }
  function toTex(c, o) {
    o = o || {};
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    t.anisotropy = K.maxAniso || 4;
    if (o.srgb !== false) t.encoding = T.sRGBEncoding;
    t.needsUpdate = true;
    return t;
  }
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  const rgb = (r, g, b) => `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;

  /* ---------- Eichen-Dielenboden (1,95 m x 1,95 m, 13 Dielen) ---------- */
  function woodFloor() {
    const S = 1024, COLS = 13, pw = S / COLS;
    const col = mk(S, S), bmp = mk(S, S);
    const img = col.g.createImageData(S, S), d = img.data;
    const bimg = bmp.g.createImageData(S, S), bd = bimg.data;
    const rnd = U.mulberry32(7), n1 = U.makeNoise2D(3);
    const cols = [];
    for (let i = 0; i < COLS; i++) cols.push({ off: rnd() * S, split: S * (0.3 + rnd() * 0.4), seed: [rnd(), rnd()] });
    const pal = [[0.72, 0.53, 0.33], [0.68, 0.49, 0.30], [0.76, 0.57, 0.36], [0.64, 0.46, 0.29]];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const ci = Math.min(COLS - 1, Math.floor(x / pw));
        const cc = cols[ci];
        const lx = x - ci * pw;
        let yy = (y - cc.off) % S; if (yy < 0) yy += S;
        const seg = yy < cc.split ? 0 : 1;
        const seed = cc.seed[seg];
        const p = pal[Math.floor(seed * 3.999)];
        const gx = lx / pw;
        const wob = n1(x * (24 / S), y * (4 / S), 24, 4);
        const fine = n1(x * (170 / S), y * (6 / S), 170, 6);
        const lines = Math.abs(Math.sin((gx * 7.0 + wob * 3.2 + seed * 40.0) * Math.PI));
        let shade = (0.93 + 0.09 * fine) * (1 - 0.07 * Math.pow(lines, 5)) * (0.94 + 0.12 * seed);
        const edge = Math.min(lx, pw - lx);
        const jd = Math.min(yy, Math.abs(yy - cc.split), S - yy);
        let h = 150 + fine * 70;
        if (edge < 1.5 || jd < 1.3) { shade *= 0.38; h = 15; }
        const i4 = (y * S + x) * 4;
        d[i4] = Math.min(255, p[0] * shade * 255);
        d[i4 + 1] = Math.min(255, p[1] * shade * 255);
        d[i4 + 2] = Math.min(255, p[2] * shade * 255);
        d[i4 + 3] = 255;
        bd[i4] = bd[i4 + 1] = bd[i4 + 2] = h; bd[i4 + 3] = 255;
      }
    }
    col.g.putImageData(img, 0, 0); bmp.g.putImageData(bimg, 0, 0);
    return { map: toTex(col.c), bump: toTex(bmp.c, { srgb: false }) };
  }

  /* ---------- allgemeine Holzmaserung (Tisch, Stühle, Regale) ---------- */
  function woodGrain(seed, base, lineStrength, vertical) {
    const S = 512;
    const { c, g } = mk(S, S);
    const img = g.createImageData(S, S), d = img.data;
    const n1 = U.makeNoise2D(seed);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const a = vertical ? y : x, b = vertical ? x : y; // a = quer zur Faser, b = entlang
        const wob = n1(a * (10 / S), b * (2 / S), 10, 2);
        const fine = n1(a * (120 / S), b * (4 / S), 120, 4);
        const lines = Math.abs(Math.sin((a / S * 9 + wob * 3.5) * Math.PI));
        const shade = (0.86 + 0.26 * fine) * (1 - lineStrength * Math.pow(lines, 6));
        const i4 = (y * S + x) * 4;
        d[i4] = Math.min(255, base[0] * shade * 255);
        d[i4 + 1] = Math.min(255, base[1] * shade * 255);
        d[i4 + 2] = Math.min(255, base[2] * shade * 255);
        d[i4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return toTex(c);
  }

  /* ---------- leichter Putz (nur Bump) ---------- */
  function plaster() {
    const S = 512;
    const { c, g } = mk(S, S);
    const img = g.createImageData(S, S), d = img.data;
    const n1 = U.makeNoise2D(5);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = 0.5 * n1(x * (64 / S), y * (64 / S), 64, 64) + 0.3 * n1(x * (160 / S), y * (160 / S), 160, 160) + 0.2 * n1(x * (256 / S), y * (256 / S), 256, 256);
      const i4 = (y * S + x) * 4;
      d[i4] = d[i4 + 1] = d[i4 + 2] = 90 + v * 120; d[i4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return toTex(c, { srgb: false });
  }

  /* ---------- weiße Metrofliesen (0,6 m x 0,6 m) ---------- */
  function tiles() {
    const S = 512, rows = 8, cols = 4, tw = S / cols, th = S / rows, gap = 3.5;
    const col = mk(S, S), bmp = mk(S, S);
    col.g.fillStyle = '#c9c5bc'; col.g.fillRect(0, 0, S, S);
    bmp.g.fillStyle = '#000'; bmp.g.fillRect(0, 0, S, S);
    bmp.g.filter = 'blur(2px)';
    const rnd = U.mulberry32(21);
    for (let r = 0; r < rows; r++) {
      for (let q = -1; q <= cols; q++) {
        const x = q * tw + (r % 2) * tw / 2, y = r * th;
        const l = 93 + rnd() * 4;
        const gr = col.g.createLinearGradient(x, y, x, y + th);
        gr.addColorStop(0, `hsl(42,12%,${l + 3}%)`); gr.addColorStop(1, `hsl(42,12%,${l - 3}%)`);
        col.g.fillStyle = gr; rr(col.g, x + gap / 2, y + gap / 2, tw - gap, th - gap, 6); col.g.fill();
        bmp.g.fillStyle = '#fff'; rr(bmp.g, x + gap / 2 + 1, y + gap / 2 + 1, tw - gap - 2, th - gap - 2, 6); bmp.g.fill();
      }
    }
    return { map: toTex(col.c), bump: toTex(bmp.c, { srgb: false }) };
  }

  /* ---------- Quarz-Arbeitsplatte ---------- */
  function quartz() {
    const S = 512;
    const { c, g } = mk(S, S);
    g.fillStyle = '#e8e6e1'; g.fillRect(0, 0, S, S);
    const rnd = U.mulberry32(33);
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * S, y = rnd() * S, r = 0.4 + rnd() * 1.4;
      const dark = rnd() < 0.6;
      g.fillStyle = dark ? `rgba(90,88,84,${0.06 + rnd() * 0.18})` : `rgba(255,255,255,${0.2 + rnd() * 0.4})`;
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    g.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = `rgba(120,118,112,${0.05 + rnd() * 0.08})`;
      g.beginPath();
      let x = rnd() * S, y = rnd() * S; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.3) * 120; y += (rnd() - 0.5) * 90; g.quadraticCurveTo(x - 30, y + 20, x, y); }
      g.stroke();
    }
    return toTex(c);
  }

  /* ---------- gebürsteter Stahl ---------- */
  function steel() {
    const S = 512;
    const { c, g } = mk(S, S);
    g.fillStyle = '#b4b8bd'; g.fillRect(0, 0, S, S);
    const rnd = U.mulberry32(44);
    for (let i = 0; i < 6000; i++) {
      const y = rnd() * S, x = rnd() * S, len = 40 + rnd() * 260;
      g.strokeStyle = rnd() < 0.5 ? `rgba(255,255,255,${0.04 + rnd() * 0.09})` : `rgba(60,64,70,${0.04 + rnd() * 0.09})`;
      g.lineWidth = 0.6 + rnd() * 0.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rnd() - 0.5) * 0.8); g.stroke();
    }
    return toTex(c);
  }

  /* ---------- Teppich (Kelim-Muster) ---------- */
  function rug() {
    const W = 1024, H = 704;
    const col = mk(W, H), bmp = mk(W, H);
    const g = col.g;
    g.fillStyle = '#eadfc8'; g.fillRect(0, 0, W, H);
    const terra = '#b5532e', teal = '#2d6b70', navy = '#24364d', cream = '#f1e8d3', mustard = '#d29a2c', sand = '#d9c7a1';
    function frame(x, y, w, h, color, t) { g.fillStyle = color; g.fillRect(x, y, w, t); g.fillRect(x, y + h - t, w, t); g.fillRect(x, y, t, h); g.fillRect(x + w - t, y, t, h); }
    frame(14, 14, W - 28, H - 28, navy, 16);
    frame(46, 46, W - 92, H - 92, terra, 10);
    frame(70, 70, W - 140, H - 140, sand, 6);
    // Zick-Zack-Bordüre
    g.fillStyle = teal;
    for (let x = 90; x < W - 100; x += 32) { g.beginPath(); g.moveTo(x, 96); g.lineTo(x + 16, 120); g.lineTo(x + 32, 96); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, H - 96); g.lineTo(x + 16, H - 120); g.lineTo(x + 32, H - 96); g.closePath(); g.fill(); }
    // Rauten-Gitter im Zentrum
    const cx0 = 130, cy0 = 150, cw = W - 260, ch = H - 300;
    g.save(); g.beginPath(); g.rect(cx0, cy0, cw, ch); g.clip();
    const s = 88;
    for (let j = -1; j < ch / s + 2; j++) {
      for (let i = -1; i < cw / s + 2; i++) {
        const cx = cx0 + i * s + (j % 2 ? s / 2 : 0), cy = cy0 + j * (s / 2);
        const colr = ((i + j) % 3 === 0) ? terra : ((i + j) % 3 === 1) ? teal : mustard;
        g.fillStyle = colr; g.beginPath(); g.moveTo(cx, cy - s / 2); g.lineTo(cx + s / 2, cy); g.lineTo(cx, cy + s / 2); g.lineTo(cx - s / 2, cy); g.closePath(); g.fill();
        g.fillStyle = cream; g.beginPath(); g.moveTo(cx, cy - s / 5); g.lineTo(cx + s / 5, cy); g.lineTo(cx, cy + s / 5); g.lineTo(cx - s / 5, cy); g.closePath(); g.fill();
      }
    }
    g.restore();
    // Gewebe-Rauschen
    const img = g.getImageData(0, 0, W, H), d = img.data;
    const rnd = U.mulberry32(77);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i4 = (y * W + x) * 4;
      const n = (rnd() - 0.5) * 22 + ((x + y) % 4 === 0 ? -6 : 0) + (y % 3 === 0 ? 4 : 0);
      d[i4] = Math.max(0, Math.min(255, d[i4] + n)); d[i4 + 1] = Math.max(0, Math.min(255, d[i4 + 1] + n)); d[i4 + 2] = Math.max(0, Math.min(255, d[i4 + 2] + n));
    }
    g.putImageData(img, 0, 0);
    // Fransen
    g.fillStyle = '#efe6d2';
    for (let y = 0; y < H; y += 5) { g.fillRect(0, y, 14, 3); g.fillRect(W - 14, y, 14, 3); }
    // Bump: Webstruktur
    const bg = bmp.g, bimg = bg.createImageData(W, H), bd = bimg.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i4 = (y * W + x) * 4; const v = 128 + (rnd() - 0.5) * 70 + ((x % 4 < 2) ? 20 : -20) * ((y % 4 < 2) ? 1 : -1);
      bd[i4] = bd[i4 + 1] = bd[i4 + 2] = v; bd[i4 + 3] = 255;
    }
    bg.putImageData(bimg, 0, 0);
    return { map: toTex(col.c, { clamp: true }), bump: toTex(bmp.c, { srgb: false, clamp: true }) };
  }

  /* ---------- Leinen (Vorhänge, Kissen) ---------- */
  function linen() {
    const S = 256;
    const { c, g } = mk(S, S);
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S);
    const rnd = U.mulberry32(99);
    for (let i = 0; i < 700; i++) {
      const x = rnd() * S, y = rnd() * S, h = rnd() < 0.5;
      g.strokeStyle = rnd() < 0.5 ? `rgba(0,0,0,${0.03 + rnd() * 0.05})` : `rgba(255,255,255,${0.2 + rnd() * 0.3})`;
      g.lineWidth = 0.7 + rnd();
      g.beginPath(); g.moveTo(x, y); g.lineTo(h ? x + 20 + rnd() * 60 : x, h ? y : y + 20 + rnd() * 60); g.stroke();
    }
    return toTex(c);
  }

  /* ---------- Korbgeflecht ---------- */
  function wicker() {
    const S = 256;
    const { c, g } = mk(S, S);
    g.fillStyle = '#9a7646'; g.fillRect(0, 0, S, S);
    const rnd = U.mulberry32(5);
    for (let r = 0; r < 16; r++) {
      for (let q = 0; q < 16; q++) {
        const x = q * 16 + ((r % 2) ? 8 : 0), y = r * 16;
        const l = 42 + rnd() * 14;
        g.fillStyle = `hsl(33,45%,${l}%)`; rr(g, x + 1, y + 2, 14, 12, 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 3, y + 3, 10, 2);
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, y + 11, 10, 2);
      }
    }
    return toTex(c);
  }

  /* ---------- Sisalseil ---------- */
  function sisal() {
    const S = 128;
    const { c, g } = mk(S, S);
    g.fillStyle = '#b79a68'; g.fillRect(0, 0, S, S);
    for (let i = -S; i < S * 2; i += 9) {
      g.strokeStyle = 'rgba(70,50,20,0.45)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 40, S); g.stroke();
      g.strokeStyle = 'rgba(255,240,200,0.30)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(i + 3, 0); g.lineTo(i + 43, S); g.stroke();
    }
    const rnd = U.mulberry32(8);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '40,30,10' : '240,225,180'},0.2)`; g.fillRect(rnd() * S, rnd() * S, 1, 3 + rnd() * 6); }
    return toTex(c);
  }

  /* ---------- Karton ---------- */
  function cardboard() {
    const S = 256;
    const { c, g } = mk(S, S);
    g.fillStyle = '#bd8f58'; g.fillRect(0, 0, S, S);
    const rnd = U.mulberry32(13);
    for (let x = 0; x < S; x += 4) { g.fillStyle = `rgba(0,0,0,${0.03 + (x % 8 ? 0.03 : 0)})`; g.fillRect(x, 0, 2, S); }
    for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,35,10' : '255,230,180'},${0.05 + rnd() * 0.1})`; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1); }
    return toTex(c);
  }

  /* ---------- Kunstdrucke ---------- */
  function printBoho() {
    const { c, g } = mk(300, 400);
    g.fillStyle = '#f0e6d2'; g.fillRect(0, 0, 300, 400);
    const cs = ['#c2623b', '#e0a46b', '#8a9a6b', '#d9c19a'];
    for (let i = 0; i < 4; i++) { g.fillStyle = cs[i]; g.beginPath(); g.arc(150, 330, 130 - i * 28, Math.PI, 0); g.lineTo(150 + 130 - i * 28, 400); g.lineTo(150 - 130 + i * 28, 400); g.closePath(); g.fill(); }
    g.fillStyle = '#e9b44c'; g.beginPath(); g.arc(150, 120, 42, 0, 6.283); g.fill();
    return toTex(c, { clamp: true });
  }
  function printLeaves() {
    const { c, g } = mk(300, 400);
    g.fillStyle = '#ece3d3'; g.fillRect(0, 0, 300, 400);
    g.strokeStyle = '#3d5a45'; g.fillStyle = '#4c6e55'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(150, 380); g.quadraticCurveTo(140, 220, 170, 40); g.stroke();
    for (let i = 0; i < 9; i++) {
      const t = i / 9, y = 360 - t * 300, x = 150 + Math.sin(t * 3) * 14 - t * 6, side = i % 2 ? 1 : -1;
      g.save(); g.translate(x, y); g.rotate(side * (0.9 - t * 0.3)); g.beginPath(); g.ellipse(side * 38, 0, 40, 15, 0, 0, 6.283); g.fill(); g.restore();
    }
    return toTex(c, { clamp: true });
  }
  function printCat() {
    const { c, g } = mk(300, 400);
    g.fillStyle = '#243447'; g.fillRect(0, 0, 300, 400);
    g.fillStyle = '#f2d59b'; g.beginPath(); g.arc(210, 90, 36, 0, 6.283); g.fill();
    g.fillStyle = '#10161f';
    g.beginPath(); g.ellipse(150, 300, 60, 52, 0, 0, 6.283); g.fill(); g.beginPath(); g.arc(150, 230, 38, 0, 6.283); g.fill();
    g.beginPath(); g.moveTo(118, 210); g.lineTo(122, 170); g.lineTo(145, 198); g.fill(); g.beginPath(); g.moveTo(182, 210); g.lineTo(178, 170); g.lineTo(155, 198); g.fill();
    g.fillStyle = '#f2d59b'; g.beginPath(); g.ellipse(137, 228, 6, 8, 0, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(163, 228, 6, 8, 0, 0, 6.283); g.fill();
    g.strokeStyle = '#10161f'; g.lineWidth = 8; g.beginPath(); g.moveTo(205, 320); g.quadraticCurveTo(250, 330, 240, 270); g.stroke();
    return toTex(c, { clamp: true });
  }

  /* ---------- Zettel & Magnete am Kühlschrank ---------- */
  function fridgeNotes() {
    const { c, g } = mk(512, 1024);
    function note(x, y, w, h, color, rot) {
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
      g.fillStyle = color; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = 'transparent'; return () => g.restore();
    }
    let done = note(60, 120, 170, 200, '#fff3a8', -0.05);
    g.fillStyle = '#5a5a5a'; g.font = 'bold 22px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('Einkauf:', -70, -66);
    g.font = '20px "Segoe Print", "Comic Sans MS", cursive'; ['Milch', 'Fisch!', 'Eier', 'Katzen-', 'futter'].forEach((t, i) => g.fillText('- ' + t, -70, -34 + i * 28)); done();
    done = note(270, 90, 190, 250, '#ffffff', 0.04);
    g.strokeStyle = '#e07b2e'; g.lineWidth = 6; g.fillStyle = '#f3a24a';
    g.beginPath(); g.ellipse(0, 40, 48, 36, 0, 0, 6.283); g.fill(); g.beginPath(); g.arc(0, -22, 30, 0, 6.283); g.fill();
    g.beginPath(); g.moveTo(-26, -42); g.lineTo(-24, -72); g.lineTo(-6, -50); g.fill(); g.beginPath(); g.moveTo(26, -42); g.lineTo(24, -72); g.lineTo(6, -50); g.fill();
    g.fillStyle = '#333'; g.beginPath(); g.arc(-10, -24, 3.5, 0, 6.283); g.fill(); g.beginPath(); g.arc(10, -24, 3.5, 0, 6.283); g.fill();
    g.strokeStyle = '#2f9e44'; g.beginPath(); g.moveTo(-80, 90); g.lineTo(80, 90); g.stroke();
    g.fillStyle = '#e03131'; g.font = 'bold 26px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('Mimi', -30, 118); done();
    done = note(120, 420, 260, 170, '#bde0fe', 0.02);
    g.fillStyle = '#1c3d5a'; g.font = 'bold 24px Arial'; g.fillText('Tierarzt', -100, -40); g.font = '22px Arial'; g.fillText('Do 15:30 Uhr', -100, -8); g.fillText('Impfung', -100, 22); done();
    [['#e03131', 70, 80], ['#1971c2', 250, 70], ['#2f9e44', 440, 120], ['#f08c00', 400, 400], ['#9c36b5', 90, 400], ['#e64980', 330, 380]].forEach((m) => {
      const gr = g.createRadialGradient(m[1] - 5, m[2] - 5, 2, m[1], m[2], 18); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, m[0]); gr.addColorStop(1, '#222');
      g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.fillStyle = gr; g.beginPath(); g.arc(m[1], m[2], 17, 0, 6.283); g.fill(); g.shadowColor = 'transparent';
    });
    return toTex(c, { clamp: true });
  }

  /* ---------- Tafel "Mimis Menü" ---------- */
  function blackboard() {
    const { c, g } = mk(512, 340);
    g.fillStyle = '#2b3a33'; g.fillRect(0, 0, 512, 340);
    const rnd = U.mulberry32(3);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.04})`; g.fillRect(rnd() * 512, rnd() * 340, 1 + rnd() * 30, 1); }
    g.fillStyle = '#f4f0e6'; g.font = 'bold 50px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center';
    g.fillText("Mimis Menü", 256, 72);
    g.font = '36px "Segoe Print", "Comic Sans MS", cursive';
    g.fillText('Früh: Thunfisch', 256, 140); g.fillText('Mittag: Schlafen', 256, 190); g.fillText('Abend: Spielen', 256, 240);
    g.strokeStyle = '#f4f0e6'; g.lineWidth = 3; g.beginPath(); g.moveTo(120, 262); g.quadraticCurveTo(256, 290, 392, 262); g.stroke();
    g.fillText('♥', 256, 316);
    return toTex(c, { clamp: true });
  }

  /* ---------- Wanduhr ---------- */
  function clockFace() {
    const S = 256;
    const { c, g } = mk(S, S);
    g.fillStyle = '#faf7f0'; g.beginPath(); g.arc(128, 128, 126, 0, 6.283); g.fill();
    g.strokeStyle = '#2a2a2a'; g.fillStyle = '#2a2a2a';
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, big = i % 5 === 0; g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(128 + Math.sin(a) * (big ? 100 : 108), 128 - Math.cos(a) * (big ? 100 : 108)); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke(); }
    g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    [[12, 0], [3, 90], [6, 180], [9, 270]].forEach((n) => { const a = n[1] / 180 * Math.PI; g.fillText(String(n[0]), 128 + Math.sin(a) * 78, 128 - Math.cos(a) * 78); });
    return toTex(c, { clamp: true });
  }

  /* ---------- Kochfeld ---------- */
  function hobTop() {
    const { c, g } = mk(256, 256);
    g.fillStyle = '#08090b'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(210,210,215,0.55)'; g.lineWidth = 2;
    [[70, 68, 36], [186, 68, 28], [70, 190, 28], [186, 190, 40]].forEach((r) => { g.beginPath(); g.arc(r[0], r[1], r[2], 0, 6.283); g.stroke(); g.beginPath(); g.arc(r[0], r[1], r[2] - 9, 0, 6.283); g.stroke(); });
    return toTex(c, { clamp: true });
  }

  /* ---------- Garten vor dem Fenster ---------- */
  function garden() {
    const W = 2048, H = 1024;
    const { c, g } = mk(W, H);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0, '#6fb3ea'); sky.addColorStop(0.7, '#cfe8fb'); sky.addColorStop(1, '#f0f7fd');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const rnd = U.mulberry32(17);
    for (let i = 0; i < 14; i++) { // Wolken
      const x = rnd() * W, y = 60 + rnd() * 260, s = 60 + rnd() * 140;
      for (let k = 0; k < 9; k++) { const gr = g.createRadialGradient(x + (rnd() - 0.5) * s * 2, y + (rnd() - 0.5) * s * 0.4, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - s * 2, y - s, s * 4, s * 2); }
    }
    g.fillStyle = '#9fbf9a'; g.beginPath(); g.moveTo(0, 560);
    for (let x = 0; x <= W; x += 64) g.lineTo(x, 520 + Math.sin(x * 0.004) * 30 + Math.sin(x * 0.013) * 14);
    g.lineTo(W, 640); g.lineTo(0, 640); g.fill();
    for (let layer = 0; layer < 3; layer++) { // Bäume
      for (let i = 0; i < 26; i++) {
        const x = rnd() * W, y = 470 + layer * 70 + rnd() * 40, r = 70 + rnd() * 90 - layer * 14;
        const base = layer === 0 ? [78, 118, 82] : layer === 1 ? [58, 104, 62] : [40, 88, 48];
        g.fillStyle = 'rgba(70,50,30,0.9)'; g.fillRect(x - 6, y, 12, r * 0.9);
        for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(${base[0] + rnd() * 40 | 0},${base[1] + rnd() * 50 | 0},${base[2] + rnd() * 30 | 0},0.95)`; g.beginPath(); g.arc(x + (rnd() - 0.5) * r * 1.4, y - r * 0.2 + (rnd() - 0.5) * r * 1.0, r * (0.3 + rnd() * 0.35), 0, 6.283); g.fill(); }
      }
    }
    const lawn = g.createLinearGradient(0, 600, 0, H);
    lawn.addColorStop(0, '#79b457'); lawn.addColorStop(1, '#4e8d3c');
    g.fillStyle = lawn; g.fillRect(0, 640, W, H - 640);
    for (let i = 0; i < 2500; i++) { const y = 650 + rnd() * 370; g.fillStyle = `rgba(${rnd() < 0.5 ? '40,100,30' : '150,210,100'},0.35)`; g.fillRect(rnd() * W, y, 2, 6 + (y - 650) * 0.04); }
    for (let i = 0; i < 160; i++) { g.fillStyle = ['#ffffff', '#ffd43b', '#ff6b6b', '#ffa8d5'][i % 4]; g.beginPath(); g.arc(rnd() * W, 700 + rnd() * 300, 2 + rnd() * 4, 0, 6.283); g.fill(); }
    g.fillStyle = '#c9a77a'; // Zaun
    for (let x = 0; x < W; x += 54) { g.fillRect(x, 610, 44, 120); g.fillStyle = rnd() < 0.5 ? '#c9a77a' : '#bd9a6c'; }
    g.fillStyle = '#a98558'; g.fillRect(0, 640, W, 10); g.fillRect(0, 700, W, 10);
    g.filter = 'blur(1.2px)';
    g.drawImage(c, 0, 0);
    return toTex(c, { clamp: true });
  }

  /* ---------- weicher Kontaktschatten ---------- */
  function blob() {
    const { c, g } = mk(128, 128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return toTex(c, { srgb: false, clamp: true });
  }

  /* ---------- Fischfarbe / Bücherrücken ---------- */
  function books() {
    const { c, g } = mk(256, 64);
    const cs = ['#8c2f39', '#2f5d62', '#d8a47f', '#3e4c59', '#a3b18a', '#6d597a', '#e07a5f'];
    let x = 0; const rnd = U.mulberry32(2);
    while (x < 256) { const w = 14 + rnd() * 18; g.fillStyle = cs[Math.floor(rnd() * cs.length)]; g.fillRect(x, 0, w, 64); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 3, 10, w - 6, 3); g.fillRect(x + 3, 50, w - 6, 2); x += w + 1; }
    return toTex(c, { clamp: true });
  }

  K.makeTextures = function () {
    const t = {};
    const f = woodFloor(); t.floor = f.map; t.floorBump = f.bump;
    t.plaster = plaster();
    const ti = tiles(); t.tile = ti.map; t.tileBump = ti.bump;
    t.quartz = quartz(); t.steel = steel();
    const r = rug(); t.rug = r.map; t.rugBump = r.bump;
    t.linen = linen(); t.wicker = wicker(); t.sisal = sisal(); t.cardboard = cardboard();
    t.walnut = woodGrain(11, [0.36, 0.22, 0.13], 0.2, false);
    t.oak = woodGrain(12, [0.80, 0.62, 0.40], 0.14, false);
    t.oakV = woodGrain(13, [0.80, 0.62, 0.40], 0.14, true);
    t.printBoho = printBoho(); t.printLeaves = printLeaves(); t.printCat = printCat();
    t.fridgeNotes = fridgeNotes(); t.blackboard = blackboard(); t.clock = clockFace(); t.hob = hobTop();
    t.garden = garden(); t.blob = blob(); t.books = books();
    return t;
  };
})();
