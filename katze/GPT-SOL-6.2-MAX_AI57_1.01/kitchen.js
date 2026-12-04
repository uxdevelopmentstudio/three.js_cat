'use strict';

function windowWall(root, m, length, center, width, sill, top, crop = false) {
  const height = 2.87;
  const left = center - width / 2;
  const right = center + width / 2;
  const panel = (a, b, low, high) => {
    box(root, m.wall, (a + b) / 2, (low + high) / 2, 0, b - a, high - low, .16, 0);
  };
  panel(-length / 2, left, 0, height);
  panel(right, length / 2, 0, height);
  panel(left, right, 0, sill);
  panel(left, right, top, height);
  box(root, m.frame, 0, .054, .096, length, .108, .052);

  const window = group(root, center, (sill + top) / 2, .045);
  const h = top - sill;
  const scenery = m.outside.clone();
  if (crop) {
    scenery.map = m.outside.map.clone();
    scenery.map.repeat.set(.46, .65);
    scenery.map.offset.set(.48, .30);
  }
  const view = mesh(window, new THREE.PlaneGeometry(width + .72, h + .32), scenery, -.18, .029, -.29, false);
  view.receiveShadow = false;
  const glazing = new THREE.MeshBasicMaterial({
    color: 0xdcefff, transparent: true, opacity: .105, depthWrite: false, toneMapped: false
  });
  mesh(window, new THREE.PlaneGeometry(width, h), glazing, 0, 0, -.044, false).receiveShadow = false;

  for (const side of [-1, 1]) {
    box(window, m.frame, side * (width / 2 - .027), 0, .02, .093, h + .04, .15);
    box(window, m.frame, 0, side * (h / 2 - .026), .02, width + .05, .091, .15);
    box(window, m.seal, side * (width / 2 - .081), 0, -.017, .014, h - .14, .023);
  }
  box(window, m.frame, 0, 0, -.007, .071, h, .11);
  box(window, m.frame, 0, -.15, -.008, width, .055, .105);
  box(window, m.counter, 0, -h / 2 - .008, .07, width + .19, .061, .36);
  box(window, m.brass, -.065, -.065, .081, .021, .13, .025, .007);
}

function tiles(parent, m) {
  const stepX = .153;
  const stepY = .102;
  const count = 39 * 8;
  const groutLine = -.011;
  const tileMat = m.tile;
  const geometry = new RoundedBoxGeometry(stepX - .0034, stepY - .0034, .026, 1, .006);
  const instanced = new THREE.InstancedMesh(geometry, tileMat, count);
  const rng = randomSeries(26);
  const tile = new THREE.Object3D();
  const tint = new THREE.Color();
  let n = 0;
  for (let row = 0; row < 8; row++) {
    const y = .994 + row * stepY;
    for (let col = 0; col < 39; col++) {
      const x = -3.495 + stepX * (col + (row % 2) * .5);
      if (x < -1.29 && x > -3.07 && y > 1.146) continue;
      tile.position.set(x, y, -2.901 + groutLine * rng());
      tile.rotation.z = (rng() - .5) * .025;
      tile.updateMatrix();
      instanced.setMatrixAt(n, tile.matrix);
      tint.setHSL(.105 + rng() * .032, .17, .845 + rng() * .12, THREE.SRGBColorSpace);
      instanced.setColorAt(n++, tint);
    }
  }
  instanced.count = n;
  instanced.receiveShadow = true;
  parent.add(instanced);
  box(parent, m.grout, -.47, 1.063, -2.933, 6.05, .226, .028, 0, false);
  box(parent, m.grout, .59, 1.49, -2.933, 3.82, .64, .028, 0, false);
  box(parent, m.grout, -3.31, 1.49, -2.933, .42, .64, .028, 0, false);
}

function pull(parent, m, x, y, z, length, vertical = false) {
  const handle = group(parent, x, y, z);
  if (vertical) handle.rotation.z = Math.PI / 2;
  box(handle, m.brass, 0, 0, .018, length, .016, .015, .008);
  for (const side of [-1, 1]) {
    box(handle, m.brass, side * (length / 2 - .011), 0, 0, .013, .012, .036, .004);
  }
}

function cabinetFront(parent, m, x, y, z, width, height, isDrawer, handleSide = 1) {
  box(parent, m.panel, x, y, z, width, height, .029, .006);
  const rail = Math.min(.049, height * .26);
  for (const side of [-1, 1]) {
    box(parent, m.cabinet, x, y + side * (height - rail) / 2, z + .014, width, rail, .018, .0045);
    box(parent, m.cabinet, x + side * (width - rail) / 2, y, z + .014, rail, height - 2 * rail, .018, .0045);
  }
  if (isDrawer) pull(parent, m, x, y, z + .028, Math.min(.18, width * .6));
  else pull(parent, m, x + handleSide * (width / 2 - .026), y + height / 2 - .114, z + .028, .109, true);
}

function cabinet(parent, m, a, b, options = {}) {
  const x = (a + b) / 2;
  const width = b - a;
  const depth = .65;
  const front = -2.24;
  box(parent, m.toe, x, .068, -2.64, width - .008, .13, .54, .004);
  box(parent, m.cabinet, x, .515, -2.588, width - .009, .774, depth, .009);
  if (options.drawers) {
    cabinetFront(parent, m, x, .265, front, width - .023, .26, true);
    cabinetFront(parent, m, x, .525, front, width - .023, .241, true);
    cabinetFront(parent, m, x, .775, front, width - .023, .235, true);
    return;
  }
  const yTop = options.sink ? .753 : .728;
  if (!options.sink) cabinetFront(parent, m, x, .817, front, width - .025, .149, true);
  const doorCount = options.single ? 1 : 2;
  for (let i = 0; i < doorCount; i++) {
    const door = width / doorCount;
    cabinetFront(parent, m, a + door * (i + .5), (yTop + .137) / 2, front, door - .013,
      yTop - .137, false, i === 0 ? 1 : -1);
  }
}

function sinkAndCounter(parent, m) {
  const top = (a, b, za = -2.961, zb = -2.146) => {
    box(parent, m.counter, (a + b) / 2, .922, (za + zb) / 2, b - a, .055, zb - za, .016);
  };
  top(-3.522, -2.602);
  top(-1.778, -.594);
  top(.278, 2.554);
  top(-2.602, -1.778, -2.965, -2.769);
  const x = -2.19;
  box(parent, m.porcelain, x, .815, -2.186, .818, .18, .099, .028);
  box(parent, m.porcelain, x, .815, -2.775, .818, .18, .058, .014);
  for (const side of [-1, 1]) {
    box(parent, m.porcelain, x + side * .385, .81, -2.48, .049, .18, .58, .012);
  }
  box(parent, m.porcelain, x, .745, -2.479, .797, .06, .567, .013);
  const drain = cylinder(parent, m.steel, x, .778, -2.547, .044, .009);
  drain.castShadow = false;
  cylinder(parent, m.iron, x, .784, -2.547, .023, .003);
  cylinder(parent, m.brass, x, .959, -2.852, .041, .018);
  tube(parent, m.brass, [
    [x,.946,-2.852], [x,1.122,-2.852], [x,1.229,-2.822],
    [x,1.236,-2.745], [x,1.188,-2.686], [x,1.148,-2.679]
  ], .017, 24);
  cylinder(parent, m.brass, x + .123, .978, -2.851, .028, .052);
  box(parent, m.brass, x + .123, 1.006, -2.872, .022, .015, .072, .007);
}

function rangeAndHood(parent, m) {
  const x = -.158;
  box(parent, m.iron, x, .46, -2.576, .841, .913, .735, .017);
  box(parent, m.steel, x, .774, -2.183, .843, .181, .07, .012);
  box(parent, m.iron, x, .413, -2.173, .828, .527, .101, .021);
  box(parent, m.ovenGlass, x, .413, -2.116, .677, .35, .021, .016);
  box(parent, m.steel, x, .103, -2.174, .819, .073, .081, .008);
  for (const side of [-1, 1]) {
    box(parent, m.steel, x + side * .321, .63, -2.092, .045, .033, .075, .01);
  }
  box(parent, m.steel, x, .63, -2.054, .693, .025, .035, .012);
  for (const step of [-.318, -.219, -.12, .12, .219, .318]) {
    const knob = cylinder(parent, m.iron, x + step, .779, -2.123, .031, .039);
    knob.rotation.x = Math.PI / 2;
    box(parent, m.frame, x + step, .794, -2.101, .005, .015, .004, .001);
  }
  box(parent, m.ovenGlass, x, .782, -2.145, .115, .038, .017, .004);
  const display = new THREE.MeshBasicMaterial({ color: 0xbdbe80 });
  box(parent, display, x, .781, -2.134, .042, .003, .002, 0, false);
  box(parent, m.steel, x, .934, -2.557, .85, .045, .775, .014);
  for (const dx of [-.22, .22]) {
    for (const z of [-2.35, -2.72]) {
      const r = z < -2.5 ? .088 : .101;
      ring(parent, m.iron, x + dx, .966, z, r, .014, true);
      cylinder(parent, m.iron, x + dx, .971, z, r * .63, .027);
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2;
        const rail = box(parent, m.iron, x + dx + Math.cos(angle) * .095, .988,
          z + Math.sin(angle) * .095, .093, .021, .022, .003);
        rail.rotation.y = -angle;
      }
    }
  }
  const shape = new THREE.BoxGeometry(.9, .255, .52);
  const pos = shape.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * .52);
      pos.setZ(i, pos.getZ(i) * .63 - .074);
    }
  }
  shape.computeVertexNormals();
  mesh(parent, shape, m.enamel, x, 1.946, -2.696);
  box(parent, m.brass, x, 1.813, -2.696, .923, .031, .548, .006);
  box(parent, m.iron, x, 1.793, -2.702, .626, .015, .28, .004);
  box(parent, m.enamel, x, 2.399, -2.801, .396, .657, .304, .011);
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffeac3, toneMapped: false });
  box(parent, lamp, x, 1.786, -2.527, .593, .005, .021, .002, false);

  const kettle = group(parent, x + .187, .993, -2.705);
  vessel(kettle, m.blueGlaze, [
    [0,0], [.104,0], [.117,.018], [.12,.052], [.105,.112],
    [.08,.144], [.059,.151], [.055,.157], [0,.157]
  ], 0, 0, 0);
  vessel(kettle, m.brass, [[0,.15],[.057,.15],[.055,.164],[.022,.17],[.014,.185],[0,.191]], 0, 0, 0);
  tube(kettle, m.blueGlaze, [[.081,.066,0],[.128,.081,.009],[.156,.125,.016],[.166,.161,.023]], .018);
  tube(kettle, m.iron, [[-.079,.112,0],[-.116,.18,0],[-.061,.232,0],[.01,.217,0],[.056,.145,0]], .010);
}

function mug(parent, m, x, y, z, glaze = m.porcelain, s = 1, angle = 0) {
  const cup = group(parent, x, y, z);
  cup.rotation.y = angle;
  cup.scale.setScalar(s);
  vessel(cup, glaze, [
    [0,0],[.033,0],[.039,.008],[.042,.079],[.043,.086],[.039,.088],
    [.036,.083],[.033,.016],[0,.016]
  ], 0, 0, 0, 32);
  ring(cup, glaze, .046, .051, 0, .022, .0055);
}

function plant(parent, m, x, y, z, size, seed) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(size);
  vessel(p, m.terracotta, [
    [0,0],[.082,0],[.103,.139],[.116,.14],[.117,.161],[.105,.164],[.099,.154],[.095,.129],[0,.124]
  ], 0, 0, 0);
  cylinder(p, m.soil, 0, .132, 0, .095, .01);
  const rng = randomSeries(seed);
  const geometry = new THREE.BufferGeometry();
  const pos = [];
  const uv = [];
  const colors = [];
  const palette = new THREE.Color();
  for (let index = 0; index < 32; index++) {
    const phi = index * 2.39996;
    const f = .035 + rng() * .104;
    const base = new THREE.Vector3(Math.cos(phi) * f * .39, .149 + rng() * .19, Math.sin(phi) * f * .39);
    const spread = new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi));
    const off = new THREE.Vector3(spread.z, .1, -spread.x);
    const end = base.clone().addScaledVector(spread, f * 1.41);
    end.y += .039 + rng() * .059;
    const middle = base.clone().lerp(end, .49);
    middle.y += .019;
    const rib = middle.clone();
    rib.y += .008;
    const l = middle.clone().addScaledVector(off, f * .31);
    const r = middle.clone().addScaledVector(off, -f * .31);
    for (const [a,b,c] of [[base,l,rib],[l,end,rib],[rib,end,r],[rib,r,base]]) {
      for (const v of [a,b,c]) {
        pos.push(v.x,v.y,v.z);
        uv.push(v.x,v.z);
        palette.setHSL(.215 + rng() * .024, .40, .36 + rng() * .16, THREE.SRGBColorSpace);
        colors.push(palette.r,palette.g,palette.b);
      }
    }
    if (index % 4 === 0) tube(p, m.leaf, [[0,.134,0],[base.x * .5,.153 + (base.y - .149) * .48,base.z * .5],
      [base.x,base.y,base.z]], .0019, 6);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  mesh(p, geometry, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), 0, 0, 0);
}

function pantryProps(parent, m) {
  for (const level of [1.744, 2.161]) {
    const occlusion = shadow(parent, m.shade, 1.508, -2.883, 1.99, .41, .49);
    occlusion.position.y = level - .102;
    occlusion.rotation.x = 0;
    box(parent, m.oak, 1.496, level, -2.695, 1.841, .057, .48, .013);
    for (const x of [.734, 2.259]) {
      box(parent, m.brass, x, level - .099, -2.907, .03, .159, .042, .005);
      box(parent, m.brass, x, level - .039, -2.749, .029, .025, .334, .004);
    }
  }
  const plates = [[0,0],[.095,0],[.132,.012],[.149,.031],[.148,.036],[.143,.037],[.129,.023],[.092,.012],[0,.012]];
  for (let i = 0; i < 5; i++) vessel(parent, m.porcelain, plates, .965, 1.77 + i * .026, -2.67);
  mug(parent, m, 1.434, 1.772, -2.67, m.blueGlaze, 1.28, -.64);
  mug(parent, m, 1.594, 1.772, -2.695, m.porcelain, 1.26, .82);
  mug(parent, m, 1.754, 1.772, -2.642, m.terracotta, 1.2, -.33);
  vessel(parent, m.porcelain, [[0,0],[.059,0],[.089,.025],[.11,.14],[.101,.22],[.062,.256],
    [.06,.268],[.055,.27],[.052,.259],[.067,.235],[.086,.18],[0,.033]], 2.146, 1.771, -2.685);
  plant(parent, m, 2.174, 2.192, -2.697, .83, 345);
  const goods = [0xd9be8e, 0xa38c66, 0xc9a47b];
  for (let i = 0; i < goods.length; i++) {
    const px = .845 + i * .183;
    const high = .162 + i * .027;
    vessel(parent, material(goods[i], .54), [[0,0],[.059,0],[.065,.009],[.065,high],[.057,high + .012],
      [.039,high + .013],[0,high + .013]], px, 2.19, -2.695);
    cylinder(parent, m.darkWood, px, 2.209 + high, -2.695, .059, .025);
  }

  const board = group(parent, -1.123, 1.124, -2.774);
  board.rotation.z = -.13;
  board.rotation.x = -.13;
  box(board, m.darkWood, 0, 0, 0, .295, .38, .028, .053);
  box(board, m.darkWood, 0, .213, 0, .106, .126, .028, .017);
  ring(board, m.iron, 0, .242, .017, .014, .0035);

  const tray = group(parent, .698, .948, -2.571);
  vessel(tray, m.oak, [[0,0],[.175,0],[.187,.015],[.185,.049],[.178,.05],[.177,.017],[0,.017]], 0, 0, 0);
  const colors = [material(0xc3a345, .72), material(0xb48137, .65), material(0xc8af68, .74)];
  const fruitGeometry = new THREE.SphereGeometry(1, 18, 12);
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.21;
    const fruit = mesh(tray, fruitGeometry, colors[i % 3], .087 * Math.sin(angle), .055 + (i % 2) * .025,
      .09 * Math.cos(angle));
    fruit.scale.set(.068, .054, .051);
    fruit.rotation.z = angle;
  }

  const coffee = group(parent, 1.941, .952, -2.69);
  box(coffee, m.iron, 0, .178, 0, .385, .346, .281, .027);
  box(coffee, m.steel, 0, .164, .152, .339, .282, .028, .012);
  box(coffee, m.iron, 0, .106, .168, .21, .172, .022, .013);
  box(coffee, m.steel, 0, .024, .193, .394, .043, .279, .01);
  box(coffee, m.ovenGlass, 0, .282, .175, .127, .04, .009, .004);
  const knob = cylinder(coffee, m.brass, .122, .274, .177, .016, .015);
  knob.rotation.x = Math.PI / 2;
  cylinder(coffee, m.steel, 0, .193, .207, .029, .046);
  mug(coffee, m, -.013, .048, .225, m.porcelain, 1.15);
  mug(parent, m, 2.235, .951, -2.437, m.blueGlaze, 1.16, -.82);
  plant(parent, m, -3.16, .952, -2.615, 1.2, 119);
}

function refrigerator(parent, m) {
  const x = 3.059;
  const z = -2.543;
  box(parent, m.toe, x, .058, z, .908, .115, .735, .012);
  box(parent, m.enamel, x, 1.111, z, .954, 2.087, .818, .065);
  box(parent, m.seal, x, 1.107, -2.106, .911, 1.987, .064, .035);
  box(parent, m.enamel, x, 1.372, -2.065, .948, 1.456, .119, .049);
  box(parent, m.enamel, x, .365, -2.067, .948, .525, .113, .043);
  pull(parent, m, x - .354, 1.376, -1.984, .341, true);
  pull(parent, m, x, .535, -1.992, .426);
  plant(parent, m, 3.134, 2.16, -2.529, .83, 99);
}

function pendant(parent, m) {
  const lamp = group(parent, 2.17, 0, -.76);
  cylinder(lamp, m.brass, 0, 2.834, 0, .059, .036);
  cylinder(lamp, m.iron, 0, 2.646, 0, .0045, .37, 10);
  vessel(lamp, m.enamel, [
    [0,2.485],[.065,2.485],[.075,2.459],[.112,2.427],[.183,2.37],
    [.198,2.344],[.197,2.331],[.184,2.332],[.168,2.357],[.101,2.408],[.053,2.432],[0,2.432]
  ], 0, 0, 0, 44);
  ring(lamp, m.brass, 0, 2.333, 0, .190, .006, true);
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffefd1, toneMapped: false });
  const glass = mesh(lamp, new THREE.SphereGeometry(1, 18, 12), bulb, 0, 2.373, 0, false);
  glass.scale.set(.050, .035, .050);
}

function runner(parent, m) {
  const rug = group(parent, -1.11, .009, -.812);
  rug.rotation.y = -.019;
  const rugMesh = mesh(rug, new THREE.PlaneGeometry(2.56, .775), m.rug, 0, 0, 0, false);
  rugMesh.rotation.x = -Math.PI / 2;
  const rng = randomSeries(29);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const z = -.370 + i * .021;
      const thread = box(rug, m.thread, side * (1.277 + rng() * .018), -.001, z,
        .044 + rng() * .017, .004, .005, .001, false);
      thread.rotation.y = (rng() - .5) * .52;
    }
  }
}

function stool(parent, m, x, z) {
  const s = group(parent, x, 0, z);
  const top = cylinder(s, m.oak, 0, .454, 0, .246, .046, 40);
  ring(s, m.oak, 0, .456, 0, .236, .014, true);
  top.castShadow = true;
  for (let i = 0; i < 3; i++) {
    const angle = (i + .14) * TWO_PI / 3;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    tube(s, m.darkWood, [[dx * .2,.023,dz * .2],[dx * .16,.19,dz * .16],
      [dx * .124,.444,dz * .124]], .022, 9);
  }
  ring(s, m.darkWood, 0, .169, 0, .158, .013, true);
  const cloth = new THREE.PlaneGeometry(.286, .352, 18, 16);
  const positions = cloth.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i) + .175;
    const drape = Math.max(0, y - .106);
    positions.setXYZ(i, x - .021, .481 - drape + .014 * Math.cos(x * 77) * (drape * 4 + .24),
      .091 + Math.min(.149, y * .93) + .028 * drape);
  }
  cloth.computeVertexNormals();
  const linen = m.linen.clone();
  linen.side = THREE.DoubleSide;
  mesh(s, cloth, linen, 0, 0, 0);
}

function ceramicBowl(parent, m, x, z) {
  const bowl = group(parent, x, 0, z);
  cylinder(bowl, m.darkWood, 0, .013, 0, .139, .026, 42);
  vessel(bowl, m.blueGlaze, [
    [0,.022],[.087,.022],[.098,.028],[.112,.058],[.127,.105],[.126,.115],
    [.121,.119],[.115,.115],[.113,.102],[.102,.064],[.083,.047],[0,.047]
  ], 0, 0, 0, 52);
  const waterLevel = .093;
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x7a9c98, roughness: .125, metalness: .47, clearcoat: 1, clearcoatRoughness: .13
  });
  cylinder(bowl, water, 0, waterLevel, 0, .112, .003, 48).castShadow = false;
  const rings = [];
  const geometry = new THREE.RingGeometry(.96, 1, 40);
  for (let i = 0; i < 3; i++) {
    const ripple = mesh(bowl, geometry, new THREE.MeshBasicMaterial({
      color: 0xc9f8ed, transparent: true, depthWrite: false, toneMapped: false
    }), 0, waterLevel + .0024, .008, false);
    ripple.rotation.x = -Math.PI / 2;
    ripple.receiveShadow = false;
    ripple.visible = false;
    rings.push(ripple);
  }
  return {
    position: bowl.position,
    ripple(age, strength) {
      for (const [i, ripple] of rings.entries()) {
        const phase = (age * .98 + i / rings.length) % 1;
        ripple.visible = strength > .01;
        ripple.scale.setScalar(.012 + phase * .087);
        ripple.material.opacity = strength * (1 - phase) * .72;
      }
    }
  };
}

function woolBall(parent, m, x, z) {
  const r = .051;
  const wool = group(parent, x, r + .002, z);
  const woolMats = [material(0x4e6e73,.95), material(0x5a7f86,.91), material(0x698b8a,.9)];
  mesh(wool, new THREE.SphereGeometry(r * .97, 22, 16), woolMats[0], 0, 0, 0);
  for (let j = 0; j < 31; j++) {
    const wind = [];
    const roll = new THREE.Euler(j * .37, j * .82, j * .28);
    for (let i = 0; i <= 27; i++) {
      const angle = TWO_PI * (i / 27);
      const path = new THREE.Vector3(Math.cos(angle) * r, .007 * Math.sin(angle * 1.5 + j), Math.sin(angle) * r);
      path.applyEuler(roll);
      wind.push([path.x,path.y,path.z]);
    }
    tube(wool, woolMats[1 + j % 2], wind, .0016, 27);
  }
  batchArchitecture(wool);
  const blob = shadow(parent, m.shade, x, z, .17, .137, .81);
  const velocity = new THREE.Vector3();
  const spin = new THREE.Vector3();
  return {
    position: wool.position,
    tap(yaw) {
      velocity.set(Math.sin(yaw) * .48 + .19, 0, Math.cos(yaw) * .48);
    },
    update(dt) {
      if (velocity.lengthSq() < .00001) return;
      wool.position.addScaledVector(velocity, dt);
      if (Math.abs(wool.position.x - x) > .47) {
        wool.position.x = THREE.MathUtils.clamp(wool.position.x, x - .47, x + .47);
        velocity.x *= -.48;
      }
      if (Math.abs(wool.position.z - z) > .39) {
        wool.position.z = THREE.MathUtils.clamp(wool.position.z, z - .39, z + .39);
        velocity.z *= -.48;
      }
      spin.set(velocity.z, 0, -velocity.x).normalize();
      wool.rotateOnWorldAxis(spin, velocity.length() * dt / r);
      velocity.multiplyScalar(Math.exp(-4.3 * dt));
      blob.position.x = wool.position.x;
      blob.position.z = wool.position.z;
    }
  };
}

function wickerBasket(parent, m, x, z) {
  const basket = group(parent, x, .001, z);
  basket.scale.set(1, 1, .76);
  vessel(basket, m.darkWood, [[0,0],[.219,0],[.243,.022],[.279,.17],[.274,.187],
    [.262,.182],[.233,.038],[0,.038]], 0, 0, 0);
  for (let i = 0; i < 12; i++) {
    ring(basket, i % 3 === 0 ? m.oak : m.darkWood, 0, .025 + i * .013, 0,
      .24 + i * .0034, .008, true);
  }
  ring(basket, m.oak, 0, .188, 0, .277, .016, true);
  for (let i = 0; i < 34; i++) {
    const angle = TWO_PI * i / 34;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    tube(basket, m.oak, [[x * .24,.009,z * .24],[x * .254,.098,z * .254],[x * .278,.183,z * .278]], .0048, 5);
  }
  const cushion = mesh(basket, new THREE.SphereGeometry(1, 30, 16), m.linen, -.027, .139, .0);
  cushion.scale.set(.243,.069,.229);
}

function buildKitchen(scene, m) {
  const shell = group(scene);
  const objects = group(scene);
  const width = 7.2;
  const roomDepth = 7.8;
  const floor = mesh(shell, new THREE.PlaneGeometry(width, roomDepth), m.floor, 0, 0, .9, false);
  floor.rotation.x = -Math.PI / 2;
  windowWall(group(shell, 0, 0, -3), m, width, -2.186, 1.73, 1.214, 2.527, true);
  const leftWall = group(shell, -3.6, 0, .9);
  leftWall.rotation.y = Math.PI / 2;
  windowWall(leftWall, m, roomDepth, 1.528, 2.62, .822, 2.52);
  box(shell, m.wall, 3.6, 1.435, -.87, .16, 2.87, 4.26, 0);
  box(shell, m.frame, 3.506, .054, -.87, .044, .108, 4.26);
  box(shell, m.wall, 0, 2.902, -.16, 7.36, .128, 5.68, 0);
  box(shell, m.frame, 0, 2.805, -2.902, 7.05, .067, .105);

  tiles(shell, m);
  cabinet(shell, m, -3.514, -2.605, { single: true });
  cabinet(shell, m, -2.605, -1.777, { sink: true });
  cabinet(shell, m, -1.777, -.595);
  cabinet(shell, m, .279, 1.309, { drawers: true });
  cabinet(shell, m, 1.309, 2.551);
  sinkAndCounter(shell, m);
  rangeAndHood(shell, m);
  pantryProps(shell, m);
  refrigerator(shell, m);
  pendant(shell, m);
  runner(shell, m);

  stool(shell, m, 2.61, .34);
  wickerBasket(shell, m, -2.79, 1.75);
  plant(shell, m, -3.17, 0, -1.09, 1.68, 157);
  shadow(shell, m.shade, -1.89, -2.33, 3.44, .49, .65);
  shadow(shell, m.shade, 1.40, -2.31, 3.45, .49, .65);
  shadow(shell, m.shade, 2.61, .34, .81, .76);
  shadow(shell, m.shade, -2.79, 1.75, .79, .66, .63);
  shadow(shell, m.shade, -2.58, -1.65, .37, .34, .5);

  const bowl = ceramicBowl(objects, m, -2.58, -1.65);
  const yarn = woolBall(objects, m, .52, .08);
  batchArchitecture(shell);
  return {
    bowl,
    yarn,
    obstacles: [
      { minX: -3.42, maxX: -2.39, minZ: 1.37, maxZ: 2.14 },
      { minX: 2.21, maxX: 3.02, minZ: -.06, maxZ: .73 },
      { minX: -3.43, maxX: -2.91, minZ: -1.34, maxZ: -.83 }
    ]
  };
}
