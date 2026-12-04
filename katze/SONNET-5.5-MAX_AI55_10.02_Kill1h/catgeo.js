/* ------------------------------------------------------------------
 * catgeo.js – prozedurale Katzen-Geometrie
 * Körper/Kopf/Ohren als Signed-Distance-Fields -> Surface Nets -> Mesh,
 * dazu Skelett-Daten, Skin-Gewichte, Fell-Attribute.
 * Koordinaten (Katzen-Root): +Z vorwärts, +Y oben, +X = linke Körperseite.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const T = THREE;
  const G = (K.catgeo = {});

  /* ================= SDF-Primitive ================= */
  function sdEllipsoid(px, py, pz, rx, ry, rz) {
    const a = px / rx, b = py / ry, c = pz / rz;
    const k0 = Math.sqrt(a * a + b * b + c * c);
    const a2 = px / (rx * rx), b2 = py / (ry * ry), c2 = pz / (rz * rz);
    const k1 = Math.sqrt(a2 * a2 + b2 * b2 + c2 * c2);
    if (k1 < 1e-9) return -Math.min(rx, ry, rz);
    return (k0 * (k0 - 1)) / k1;
  }
  function ellipsoid(c, r) {
    return { f: (x, y, z) => sdEllipsoid(x - c[0], y - c[1], z - c[2], r[0], r[1], r[2]), bb: [c[0] - r[0], c[1] - r[1], c[2] - r[2], c[0] + r[0], c[1] + r[1], c[2] + r[2]] };
  }
  function roundCone(a, b, r1, r2) {
    const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
    const l2 = bax * bax + bay * bay + baz * baz;
    const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, srr = Math.sign(rr) * rr * rr;
    const f = (x, y, z) => {
      const pax = x - a[0], pay = y - a[1], paz = z - a[2];
      const yy = pax * bax + pay * bay + paz * baz, zz = yy - l2;
      const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
      const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2;
      const k = srr * x2;
      if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
    };
    const m = Math.max(r1, r2);
    return { f, bb: [Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.min(a[2], b[2]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, Math.max(a[2], b[2]) + m] };
  }
  function sphere(c, r) { return ellipsoid(c, [r, r, r]); }

  function unionBB(list, pad) {
    const bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    list.forEach((p) => { for (let i = 0; i < 3; i++) { bb[i] = Math.min(bb[i], p.bb[i] - pad); bb[i + 3] = Math.max(bb[i + 3], p.bb[i + 3] + pad); } });
    return bb;
  }
  /* weiche Vereinigung (k>0) oder harte Vereinigung (k=0) */
  function union(list, k) {
    const n = list.length;
    const F = list.map((p) => p.f), B = list.map((p) => p.bb);
    const f = (x, y, z) => {
      let d = 1e9;
      for (let i = 0; i < n; i++) {
        const b = B[i];
        const dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z, 0, z - b[5]);
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > d + k) continue;
        const v = F[i](x, y, z);
        if (k > 0) { const h = Math.max(k - Math.abs(d - v), 0) / k; d = Math.min(d, v) - h * h * k * 0.25; } else if (v < d) d = v;
      }
      return d;
    };
    return { f, bb: unionBB(list, k) };
  }
  function subtract(a, b, k) { // a minus b (weich)
    const fa = a.f, fb = b.f;
    return { f: (x, y, z) => { const da = fa(x, y, z), db = -fb(x, y, z); const h = Math.max(k - Math.abs(da - db), 0) / k; return Math.max(da, db) + h * h * k * 0.25; }, bb: a.bb };
  }
  G.sdf = { ellipsoid, roundCone, sphere, union, subtract };

  /* ================= Surface Nets (Narrow-Band) ================= */
  function surfaceNets(f, min, max, cell) {
    const nx = Math.ceil((max[0] - min[0]) / cell), ny = Math.ceil((max[1] - min[1]) / cell), nz = Math.ceil((max[2] - min[2]) / cell);
    const sx = nx + 1, sy = ny + 1, sz = nz + 1;
    const D = new Float32Array(sx * sy * sz).fill(NaN);
    const get = (i, j, k) => {
      const id = i + sx * (j + sy * k);
      let v = D[id];
      if (v !== v) { v = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell); D[id] = v; }
      return v;
    };
    const BS = 4;
    const bx = Math.ceil(nx / BS), by = Math.ceil(ny / BS), bz = Math.ceil(nz / BS);
    const cs = new Float32Array((bx + 1) * (by + 1) * (bz + 1));
    for (let K2 = 0; K2 <= bz; K2++) for (let J = 0; J <= by; J++) for (let I = 0; I <= bx; I++) cs[I + (bx + 1) * (J + (by + 1) * K2)] = get(Math.min(I * BS, nx), Math.min(J * BS, ny), Math.min(K2 * BS, nz));
    const thr = BS * cell * 1.6;
    const vid = new Int32Array(nx * ny * nz).fill(-1);
    const pos = [];
    const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const cv = new Float32Array(8);
    for (let K2 = 0; K2 < bz; K2++) {
      for (let J = 0; J < by; J++) {
        for (let I = 0; I < bx; I++) {
          let mn = 1e9;
          for (let c = 0; c < 8; c++) { const v = Math.abs(cs[I + corner[c][0] + (bx + 1) * (J + corner[c][1] + (by + 1) * (K2 + corner[c][2]))]); if (v < mn) mn = v; }
          if (mn > thr) continue;
          const i1 = Math.min((I + 1) * BS, nx), j1 = Math.min((J + 1) * BS, ny), k1 = Math.min((K2 + 1) * BS, nz);
          for (let k = K2 * BS; k < k1; k++) {
            for (let j = J * BS; j < j1; j++) {
              for (let i = I * BS; i < i1; i++) {
                let mask = 0;
                for (let c = 0; c < 8; c++) {
                  const q = corner[c];
                  const v = get(i + q[0], j + q[1], k + q[2]);
                  cv[c] = v; if (v < 0) mask |= 1 << c;
                }
                if (mask === 0 || mask === 255) continue;
                let ax = 0, ay = 0, az = 0, cnt = 0;
                for (let e = 0; e < 12; e++) {
                  const a = edges[e][0], b = edges[e][1];
                  if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
                  const t = cv[a] / (cv[a] - cv[b]);
                  ax += corner[a][0] + (corner[b][0] - corner[a][0]) * t;
                  ay += corner[a][1] + (corner[b][1] - corner[a][1]) * t;
                  az += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
                  cnt++;
                }
                vid[i + nx * (j + ny * k)] = pos.length / 3;
                pos.push(min[0] + (i + ax / cnt) * cell, min[1] + (j + ay / cnt) * cell, min[2] + (k + az / cnt) * cell);
              }
            }
          }
        }
      }
    }
    const idx = [];
    const V = (i, j, k) => vid[i + nx * (j + ny * k)];
    function quad(a, b, c, d, axis, dirPos) {
      const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
      const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
      const wx = pos[d * 3] - pos[a * 3], wy = pos[d * 3 + 1] - pos[a * 3 + 1], wz = pos[d * 3 + 2] - pos[a * 3 + 2];
      const n1 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx][axis];
      const n2 = [vy * wz - vz * wy, vz * wx - vx * wz, vx * wy - vy * wx][axis];
      if (((n1 + n2) > 0) !== dirPos) { const t = b; b = d; d = t; }
      const d1 = (pos[a * 3] - pos[c * 3]) ** 2 + (pos[a * 3 + 1] - pos[c * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[c * 3 + 2]) ** 2;
      const d2 = (pos[b * 3] - pos[d * 3]) ** 2 + (pos[b * 3 + 1] - pos[d * 3 + 1]) ** 2 + (pos[b * 3 + 2] - pos[d * 3 + 2]) ** 2;
      if (d1 <= d2) idx.push(a, b, c, a, c, d); else idx.push(b, c, d, b, d, a);
    }
    const Dv = (i, j, k) => D[i + sx * (j + sy * k)];
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) { // x-Kanten
      const a = V(i, j - 1, k - 1), b = V(i, j, k - 1), c = V(i, j, k), d = V(i, j - 1, k);
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      const d0 = Dv(i, j, k), d1 = Dv(i + 1, j, k);
      if ((d0 < 0) === (d1 < 0)) continue;
      quad(a, b, c, d, 0, d0 < 0);
    }
    for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) { // y-Kanten
      const a = V(i - 1, j, k - 1), b = V(i, j, k - 1), c = V(i, j, k), d = V(i - 1, j, k);
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      const d0 = Dv(i, j, k), d1 = Dv(i, j + 1, k);
      if ((d0 < 0) === (d1 < 0)) continue;
      quad(a, b, c, d, 1, d0 < 0);
    }
    for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { // z-Kanten
      const a = V(i - 1, j - 1, k), b = V(i, j - 1, k), c = V(i, j, k), d = V(i - 1, j, k);
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      const d0 = Dv(i, j, k), d1 = Dv(i, j, k + 1);
      if ((d0 < 0) === (d1 < 0)) continue;
      quad(a, b, c, d, 2, d0 < 0);
    }
    // Projektion auf die Isofläche + Normalen aus dem Gradienten
    const nv = pos.length / 3;
    const P = new Float32Array(pos), N = new Float32Array(nv * 3);
    const e = cell * 0.25;
    for (let v = 0; v < nv; v++) {
      let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      const x0 = x, y0 = y, z0 = z;
      for (let it = 0; it < 2; it++) {
        const d = f(x, y, z);
        const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
        const gl2 = gx * gx + gy * gy + gz * gz + 1e-12;
        const s = (d * 2 * e) / gl2;
        x -= gx * s; y -= gy * s; z -= gz * s;
      }
      if (!(((x - x0) ** 2 + (y - y0) ** 2 + (z - z0) ** 2) < (cell * 0.9) ** 2)) { x = x0; y = y0; z = z0; }
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
      const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz);
      if (!(gl > 1e-9)) { N[v * 3 + 1] = 1; continue; }
      N[v * 3] = gx / gl; N[v * 3 + 1] = gy / gl; N[v * 3 + 2] = gz / gl;
    }
    return { pos: P, nor: N, idx: new Uint32Array(idx), count: nv };
  }
  G.surfaceNets = surfaceNets;

  /* ================= Skelett-Spezifikation ================= */
  const S = G.spec = { bones: [], byName: {} };
  function B(name, parent, pos, end, r, flow, fur) {
    const b = { name, parent, pos: new T.Vector3(pos[0], pos[1], pos[2]), end: new T.Vector3(end[0], end[1], end[2]), r, flow, fur, index: S.bones.length };
    S.bones.push(b); S.byName[name] = b; return b;
  }
  // Wirbelsäule + Hals + Kopf
  B('hips', null, [0, 0.203, -0.135], [0, 0.208, -0.065], 0.050, -1, 0.0115);
  B('spine1', 'hips', [0, 0.208, -0.065], [0, 0.213, 0.003], 0.050, -1, 0.0115);
  B('spine2', 'spine1', [0, 0.213, 0.003], [0, 0.216, 0.075], 0.050, -1, 0.012);
  B('chest', 'spine2', [0, 0.216, 0.075], [0, 0.226, 0.130], 0.055, -1, 0.0145);
  B('neck1', 'chest', [0, 0.226, 0.130], [0, 0.264, 0.182], 0.040, -1, 0.0155);
  B('neck2', 'neck1', [0, 0.264, 0.182], [0, 0.298, 0.222], 0.037, -1, 0.0140);
  B('head', 'neck2', [0, 0.298, 0.222], [0, 0.298, 0.262], 0.045, -1, 0.0100);
  // Schwanz (9 Glieder)
  const TL = [];
  for (let i = 0; i <= 9; i++) TL.push([0, 0.206 - 0.003 * i, -0.200 - 0.032 * i]);
  for (let i = 0; i < 9; i++) B('tail' + i, i === 0 ? 'hips' : 'tail' + (i - 1), TL[i], TL[i + 1], 0.020, 1, 0.0125 + 0.0045 * Math.sin(Math.min(1, i / 6) * 1.57));
  S.tailPts = TL;
  // Beine
  const FRONT = { sh: [0.046, 0.190, 0.108], el: [0.051, 0.106, 0.088], wr: [0.052, 0.043, 0.104], pw: [0.052, 0.0128, 0.112], tip: [0.052, 0.0118, 0.140] };
  const HIND = { sh: [0.052, 0.200, -0.135], el: [0.064, 0.120, -0.077], wr: [0.058, 0.080, -0.153], pw: [0.058, 0.0128, -0.125], tip: [0.058, 0.0118, -0.095] };
  S.legDefs = {};
  function mir(a, s) { return [a[0] * s, a[1], a[2]]; }
  [['FL', FRONT, 1, 'chest'], ['FR', FRONT, -1, 'chest'], ['HL', HIND, 1, 'hips'], ['HR', HIND, -1, 'hips']].forEach(([n, d, s, par]) => {
    const front = n[0] === 'F';
    const sh = mir(d.sh, s), el = mir(d.el, s), wr = mir(d.wr, s), pw = mir(d.pw, s), tip = mir(d.tip, s);
    B(n + '_up', par, sh, el, front ? 0.028 : 0.036, 1, front ? 0.0115 : 0.0125);
    B(n + '_lo', n + '_up', el, wr, front ? 0.019 : 0.020, 1, front ? 0.0075 : 0.009);
    B(n + '_me', n + '_lo', wr, pw, front ? 0.0155 : 0.0145, 1, front ? 0.0052 : 0.006);
    B(n + '_to', n + '_me', pw, tip, 0.0150, 1, 0.0036);
    S.legDefs[n] = { front, side: s, bones: [n + '_up', n + '_lo', n + '_me', n + '_to'], sh: new T.Vector3(...sh), el: new T.Vector3(...el), wr: new T.Vector3(...wr), pw: new T.Vector3(...pw), tip: new T.Vector3(...tip) };
  });
  S.bones.forEach((b) => { b.parentIndex = b.parent ? S.byName[b.parent].index : -1; b.local = b.parent ? b.pos.clone().sub(S.byName[b.parent].pos) : b.pos.clone(); });

  /* ================= Körper-Feld ================= */
  function bodyField() {
    const E = ellipsoid, RC = roundCone;
    const torso = union([
      E([0, 0.203, -0.118], [0.068, 0.082, 0.080]),   // Becken
      E([0, 0.205, -0.040], [0.058, 0.067, 0.095]),   // Bauch (Taille)
      E([0, 0.200, 0.070], [0.068, 0.092, 0.082]),    // Brust
      E([0, 0.224, 0.090], [0.056, 0.062, 0.064]),    // Widerrist
      RC([0, 0.230, 0.125], [0, 0.266, 0.180], 0.043, 0.038),  // Hals
      RC([0, 0.266, 0.180], [0, 0.298, 0.222], 0.038, 0.034),
    ], 0.03);
    const parts = [torso];
    ['FL', 'FR', 'HL', 'HR'].forEach((n) => {
      const d = S.legDefs[n], s = d.side, a = d.sh.toArray(), b = d.el.toArray(), c = d.wr.toArray(), e = d.pw.toArray();
      const chain = [
        RC(a, b, d.front ? 0.030 : 0.042, d.front ? 0.022 : 0.024),
        RC(b, c, d.front ? 0.0185 : 0.0205, d.front ? 0.0145 : 0.0145),
        RC(c, e, d.front ? 0.0120 : 0.0120, d.front ? 0.0115 : 0.0115),
        E([e[0], 0.0135, e[2] + 0.010], [0.0160, 0.0135, 0.0195]),
      ];
      const leg = union(chain, 0.004);
      const bulge = d.front ? E([0.047 * s, 0.172, 0.100], [0.030, 0.056, 0.052]) : E([0.060 * s, 0.158, -0.100], [0.043, 0.074, 0.070]);
      parts.push(union([leg, bulge], 0.018));
    });
    const tail = [];
    const rad = [0.0185, 0.0195, 0.0200, 0.0200, 0.0195, 0.0190, 0.0185, 0.0170, 0.0150, 0.0120];
    for (let i = 0; i < 9; i++) tail.push(RC(S.tailPts[i], S.tailPts[i + 1], rad[i], rad[i + 1]));
    parts.push(union(tail, 0));
    return union(parts, 0.028);
  }
  G.bodyField = bodyField;
  G.BODY_BOUNDS = [[-0.11, -0.005, -0.54], [0.11, 0.345, 0.275]];
  G.BODY_CELL = 0.0052;

  /* ================= Kopf-Feld (lokal um das Kopfgelenk) ================= */
  const HS = 1.15; // Kopf-Skalierung ("Kindchenschema")
  G.HS = HS;
  const EYE = { x: 0.0262 * HS, y: 0.0088 * HS, z: 0.0345 * HS, r: 0.0105 * HS };
  G.EYE = EYE;
  G.EAR = { x: 0.029 * HS, y: 0.034 * HS, z: -0.004 * HS };
  function headField() {
    const E = (c, r) => ellipsoid([c[0] * HS, c[1] * HS, c[2] * HS], [r[0] * HS, r[1] * HS, r[2] * HS]);
    let h = union([
      E([0, 0, 0], [0.044, 0.040, 0.043]),
      E([0.034, -0.015, 0.012], [0.022, 0.021, 0.026]),
      E([-0.034, -0.015, 0.012], [0.022, 0.021, 0.026]),
      E([0, -0.016, 0.040], [0.0165, 0.0155, 0.020]),
      E([0.0100, -0.0185, 0.045], [0.0105, 0.0100, 0.0100]),
      E([-0.0100, -0.0185, 0.045], [0.0105, 0.0100, 0.0100]),
      E([0, -0.027, 0.037], [0.0105, 0.0085, 0.0105]),
      E([0, 0.002, 0.031], [0.017, 0.019, 0.026]),
      E([0.025, 0.020, 0.024], [0.011, 0.0045, 0.011]),
      E([-0.025, 0.020, 0.024], [0.011, 0.0045, 0.011]),
      E([0, -0.004, -0.028], [0.030, 0.030, 0.030]),
    ], 0.010 * HS);
    h = subtract(h, sphere([EYE.x, EYE.y, EYE.z], EYE.r + 0.0013), 0.004);
    h = subtract(h, sphere([-EYE.x, EYE.y, EYE.z], EYE.r + 0.0013), 0.004);
    return h;
  }
  G.headField = headField;

  /* ================= Ohr-Feld (lokal, Basis im Ursprung, Spitze +Y) ================= */
  function earField() {
    const rc = roundCone([0, -0.004, 0], [0, 0.031, 0.003], 0.0290, 0.0075);
    const sc = 3.5;
    const cav = ellipsoid([0, 0.012, 0.014], [0.0175, 0.0200, 0.0105]);
    return { f: (x, y, z) => Math.max(rc.f(x, y, z * sc) * 0.78, -cav.f(x, y, z)), bb: [-0.034, -0.01, -0.03, 0.034, 0.045, 0.03], cavity: cav.f };
  }
  G.earField = earField;

  /* ================= Skin-Gewichte ================= */
  G.computeSkin = function (pos, idx, count) {
    const NB = S.bones.length;
    let W = new Float32Array(count * NB);
    const sigma = 0.011;
    const ax = new Float32Array(NB * 3), ab = new Float32Array(NB * 3), l2 = new Float32Array(NB), rr = new Float32Array(NB);
    S.bones.forEach((b, i) => {
      ax[i * 3] = b.pos.x; ax[i * 3 + 1] = b.pos.y; ax[i * 3 + 2] = b.pos.z;
      ab[i * 3] = b.end.x - b.pos.x; ab[i * 3 + 1] = b.end.y - b.pos.y; ab[i * 3 + 2] = b.end.z - b.pos.z;
      l2[i] = ab[i * 3] ** 2 + ab[i * 3 + 1] ** 2 + ab[i * 3 + 2] ** 2; rr[i] = b.r;
    });
    for (let v = 0; v < count; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      let sum = 0;
      for (let b = 0; b < NB; b++) {
        const px = x - ax[b * 3], py = y - ax[b * 3 + 1], pz = z - ax[b * 3 + 2];
        let t = (px * ab[b * 3] + py * ab[b * 3 + 1] + pz * ab[b * 3 + 2]) / l2[b];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - ab[b * 3] * t, dy = py - ab[b * 3 + 1] * t, dz = pz - ab[b * 3 + 2] * t;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - rr[b];
        const w = Math.exp(-Math.max(d, -0.03) / sigma);
        W[v * NB + b] = w; sum += w;
      }
      for (let b = 0; b < NB; b++) W[v * NB + b] /= sum;
    }
    const nbr = new Array(count);
    for (let i = 0; i < count; i++) nbr[i] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      nbr[a].push(b, c); nbr[b].push(a, c); nbr[c].push(a, b);
    }
    let W2 = new Float32Array(W.length);
    for (let it = 0; it < 3; it++) {
      for (let v = 0; v < count; v++) {
        const list = nbr[v], n = list.length;
        for (let b = 0; b < NB; b++) {
          let s = 0;
          for (let k = 0; k < n; k++) s += W[list[k] * NB + b];
          W2[v * NB + b] = n ? 0.5 * W[v * NB + b] + 0.5 * (s / n) : W[v * NB + b];
        }
      }
      const tmp = W; W = W2; W2 = tmp;
    }
    const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
    const fur = new Float32Array(count), flow = new Float32Array(count * 3);
    const bw = new Array(NB);
    for (let v = 0; v < count; v++) {
      for (let b = 0; b < NB; b++) bw[b] = [W[v * NB + b], b];
      bw.sort((p, q) => q[0] - p[0]);
      const s = bw[0][0] + bw[1][0] + bw[2][0] + bw[3][0];
      for (let k = 0; k < 4; k++) { skinIndex[v * 4 + k] = bw[k][1]; skinWeight[v * 4 + k] = bw[k][0] / s; }
      let fl = 0, fx = 0, fy = 0, fz = 0;
      for (let b = 0; b < NB; b++) {
        const w = W[v * NB + b]; if (w < 0.002) continue;
        const bone = S.bones[b];
        fl += w * bone.fur;
        const il = 1 / Math.sqrt(l2[b]);
        fx += w * bone.flow * ab[b * 3] * il; fy += w * bone.flow * ab[b * 3 + 1] * il; fz += w * bone.flow * ab[b * 3 + 2] * il;
      }
      fur[v] = fl; flow[v * 3] = fx; flow[v * 3 + 1] = fy; flow[v * 3 + 2] = fz;
    }
    return { skinIndex, skinWeight, fur, flow };
  };

  G.tangentFlow = function (flow, nor, count) {
    for (let v = 0; v < count; v++) {
      let fx = flow[v * 3], fy = flow[v * 3 + 1], fz = flow[v * 3 + 2];
      const nx = nor[v * 3], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2];
      const d = fx * nx + fy * ny + fz * nz;
      fx -= nx * d; fy -= ny * d; fz -= nz * d;
      let l = Math.sqrt(fx * fx + fy * fy + fz * fz);
      if (l < 1e-5) { fx = 0; fy = -1; fz = -0.2; l = Math.sqrt(fx * fx + fy * fy + fz * fz); }
      flow[v * 3] = fx / l; flow[v * 3 + 1] = fy / l; flow[v * 3 + 2] = fz / l;
    }
  };

  /* ================= Kopf-Mesh + Attribute ================= */
  G.buildHead = function () {
    const hf = headField();
    const m = surfaceNets(hf.f, [-0.072, -0.06, -0.07], [0.072, 0.058, 0.098], 0.0031);
    const fur = new Float32Array(m.count), flow = new Float32Array(m.count * 3);
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let v = 0; v < m.count; v++) {
      const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
      let len = 0.0035 + 0.0035 * ss(0.02, -0.02, z);
      len += 0.0075 * ss(0.022, 0.045, Math.abs(x)) * ss(0.025, -0.01, y) * ss(0.045, 0.0, z);
      len += 0.004 * ss(-0.01, -0.04, z);
      len *= 1 - 0.7 * ss(0.03, 0.06, z) * ss(0.015, -0.01, y);
      fur[v] = len;
      flow[v * 3] = x * 10; flow[v * 3 + 1] = y * 4 + 0.05; flow[v * 3 + 2] = -1;
    }
    G.tangentFlow(flow, m.nor, m.count);
    m.fur = fur; m.flow = flow; m.field = hf;
    return m;
  };

  G.buildEar = function () {
    const ef = earField();
    const m = surfaceNets(ef.f, [-0.036, -0.012, -0.03], [0.036, 0.05, 0.03], 0.0019);
    const fur = new Float32Array(m.count), flow = new Float32Array(m.count * 3), mask = new Float32Array(m.count * 4);
    for (let v = 0; v < m.count; v++) {
      const x = m.pos[v * 3], y = m.pos[v * 3 + 1], z = m.pos[v * 3 + 2];
      const inner = ef.cavity(x, y, z);
      const toward = m.nor[v * 3 + 2];
      const msk = Math.max(0, Math.min(1, (0.0045 - inner) / 0.004)) * (toward > 0.1 ? 1 : 0.3);
      mask[v * 4] = Math.min(1, msk);
      fur[v] = 0.0055 * (1 - 0.6 * mask[v * 4]) + 0.003 * Math.max(0, 0.8 - y * 25);
      flow[v * 3] = 0; flow[v * 3 + 1] = 1; flow[v * 3 + 2] = 0;
    }
    G.tangentFlow(flow, m.nor, m.count);
    m.fur = fur; m.flow = flow; m.mask = mask; m.field = ef;
    return m;
  };

  G.snapToSurface = function (f, p, offset) {
    let x = p[0], y = p[1], z = p[2];
    const e = 0.0005;
    for (let it = 0; it < 12; it++) {
      const d = f(x, y, z);
      const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
      const gl2 = gx * gx + gy * gy + gz * gz + 1e-12;
      const s = (d * 2 * e) / gl2;
      x -= gx * s; y -= gy * s; z -= gz * s;
    }
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    offset = offset || 0;
    return { p: [x + (gx / gl) * offset, y + (gy / gl) * offset, z + (gz / gl) * offset], n: [gx / gl, gy / gl, gz / gl] };
  };
})();
