'use strict';

const { THREE, RoundedBoxGeometry, mergeGeometries } = window.Kitchen3D;
const TWO_PI = Math.PI * 2;

function randomSeries(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(width, height, draw, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function material(color, roughness = .72, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function grainTexture() {
  return surface(256, 256, (ctx, w, h) => {
    const rng = randomSeries(234);
    const pixels = ctx.createImageData(w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value = 161 + Math.floor(rng() * 50);
      pixels.data.set([value, value, value, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
  }, false);
}

function oakTexture() {
  return surface(512, 256, (ctx, w, h) => {
    const rng = randomSeries(80);
    ctx.fillStyle = '#b58960';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 370; i++) {
      const y = rng() * h;
      const wave = 1 + rng() * 3;
      ctx.strokeStyle = rng() < .54 ? '#60341828' : '#f2d0a64d';
      ctx.lineWidth = .3 + rng() * 1.2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * .36, y - wave, w * .66, y + wave, w, y);
      ctx.stroke();
    }
  });
}

function limestoneTexture() {
  return surface(512, 256, (ctx, w, h) => {
    const rng = randomSeries(641);
    ctx.fillStyle = '#e4d8c5';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2300; i++) {
      ctx.fillStyle = rng() < .5 ? '#887b6824' : '#fffbf4a3';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, .5 + rng() * 1.3);
    }
    for (let i = 0; i < 45; i++) {
      const x = rng() * (w + 140);
      const wobble = rng() * 60 - 30;
      ctx.strokeStyle = i % 4 ? '#bcae9d50' : '#f8efe1ad';
      ctx.lineWidth = .7 + rng() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x - 15, h * .42, x + wobble - 90, h * .62, x - 110, h);
      ctx.stroke();
    }
  });
}

function wovenTexture() {
  return surface(768, 288, (ctx, w, h) => {
    const rng = randomSeries(7418);
    ctx.fillStyle = '#c0a481';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#765846';
    for (const y of [12, h - 19]) ctx.fillRect(0, y, w, 7);
    ctx.fillStyle = '#896450';
    for (const y of [26, h - 30]) ctx.fillRect(0, y, w, 4);
    ctx.strokeStyle = '#a47a61';
    ctx.lineWidth = 6;
    for (let x = 45; x < w; x += 97) {
      ctx.beginPath();
      ctx.moveTo(x, 59);
      ctx.lineTo(x + 45, h / 2);
      ctx.lineTo(x, h - 59);
      ctx.lineTo(x - 45, h / 2);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#a47a61';
      ctx.fillRect(x - 5, h / 2 - 5, 10, 10);
    }
    for (let x = 0; x < w; x += 2) {
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = rng() < .53 ? '#fff7d338' : '#4e332c35';
        ctx.fillRect(x, y + (x % 3), 1.4, 3.4);
      }
    }
  });
}

function shadeTexture() {
  return surface(96, 96, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, '#302219de');
    gradient.addColorStop(.42, '#3022199f');
    gradient.addColorStop(1, '#30221900');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
}

async function loadMaterials(maxAnisotropy) {
  const loader = new THREE.TextureLoader();
  const { floorColor, floorNormal, garden } = window.KitchenAssets;
  const [floorMap, normalMap, gardenMap] = await Promise.all([
    loader.loadAsync(floorColor),
    loader.loadAsync(floorNormal),
    loader.loadAsync(garden)
  ]);
  floorMap.colorSpace = gardenMap.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [floorMap, normalMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(7.2 / 3.4, 7.8 / 3.4);
    texture.anisotropy = Math.min(maxAnisotropy, 8);
  }

  const grain = grainTexture();
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(4, 4);
  const oak = oakTexture();
  oak.anisotropy = Math.min(maxAnisotropy, 8);
  const stone = limestoneTexture();
  stone.anisotropy = Math.min(maxAnisotropy, 8);
  const weave = wovenTexture();
  weave.anisotropy = Math.min(maxAnisotropy, 8);
  const glaze = new THREE.MeshPhysicalMaterial({
    color: 0xf3ece0, roughness: .32, clearcoat: .34, clearcoatRoughness: .24
  });

  return {
    floor: new THREE.MeshStandardMaterial({
      color: 0xf2e4cf, map: floorMap, normalMap, normalScale: new THREE.Vector2(.32, .32), roughness: .62
    }),
    outside: new THREE.MeshBasicMaterial({ map: gardenMap, color: 0xfff5df, toneMapped: false }),
    wall: new THREE.MeshStandardMaterial({ color: 0xe4dccc, bumpMap: grain, bumpScale: .018, roughness: .94 }),
    frame: material(0xf2ead5, .59),
    seal: material(0x878777, .75),
    cabinet: material(0x68765f, .6),
    panel: material(0x636f5a, .66),
    toe: material(0x4f5849, .84),
    oak: new THREE.MeshStandardMaterial({ map: oak, roughness: .55 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0xbd9066, map: oak, roughness: .64 }),
    counter: new THREE.MeshStandardMaterial({ map: stone, roughness: .42 }),
    grout: material(0xc2b8a6, .8),
    tile: glaze,
    porcelain: glaze.clone(),
    linen: new THREE.MeshStandardMaterial({ color: 0xf3ebd8, bumpMap: grain, bumpScale: .019, roughness: .96 }),
    brass: material(0xc2a174, .3, .78),
    steel: material(0xb6b8b3, .32, .89),
    iron: material(0x2b2d28, .62, .46),
    ovenGlass: new THREE.MeshPhysicalMaterial({
      color: 0x263031, roughness: .18, metalness: .18, clearcoat: .9, clearcoatRoughness: .22
    }),
    enamel: material(0xe4d7be, .31, .08),
    terracotta: material(0xb7765d, .83),
    blueGlaze: new THREE.MeshPhysicalMaterial({
      color: 0x607a79, roughness: .31, clearcoat: .38, clearcoatRoughness: .29
    }),
    soil: material(0x4a3e31, .95),
    leaf: new THREE.MeshStandardMaterial({ color: 0x728750, side: THREE.DoubleSide, roughness: .73 }),
    rug: new THREE.MeshStandardMaterial({ map: weave, bumpMap: weave, bumpScale: .013, roughness: .96 }),
    thread: material(0xc7af8e, .94),
    shade: shadeTexture()
  };
}

const boxes = new Map();
const flatPlane = new THREE.PlaneGeometry(1, 1);

function mesh(parent, geometry, mat, x, y, z, cast = true) {
  const part = new THREE.Mesh(geometry, mat);
  part.position.set(x, y, z);
  part.castShadow = cast;
  part.receiveShadow = true;
  parent.add(part);
  return part;
}

function box(parent, mat, x, y, z, width, height, depth, round = .012, cast = true) {
  const radius = Math.min(round, width * .29, height * .29, depth * .29);
  const key = [width, height, depth, radius].join('/');
  if (!boxes.has(key)) {
    const geometry = radius > 0
      ? new RoundedBoxGeometry(width, height, depth, 1, radius)
      : new THREE.BoxGeometry(width, height, depth);
    boxes.set(key, geometry);
  }
  return mesh(parent, boxes.get(key), mat, x, y, z, cast);
}

function group(parent, x = 0, y = 0, z = 0) {
  const part = new THREE.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function vessel(parent, mat, profile, x, y, z, sides = 40) {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
  return mesh(parent, new THREE.LatheGeometry(points, sides), mat, x, y, z);
}

function tube(parent, mat, points, radius, segments = 21) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x,y,z)));
  return mesh(parent, new THREE.TubeGeometry(curve, segments, radius, 6, false), mat, 0, 0, 0);
}

function cylinder(parent, mat, x, y, z, radius, height, sides = 22) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, sides), mat, x, y, z);
}

function ring(parent, mat, x, y, z, radius, wire, flat = false) {
  const part = mesh(parent, new THREE.TorusGeometry(radius, wire, 7, 40), mat, x, y, z);
  if (flat) part.rotation.x = -Math.PI / 2;
  return part;
}

function shadow(parent, texture, x, z, width, depth, opacity = .44) {
  const mat = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false, opacity, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2
  });
  const decal = mesh(parent, flatPlane, mat, x, .014, z, false);
  decal.rotation.x = -Math.PI / 2;
  decal.scale.set(width, depth, 1);
  return decal;
}

function batchArchitecture(root) {
  root.updateMatrixWorld(true);
  const batches = new Map();
  const inverseRoot = root.matrixWorld.clone().invert();
  const relativeMatrix = new THREE.Matrix4();
  root.traverse(object => {
    if (!object.isMesh || object.isInstancedMesh || object.material.transparent) return;
    const attributes = object.geometry.attributes;
    if (!attributes.normal || !attributes.uv) return;
    const key = [object.material.uuid, +object.castShadow, +object.receiveShadow].join(':');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(object);
  });
  for (const parts of batches.values()) {
    if (parts.length < 3) continue;
    const copies = parts.map(part => {
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      relativeMatrix.multiplyMatrices(inverseRoot, part.matrixWorld);
      return geometry.applyMatrix4(relativeMatrix);
    });
    const merged = mergeGeometries(copies);
    for (const geometry of copies) geometry.dispose();
    const first = parts[0];
    mesh(root, merged, first.material, 0, 0, 0, first.castShadow).receiveShadow = first.receiveShadow;
    for (const part of parts) part.removeFromParent();
  }
}
