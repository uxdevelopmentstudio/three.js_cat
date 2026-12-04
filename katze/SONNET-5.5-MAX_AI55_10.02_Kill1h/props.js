/* ------------------------------------------------------------------
 * props.js – Küchen-Deko, Katzen-Utensilien, dynamische Objekte, Atmosphäre
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = K.util;
  const T = THREE;
  const kit = K.kit;
  const { Bx, Cy, Sp, Lathe, add } = kit;

  function yarnTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#c93b55'; g.fillRect(0, 0, 256, 128);
    const rnd = U.mulberry32(4);
    for (let i = 0; i < 260; i++) {
      const y0 = rnd() * 128, amp = 10 + rnd() * 30, ph = rnd() * 6.28;
      g.strokeStyle = rnd() < 0.5 ? `rgba(120,10,30,${0.25 + rnd() * 0.3})` : `rgba(255,150,170,${0.18 + rnd() * 0.25})`;
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath();
      for (let x = 0; x <= 256; x += 8) { const y = y0 + Math.sin(x / 256 * 6.28 * 2 + ph) * amp; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  function softDot() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }

  K.buildProps = function (world) {
    const M = world.M, root = world.root;
    const rnd = U.mulberry32(2024);

    /* ---------- Hilfsfunktionen ---------- */
    function pot(x, z, r, h, soilY) {
      const prof = [[0.0, 0], [r * 0.62, 0], [r * 0.9, h * 0.9], [r, h], [r * 0.92, h], [r * 0.82, h * 0.88], [0.0, h * 0.88]];
      Lathe(root, M.terracotta, prof, x, 0, z, 28);
      Cy(root, M.soil, r * 0.84, r * 0.84, 0.012, x, h * 0.86, z, 20);
    }
    function plateStack(x, y, z, n, r) { for (let i = 0; i < n; i++) Cy(root, M.ceramic, r, r * 0.7, 0.013, x, y + 0.007 + i * 0.014, z, 28); }
    function jar(x, y, z, content, fill) {
      Cy(root, M.jarGlass, 0.055, 0.055, 0.2, x, y + 0.1, z, 20, { noCast: true });
      Cy(root, content, 0.05, 0.05, 0.19 * fill, x, y + 0.005 + 0.095 * fill, z, 18);
      Cy(root, M.cork, 0.056, 0.056, 0.025, x, y + 0.212, z, 18);
    }
    function mug(g, mat, x, y, z, r, h) {
      Lathe(g, mat, [[0, 0], [r, 0], [r * 1.02, h * 0.5], [r * 1.05, h], [r * 0.93, h], [r * 0.9, h * 0.1], [0, h * 0.06]], x, y, z, 22);
      const hnd = add(g, new T.TorusGeometry(h * 0.32, h * 0.065, 8, 14, Math.PI * 1.15), mat, x + r * 1.0, y + h * 0.52, z);
      hnd.rotation.z = -Math.PI / 2 - 0.57;
    }
    function tulips(g, cx, cy, cz) {
      const cols = [0xe8607a, 0xf4c542, 0xe8607a, 0xd9453b, 0xf4c542];
      cols.forEach((c, i) => {
        const a = (i / 5) * 6.283 + 0.3, lean = 0.1 + rnd() * 0.18, hgt = 0.2 + rnd() * 0.12;
        const stem = Cy(g, M.stem, 0.0035, 0.0035, hgt, cx + Math.cos(a) * lean * hgt * 0.5, cy + hgt / 2, cz + Math.sin(a) * lean * hgt * 0.5, 6);
        stem.rotation.set(Math.sin(a) * lean, 0, -Math.cos(a) * lean);
        const head = Sp(g, new T.MeshStandardMaterial({ color: c, roughness: 0.5, side: T.DoubleSide }), 0.02, cx + Math.cos(a) * lean * hgt, cy + hgt * 0.99, cz + Math.sin(a) * lean * hgt, { sx: 0.8, sy: 1.3, sz: 0.8, ws: 10, hs: 8 });
        const lf = add(g, kit.leafGeo(), M.leaf, cx + Math.cos(a + 1) * 0.015, cy + 0.05, cz + Math.sin(a + 1) * 0.015, { sx: 0.2, sy: 0.2, sz: 0.2 });
        lf.rotation.set(-0.4, -a, 0);
      });
    }

    /* ======= Arbeitsplatte: Geräte & Kleinkram (y = 0.92) ======= */
    {
      const y0 = 0.92;
      // Kaffeemaschine
      Bx(root, M.black, -2.19, -1.91, y0, y0 + 0.025, -2.55, -2.22);
      Bx(root, M.steel, -2.19, -1.91, y0 + 0.025, y0 + 0.4, -2.56, -2.38);
      Bx(root, M.black, -2.19, -1.91, y0 + 0.32, y0 + 0.42, -2.56, -2.25);
      Cy(root, M.jarGlass, 0.05, 0.05, 0.15, -2.05, y0 + 0.1, -2.31, 18, { noCast: true });
      Cy(root, new T.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.15 }), 0.045, 0.045, 0.08, -2.05, y0 + 0.07, -2.31, 18);
      Bx(root, M.black, -2.1, -2.0, y0 + 0.14, y0 + 0.17, -2.4, -2.25);
      // Wasserkocher
      Lathe(root, M.steel, [[0, 0], [0.075, 0], [0.085, 0.02], [0.09, 0.09], [0.078, 0.16], [0.05, 0.19], [0.03, 0.2], [0, 0.205]], -0.15, y0, -2.43, 24);
      Cy(root, M.black, 0.075, 0.075, 0.02, -0.15, y0 + 0.01, -2.43, 24);
      add(root, new T.TorusGeometry(0.06, 0.009, 8, 16, Math.PI), M.black, -0.15 + 0.085, y0 + 0.11, -2.43, { rz: -Math.PI / 2 });
      // Schneidebrett + Messerblock
      Bx(root, M.oak, -0.46, -0.2, y0, y0 + 0.4, -2.585, -2.565);
      Bx(root, M.walnut, 0.0, 0.12, y0, y0 + 0.19, -2.5, -2.38);
      [0.03, 0.06, 0.09].forEach((x, i) => Bx(root, M.black, x - 0.012, x + 0.012, y0 + 0.19, y0 + 0.27, -2.46 + i * 0.02, -2.44 + i * 0.02));
      // Seifenspender
      Cy(root, M.ceramic, 0.03, 0.03, 0.17, -0.58, y0 + 0.085, -2.5, 16);
      Cy(root, M.chrome, 0.006, 0.006, 0.05, -0.58, y0 + 0.195, -2.5, 8);
      Bx(root, M.chrome, -0.58, -0.53, y0 + 0.215, y0 + 0.225, -2.51, -2.49);
      Bx(root, new T.MeshStandardMaterial({ color: 0xe8c64a, roughness: 0.9 }), -0.8, -0.74, y0, y0 + 0.025, -2.12, -2.08);
      // Utensil-Topf
      Cy(root, M.ceramicCream, 0.055, 0.05, 0.15, 0.88, y0 + 0.075, -2.45, 20);
      for (let i = 0; i < 5; i++) { const a = i * 1.3, s = Cy(root, M.oak, 0.006, 0.01, 0.28, 0.88 + Math.cos(a) * 0.02, y0 + 0.2, -2.45 + Math.sin(a) * 0.02, 6); s.rotation.set(Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22); }
      // Toaster
      add(root, kit.roundBox(0.3, 0.18, 0.17, 5, 8), M.steel, 1.05, y0 + 0.09, -2.4);
      Bx(root, M.black, 0.93, 1.17, y0 + 0.178, y0 + 0.183, -2.44, -2.43);
      Bx(root, M.black, 0.93, 1.17, y0 + 0.178, y0 + 0.183, -2.39, -2.38);
      Bx(root, M.black, 1.2, 1.215, y0 + 0.07, y0 + 0.11, -2.42, -2.38);
      // Brotkasten
      add(root, kit.roundBox(0.4, 0.2, 0.27, 6, 8), M.ceramicCream, 1.36, y0 + 0.1, -2.4);
      Cy(root, M.ceramicCream, 0.135, 0.135, 0.4, 1.36, y0 + 0.2, -2.4, 20, { rz: Math.PI / 2, sx: 1, sy: 1, sz: 0.5 });
      Bx(root, M.brass, 1.34, 1.38, y0 + 0.11, y0 + 0.14, -2.265, -2.255);
      // Kräutertöpfe auf der Nordfensterbank (Oberseite y = 1.2)
      [-1.4, -1.05, -0.72].forEach((x, i) => {
        Cy(root, M.terracotta, 0.04, 0.03, 0.07, x, 1.235, -2.575, 16);
        kit.foliage(root, i === 1 ? M.leafLight : M.leaf, { seed: 10 + i, x, y: 1.27, z: -2.575, count: 16, size: 0.05, tilt0: 0.4, tilt1: 1.0, height: 0.07, spread: 0.035 });
      });
    }

    /* ======= Hohes Regal: Inhalt ======= */
    {
      const sh = world.shelf, zc = (sh.z0 + sh.z1) / 2;
      // unten: Körbe
      [1.95, 2.35, 2.76].forEach((x, i) => {
        Bx(root, M.wicker, x - 0.16, x + 0.16, sh.ys[0], sh.ys[0] + 0.24, zc - 0.13, zc + 0.15);
        add(root, kit.roundBox(0.3, 0.07, 0.26, 3, 8), i === 1 ? M.pillowMustard : M.cushion, x, sh.ys[0] + 0.255, zc + 0.01);
      });
      // Vorratsgläser
      const contents = [M.pasta, M.rice, M.lentil, M.rice, M.pasta, M.lentil, M.rice];
      [1.89, 2.02, 2.15, 2.28, 2.54, 2.67, 2.8].forEach((x, i) => jar(x, sh.ys[1], zc + 0.02 * ((i % 2) ? 1 : -1), contents[i], 0.55 + (i * 37 % 40) / 100));
      // Teller, Schalen, Becher
      plateStack(1.97, sh.ys[2], zc, 6, 0.115);
      Lathe(root, M.ceramicTeal, [[0, 0], [0.05, 0], [0.09, 0.03], [0.11, 0.075], [0.105, 0.078], [0.085, 0.04], [0.0, 0.01]], 2.3, sh.ys[2], zc, 24);
      Lathe(root, M.ceramicTeal, [[0, 0], [0.05, 0], [0.09, 0.03], [0.11, 0.075], [0.105, 0.078], [0.085, 0.04], [0.0, 0.01]], 2.3, sh.ys[2] + 0.04, zc, 24);
      [2.6, 2.7, 2.8, 2.9].forEach((x, i) => Lathe(root, [M.ceramicRed, M.ceramicCream, M.ceramicTeal, M.ceramic][i], [[0, 0], [0.04, 0], [0.043, 0.04], [0.045, 0.09], [0.04, 0.09], [0.037, 0.01], [0, 0.005]], x - 0.02, sh.ys[2], zc + 0.02 * (i % 2), 18));
      // Kochbücher, Pflanze, Holzschale
      Bx(root, M.books, 1.84, 2.2, sh.ys[3], sh.ys[3] + 0.26, zc - 0.1, zc + 0.12);
      Bx(root, M.books, 2.2, 2.36, sh.ys[3], sh.ys[3] + 0.04, zc - 0.1, zc + 0.12);
      Lathe(root, M.oak, [[0, 0], [0.06, 0], [0.12, 0.05], [0.13, 0.06], [0.12, 0.062], [0.05, 0.015], [0, 0.012]], 2.5, sh.ys[3], zc, 24);
      [0, 1, 2].forEach((i) => Sp(root, [M.lemon, M.orange, M.apple][i], 0.035, 2.5 + (i - 1) * 0.05, sh.ys[3] + 0.04 + (i === 1 ? 0.03 : 0), zc + (i === 2 ? 0.03 : -0.01)));
      // Pflanze oben auf Regal 3
      Cy(root, M.terracotta, 0.055, 0.04, 0.1, 2.78, sh.ys[3] + 0.05, zc, 14);
      kit.foliage(root, M.leaf, { seed: 77, x: 2.78, y: sh.ys[3] + 0.09, z: zc, count: 18, size: 0.12, tilt0: 0.9, tilt1: 1.3, height: 0.05, spread: 0.06 });
      // oben: Boxen
      [1.95, 2.3, 2.65].forEach((x, i) => Bx(root, [M.cardboard, M.linen, M.wicker][i], x - 0.14, x + 0.14, sh.ys[4], sh.ys[4] + 0.2, zc - 0.12, zc + 0.14));
    }

    /* ======= Tisch-Deko ======= */
    {
      const TC = world.TC, ty = 0.78;
      // Vase mit Tulpen
      Lathe(root, M.ceramicCream, [[0, 0], [0.035, 0], [0.055, 0.05], [0.04, 0.12], [0.03, 0.17], [0.037, 0.2], [0.032, 0.2], [0.025, 0.17], [0.0, 0.15]], TC.x, ty, TC.z, 24);
      tulips(root, TC.x, ty + 0.17, TC.z);
      // Obstschale
      const fa = 100 * Math.PI / 180, fx = TC.x + Math.cos(fa) * 0.28, fz = TC.z + Math.sin(fa) * 0.28;
      Lathe(root, M.ceramicTeal, [[0, 0], [0.05, 0], [0.09, 0.03], [0.13, 0.075], [0.125, 0.078], [0.085, 0.04], [0.0, 0.012]], fx, ty, fz, 28);
      [[0, 0, 0, M.apple, 0.038], [0.06, 0.01, 0.03, M.orange, 0.04], [-0.05, 0.02, 0.04, M.apple, 0.036], [0.01, 0.03, -0.055, M.lemon, 0.034], [-0.01, 0.075, 0.0, M.orange, 0.036], [0.05, 0.05, -0.03, M.apple, 0.03]]
        .forEach((f) => Sp(root, f[3], f[4], fx + f[0], ty + 0.045 + f[1], fz + f[2]));
      // Untersetzer
      Cy(root, M.cork, 0.06, 0.06, 0.006, 0.21, ty + 0.003, -0.69, 24);
    }

    /* ======= Anrichte: Aquarium & Deko ======= */
    {
      const bx = 0.85, by = 0.85, bz = 2.38;
      world.fishbowl = { x: bx, y: by, z: bz };
      add(root, new T.SphereGeometry(0.135, 32, 24, 0, Math.PI * 2, 0.5, Math.PI - 0.5), M.glass, bx, by + 0.135, bz, { noCast: true });
      add(root, new T.SphereGeometry(0.128, 32, 20, 0, Math.PI * 2, 1.0, Math.PI - 1.0), M.water, bx, by + 0.135, bz, { noCast: true });
      Cy(root, M.gravel, 0.07, 0.085, 0.025, bx, by + 0.02, bz, 20);
      for (let i = 0; i < 6; i++) { const a = i * 1.1; const g = Cy(root, M.leafLight, 0.002, 0.004, 0.09 + rnd() * 0.07, bx + Math.cos(a) * 0.045, by + 0.1, bz + Math.sin(a) * 0.045, 5); g.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
      Cy(root, M.ceramic, 0.12, 0.12, 0.015, bx, by + 0.0075, bz, 24);
      // Fisch (dynamisch)
      const fish = new T.Group(); fish.userData.keep = true;
      const body = new T.Mesh(new T.SphereGeometry(0.03, 14, 10), M.fishOrange); body.scale.set(1.5, 0.75, 0.5); fish.add(body);
      const tailPivot = new T.Group(); tailPivot.position.x = -0.04; fish.add(tailPivot);
      const tail = new T.Mesh(new T.ConeGeometry(0.022, 0.05, 8), M.fishOrange); tail.rotation.z = Math.PI / 2; tail.position.x = -0.022; tail.scale.set(1, 1, 0.35); tailPivot.add(tail);
      const fin = new T.Mesh(new T.ConeGeometry(0.014, 0.03, 6), M.fishOrange); fin.position.set(0.0, 0.025, 0); fin.scale.set(1, 1, 0.3); fish.add(fin);
      const eye = new T.Mesh(new T.SphereGeometry(0.005, 6, 6), M.black); eye.position.set(0.032, 0.007, 0.012); fish.add(eye);
      const eye2 = eye.clone(); eye2.position.z = -0.012; fish.add(eye2);
      root.add(fish); world.dyn.fish = fish;
      let fa = 0;
      world.updaters.push((dt, t) => {
        fa += dt * 0.7;
        const R = 0.06, px = Math.cos(fa) * R, pz = Math.sin(fa) * R * 0.9;
        fish.position.set(bx + px, by + 0.115 + Math.sin(fa * 1.7) * 0.02, bz + pz);
        fish.rotation.y = -fa - Math.PI / 2 + 0.0;
        tailPivot.rotation.y = Math.sin(t * 9) * 0.5;
      });
      // Bücher, Pflanze, Lampe
      Bx(root, new T.MeshStandardMaterial({ color: 0x8c2f39, roughness: 0.7 }), 1.75, 2.0, 0.85, 0.88, 2.28, 2.5);
      Bx(root, new T.MeshStandardMaterial({ color: 0x2f5d62, roughness: 0.7 }), 1.77, 1.98, 0.88, 0.91, 2.3, 2.48, { ry: 0 });
      Bx(root, new T.MeshStandardMaterial({ color: 0xd8a47f, roughness: 0.7 }), 1.78, 1.96, 0.91, 0.935, 2.31, 2.47);
      Cy(root, M.terracotta, 0.075, 0.055, 0.11, 1.45, 0.85 + 0.055, 2.4, 16);
      kit.foliage(root, M.leafDark, { seed: 5, x: 1.45, y: 0.85 + 0.1, z: 2.4, count: 22, size: 0.16, tilt0: 0.7, tilt1: 1.2, height: 0.1, spread: 0.07 });
      Cy(root, M.walnut, 0.07, 0.09, 0.012, 0.58, 0.856, 2.4, 20);
      Cy(root, M.walnut, 0.012, 0.012, 0.16, 0.58, 0.93, 2.4, 8);
      Cy(root, M.linen, 0.07, 0.11, 0.12, 0.58, 1.08, 2.4, 20, { noCast: false });
      world.perches.sideboard.fishX = bx; world.perches.sideboard.fishZ = bz;
    }

    /* ======= Westwand: Regale, Heizkörper, Tafel ======= */
    {
      [1.4, 1.78].forEach((y, k) => {
        Bx(root, M.oak, -3.0, -2.78, y, y + 0.025, -1.6, -0.3);
        [-1.5, -0.4].forEach((z) => Bx(root, M.black, -3.0, -2.8, y - 0.1, y, z - 0.01, z + 0.01));
      });
      plateStack(-2.9, 1.425, -1.35, 5, 0.1);
      Cy(root, M.ceramicRed, 0.04, 0.04, 0.09, -2.9, 1.47, -1.0, 18);
      Cy(root, M.ceramicTeal, 0.04, 0.04, 0.09, -2.88, 1.47, -0.85, 18);
      Cy(root, M.ceramicCream, 0.04, 0.04, 0.09, -2.9, 1.47, -0.7, 18);
      Bx(root, M.books, -2.95, -2.82, 1.805, 1.99, -1.55, -1.15);
      Cy(root, M.terracotta, 0.045, 0.035, 0.08, -2.9, 1.845, -0.6, 14);
      kit.foliage(root, M.leaf, { seed: 91, x: -2.9, y: 1.88, z: -0.6, count: 16, size: 0.1, tilt0: 0.9, tilt1: 1.3, height: 0.04, spread: 0.05 });
      Lathe(root, M.ceramicCream, [[0, 0], [0.03, 0], [0.05, 0.05], [0.035, 0.11], [0.025, 0.15], [0.03, 0.17], [0.0, 0.17]], -2.9, 1.805, -0.9, 18);
      // Heizkörper
      Bx(root, M.white, -3.0, -2.94, 0.2, 0.75, 1.25, 2.1);
      for (let i = 0; i < 14; i++) Bx(root, M.white, -2.94, -2.925, 0.2, 0.75, 1.25 + i * 0.0607, 1.25 + i * 0.0607 + 0.035);
      // Tafel
      const bd = new T.Group(); bd.position.set(-2.985, 1.25, -1.15); bd.rotation.y = Math.PI / 2; root.add(bd);
      Bx(bd, M.walnut, -0.29, 0.29, -0.2, 0.2, -0.025, -0.002);
      const bp = new T.Mesh(new T.PlaneGeometry(0.5, 0.34), M.board); bp.position.z = 0.002; bd.add(bp);
    }

    /* ======= Katzen-Utensilien ======= */
    // Näpfe + Matte
    {
      Bx(root, M.mat, -2.97, -2.52, 0, 0.007, -1.56, -0.75, { noCast: true });
      const bowlProf = [[0, 0], [0.055, 0], [0.08, 0.012], [0.092, 0.045], [0.097, 0.06], [0.089, 0.06], [0.081, 0.046], [0.07, 0.02], [0.0, 0.016]];
      Lathe(root, M.ceramicCream, bowlProf, -2.72, 0.007, -1.3, 28);
      // Futter
      const kib = new T.MeshStandardMaterial({ color: 0x6b3f23, roughness: 0.85 });
      Sp(root, kib, 0.075, -2.72, 0.032, -1.3, { sx: 1, sy: 0.35, sz: 1, ws: 20, hs: 10 });
      for (let i = 0; i < 28; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.06; Sp(root, kib, 0.008 + rnd() * 0.004, -2.72 + Math.cos(a) * r, 0.052 + rnd() * 0.01, -1.3 + Math.sin(a) * r, { ws: 6, hs: 5, sx: 1.2, sy: 0.8 }); }
      Lathe(root, M.steel, bowlProf, -2.72, 0.007, -1.0, 28);
      const wat = Cy(root, M.water, 0.074, 0.074, 0.002, -2.72, 0.047, -1.0, 24, { noCast: true });
      world.dyn.water = wat;
      world.ccol(-2.72, -1.3, 0.12, 'foodBowl'); world.ccol(-2.72, -1.0, 0.12, 'waterBowl');
      world.spots.food = { x: -2.72, z: -1.3, stand: { x: -2.43, z: -1.3 }, yaw: -Math.PI / 2 };
      world.spots.water = { x: -2.72, z: -1.0, stand: { x: -2.43, z: -1.0 }, yaw: -Math.PI / 2 };
    }
    // Körbchen
    {
      const bx = -2.45, bz = 0.68, R = 0.31;
      const outer = [[0.0, 0.0], [R * 0.8, 0.0], [R, 0.03], [R * 1.05, 0.1], [R * 1.07, 0.15], [R * 1.0, 0.152], [R * 0.95, 0.1], [R * 0.75, 0.05], [0.0, 0.045]];
      Lathe(root, M.wicker, outer, bx, 0, bz, 40);
      Lathe(root, M.cushion, [[0, 0.04], [R * 0.8, 0.045], [R * 0.9, 0.09], [R * 0.93, 0.125], [R * 0.86, 0.12], [R * 0.78, 0.075], [0.0, 0.06]], bx, 0, bz, 40, { noCast: false });
      add(root, kit.roundBox(0.3, 0.06, 0.22, 3, 8), M.pillowTerra, bx - 0.12, 0.1, bz - 0.06, { ry: 0.5 });
      world.ccol(bx, bz, 0.36, 'bed');
      world.spots.bed = { x: bx, z: bz, r: R };
    }
    // Karton
    {
      const bx = -1.7, bz = 1.5, w = 0.6, d = 0.42, h = 0.34, t = 0.012;
      Bx(root, M.cardboard, bx - w / 2, bx + w / 2, 0, 0.01, bz - d / 2, bz + d / 2);
      Bx(root, M.cardboard, bx - w / 2, bx + w / 2, 0, h, bz - d / 2, bz - d / 2 + t);
      Bx(root, M.cardboard, bx - w / 2, bx + w / 2, 0, h, bz + d / 2 - t, bz + d / 2);
      Bx(root, M.cardboard, bx - w / 2, bx - w / 2 + t, 0, h, bz - d / 2, bz + d / 2);
      Bx(root, M.cardboard, bx + w / 2 - t, bx + w / 2, 0, h, bz - d / 2, bz + d / 2);
      // Klappen
      const fl = (ox, oz, ry, len, rot, depth) => {
        const f = Bx(root, M.cardboard, -len / 2, len / 2, -0.004, 0.004, -depth, 0);
        f.position.set(bx + ox, h, bz + oz); f.rotation.order = 'YXZ'; f.rotation.y = ry; f.rotation.x = rot;
      };
      fl(0, -d / 2, 0, w - 0.02, 0.5, 0.2); fl(0, d / 2, Math.PI, w - 0.02, 0.55, 0.2);
      fl(-w / 2, 0, Math.PI / 2, d - 0.02, 0.35, 0.2); fl(w / 2, 0, -Math.PI / 2, d - 0.02, 0.35, 0.2);
      add(root, kit.roundBox(0.4, 0.04, 0.28, 3, 8), M.pillowTeal, bx, 0.03, bz);
      world.col(bx - w / 2 - 0.01, bx + w / 2 + 0.01, bz - d / 2 - 0.01, bz + d / 2 + 0.01, 'box');
      world.spots.box = { x: bx, z: bz, hw: w / 2, hd: d / 2, h };
    }
    // Kratzbaum
    {
      const px = 2.5, pz = 1.95;
      Bx(root, M.cushion, px - 0.26, px + 0.26, 0, 0.04, pz - 0.26, pz + 0.26);
      const post = Cy(root, M.sisal, 0.055, 0.055, 0.64, px, 0.36, pz, 20);
      Cy(root, M.cushion, 0.2, 0.2, 0.035, px, 0.7, pz, 28);
      Cy(root, M.sisal, 0.062, 0.062, 0.03, px, 0.68, pz, 20);
      Cy(root, M.black, 0.004, 0.004, 0.25, px + 0.12, 0.85, pz, 6);
      Sp(root, M.yarn, 0.03, px + 0.12, 0.73, pz);
      world.ccol(px, pz, 0.3, 'post');
      world.spots.post = { x: px, z: pz, stand: { x: px - 0.3, z: pz }, yaw: Math.PI / 2, top: 0.72 };
    }
    // Pflanzen am Boden
    {
      // Gummibaum SW
      pot(-2.6, 2.15, 0.17, 0.3, 0);
      const trunk = Cy(root, M.trunk, 0.018, 0.026, 1.0, -2.6, 0.78, 2.15, 8); trunk.rotation.z = 0.04;
      kit.foliage(root, M.leafDark, { seed: 31, x: -2.6, y: 0.55, z: 2.15, count: 64, size: 0.21, tilt0: 0.5, tilt1: 1.2, height: 0.95, spread: 0.3 });
      kit.foliage(root, M.leaf, { seed: 32, x: -2.6, y: 0.7, z: 2.15, count: 30, size: 0.19, tilt0: 0.6, tilt1: 1.2, height: 0.8, spread: 0.26 });
      world.ccol(-2.6, 2.15, 0.26, 'plant');
      world.spots.plant = { x: -2.6, z: 2.15 };
      // Palme NO
      pot(2.7, -1.85, 0.2, 0.34, 0);
      kit.foliage(root, M.leaf, { seed: 41, x: 2.7, y: 0.36, z: -1.85, count: 26, size: 0.5, tilt0: 0.8, tilt1: 1.35, height: 0.1, spread: 0.12 });
      kit.foliage(root, M.leafDark, { seed: 42, x: 2.7, y: 0.4, z: -1.85, count: 14, size: 0.42, tilt0: 0.3, tilt1: 0.7, height: 0.2, spread: 0.06 });
      world.ccol(2.7, -1.85, 0.3, 'palm');
    }
    // Fußmatte
    Bx(root, M.cushion, -0.92, -0.14, 0.0, 0.01, 2.2, 2.55, { noCast: true });
    // Lichtschalter, Steckdosen
    Bx(root, M.trim, 0.1, 0.17, 1.15, 1.22, 2.585, 2.6);
    Bx(root, M.trim, -0.05, 0.02, 1.05, 1.2, -2.598, -2.59);
    Bx(root, M.trim, 0.9, 0.97, 1.0, 1.07, -2.598, -2.59);

    /* ======= Dynamik: Wollknäuel ======= */
    const yt = yarnTexture();
    const ballMat = new T.MeshStandardMaterial({ map: yt, roughness: 0.95, bumpMap: yt, bumpScale: 0.6 });
    const ballMesh = new T.Group(); ballMesh.userData.keep = true;
    const bm = new T.Mesh(new T.SphereGeometry(0.052, 24, 18), ballMat); bm.castShadow = true; bm.receiveShadow = true; ballMesh.add(bm);
    const thread = new T.CatmullRomCurve3([new T.Vector3(0.04, 0.02, 0.03), new T.Vector3(0.09, 0.0, 0.05), new T.Vector3(0.14, -0.04, 0.0), new T.Vector3(0.2, -0.05, -0.04)]);
    const tm = new T.Mesh(new T.TubeGeometry(thread, 10, 0.004, 5, false), ballMat); tm.castShadow = false; ballMesh.add(tm);
    root.add(ballMesh);
    const ball = { mesh: ballMesh, pos: new T.Vector3(1.7, 0.052, 1.3), vel: new T.Vector3(), r: 0.052, q: new T.Quaternion() };
    ballMesh.position.copy(ball.pos);
    world.dyn.ball = ball;

    /* ======= Dynamik: Tasse ======= */
    const mugG = new T.Group(); mugG.userData.keep = true;
    mug(mugG, M.ceramicRed, 0, 0, 0, 0.04, 0.09);
    Cy(mugG, new T.MeshStandardMaterial({ color: 0x2b1810, roughness: 0.2 }), 0.037, 0.037, 0.002, 0, 0.075, 0, 20, { noCast: true });
    mugG.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    root.add(mugG);
    const ma = -125 * Math.PI / 180;
    const mugHome = new T.Vector3(world.TC.x + Math.cos(ma) * 0.42, 0.78 + 0.006, world.TC.z + Math.sin(ma) * 0.42);
    mugG.position.copy(mugHome); mugG.rotation.y = 0.6;
    const mugObj = { mesh: mugG, home: mugHome.clone(), state: 'table', vel: new T.Vector3(), spin: new T.Vector3(), t: 0, lieQ: new T.Quaternion(), pos: mugHome.clone() };
    world.dyn.mug = mugObj;
    world.spots.mug = { x: mugHome.x, z: mugHome.z, angle: ma };

    /* ======= Physik: Ball, Tasse ======= */
    const tmpV = new T.Vector3(), tmpQ = new T.Quaternion(), axis = new T.Vector3();
    function collideCircle(p, v, r, rest) {
      for (const c of world.colliders) {
        if (c.tag === 'doorway' || c.tag === 'foodBowl' || c.tag === 'waterBowl' || c.tag === 'bed') continue;
        if (c.type === 'box') {
          const cx = U.clamp(p.x, c.x0, c.x1), cz = U.clamp(p.z, c.z0, c.z1);
          let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
          if (d < r) {
            if (d < 1e-5) { dx = 0; dz = 1; d = 1e-5; }
            const nx = dx / d, nz = dz / d;
            p.x = cx + nx * r; p.z = cz + nz * r;
            const vn = v.x * nx + v.z * nz;
            if (vn < 0) { v.x -= (1 + rest) * vn * nx; v.z -= (1 + rest) * vn * nz; }
          }
        } else {
          let dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = r + c.r;
          if (d < R) {
            if (d < 1e-5) { dx = 1; dz = 0; d = 1e-5; }
            const nx = dx / d, nz = dz / d;
            p.x = c.x + nx * R; p.z = c.z + nz * R;
            const vn = v.x * nx + v.z * nz;
            if (vn < 0) { v.x -= (1 + rest) * vn * nx; v.z -= (1 + rest) * vn * nz; }
          }
        }
      }
    }
    function stepBall(dt) {
      const b = ball;
      const sp = Math.hypot(b.vel.x, b.vel.z);
      if (sp > 0.004) { const ns = Math.max(0, sp - 0.5 * dt); b.vel.x *= ns / sp; b.vel.z *= ns / sp; } else { b.vel.x = 0; b.vel.z = 0; }
      const px = b.pos.x, pz = b.pos.z;
      b.pos.x += b.vel.x * dt; b.pos.z += b.vel.z * dt;
      const bd = world.bounds, r = b.r;
      if (b.pos.x < bd.x0 + r) { b.pos.x = bd.x0 + r; b.vel.x = Math.abs(b.vel.x) * 0.6; }
      if (b.pos.x > bd.x1 - r) { b.pos.x = bd.x1 - r; b.vel.x = -Math.abs(b.vel.x) * 0.6; }
      if (b.pos.z < bd.z0 + r) { b.pos.z = bd.z0 + r; b.vel.z = Math.abs(b.vel.z) * 0.6; }
      if (b.pos.z > bd.z1 - r) { b.pos.z = bd.z1 - r; b.vel.z = -Math.abs(b.vel.z) * 0.6; }
      collideCircle(b.pos, b.vel, r, 0.55);
      const dx = b.pos.x - px, dz = b.pos.z - pz, dist = Math.hypot(dx, dz);
      if (dist > 1e-6) {
        axis.set(dz, 0, -dx).normalize();
        tmpQ.setFromAxisAngle(axis, dist / r);
        b.mesh.quaternion.premultiply(tmpQ);
      }
      b.mesh.position.copy(b.pos);
    }
    world.hitBall = function (dx, dz, speed) {
      const l = Math.hypot(dx, dz) || 1;
      ball.vel.x = (dx / l) * speed; ball.vel.z = (dz / l) * speed;
    };
    world.pushMug = function (dx, dz, speed) {
      const l = Math.hypot(dx, dz) || 1;
      mugObj.vel.set((dx / l) * speed, 0, (dz / l) * speed);
      mugObj.state = 'slide'; mugObj.t = 0;
    };
    world.events = [];
    function emit(name, data) { world.events.push({ name, data }); }
    function stepMug(dt) {
      const m = mugObj, g = m.mesh;
      m.t += dt;
      if (m.state === 'slide') {
        const f = Math.exp(-1.6 * dt); m.vel.multiplyScalar(f);
        m.pos.addScaledVector(m.vel, dt);
        g.position.copy(m.pos);
        const d = Math.hypot(m.pos.x - world.TC.x, m.pos.z - world.TC.z);
        if (d > 0.56) {
          m.state = 'fall'; m.t = 0;
          m.spin.set(-m.vel.z, 0, m.vel.x).normalize().multiplyScalar(5 + Math.random() * 3);
          m.vel.y = 0.5;
        } else if (m.vel.length() < 0.05) { m.state = 'table'; }
      } else if (m.state === 'fall') {
        m.vel.y -= 9.8 * dt;
        m.pos.addScaledVector(m.vel, dt);
        const wl = m.spin.length();
        if (wl > 1e-4) { tmpQ.setFromAxisAngle(tmpV.copy(m.spin).normalize(), wl * dt); g.quaternion.premultiply(tmpQ); }
        if (m.pos.y <= 0.045) {
          m.pos.y = 0.045;
          if (m.vel.y < -1.2) {
            m.vel.y = -m.vel.y * 0.28; m.vel.x *= 0.5; m.vel.z *= 0.5; m.spin.multiplyScalar(0.5);
            emit('mugHit', { x: m.pos.x, z: m.pos.z, hard: true });
          } else {
            m.state = 'floor'; m.t = 0; m.vel.y = 0; m.spin.set(0, 0, 0);
            emit('mugHit', { x: m.pos.x, z: m.pos.z, hard: false });
            // auf die Seite legen
            const dirv = tmpV.set(m.vel.x, 0, m.vel.z); if (dirv.length() < 0.01) dirv.set(1, 0, 0); dirv.normalize();
            const ax = new T.Vector3(-dirv.z, 0, dirv.x);
            m.lieQ.setFromAxisAngle(ax, -Math.PI / 2 + 0.2).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.random() * 6.28));
          }
        }
        const bd = world.bounds;
        m.pos.x = U.clamp(m.pos.x, bd.x0 + 0.06, bd.x1 - 0.06); m.pos.z = U.clamp(m.pos.z, bd.z0 + 0.06, bd.z1 - 0.06);
        g.position.copy(m.pos);
      } else if (m.state === 'floor') {
        g.quaternion.slerp(m.lieQ, 1 - Math.exp(-12 * dt));
        m.vel.multiplyScalar(Math.exp(-3.0 * dt));
        m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
        collideCircle(m.pos, m.vel, 0.05, 0.3);
        m.pos.y = 0.045;
        g.position.copy(m.pos);
        if (m.t > 16) { m.state = 'respawn'; m.t = 0; }
      } else if (m.state === 'respawn') {
        const k = 1 - Math.min(1, m.t / 0.5);
        g.scale.setScalar(Math.max(0.001, k));
        if (m.t >= 0.5) {
          m.pos.copy(m.home); g.position.copy(m.pos); g.rotation.set(0, 0.6, 0); g.quaternion.setFromEuler(g.rotation);
          m.vel.set(0, 0, 0); m.state = 'appear'; m.t = 0;
        }
      } else if (m.state === 'appear') {
        const k = Math.min(1, m.t / 0.5);
        g.scale.setScalar(Math.max(0.001, k));
        if (k >= 1) { g.scale.setScalar(1); m.state = 'table'; }
      }
    }
    world.mugOnTable = () => mugObj.state === 'table';
    world.resetBall = function () {
      ball.pos.set(1.7, 0.052, 1.3); ball.vel.set(0, 0, 0); ball.mesh.position.copy(ball.pos);
    };

    /* ======= Atmosphäre: Lichtstrahl + Staub ======= */
    {
      const L = world.sunDir;
      const dirIn = L.clone().negate();
      const ax = 3.07, yA = 0.8, yB = 2.2, zA = -1.0, zB = 1.0;
      const corners = [[ax, yA, zA], [ax, yA, zB], [ax, yB, zB], [ax, yB, zA]].map((c) => new T.Vector3(c[0], c[1], c[2]));
      const len = 4.4;
      const pos = [], col = [], idx = [];
      corners.forEach((c) => { pos.push(c.x, c.y, c.z); col.push(1.0, 0.86, 0.6, 0.045); });
      corners.forEach((c) => { const f = c.clone().addScaledVector(dirIn, len); pos.push(f.x, f.y, f.z); col.push(1.0, 0.86, 0.6, 0.0); });
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(i, j, 4 + j, i, 4 + j, 4 + i); }
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      bg.setAttribute('color', new T.Float32BufferAttribute(col, 4));
      bg.setIndex(idx);
      const bm2 = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
      const beam = new T.Mesh(bg, bm2); beam.renderOrder = 6; beam.userData.keep = true; beam.frustumCulled = false;
      root.add(beam); world.dyn.beam = beam;

      // Staub
      const N = 160;
      const pg = new T.BufferGeometry();
      const pp = new Float32Array(N * 3), seed = new Float32Array(N * 4);
      const sp = (i) => {
        const u = Math.random(), v = Math.random(), t = Math.random();
        const y = yA + v * (yB - yA), z = zA + u * (zB - zA);
        const tMax = y / L.y;
        const s = t * tMax * 0.95 + 0.1;
        pp[i * 3] = ax - L.x * s; pp[i * 3 + 1] = y - L.y * s; pp[i * 3 + 2] = z - L.z * s;
        seed[i * 4] = Math.random() * 6.28; seed[i * 4 + 1] = Math.random() * 6.28; seed[i * 4 + 2] = 0.01 + Math.random() * 0.03; seed[i * 4 + 3] = Math.random();
      };
      for (let i = 0; i < N; i++) sp(i);
      pg.setAttribute('position', new T.BufferAttribute(pp, 3));
      const pm = new T.PointsMaterial({ size: 0.014, map: softDot(), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, color: 0xfff0d0, sizeAttenuation: true, toneMapped: false });
      const pts = new T.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 7;
      root.add(pts);
      world.updaters.push((dt, t) => {
        for (let i = 0; i < N; i++) {
          const a = seed[i * 4], b = seed[i * 4 + 1], s = seed[i * 4 + 2];
          pp[i * 3] += Math.sin(t * 0.3 + a) * s * dt;
          pp[i * 3 + 1] += (Math.sin(t * 0.25 + b) * 0.5 - 0.15) * s * dt;
          pp[i * 3 + 2] += Math.cos(t * 0.27 + a) * s * dt;
          // außerhalb des Strahls (grob): respawnen
          const y = pp[i * 3 + 1];
          if (y < 0.1 || pp[i * 3] < 0.2) sp(i);
        }
        pg.attributes.position.needsUpdate = true;
      });
      // Sonnenfleck auf dem Boden
      const tc = 1.5 / L.y;
      world.sunPatch = { x: 3.0 - L.x * tc, z: 0 - L.z * tc };
    }

    world.update = function (dt, t) {
      for (let i = 0; i < world.updaters.length; i++) world.updaters[i](dt, t);
      stepBall(dt);
      stepMug(dt);
    };
    return world;
  };
})();
