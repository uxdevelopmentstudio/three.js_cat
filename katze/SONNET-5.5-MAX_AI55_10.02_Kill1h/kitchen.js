/* ------------------------------------------------------------------
 * kitchen.js – Raum, Fenster, Küchenzeile, Möbel, Licht
 * Koordinaten: x = Ost(+)/West(-), z = Süd(+)/Nord(-), y = oben. Meter.
 * Raum innen: x -3..3, z -2.6..2.6, Höhe 2.7
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = K.util;
  const T = THREE;
  const kit = K.kit;
  const { Bx, Cy, Sp, Lathe, add, boxGeo } = kit;

  function wallBoxes(parent, mat, axis, f0, f1, u0, u1, H, openings) {
    const brk = new Set([u0, u1]);
    openings.forEach((o) => { brk.add(o.a); brk.add(o.b); });
    const us = Array.from(brk).sort((a, b) => a - b);
    for (let i = 0; i < us.length - 1; i++) {
      const ua = us[i], ub = us[i + 1];
      if (ub - ua < 1e-4) continue;
      const cover = openings.filter((o) => o.a <= ua + 1e-6 && o.b >= ub - 1e-6);
      let ints = [[0, H]];
      cover.forEach((o) => {
        const nx = [];
        ints.forEach(([v0, v1]) => {
          if (o.y1 <= v0 || o.y0 >= v1) nx.push([v0, v1]);
          else { if (o.y0 > v0) nx.push([v0, o.y0]); if (o.y1 < v1) nx.push([o.y1, v1]); }
        });
        ints = nx;
      });
      ints.forEach(([v0, v1]) => {
        if (axis === 'z') Bx(parent, mat, ua, ub, v0, v1, f0, f1);
        else Bx(parent, mat, f0, f1, v0, v1, ua, ub);
      });
    }
  }

  function shakerGeo(w, h, depth, fw) {
    const s = new T.Shape();
    s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.lineTo(-w / 2, -h / 2);
    const hole = new T.Path();
    hole.moveTo(-w / 2 + fw, -h / 2 + fw); hole.lineTo(-w / 2 + fw, h / 2 - fw); hole.lineTo(w / 2 - fw, h / 2 - fw); hole.lineTo(w / 2 - fw, -h / 2 + fw); hole.lineTo(-w / 2 + fw, -h / 2 + fw);
    s.holes.push(hole);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    return g;
  }

  K.buildKitchen = function (renderer, tex) {
    const M = kit.materials(tex);
    const root = new T.Group();
    root.name = 'kitchen';
    const world = {
      root, M, tex,
      bounds: { x0: -3.0, x1: 3.0, z0: -2.6, z1: 2.6 },
      colliders: [], spots: {}, perches: {}, dyn: {}, updaters: [], lights: {},
    };
    const col = (x0, x1, z0, z1, tag) => world.colliders.push({ type: 'box', x0, x1, z0, z1, tag });
    const ccol = (x, z, r, tag) => world.colliders.push({ type: 'circle', x, z, r, tag });
    world.col = col; world.ccol = ccol;

    function handle(p, x, y, z, len, vertical, facing) {
      const off = 0.03 * facing;
      if (vertical) {
        Cy(p, M.brass, 0.006, 0.006, len, x, y, z + off, 10);
        Cy(p, M.brass, 0.004, 0.004, 0.03, x, y + len / 2 - 0.012, z + off / 2, 8, { rx: Math.PI / 2 });
        Cy(p, M.brass, 0.004, 0.004, 0.03, x, y - len / 2 + 0.012, z + off / 2, 8, { rx: Math.PI / 2 });
      } else {
        Cy(p, M.brass, 0.006, 0.006, len, x, y, z + off, 10, { rz: Math.PI / 2 });
        Cy(p, M.brass, 0.004, 0.004, 0.03, x + len / 2 - 0.012, y, z + off / 2, 8, { rx: Math.PI / 2 });
        Cy(p, M.brass, 0.004, 0.004, 0.03, x - len / 2 + 0.012, y, z + off / 2, 8, { rx: Math.PI / 2 });
      }
    }
    function shaker(p, mat, cx, cy, cz, w, h, facing) {
      const fw = Math.min(0.065, w * 0.25, h * 0.25);
      const m1 = add(p, shakerGeo(w, h, 0.02, fw), mat, cx, cy, cz);
      if (facing < 0) m1.rotation.y = Math.PI;
      add(p, boxGeo(w - 2 * fw + 0.012, h - 2 * fw + 0.012, 0.008, 1), mat, cx, cy, cz - 0.006 * facing);
    }
    world.handle = handle; world.shaker = shaker;

    /* ================= Raumhülle ================= */
    {
      const g = new T.PlaneGeometry(6.4, 5.4);
      g.rotateX(-Math.PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 6.4) / 1.95, (uv.getY(i) * 5.4) / 1.95);
      const f = new T.Mesh(g, M.floor); f.position.set(0, 0, -0.1); f.receiveShadow = true; root.add(f);
      Bx(root, M.ceiling, -3.15, 3.15, 2.7, 2.85, -2.75, 2.75);
    }
    const H = 2.7;
    wallBoxes(root, M.wall, 'z', -2.75, -2.6, -3.15, 3.15, H, [{ a: -1.55, b: -0.55, y0: 1.2, y1: 2.1 }]);
    wallBoxes(root, M.wall, 'z', 2.6, 2.75, -3.15, 3.15, H, [{ a: -1.0, b: -0.05, y0: 0, y1: 2.1 }]);
    wallBoxes(root, M.wall, 'x', -3.15, -3.0, -2.75, 2.75, H, []);
    wallBoxes(root, M.wall, 'x', 3.0, 3.15, -2.75, 2.75, H, [{ a: -1.0, b: 1.0, y0: 0.8, y1: 2.2 }]);

    // Sockelleisten
    Bx(root, M.trim, -3.0, -2.985, 0, 0.09, -2.6, 2.6);
    Bx(root, M.trim, 2.985, 3.0, 0, 0.09, -2.6, 2.6);
    Bx(root, M.trim, -3.0, -1.0, 0, 0.09, 2.585, 2.6);
    Bx(root, M.trim, -0.05, 3.0, 0, 0.09, 2.585, 2.6);
    Bx(root, M.trim, 1.55, 3.0, 0, 0.09, -2.6, -2.585);
    // Deckenleiste
    Bx(root, M.trim, -3.0, 3.0, 2.64, 2.7, -2.6, -2.56);
    Bx(root, M.trim, -3.0, 3.0, 2.64, 2.7, 2.56, 2.6);
    Bx(root, M.trim, -3.0, -2.96, 2.64, 2.7, -2.6, 2.6);
    Bx(root, M.trim, 2.96, 3.0, 2.64, 2.7, -2.6, 2.6);

    /* ----- Hintergrund-Ebenen vor den Fenstern ----- */
    function backdrop(x, y, z, w, h, ry, u0, u1) {
      const g = new T.PlaneGeometry(w, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
      const m = new T.Mesh(g, M.garden);
      m.position.set(x, y, z); m.rotation.y = ry;
      root.add(m);
    }
    backdrop(11, 3.2, 0, 26, 13, -Math.PI / 2, 0.0, 1.0);
    backdrop(-0.6, 3.0, -10, 16, 8, 0, 0.25, 0.65);
    world.garden = true;

    /* ----- Ostfenster ----- */
    {
      const zA = -1.0, zB = 1.0, yA = 0.8, yB = 2.2, ft = 0.05, fx0 = 3.03, fx1 = 3.12;
      Bx(root, M.trim, fx0, fx1, yA, yA + ft, zA, zB);
      Bx(root, M.trim, fx0, fx1, yB - ft, yB, zA, zB);
      Bx(root, M.trim, fx0, fx1, yA, yB, zA, zA + ft);
      Bx(root, M.trim, fx0, fx1, yA, yB, zB - ft, zB);
      Bx(root, M.trim, fx0 + 0.015, fx1 - 0.015, yA, yB, -0.022, 0.022);
      Bx(root, M.trim, fx0 + 0.015, fx1 - 0.015, 1.74, 1.778, zA, zB);
      Bx(root, M.trim, 2.88, 3.04, yA - 0.035, yA, zA - 0.07, zB + 0.07);
      const gg = new T.PlaneGeometry(zB - zA, yB - yA);
      const gl = new T.Mesh(gg, M.glass); gl.position.set(3.075, (yA + yB) / 2, 0); gl.rotation.y = -Math.PI / 2; gl.renderOrder = 5;
      root.add(gl);
    }
    /* ----- Nordfenster (über der Spüle) ----- */
    {
      const xA = -1.55, xB = -0.55, yA = 1.2, yB = 2.1, ft = 0.05, fz0 = -2.72, fz1 = -2.63;
      Bx(root, M.trim, xA, xB, yA, yA + ft, fz0, fz1);
      Bx(root, M.trim, xA, xB, yB - ft, yB, fz0, fz1);
      Bx(root, M.trim, xA, xA + ft, yA, yB, fz0, fz1);
      Bx(root, M.trim, xB - ft, xB, yA, yB, fz0, fz1);
      Bx(root, M.trim, -1.062, -1.038, yA, yB, fz0 + 0.015, fz1 - 0.015);
      Bx(root, M.trim, xA, xB, 1.62, 1.65, fz0 + 0.015, fz1 - 0.015);
      Bx(root, M.trim, xA - 0.06, xB + 0.06, yA - 0.03, yA, -2.66, -2.49);
      const gl = new T.Mesh(new T.PlaneGeometry(xB - xA, yB - yA), M.glass); gl.position.set(-1.05, (yA + yB) / 2, -2.675); gl.renderOrder = 5;
      root.add(gl);
    }

    /* ----- Türöffnung Süd + Flur ----- */
    {
      Bx(root, M.trim, -1.07, -1.0, 0, 2.17, 2.54, 2.6);
      Bx(root, M.trim, -0.05, 0.02, 0, 2.17, 2.54, 2.6);
      Bx(root, M.trim, -1.07, 0.02, 2.1, 2.17, 2.54, 2.6);
      const hallWall = new T.MeshStandardMaterial({ color: 0x8c867a, roughness: 0.9, envMapIntensity: 0.05 });
      Bx(root, M.hallFloor, -1.6, 0.55, -0.05, 0, 2.6, 4.4);
      Bx(root, hallWall, -1.65, -1.6, 0, 2.55, 2.6, 4.45);
      Bx(root, hallWall, 0.55, 0.6, 0, 2.55, 2.6, 4.45);
      Bx(root, hallWall, -1.65, 0.6, 0, 2.55, 4.4, 4.45);
      Bx(root, hallWall, -1.65, 0.6, 2.5, 2.55, 2.6, 4.45);
      // Konsole + Spiegel + Garderobe
      Bx(root, M.walnut, -0.95, -0.15, 0.74, 0.78, 4.08, 4.4);
      [[-0.92, 4.12], [-0.18, 4.12], [-0.92, 4.37], [-0.18, 4.37]].forEach((p) => Cy(root, M.walnut, 0.014, 0.01, 0.74, p[0], 0.37, p[1], 8));
      const mir = Cy(root, M.chrome, 0.26, 0.26, 0.015, -0.55, 1.5, 4.38, 40, { rx: Math.PI / 2 });
      Cy(root, new T.MeshStandardMaterial({ color: 0xcfe0e6, metalness: 1, roughness: 0.04, envMapIntensity: 0.4 }), 0.24, 0.24, 0.018, -0.55, 1.5, 4.37, 40, { rx: Math.PI / 2 });
      Cy(root, M.walnut, 0.012, 0.012, 1.8, 0.5, 1.0, 3.5, 8);
      Bx(root, M.cardboard, 0.3, 0.5, 0.9, 1.5, 3.35, 3.5);
      world.col(-1.0, -0.05, 2.45, 2.6, 'doorway');
      world.lights.hall = new T.PointLight(0xffd7a0, 0.9, 5.5, 1.2);
      world.lights.hall.position.set(-0.5, 2.0, 3.6);
      root.add(world.lights.hall);
    }

    /* ================= Küchenzeile Nord ================= */
    {
      const zF = -2.0;
      // Sockel
      Bx(root, M.plinth, -2.25, 1.55, 0, 0.1, -2.6, -2.05);
      // Korpus (Spüle ausgespart)
      Bx(root, M.cabBase, -2.25, -1.65, 0.1, 0.88, -2.6, zF);
      Bx(root, M.cabBase, -1.65, -1.42, 0.1, 0.88, -2.6, zF);
      Bx(root, M.cabBase, -0.68, -0.45, 0.1, 0.88, -2.6, zF);
      Bx(root, M.cabBase, -1.42, -0.68, 0.1, 0.68, -2.6, zF);
      Bx(root, M.cabBase, -1.42, -0.68, 0.68, 0.88, -2.6, -2.46);
      Bx(root, M.cabBase, -1.42, -0.68, 0.68, 0.88, -2.06, zF);
      Bx(root, M.cabBase, -0.45, 1.55, 0.1, 0.88, -2.6, zF);
      // Arbeitsplatte
      Bx(root, M.counter, -2.25, -1.42, 0.88, 0.92, -2.6, -1.96, { s: 0.8 });
      Bx(root, M.counter, -0.68, 1.55, 0.88, 0.92, -2.6, -1.96, { s: 0.8 });
      Bx(root, M.counter, -1.42, -0.68, 0.88, 0.92, -2.6, -2.46, { s: 0.8 });
      Bx(root, M.counter, -1.42, -0.68, 0.88, 0.92, -2.06, -1.96, { s: 0.8 });
      // Spülbecken
      Bx(root, M.steel, -1.42, -0.68, 0.7, 0.72, -2.46, -2.06);
      Bx(root, M.steel, -1.42, -1.405, 0.7, 0.915, -2.46, -2.06);
      Bx(root, M.steel, -0.695, -0.68, 0.7, 0.915, -2.46, -2.06);
      Bx(root, M.steel, -1.42, -0.68, 0.7, 0.915, -2.46, -2.445);
      Bx(root, M.steel, -1.42, -0.68, 0.7, 0.915, -2.075, -2.06);
      Cy(root, M.black, 0.03, 0.03, 0.004, -1.05, 0.724, -2.26, 20);
      // Armatur
      Cy(root, M.chrome, 0.028, 0.032, 0.03, -1.05, 0.935, -2.53, 20);
      Cy(root, M.chrome, 0.012, 0.012, 0.26, -1.05, 1.07, -2.53, 14);
      const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0, 0.08, 0), new T.Vector3(0, 0.15, 0.04), new T.Vector3(0, 0.16, 0.12), new T.Vector3(0, 0.14, 0.2), new T.Vector3(0, 0.08, 0.24)]);
      add(root, new T.TubeGeometry(curve, 24, 0.0105, 10, false), M.chrome, -1.05, 1.2, -2.53);
      Bx(root, M.chrome, -1.0, -0.95, 0.96, 0.975, -2.56, -2.5);
      // Fronten: Schubladen
      const dr = [[0.12, 0.40], [0.405, 0.64], [0.645, 0.86]];
      dr.forEach((d) => {
        shaker(root, M.cabBase, -1.95, (d[0] + d[1]) / 2, zF + 0.01, 0.594, d[1] - d[0], 1);
        handle(root, -1.95, (d[0] + d[1]) / 2 + (d[1] - d[0]) / 2 - 0.06, zF + 0.02, 0.14, false, 1);
      });
      // Spüle: 2 Türen
      [[-1.65, -1.05], [-1.05, -0.45]].forEach((d, i) => {
        shaker(root, M.cabBase, (d[0] + d[1]) / 2, 0.49, zF + 0.01, 0.594, 0.74, 1);
        handle(root, i === 0 ? -1.08 : -1.02, 0.76, zF + 0.02, 0.13, true, 1);
      });
      // Geschirrspüler
      Bx(root, M.steel, -0.447, 0.147, 0.12, 0.86, zF, zF + 0.02);
      Bx(root, M.black, -0.42, 0.12, 0.8, 0.84, zF + 0.02, zF + 0.023);
      Bx(root, M.chrome, -0.2, 0.0, 0.74, 0.756, zF + 0.03, zF + 0.05);
      Cy(root, M.chrome, 0.006, 0.006, 0.4, -0.15, 0.748, zF + 0.044, 10, { rz: Math.PI / 2 });
      // Backofen
      Bx(root, M.steel, 0.153, 0.747, 0.12, 0.86, zF, zF + 0.02);
      Bx(root, M.blackGlass, 0.22, 0.68, 0.2, 0.64, zF + 0.02, zF + 0.024);
      Cy(root, M.chrome, 0.009, 0.009, 0.5, 0.45, 0.7, zF + 0.05, 12, { rz: Math.PI / 2 });
      [0.24, 0.34, 0.45, 0.56, 0.66].forEach((x) => Cy(root, M.black, 0.017, 0.017, 0.02, x, 0.78, zF + 0.03, 18, { rx: Math.PI / 2 }));
      // Türen rechts
      [[0.75, 1.15], [1.15, 1.55]].forEach((d, i) => {
        shaker(root, M.cabBase, (d[0] + d[1]) / 2, 0.49, zF + 0.01, 0.394, 0.74, 1);
        handle(root, i === 0 ? 1.1 : 1.2, 0.76, zF + 0.02, 0.13, true, 1);
      });
      // Kochfeld
      Bx(root, M.blackGlass, 0.16, 0.74, 0.92, 0.932, -2.52, -2.0);
      const hp = new T.Mesh(new T.PlaneGeometry(0.58, 0.52), M.hob);
      hp.rotation.x = -Math.PI / 2; hp.position.set(0.45, 0.9325, -2.26); hp.receiveShadow = true; root.add(hp);
      // Rückwand-Fliesen
      function tilePlane(x0, x1, y0, y1, z) {
        const g = new T.PlaneGeometry(x1 - x0, y1 - y0);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / 0.6 + x0 / 0.6, (uv.getY(i) * (y1 - y0)) / 0.6 + y0 / 0.6);
        const m = new T.Mesh(g, M.tile); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true; root.add(m);
      }
      tilePlane(-2.25, 1.55, 0.92, 1.2, -2.598);
      tilePlane(-2.25, -1.55, 1.2, 1.55, -2.598);
      tilePlane(-0.55, 1.55, 1.2, 1.55, -2.598);
      // Hängeschränke
      [[-2.25, -1.6], [-0.5, 0.15]].forEach((d) => {
        Bx(root, M.cabUpper, d[0], d[1], 1.55, 2.25, -2.6, -2.27);
        shaker(root, M.cabUpper, (d[0] + d[1]) / 2, 1.9, -2.26, d[1] - d[0] - 0.006, 0.694, 1);
        handle(root, d[0] + 0.07, 1.62 + 0.0, -2.25, 0.12, true, 1);
        Bx(root, M.led, d[0] + 0.02, d[1] - 0.02, 1.545, 1.55, -2.5, -2.3, { noCast: true });
      });
      Bx(root, M.cabUpper, 0.75, 1.55, 1.55, 2.25, -2.6, -2.27);
      [[0.75, 1.15], [1.15, 1.55]].forEach((d, i) => {
        shaker(root, M.cabUpper, (d[0] + d[1]) / 2, 1.9, -2.26, 0.394, 0.694, 1);
        handle(root, i === 0 ? 1.1 : 1.2, 1.62, -2.25, 0.12, true, 1);
      });
      Bx(root, M.led, 0.77, 1.53, 1.545, 1.55, -2.5, -2.3, { noCast: true });
      // Dunstabzugshaube
      add(root, new T.CylinderGeometry(0.17, 0.42, 0.22, 4, 1), M.steel, 0.45, 1.61, -2.35, { ry: Math.PI / 4, sz: 0.84 });
      Bx(root, M.steel, 0.32, 0.58, 1.72, 2.7, -2.6, -2.36);
      Bx(root, M.led, 0.2, 0.7, 1.49, 1.5, -2.52, -2.2, { noCast: true });
      // Kühlschrank
      Bx(root, M.steel, -2.97, -2.27, 0, 1.82, -2.57, -1.89);
      Bx(root, M.black, -2.97, -2.27, 0.615, 0.625, -1.8905, -1.8885);
      Bx(root, M.black, -2.97, -2.27, 0.0, 0.04, -1.8905, -1.8885);
      Bx(root, M.chrome, -2.335, -2.315, 0.82, 1.55, -1.89, -1.86);
      Bx(root, M.chrome, -2.85, -2.4, 0.545, 0.565, -1.89, -1.862);
      const nd = new T.Mesh(new T.PlaneGeometry(0.42, 0.84), M.noteDecal);
      nd.position.set(-2.62, 1.2, -1.887); root.add(nd); nd.userData.keep = false;
      world.colliderFridge = true;
      col(-2.97, -2.27, -2.57, -1.89, 'fridge');
      col(-2.27, 1.56, -2.6, -1.95, 'run');
    }

    /* ================= Hohes Regal NO ================= */
    {
      const x0 = 1.75, x1 = 2.95, z0 = -2.6, z1 = -2.25;
      Bx(root, M.oakV, x0, x0 + 0.03, 0, 2.05, z0, z1);
      Bx(root, M.oakV, x1 - 0.03, x1, 0, 2.05, z0, z1);
      Bx(root, M.oak, x0, x1, 0, 2.05, z0, z0 + 0.015);
      [0.06, 0.5, 0.9, 1.3, 1.68, 2.03].forEach((y) => Bx(root, M.oak, x0, x1, y - 0.013, y + 0.013, z0, z1));
      col(1.73, 2.97, -2.6, -2.24, 'shelf');
      world.shelf = { x0, x1, z0, z1, ys: [0.073, 0.513, 0.913, 1.313, 1.693] };
    }

    /* ================= Essplatz ================= */
    const TC = { x: 0.45, z: -0.35 };
    world.table = { x: TC.x, z: TC.z, r: 0.55, top: 0.78 };
    {
      // Teppich
      const rg = new T.PlaneGeometry(2.3, 1.62);
      rg.rotateX(-Math.PI / 2);
      const rugM = new T.Mesh(rg, M.rug); rugM.position.set(TC.x, 0.006, TC.z - 0.02); rugM.receiveShadow = true; root.add(rugM);
      // Tisch
      Cy(root, M.oak, 0.55, 0.55, 0.035, TC.x, 0.7625, TC.z, 48);
      Cy(root, M.walnut, 0.075, 0.095, 0.7, TC.x, 0.4, TC.z, 24);
      Cy(root, M.walnut, 0.3, 0.32, 0.04, TC.x, 0.02, TC.z, 40);
      Cy(root, M.walnut, 0.5, 0.5, 0.02, TC.x, 0.735, TC.z, 40);
      ccol(TC.x, TC.z, 0.3, 'tablebase');
      // Stühle
      function chair(x, z, yaw, name, pad) {
        const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; root.add(g);
        const seat = add(g, kit.roundBox(0.42, 0.045, 0.42, 6, 6), M.walnut, 0, 0.447, 0);
        add(g, kit.roundBox(0.38, 0.045, 0.38, 4, 8), pad, 0, 0.49, 0);
        [[0.175, 0.175], [-0.175, 0.175], [0.175, -0.175], [-0.175, -0.175]].forEach((p, i) => {
          const leg = Cy(g, M.walnut, 0.014, 0.019, 0.43, p[0] * 1.08, 0.215, p[1] * 1.08, 12);
          leg.rotation.z = -Math.sign(p[0]) * 0.04; leg.rotation.x = Math.sign(p[1]) * 0.04;
        });
        [-0.18, 0.18].forEach((px) => {
          const post = Cy(g, M.walnut, 0.014, 0.016, 0.52, px, 0.74, -0.2, 10);
          post.rotation.x = -0.1;
        });
        [0.64, 0.76, 0.88].forEach((y, i) => { const r = Bx(g, M.walnut, -0.2, 0.2, y - 0.03, y + 0.03, -0.235 - i * 0.012, -0.215 - i * 0.012); });
        Bx(g, M.walnut, -0.19, 0.19, 0.3, 0.325, -0.17, 0.17);
        world.perches[name] = { type: 'seat', x, z, y: 0.515, yaw, name, w: 0.2 };
        ccol(x, z, 0.27, name);
      }
      chair(1.24, -0.32, -Math.PI / 2 + 0.16, 'chairE', M.pillowTerra);
      chair(0.38, 0.5, Math.PI - 0.22, 'chairS', M.pillowTeal);
      chair(-0.36, -0.42, Math.PI / 2 + 0.1, 'chairW', M.pillowMustard);
      chair(0.5, -1.17, 0.12, 'chairN', M.pillowTeal);
      world.perches.table = { type: 'table', x: TC.x, z: TC.z, y: 0.78, r: 0.55 };
      // Pendelleuchte
      const lx = TC.x, lz = TC.z;
      Cy(root, M.black, 0.004, 0.004, 0.5, lx, 2.45, lz, 6);
      Cy(root, M.brass, 0.03, 0.03, 0.05, lx, 2.675, lz, 16);
      const shade = Lathe(root, M.lampShade, [[0.03, 0.17], [0.045, 0.165], [0.09, 0.14], [0.145, 0.095], [0.18, 0.03], [0.185, 0.0]], lx, 2.05, lz, 40, { noRecv: true });
      Sp(root, M.bulb, 0.035, lx, 2.08, lz, { noCast: true });
      world.lights.pendant = new T.PointLight(0xffdcae, 0.5, 5.0, 1.1);
      world.lights.pendant.position.set(lx, 1.98, lz);
      root.add(world.lights.pendant);
    }

    /* ================= Fensterbank Ost ================= */
    {
      Bx(root, M.white, 2.52, 3.0, 0.04, 0.42, -1.15, 1.15);
      Bx(root, M.plinth, 2.55, 3.0, 0, 0.04, -1.1, 1.1);
      add(root, kit.roundBox(0.47, 0.075, 2.26, 8, 14), M.cushion, 2.755, 0.455, 0);
      add(root, kit.roundBox(0.34, 0.12, 0.38, 3.2, 10), M.pillowTerra, 2.82, 0.55, -0.7, { ry: 0.25, rz: 0.2 });
      add(root, kit.roundBox(0.34, 0.12, 0.38, 3.2, 10), M.pillowTeal, 2.85, 0.55, -0.42, { ry: -0.3, rz: 0.18 });
      add(root, kit.roundBox(0.3, 0.1, 0.34, 3.2, 10), M.pillowMustard, 2.83, 0.54, 0.85, { ry: 0.2, rz: 0.1 });
      col(2.5, 3.0, -1.15, 1.15, 'bench');
      world.perches.bench = { type: 'bench', x: 2.72, z: 0.0, y: 0.495, z0: -0.9, z1: 0.9 };
      // Vorhangstange + Vorhänge
      Cy(root, M.walnut, 0.014, 0.014, 3.5, 2.92, 2.46, 0, 10, { rx: Math.PI / 2 });
      Sp(root, M.brass, 0.03, 2.92, 2.46, 1.77); Sp(root, M.brass, 0.03, 2.92, 2.46, -1.77);
      function curtain(z0, z1) {
        const w = z1 - z0, N = 44;
        const g = new T.PlaneGeometry(w, 2.38, N, 1);
        const P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {
          const x = P.getX(i), k = (x / w + 0.5);
          P.setZ(i, Math.sin(k * 6.283 * 4.5) * 0.035 + 0.0);
        }
        g.computeVertexNormals();
        const m = new T.Mesh(g, M.linen); m.position.set(2.915, 1.26, (z0 + z1) / 2); m.rotation.y = -Math.PI / 2; m.castShadow = false; m.receiveShadow = true;
        root.add(m);
        for (let i = 0; i < 9; i++) add(root, new T.TorusGeometry(0.021, 0.004, 6, 14), M.brass, 2.92, 2.46, z0 + (i + 0.5) * w / 9);
      }
      curtain(-1.55, -1.04); curtain(1.04, 1.55);
    }

    /* ================= Anrichte Süd ================= */
    {
      const x0 = 0.45, x1 = 2.05, z0 = 2.15, z1 = 2.6;
      Bx(root, M.white, x0, x1, 0.1, 0.82, z0, z1);
      Bx(root, M.oak, x0 - 0.02, x1 + 0.02, 0.82, 0.85, z0 - 0.02, z1);
      [[x0 + 0.04, z0 + 0.04], [x1 - 0.04, z0 + 0.04], [x0 + 0.04, z1 - 0.06], [x1 - 0.04, z1 - 0.06]].forEach((p) => Cy(root, M.walnut, 0.02, 0.014, 0.1, p[0], 0.05, p[1], 10));
      const dw = (x1 - x0) / 3;
      for (let i = 0; i < 3; i++) {
        shaker(root, M.white, x0 + dw * (i + 0.5), 0.46, z0 - 0.01, dw - 0.008, 0.68, -1);
        Sp(root, M.brass, 0.016, x0 + dw * (i + 0.5), 0.62, z0 - 0.04);
      }
      col(0.43, 2.07, 2.13, 2.6, 'sideboard');
      world.perches.sideboard = { type: 'board', x: 1.25, z: 2.38, y: 0.85, x0, x1, z0, z1 };
      // Bilder + Uhr
      function frame(mat, cx, cy, cz, w, h, ry) {
        const g = new T.Group(); g.position.set(cx, cy, cz); g.rotation.y = ry; root.add(g);
        Bx(g, M.walnut, -w / 2 - 0.025, w / 2 + 0.025, -h / 2 - 0.025, h / 2 + 0.025, -0.02, 0.0);
        const p = new T.Mesh(new T.PlaneGeometry(w, h), mat); p.position.z = 0.002; g.add(p);
      }
      frame(M.printBoho, 0.95, 1.68, 2.59, 0.45, 0.6, Math.PI);
      frame(M.printLeaves, 1.5, 1.62, 2.59, 0.36, 0.48, Math.PI);
      frame(M.printCat, -2.4, 1.6, 2.59, 0.4, 0.53, Math.PI);
      // Wanduhr
      const ck = new T.Group(); ck.position.set(2.45, 1.95, 2.59); ck.rotation.y = Math.PI; root.add(ck);
      Cy(ck, M.black, 0.17, 0.17, 0.03, 0, 0, -0.015, 40, { rx: Math.PI / 2 });
      const face = new T.Mesh(new T.CircleGeometry(0.155, 40), M.clock); face.position.z = 0.002; face.userData.keep = true; ck.add(face);
      const hh = new T.Mesh(new T.BoxGeometry(0.012, 0.08, 0.004), M.black); hh.geometry.translate(0, 0.04, 0); hh.position.z = 0.006; hh.userData.keep = true; ck.add(hh);
      const mh = new T.Mesh(new T.BoxGeometry(0.008, 0.12, 0.004), M.black); mh.geometry.translate(0, 0.06, 0); mh.position.z = 0.009; mh.userData.keep = true; ck.add(mh);
      const sh = new T.Mesh(new T.BoxGeometry(0.003, 0.13, 0.002), M.ceramicRed); sh.geometry.translate(0, 0.045, 0); sh.position.z = 0.011; sh.userData.keep = true; ck.add(sh);
      ck.userData.keep = true;
      world.updaters.push(() => {
        const d = new Date();
        const s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
        hh.rotation.z = -h / 12 * 6.2832; mh.rotation.z = -m / 60 * 6.2832; sh.rotation.z = -s / 60 * 6.2832;
      });
    }

    /* ================= Lichtsetup ================= */
    {
      const sunDir = new T.Vector3(0.62, 0.68, 0.30).normalize();
      world.sunDir = sunDir;
      const sun = new T.DirectionalLight(0xfff0d8, 2.6);
      const target = new T.Vector3(0.9, 0, -0.3);
      sun.position.copy(target).addScaledVector(sunDir, 12);
      sun.target.position.copy(target);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const sc = sun.shadow.camera;
      sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 2; sc.far = 24;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025;
      root.add(sun); root.add(sun.target);
      world.lights.sun = sun;
      const hemi = new T.HemisphereLight(0xe0ecff, 0xb09a80, 0.5);
      root.add(hemi); world.lights.hemi = hemi;
      const fill = new T.PointLight(0xfff0dc, 0.45, 10, 1.0);
      fill.position.set(0.0, 2.45, 0.2); root.add(fill); world.lights.fill = fill;
      const nf = new T.PointLight(0xdbe8ff, 0.5, 6, 1.0);
      nf.position.set(-1.05, 1.7, -2.0); root.add(nf); world.lights.north = nf;

      // Umgebungs-Lichtbox für Reflexionen / IBL
      const envScene = new T.Scene();
      const mkEnv = (c, s) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(s), side: T.BackSide });
      const room = new T.Mesh(new T.BoxGeometry(14, 6, 12), mkEnv(0xe8dccb, 0.9));
      envScene.add(room);
      const ceil = new T.Mesh(new T.PlaneGeometry(14, 12), new T.MeshBasicMaterial({ color: new T.Color(0xfff6e6).multiplyScalar(1.6), side: T.DoubleSide }));
      ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.9; envScene.add(ceil);
      const win = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshBasicMaterial({ color: new T.Color(0xcfe6ff).multiplyScalar(7), side: T.DoubleSide }));
      win.position.set(6.8, 0.3, 0); win.rotation.y = -Math.PI / 2; envScene.add(win);
      const win2 = new T.Mesh(new T.PlaneGeometry(3, 2), new T.MeshBasicMaterial({ color: new T.Color(0xd8ecff).multiplyScalar(4), side: T.DoubleSide }));
      win2.position.set(-2, 0.6, -5.9); envScene.add(win2);
      const flo = new T.Mesh(new T.PlaneGeometry(14, 12), new T.MeshBasicMaterial({ color: new T.Color(0xa07a50).multiplyScalar(0.55), side: T.DoubleSide }));
      flo.rotation.x = -Math.PI / 2; flo.position.y = -2.9; envScene.add(flo);
      const pm = new T.PMREMGenerator(renderer);
      world.envTexture = pm.fromScene(envScene, 0.04).texture;
      pm.dispose();
    }

    world.kit = { handle, shaker };
    world.TC = TC;
    return world;
  };
})();
