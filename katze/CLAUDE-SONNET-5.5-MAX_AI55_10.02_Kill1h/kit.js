/* ------------------------------------------------------------------
 * kit.js – Bau-Helfer für die Küche: Geometrien, Materialien, Merge
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = K.util;
  const T = THREE;
  const kit = (K.kit = {});

  /* Box mit UVs in Metern (s = Meter pro Texturwiederholung) */
  kit.boxGeo = function (w, h, d, s) {
    s = s || 1;
    const g = new T.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      for (let v = 0; v < 4; v++) {
        const i = f * 4 + v;
        uv.setXY(i, (uv.getX(i) * dims[f][0]) / s, (uv.getY(i) * dims[f][1]) / s);
      }
    }
    return g;
  };

  kit.add = function (parent, geo, mat, x, y, z, o) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (o) {
      if (o.rx) m.rotation.x = o.rx;
      if (o.ry) m.rotation.y = o.ry;
      if (o.rz) m.rotation.z = o.rz;
      if (o.sx !== undefined) m.scale.set(o.sx, o.sy !== undefined ? o.sy : o.sx, o.sz !== undefined ? o.sz : o.sx);
      if (o.keep) m.userData.keep = true;
    }
    m.castShadow = !(o && o.noCast);
    m.receiveShadow = !(o && o.noRecv);
    parent.add(m);
    return m;
  };

  /* Box über Grenzen */
  kit.Bx = function (p, mat, x0, x1, y0, y1, z0, z1, o) {
    return kit.add(p, kit.boxGeo(x1 - x0, y1 - y0, z1 - z0, (o && o.s) || 1), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, o);
  };
  kit.Cy = function (p, mat, rt, rb, h, x, y, z, seg, o) {
    return kit.add(p, new T.CylinderGeometry(rt, rb, h, seg || 24, 1), mat, x, y, z, o);
  };
  kit.Sp = function (p, mat, r, x, y, z, o) {
    return kit.add(p, new T.SphereGeometry(r, (o && o.ws) || 24, (o && o.hs) || 16), mat, x, y, z, o);
  };
  kit.Lathe = function (p, mat, pts, x, y, z, seg, o) {
    return kit.add(p, new T.LatheGeometry(pts.map((q) => new T.Vector2(q[0], q[1])), seg || 32), mat, x, y, z, o);
  };

  /* abgerundete Box (Superellipsoid) für Kissen, Brot usw. */
  kit.roundBox = function (w, h, d, n, seg) {
    n = n || 4; seg = seg || 10;
    const g = new T.BoxGeometry(w, h, d, seg, Math.max(3, seg >> 1), seg);
    const P = g.attributes.position;
    const v = new T.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      const px = v.x / (w / 2), py = v.y / (h / 2), pz = v.z / (d / 2);
      const len = Math.pow(Math.pow(Math.abs(px), n) + Math.pow(Math.abs(py), n) + Math.pow(Math.abs(pz), n), 1 / n) || 1;
      P.setXYZ(i, (px / len) * (w / 2), (py / len) * (h / 2), (pz / len) * (d / 2));
    }
    g.computeVertexNormals();
    return g;
  };

  /* Blatt-Geometrie (Länge 1, Breite ~0.5), liegt in XY-Ebene, +Z-Normale */
  let _leaf = null;
  kit.leafGeo = function () {
    if (_leaf) return _leaf;
    const s = new T.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.34, 0.16, 0.38, 0.62, 0, 1.0);
    s.bezierCurveTo(-0.38, 0.62, -0.34, 0.16, 0, 0);
    _leaf = new T.ShapeGeometry(s, 5);
    return _leaf;
  };

  /* Laubwerk: zufällige Blattgruppe um (0,0,0) */
  kit.foliage = function (parent, mat, opts) {
    const rnd = U.mulberry32(opts.seed || 1);
    const g = new T.Group();
    g.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
    for (let i = 0; i < opts.count; i++) {
      const a = rnd() * 6.283, tilt = opts.tilt0 + rnd() * (opts.tilt1 - opts.tilt0);
      const hgt = rnd() * (opts.height || 0.3);
      const rad = (opts.spread || 0.1) * (0.3 + 0.7 * rnd()) * (0.4 + hgt / (opts.height || 0.3));
      const leaf = new T.Mesh(kit.leafGeo(), mat);
      const sc = opts.size * (0.7 + rnd() * 0.6);
      leaf.scale.set(sc, sc, sc);
      leaf.position.set(Math.cos(a) * rad, hgt, Math.sin(a) * rad);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = -tilt; // Blatt kippt nach außen
      leaf.rotation.z = (rnd() - 0.5) * 0.6;
      leaf.castShadow = true; leaf.receiveShadow = true;
      g.add(leaf);
    }
    parent.add(g);
    return g;
  };

  /* ---------------- Materialien ---------------- */
  kit.materials = function (tex) {
    const S = (o) => new T.MeshStandardMaterial(o);
    const M = {};
    M.floor = S({ map: tex.floor, bumpMap: tex.floorBump, bumpScale: 0.12, roughness: 0.5, metalness: 0, envMapIntensity: 0.5 });
    M.wall = S({ color: 0xece4d6, roughness: 0.95, bumpMap: tex.plaster, bumpScale: 0.02, envMapIntensity: 0.5 });
    M.ceiling = S({ color: 0xfbf8f2, roughness: 1, envMapIntensity: 0.4 });
    M.white = S({ color: 0xf6f3ec, roughness: 0.55, envMapIntensity: 0.6 });
    M.trim = S({ color: 0xf8f5ee, roughness: 0.45, envMapIntensity: 0.6 });
    M.cabBase = S({ color: 0x6e8f7b, roughness: 0.55, envMapIntensity: 0.6 });
    M.cabUpper = S({ color: 0xede6d8, roughness: 0.55, envMapIntensity: 0.6 });
    M.plinth = S({ color: 0x23282a, roughness: 0.8 });
    M.brass = S({ color: 0xcaa24e, metalness: 1, roughness: 0.28, envMapIntensity: 1.0 });
    M.steel = S({ map: tex.steel, color: 0xffffff, metalness: 1, roughness: 0.38, envMapIntensity: 1.0 });
    M.chrome = S({ color: 0xeceef2, metalness: 1, roughness: 0.1, envMapIntensity: 1.1 });
    M.black = S({ color: 0x141517, roughness: 0.45 });
    M.blackGlass = S({ color: 0x08090b, roughness: 0.1, metalness: 0.3, envMapIntensity: 1.2 });
    M.hob = S({ map: tex.hob, roughness: 0.12, metalness: 0.3, envMapIntensity: 1.1 });
    M.counter = S({ map: tex.quartz, roughness: 0.28, envMapIntensity: 0.8 });
    M.tile = S({ map: tex.tile, bumpMap: tex.tileBump, bumpScale: 1.4, roughness: 0.2, envMapIntensity: 0.9 });
    M.oak = S({ map: tex.oak, roughness: 0.55, envMapIntensity: 0.5 });
    M.oakV = S({ map: tex.oakV, roughness: 0.55, envMapIntensity: 0.5 });
    M.walnut = S({ map: tex.walnut, roughness: 0.5, envMapIntensity: 0.55 });
    M.rug = S({ map: tex.rug, bumpMap: tex.rugBump, bumpScale: 0.6, roughness: 1, envMapIntensity: 0.3 });
    M.linen = S({ map: tex.linen, color: 0xf1e8d8, roughness: 0.95, side: T.DoubleSide, envMapIntensity: 0.4 });
    M.pillowTeal = S({ map: tex.linen, color: 0x2f6f74, roughness: 0.95, envMapIntensity: 0.4 });
    M.pillowTerra = S({ map: tex.linen, color: 0xc4663f, roughness: 0.95, envMapIntensity: 0.4 });
    M.pillowMustard = S({ map: tex.linen, color: 0xd6a02e, roughness: 0.95, envMapIntensity: 0.4 });
    M.cushion = S({ map: tex.linen, color: 0xb9c2bd, roughness: 0.95, envMapIntensity: 0.4 });
    M.cardboard = S({ map: tex.cardboard, roughness: 0.9, envMapIntensity: 0.3 });
    M.wicker = S({ map: tex.wicker, roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.3 });
    M.sisal = S({ map: tex.sisal, roughness: 1, envMapIntensity: 0.2 });
    M.terracotta = S({ color: 0xb9663f, roughness: 0.8, envMapIntensity: 0.4 });
    M.soil = S({ color: 0x3a2a1f, roughness: 1 });
    M.leaf = S({ color: 0x3f8248, roughness: 0.55, side: T.DoubleSide, envMapIntensity: 0.6 });
    M.leafDark = S({ color: 0x2b5f35, roughness: 0.5, side: T.DoubleSide, envMapIntensity: 0.6 });
    M.leafLight = S({ color: 0x7db35a, roughness: 0.6, side: T.DoubleSide, envMapIntensity: 0.5 });
    M.stem = S({ color: 0x4e7a3a, roughness: 0.7 });
    M.trunk = S({ color: 0x6b4d36, roughness: 0.85 });
    M.ceramic = S({ color: 0xf5f2eb, roughness: 0.2, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.ceramicTeal = S({ color: 0x2f7f86, roughness: 0.18, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.ceramicRed = S({ color: 0xc23b2c, roughness: 0.2, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.ceramicCream = S({ color: 0xe9dcc2, roughness: 0.25, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0, envMapIntensity: 1.4, side: T.DoubleSide, depthWrite: false });
    M.jarGlass = new T.MeshPhysicalMaterial({ color: 0xeaf4f4, transparent: true, opacity: 0.22, roughness: 0.05, envMapIntensity: 1.3, side: T.DoubleSide, depthWrite: false });
    M.water = new T.MeshPhysicalMaterial({ color: 0x9fd4e6, transparent: true, opacity: 0.28, roughness: 0.02, envMapIntensity: 1.2, side: T.DoubleSide, depthWrite: false });
    M.gravel = S({ color: 0xcfc3a8, roughness: 1 });
    M.fishOrange = S({ color: 0xff7a1a, roughness: 0.4, emissive: 0x401800, side: T.DoubleSide });
    M.yarn = S({ color: 0xd6475f, roughness: 0.95 });
    M.apple = S({ color: 0xc0302a, roughness: 0.4 });
    M.orange = S({ color: 0xf08a1f, roughness: 0.55 });
    M.lemon = S({ color: 0xf1d63a, roughness: 0.5 });
    M.bread = S({ color: 0xc99a58, roughness: 0.8 });
    M.cork = S({ color: 0xb98e5a, roughness: 0.9 });
    M.plastic = S({ color: 0x2c2f33, roughness: 0.5 });
    M.mat = S({ color: 0xaeb4b8, roughness: 0.9 });
    M.books = S({ map: tex.books, roughness: 0.8 });
    M.pasta = S({ color: 0xe5c27a, roughness: 0.9 });
    M.rice = S({ color: 0xf2eee0, roughness: 0.9 });
    M.lentil = S({ color: 0xb4572e, roughness: 0.9 });
    M.hall = S({ color: 0xcfc8ba, roughness: 0.9, envMapIntensity: 0.08 });
    M.hallFloor = S({ color: 0x3b332d, roughness: 0.6, envMapIntensity: 0.08 });
    M.lampShade = S({ color: 0x1f3a33, roughness: 0.45, metalness: 0.3, side: T.DoubleSide, envMapIntensity: 0.8 });
    M.bulb = new T.MeshBasicMaterial({ color: 0xfff1cf });
    M.led = new T.MeshBasicMaterial({ color: 0xfff0cc });
    M.noteDecal = S({ map: tex.fridgeNotes, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    M.board = S({ map: tex.blackboard, roughness: 0.9 });
    M.clock = S({ map: tex.clock, roughness: 0.4 });
    M.printBoho = S({ map: tex.printBoho, roughness: 0.7 });
    M.printLeaves = S({ map: tex.printLeaves, roughness: 0.7 });
    M.printCat = S({ map: tex.printCat, roughness: 0.7 });
    M.garden = new T.MeshBasicMaterial({ map: tex.garden, toneMapped: false });
    return M;
  };

  /* ---------------- statische Meshes zusammenführen ---------------- */
  kit.mergeStatic = function (root) {
    root.updateMatrixWorld(true);
    const groups = new Map();
    const list = [];
    root.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.userData.keep) return;
      if (Array.isArray(o.material) || !o.geometry.attributes.position || o.geometry.attributes.color) return;
      let p = o.parent, skip = false;
      while (p) { if (p.userData && p.userData.keep) { skip = true; break; } p = p.parent; }
      if (!skip) list.push(o);
    });
    list.forEach((m) => {
      const key = m.material.uuid + '|' + (m.castShadow ? 1 : 0) + (m.receiveShadow ? 1 : 0) + '|' + m.renderOrder;
      if (!groups.has(key)) groups.set(key, { mat: m.material, cast: m.castShadow, recv: m.receiveShadow, ro: m.renderOrder, list: [] });
      groups.get(key).list.push(m);
    });
    const out = new T.Group();
    out.name = 'static';
    const v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3();
    groups.forEach((g) => {
      let vc = 0, ic = 0;
      g.list.forEach((m) => {
        const geo = m.geometry;
        vc += geo.attributes.position.count;
        ic += geo.index ? geo.index.count : geo.attributes.position.count;
      });
      const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
      const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
      let vo = 0, io = 0;
      g.list.forEach((m) => {
        const geo = m.geometry, P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv;
        nm.getNormalMatrix(m.matrixWorld);
        const flip = m.matrixWorld.determinant() < 0;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
          if (N) {
            n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
            nor[(vo + i) * 3] = n.x; nor[(vo + i) * 3 + 1] = n.y; nor[(vo + i) * 3 + 2] = n.z;
          }
          if (UV) { uv[(vo + i) * 2] = UV.getX(i); uv[(vo + i) * 2 + 1] = UV.getY(i); }
        }
        const cnt = geo.index ? geo.index.count : P.count;
        for (let i = 0; i < cnt; i += 3) {
          const a = geo.index ? geo.index.getX(i) : i, b = geo.index ? geo.index.getX(i + 1) : i + 1, c = geo.index ? geo.index.getX(i + 2) : i + 2;
          idx[io + i] = a + vo; idx[io + i + 1] = (flip ? c : b) + vo; idx[io + i + 2] = (flip ? b : c) + vo;
        }
        io += cnt; vo += P.count;
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      geo.setIndex(new T.BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo, g.mat);
      mesh.castShadow = g.cast; mesh.receiveShadow = g.recv; mesh.renderOrder = g.ro;
      out.add(mesh);
    });
    list.forEach((m) => { if (m.parent) m.parent.remove(m); m.geometry.dispose(); });
    root.add(out);
    return out;
  };
})();
