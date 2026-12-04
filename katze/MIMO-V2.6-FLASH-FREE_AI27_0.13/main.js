/* Katze in der Küche – Three.js (UMD, file:// kompatibel) */
(function () {
  'use strict';

  // ---------------------------------------------------------------- utilities
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function damp(current, target, lambda, dt) {
    return lerp(current, target, 1 - Math.exp(-lambda * dt));
  }

  // ---------------------------------------------------------------- renderer
  var app = document.getElementById('app');
  var stateLabel = document.getElementById('stateLabel');

  var renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  app.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1c2228);
  scene.fog = new THREE.Fog(0x1c2228, 18, 42);

  var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  var camBaseTarget = new THREE.Vector3(0.8, 0.9, 0.2);
  // low angle – cat seen from the side, kitchen behind
  var orbit = { yaw: 0.28, pitch: 0.18, dist: 6.6, dragging: false, lx: 0, ly: 0, moved: false };
  function applyCamera(t) {
    var sway = Math.sin(t * 0.35) * 0.025;
    var yaw = orbit.yaw + sway;
    var pitch = orbit.pitch + Math.sin(t * 0.22) * 0.01;
    var d = orbit.dist;
    var target = camBaseTarget;
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * d,
      target.y + Math.sin(pitch) * d,
      target.z + Math.cos(yaw) * Math.cos(pitch) * d
    );
    camera.position.x = clamp(camera.position.x, ROOM.minX + 0.6, ROOM.maxX - 0.6);
    camera.position.y = clamp(camera.position.y, 1.0, ROOM.h - 0.25);
    camera.position.z = clamp(camera.position.z, ROOM.minZ + 0.8, ROOM.maxZ - 0.5);
    camera.lookAt(target);
  }

  renderer.domElement.addEventListener('pointerdown', function (e) {
    orbit.dragging = true; orbit.lx = e.clientX; orbit.ly = e.clientY;
  });
  window.addEventListener('pointerup', function () { orbit.dragging = false; });
  window.addEventListener('pointermove', function (e) {
    if (!orbit.dragging) return;
    var dx = e.clientX - orbit.lx, dy = e.clientY - orbit.ly;
    orbit.lx = e.clientX; orbit.ly = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 4) orbit.moved = true;
    if (!orbit.moved) return;
    orbit.yaw -= dx * 0.005;
    orbit.pitch = clamp(orbit.pitch + dy * 0.004, 0.08, 1.1);
  });
  renderer.domElement.addEventListener('dblclick', function () {
    orbit.yaw = 0.28; orbit.pitch = 0.18; orbit.dist = 6.6;
  });
  renderer.domElement.addEventListener('wheel', function (e) {
    orbit.dist = clamp(orbit.dist + e.deltaY * 0.006, 4.5, 9.0);
  }, { passive: true });

  // ---------------------------------------------------------------- lights
  var hemi = new THREE.HemisphereLight(0xdfe9f5, 0x6b5a4a, 0.55);
  scene.add(hemi);

  var sun = new THREE.DirectionalLight(0xfff2dd, 1.35);
  sun.position.set(-4.5, 7.5, -3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  var windowLight = new THREE.PointLight(0xcfe6ff, 0.55, 14, 2);
  windowLight.position.set(-2, 2.1, -4.2);
  scene.add(windowLight);

  var lampLight = new THREE.PointLight(0xffe0b0, 0.85, 10, 2);
  lampLight.position.set(-2.0, 2.05, 1.0);
  lampLight.castShadow = false;
  scene.add(lampLight);

  // ---------------------------------------------------------------- textures
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return { c: c, x: c.getContext('2d') };
  }

  function furTexture(base, stripe, light) {
    var t = makeCanvas(256, 256);
    var x = t.x;
    x.fillStyle = base;
    x.fillRect(0, 0, 256, 256);
    // vertical tabby stripes
    for (var i = 0; i < 14; i++) {
      var sx = (i / 14) * 256 + rand(-6, 6);
      var w = rand(8, 18);
      var grad = x.createLinearGradient(sx, 0, sx + w, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, stripe);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = grad;
      x.beginPath();
      for (var y = 0; y <= 256; y += 16) {
        var wob = Math.sin(y * 0.08 + i) * 6;
        if (y === 0) x.moveTo(sx + wob, y);
        else x.lineTo(sx + wob, y);
      }
      for (var y2 = 256; y2 >= 0; y2 -= 16) {
        var wob2 = Math.sin(y2 * 0.08 + i) * 6;
        x.lineTo(sx + w + wob2, y2);
      }
      x.closePath();
      x.fill();
    }
    // noise
    for (var n = 0; n < 5000; n++) {
      x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      x.fillRect(rand(0, 256), rand(0, 256), 1.5, 1.5);
    }
    if (light) {
      x.fillStyle = light;
      x.globalAlpha = 0.25;
      x.fillRect(0, 180, 256, 76);
      x.globalAlpha = 1;
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function tileTexture() {
    var t = makeCanvas(512, 512);
    var x = t.x;
    x.fillStyle = '#cfc8bc';
    x.fillRect(0, 0, 512, 512);
    var size = 128;
    for (var ty = 0; ty < 4; ty++) {
      for (var tx = 0; tx < 4; tx++) {
        var ox = tx * size, oy = ty * size;
        var g = x.createLinearGradient(ox, oy, ox + size, oy + size);
        var v = rand(-8, 8);
        g.addColorStop(0, 'rgb(' + (214 + v) + ',' + (208 + v) + ',' + (196 + v) + ')');
        g.addColorStop(1, 'rgb(' + (198 + v) + ',' + (192 + v) + ',' + (180 + v) + ')');
        x.fillStyle = g;
        x.fillRect(ox + 3, oy + 3, size - 6, size - 6);
        // speckles
        for (var s = 0; s < 40; s++) {
          x.fillStyle = 'rgba(120,110,100,' + rand(0.03, 0.12) + ')';
          x.fillRect(ox + rand(4, size - 8), oy + rand(4, size - 8), rand(1, 3), rand(1, 3));
        }
      }
    }
    // grout
    x.strokeStyle = '#a89f92';
    x.lineWidth = 3;
    for (var i = 0; i <= 4; i++) {
      x.beginPath(); x.moveTo(i * size, 0); x.lineTo(i * size, 512); x.stroke();
      x.beginPath(); x.moveTo(0, i * size); x.lineTo(512, i * size); x.stroke();
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2.5);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function woodTexture(base, dark) {
    var t = makeCanvas(256, 256);
    var x = t.x;
    x.fillStyle = base;
    x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 40; i++) {
      x.strokeStyle = Math.random() > 0.5 ? dark : 'rgba(255,255,255,0.06)';
      x.lineWidth = rand(0.5, 2.5);
      x.beginPath();
      var y0 = rand(0, 256);
      x.moveTo(0, y0);
      for (var px = 0; px <= 256; px += 16) {
        x.lineTo(px, y0 + Math.sin(px * 0.04 + i) * rand(2, 8));
      }
      x.stroke();
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function wallTexture() {
    var t = makeCanvas(256, 256);
    var x = t.x;
    x.fillStyle = '#e8dcc8';
    x.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 3000; i++) {
      x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(140,120,90,0.05)';
      x.fillRect(rand(0, 256), rand(0, 256), 1.5, 1.5);
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function rugTexture() {
    var t = makeCanvas(256, 256);
    var x = t.x;
    x.fillStyle = '#8b3a3a';
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = '#d4b56a';
    x.lineWidth = 8;
    x.strokeRect(16, 16, 224, 224);
    x.lineWidth = 3;
    x.strokeRect(32, 32, 192, 192);
    x.fillStyle = '#c9a24a';
    for (var i = 0; i < 5; i++) {
      x.beginPath();
      x.arc(128, 128, 20 + i * 14, 0, Math.PI * 2);
      x.stroke();
    }
    for (var n = 0; n < 2500; n++) {
      x.fillStyle = 'rgba(0,0,0,0.08)';
      x.fillRect(rand(0, 256), rand(0, 256), 1.5, 1.5);
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ---------------------------------------------------------------- materials
  var MAT = {
    floor: new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.55, metalness: 0.05 }),
    wall: new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 0.92, metalness: 0 }),
    wallSide: new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.92 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTexture('#a8763e', '#7a5228'), roughness: 0.7, metalness: 0.05 }),
    woodDark: new THREE.MeshStandardMaterial({ map: woodTexture('#6e4423', '#4a2c14'), roughness: 0.75 }),
    woodLight: new THREE.MeshStandardMaterial({ map: woodTexture('#c9a06a', '#a87d48'), roughness: 0.7 }),
    counter: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.35, metalness: 0.2 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc5c9cf, roughness: 0.35, metalness: 0.45 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x8a8e95, roughness: 0.45, metalness: 0.35 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.5 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.45 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xbfe0f0, roughness: 0.1, metalness: 0.1,
      transparent: true, opacity: 0.35
    }),
    plantPot: new THREE.MeshStandardMaterial({ color: 0xb5651d, roughness: 0.8 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2f7a3a, roughness: 0.75, side: THREE.DoubleSide }),
    leafDark: new THREE.MeshStandardMaterial({ color: 0x1f5c2a, roughness: 0.75, side: THREE.DoubleSide }),
    bowl: new THREE.MeshStandardMaterial({ color: 0xd4574e, roughness: 0.4 }),
    food: new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 }),
    lampShade: new THREE.MeshStandardMaterial({
      color: 0xf0e6d2, roughness: 0.6, side: THREE.DoubleSide
    }),
    ballRed: new THREE.MeshStandardMaterial({ color: 0xd94040, roughness: 0.45 }),
    ballWhite: new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.45 }),
    cabinet: new THREE.MeshStandardMaterial({ map: woodTexture('#8b5e34', '#6a4426'), roughness: 0.65 }),
    handle: new THREE.MeshStandardMaterial({ color: 0xd0d4d8, roughness: 0.35, metalness: 0.5 })
  };

  // ---------------------------------------------------------------- helpers
  function mesh(geo, mat, x, y, z, opts) {
    opts = opts || {};
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    if (opts.rz) m.rotation.z = opts.rz;
    if (opts.sx || opts.sy || opts.sz) m.scale.set(opts.sx || 1, opts.sy || 1, opts.sz || 1);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    if (opts.parent) opts.parent.add(m);
    else scene.add(m);
    return m;
  }

  function box(w, h, d, mat, x, y, z, opts) {
    return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, opts);
  }

  function cyl(rt, rb, h, mat, x, y, z, opts) {
    return mesh(new THREE.CylinderGeometry(rt, rb, h, opts && opts.seg ? opts.seg : 16), mat, x, y, z, opts);
  }

  function sph(r, mat, x, y, z, opts) {
    return mesh(new THREE.SphereGeometry(r, opts && opts.seg ? opts.seg : 20, opts && opts.seg2 ? opts.seg2 : 14), mat, x, y, z, opts);
  }

  // ---------------------------------------------------------------- room
  var ROOM = { minX: -6, maxX: 6, minZ: -5, maxZ: 5, h: 3 };

  function buildRoom() {
    // floor
    var floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM.maxX - ROOM.minX, ROOM.maxZ - ROOM.minZ),
      MAT.floor
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    scene.add(floor);

    // ceiling
    var ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM.maxX - ROOM.minX, ROOM.maxZ - ROOM.minZ),
      MAT.ceiling
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, ROOM.h, 0);
    ceil.receiveShadow = true;
    scene.add(ceil);

    // walls (back = -z, left = -x, right = +x, front = +z partial with door)
    var wallGeoBack = new THREE.BoxGeometry(12, ROOM.h, 0.15);
    var back = new THREE.Mesh(wallGeoBack, MAT.wall);
    back.position.set(0, ROOM.h / 2, ROOM.minZ - 0.075);
    back.receiveShadow = true;
    scene.add(back);

    var left = new THREE.Mesh(new THREE.BoxGeometry(0.15, ROOM.h, 10), MAT.wallSide);
    left.position.set(ROOM.minX - 0.075, ROOM.h / 2, 0);
    left.receiveShadow = true;
    scene.add(left);

    var right = new THREE.Mesh(new THREE.BoxGeometry(0.15, ROOM.h, 10), MAT.wallSide);
    right.position.set(ROOM.maxX + 0.075, ROOM.h / 2, 0);
    right.receiveShadow = true;
    scene.add(right);

    // front wall with door opening (simple two segments + top)
    var fwY = ROOM.h / 2;
    var segW = 4.2;
    var fl = new THREE.Mesh(new THREE.BoxGeometry(segW, ROOM.h, 0.15), MAT.wallSide);
    fl.position.set(ROOM.minX + segW / 2, fwY, ROOM.maxZ + 0.075);
    fl.receiveShadow = true;
    scene.add(fl);
    var fr = new THREE.Mesh(new THREE.BoxGeometry(segW, ROOM.h, 0.15), MAT.wallSide);
    fr.position.set(ROOM.maxX - segW / 2, fwY, ROOM.maxZ + 0.075);
    fr.receiveShadow = true;
    scene.add(fr);
    var ftop = new THREE.Mesh(new THREE.BoxGeometry(12 - 2 * segW, ROOM.h - 2.1, 0.15), MAT.wallSide);
    ftop.position.set(0, 2.1 + (ROOM.h - 2.1) / 2, ROOM.maxZ + 0.075);
    scene.add(ftop);

    // door frame + door (open)
    box(0.12, 2.1, 0.2, MAT.woodDark, -(12 / 2 - segW), 1.05, ROOM.maxZ + 0.1);
    box(0.12, 2.1, 0.2, MAT.woodDark, (12 / 2 - segW), 1.05, ROOM.maxZ + 0.1);
    box(12 - 2 * segW, 0.12, 0.2, MAT.woodDark, 0, 2.1, ROOM.maxZ + 0.1);
    var door = box(1.7, 2.0, 0.06, MAT.wood, -2.6, 1.0, ROOM.maxZ + 0.35, { ry: 0.55 });

    // baseboards
    box(12, 0.12, 0.06, MAT.woodLight, 0, 0.06, ROOM.minZ + 0.03, { cast: false });
    box(0.06, 0.12, 10, MAT.woodLight, ROOM.minX + 0.03, 0.06, 0, { cast: false });
    box(0.06, 0.12, 10, MAT.woodLight, ROOM.maxX - 0.03, 0.06, 0, { cast: false });

    // window on back wall above sink
    var win = new THREE.Group();
    win.position.set(-2, 1.75, ROOM.minZ + 0.02);
    scene.add(win);
    box(1.9, 1.3, 0.08, MAT.woodLight, 0, 0, 0, { parent: win });
    box(1.7, 1.1, 0.1, MAT.glass, 0, 0, 0.02, { parent: win, cast: false });
    box(0.06, 1.1, 0.12, MAT.woodLight, 0, 0, 0.03, { parent: win });
    box(1.7, 0.06, 0.12, MAT.woodLight, 0, 0, 0.03, { parent: win });
    // sill
    box(2.1, 0.08, 0.25, MAT.woodLight, -2, 1.08, ROOM.minZ + 0.12);

    // sky glow behind window
    var sky = box(1.7, 1.1, 0.05, new THREE.MeshBasicMaterial({ color: 0x9ec8e8 }), -2, 1.75, ROOM.minZ - 0.05, { cast: false, receive: false });
  }

  // ---------------------------------------------------------------- kitchen furniture
  var obstacles = []; // {x1,z1,x2,z2, tag}
  function addObstacle(x1, z1, x2, z2, tag) {
    obstacles.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), tag: tag || '' });
  }

  function buildKitchen() {
    // ===== counter along back wall =====
    var cX1 = -4.6, cX2 = 2.6, cZ1 = -4.85, cZ2 = -4.15;
    var cH = 0.9;
    // cabinet body
    box(cX2 - cX1, cH - 0.04, cZ2 - cZ1, MAT.cabinet, (cX1 + cX2) / 2, (cH - 0.04) / 2, (cZ1 + cZ2) / 2);
    // countertop
    box(cX2 - cX1 + 0.06, 0.06, cZ2 - cZ1 + 0.06, MAT.counter, (cX1 + cX2) / 2, cH, (cZ1 + cZ2) / 2);
    // cabinet doors + handles
    var doorW = 0.72;
    for (var dx = cX1 + 0.45; dx < cX2 - 0.3; dx += doorW + 0.08) {
      var dw = Math.min(doorW, cX2 - 0.25 - dx);
      if (dw < 0.3) break;
      box(dw, cH - 0.16, 0.03, MAT.woodDark, dx + dw / 2, (cH - 0.12) / 2, cZ2 + 0.015);
      cyl(0.015, 0.015, 0.12, MAT.handle, dx + dw - 0.08, cH * 0.55, cZ2 + 0.05, { rz: Math.PI / 2 });
    }
    addObstacle(cX1 - 0.1, cZ1 - 0.1, cX2 + 0.1, cZ2 + 0.15, 'counter');

    // ===== upper cabinets =====
    var upH = 0.75, upY = 1.7;
    for (var ux = -4.3; ux < 1.8; ux += 1.15) {
      var uw = 1.05;
      box(uw, upH, 0.35, MAT.cabinet, ux + uw / 2, upY + upH / 2, ROOM.minZ + 0.2);
      box(uw - 0.1, upH - 0.1, 0.03, MAT.wood, ux + uw / 2, upY + upH / 2, ROOM.minZ + 0.38);
      cyl(0.012, 0.012, 0.1, MAT.handle, ux + uw - 0.15, upY + upH / 2, ROOM.minZ + 0.42, { rz: Math.PI / 2 });
    }

    // ===== sink (in counter) =====
    var sinkX = -2;
    box(0.9, 0.08, 0.55, MAT.steel, sinkX, cH + 0.01, -4.5);
    box(0.78, 0.1, 0.45, MAT.steelDark, sinkX, cH - 0.02, -4.5);
    // faucet
    cyl(0.03, 0.03, 0.35, MAT.steel, sinkX, cH + 0.22, -4.75);
    var spout = cyl(0.025, 0.025, 0.3, MAT.steel, sinkX, cH + 0.38, -4.62, { rx: Math.PI / 2.4 });
    sph(0.035, MAT.steel, sinkX, cH + 0.4, -4.5);

    // ===== stove =====
    var stoveX = 0.4;
    box(0.9, 0.06, 0.6, MAT.black, stoveX, cH + 0.05, -4.5);
    for (var b = 0; b < 4; b++) {
      var bx = stoveX - 0.2 + (b % 2) * 0.4;
      var bz = -4.65 + Math.floor(b / 2) * 0.3;
      cyl(0.1, 0.1, 0.015, MAT.steelDark, bx, cH + 0.09, bz, { seg: 20 });
      cyl(0.06, 0.06, 0.02, MAT.black, bx, cH + 0.1, bz, { seg: 16 });
    }
    // oven front
    box(0.85, 0.55, 0.04, MAT.steelDark, stoveX, 0.45, cZ2 + 0.03);
    box(0.7, 0.35, 0.02, MAT.black, stoveX, 0.42, cZ2 + 0.06);
    box(0.7, 0.04, 0.05, MAT.steel, stoveX, 0.75, cZ2 + 0.07);

    // ===== fridge =====
    var fX = 4.0, fZ = -4.35;
    var fridge = new THREE.Group();
    fridge.position.set(fX, 0, fZ);
    scene.add(fridge);
    box(1.0, 1.95, 0.75, MAT.steel, 0, 0.975, 0, { parent: fridge });
    // doors split
    box(0.96, 1.3, 0.04, MAT.steel, 0, 1.3, 0.38, { parent: fridge });
    box(0.96, 0.55, 0.04, MAT.steel, 0, 0.35, 0.38, { parent: fridge });
    box(0.04, 0.5, 0.06, MAT.handle, 0.4, 1.35, 0.42, { parent: fridge });
    box(0.04, 0.35, 0.06, MAT.handle, 0.4, 0.4, 0.42, { parent: fridge });
    // magnets
    box(0.08, 0.1, 0.02, new THREE.MeshStandardMaterial({ color: 0xe74c3c }), -0.2, 1.5, 0.41, { parent: fridge });
    box(0.07, 0.07, 0.02, new THREE.MeshStandardMaterial({ color: 0x3498db }), -0.05, 1.35, 0.41, { parent: fridge });
    box(0.06, 0.09, 0.02, new THREE.MeshStandardMaterial({ color: 0xf1c40f }), 0.15, 1.55, 0.41, { parent: fridge });
    addObstacle(fX - 0.55, fZ - 0.42, fX + 0.55, fZ + 0.45, 'fridge');

    // ===== table (left side – leaves open floor front/right for cat & user) =====
    var tX = -2.0, tZ = 1.0, tW = 1.9, tD = 1.15, tH = 0.76;
    box(tW, 0.06, tD, MAT.woodLight, tX, tH, tZ);
    // legs
    var legOff = 0.08;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
      box(0.09, tH, 0.09, MAT.woodDark,
        tX + p[0] * (tW / 2 - legOff - 0.04),
        tH / 2,
        tZ + p[1] * (tD / 2 - legOff - 0.04));
    });
    // stuff on table
    cyl(0.12, 0.1, 0.18, MAT.white, tX - 0.4, tH + 0.12, tZ - 0.2); // cup
    cyl(0.14, 0.14, 0.03, MAT.white, tX - 0.4, tH + 0.22, tZ - 0.2);
    box(0.3, 0.04, 0.22, MAT.white, tX + 0.35, tH + 0.05, tZ + 0.15, { ry: 0.3 }); // book/paper
    addObstacle(tX - tW / 2 - 0.15, tZ - tD / 2 - 0.15, tX + tW / 2 + 0.15, tZ + tD / 2 + 0.15, 'table');

    // ===== chairs =====
    function chair(x, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      scene.add(g);
      box(0.42, 0.05, 0.42, MAT.wood, 0, 0.45, 0, { parent: g });
      box(0.42, 0.5, 0.05, MAT.wood, 0, 0.72, -0.19, { parent: g });
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
        box(0.05, 0.45, 0.05, MAT.woodDark, p[0] * 0.17, 0.225, p[1] * 0.17, { parent: g });
      });
      return g;
    }
    chair(tX - 1.3, tZ, Math.PI / 2);
    chair(tX + 1.3, tZ, -Math.PI / 2);
    chair(tX, tZ - 1.0, 0);
    chair(tX, tZ + 1.0, Math.PI);
    addObstacle(tX - 1.55, tZ - 0.3, tX - 1.05, tZ + 0.3, 'chair');
    addObstacle(tX + 1.05, tZ - 0.3, tX + 1.55, tZ + 0.3, 'chair');
    addObstacle(tX - 0.3, tZ - 1.25, tX + 0.3, tZ - 0.75, 'chair');
    addObstacle(tX - 0.3, tZ + 0.75, tX + 0.3, tZ + 1.25, 'chair');

    // ===== rug under table =====
    var rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), MAT.rug);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(tX, 0.012, tZ);
    rug.receiveShadow = true;
    scene.add(rug);

    // ===== hanging lamp =====
    cyl(0.02, 0.02, 1.0, MAT.black, tX, 2.55, tZ);
    var shade = cyl(0.28, 0.4, 0.28, MAT.lampShade, tX, 2.0, tZ, { seg: 24 });
    lampLight.position.set(tX, 2.05, tZ);
    sph(0.07, new THREE.MeshStandardMaterial({
      color: 0xfff3d0, emissive: 0xffe6a0, emissiveIntensity: 0.9
    }), tX, 1.9, tZ, { cast: false });

    // ===== plant corner =====
    var pX = -5.1, pZ = -4.2;
    cyl(0.28, 0.22, 0.4, MAT.plantPot, pX, 0.2, pZ, { seg: 18 });
    cyl(0.3, 0.3, 0.05, MAT.plantPot, pX, 0.4, pZ, { seg: 18 });
    for (var li = 0; li < 14; li++) {
      var ang = rand(0, Math.PI * 2);
      var h = rand(0.35, 0.85);
      var leaf = sph(0.16, li % 2 ? MAT.leaf : MAT.leafDark,
        pX + Math.cos(ang) * rand(0.05, 0.28),
        0.45 + h,
        pZ + Math.sin(ang) * rand(0.05, 0.28),
        { sx: 0.5, sy: 1.4, sz: 0.5, ry: ang, seg: 10, seg2: 8 });
      leaf.rotation.z = rand(-0.5, 0.5);
    }
    addObstacle(pX - 0.4, pZ - 0.4, pX + 0.4, pZ + 0.4, 'plant');

    // ===== food bowl =====
    var bowlX = -3.6, bowlZ = -3.3;
    var bowlG = new THREE.Group();
    bowlG.position.set(bowlX, 0, bowlZ);
    scene.add(bowlG);
    var bowlMesh = cyl(0.22, 0.16, 0.1, MAT.bowl, 0, 0.05, 0, { seg: 24, parent: bowlG });
    cyl(0.18, 0.14, 0.06, MAT.food, 0, 0.08, 0, { seg: 20, parent: bowlG });
    // kibble
    for (var ki = 0; ki < 16; ki++) {
      var ka = rand(0, Math.PI * 2), kr = rand(0, 0.12);
      sph(0.025, MAT.food, Math.cos(ka) * kr, 0.11, Math.sin(ka) * kr,
        { parent: bowlG, seg: 8, seg2: 6, sx: 1.2, sy: 0.7, sz: 1 });
    }

    // ===== toy ball =====
    var ballG = new THREE.Group();
    ballG.position.set(2.6, 0.14, 3.0);
    scene.add(ballG);
    sph(0.14, MAT.ballRed, 0, 0, 0, { parent: ballG, seg: 20, seg2: 14 });
    // white stripe
    var stripe = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24), MAT.ballWhite);
    stripe.rotation.x = rand(0, Math.PI);
    stripe.rotation.y = rand(0, Math.PI);
    ballG.add(stripe);
    var stripe2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 24), MAT.ballWhite);
    stripe2.rotation.x = rand(0, Math.PI);
    stripe2.rotation.y = rand(0, Math.PI);
    ballG.add(stripe2);

    // ===== trash bin =====
    cyl(0.2, 0.16, 0.5, MAT.steelDark, 5.2, 0.25, -2.5, { seg: 16 });
    cyl(0.22, 0.22, 0.04, MAT.steel, 5.2, 0.52, -2.5, { seg: 16 });
    addObstacle(5.0, -2.7, 5.4, -2.3, 'bin');

    // ===== shelf with jars =====
    box(1.6, 0.05, 0.3, MAT.woodLight, -5.2, 1.5, 1.5, { ry: Math.PI / 2 });
    // attach to left wall: actually place along left wall
    // (reposition)
    // jars
    var jarColors = [0xc0392b, 0x27ae60, 0xf39c12, 0x8e44ad];
    for (var ji = 0; ji < 4; ji++) {
      var jmat = new THREE.MeshStandardMaterial({
        color: jarColors[ji], roughness: 0.3, transparent: true, opacity: 0.85
      });
      cyl(0.08, 0.08, 0.2, jmat, 0.8 + ji * 0.35, 1.62, -4.55, { seg: 14 });
      cyl(0.085, 0.085, 0.03, MAT.handle, 0.8 + ji * 0.35, 1.73, -4.55, { seg: 14 });
    }

    // window plant on sill
    cyl(0.1, 0.08, 0.14, MAT.plantPot, -2.5, 1.2, ROOM.minZ + 0.15, { seg: 14 });
    for (var si = 0; si < 6; si++) {
      sph(0.08, MAT.leaf, -2.5 + rand(-0.08, 0.08), 1.32 + rand(0, 0.1), ROOM.minZ + 0.15 + rand(-0.05, 0.05),
        { sx: 0.6, sy: 1.2, sz: 0.6, seg: 8, seg2: 6 });
    }

    return {
      bowl: { x: bowlX, z: bowlZ, group: bowlG },
      ball: { group: ballG, pos: ballG.position, vel: new THREE.Vector3(), r: 0.14 },
      table: { x: tX, z: tZ, y: tH + 0.03, w: tW, d: tD }
    };
  }

  // ---------------------------------------------------------------- cat
  var furTex = furTexture('#e09845', 'rgba(80,40,10,0.5)', null);
  var furTexLight = furTexture('#f0c070', 'rgba(140,90,40,0.3)', null);
  // subtle short-fur noise without pole-unfriendly stripes
  function furNoise(base) {
    var t = makeCanvas(128, 128);
    var x = t.x;
    x.fillStyle = base;
    x.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 4000; i++) {
      x.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
      x.fillRect(rand(0, 128), rand(0, 128), 1.5, 1.5);
    }
    // soft tabby bands (horizontal on UV = around body)
    for (var b = 0; b < 6; b++) {
      var y = rand(10, 118);
      x.fillStyle = 'rgba(90,50,15,0.18)';
      x.fillRect(0, y, 128, rand(4, 10));
    }
    var tex = new THREE.CanvasTexture(t.c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }
  var furBodyTex = furNoise('#e09845');
  var furHeadTex = furNoise('#e6a050');

  var MAT_CAT = {
    orange: new THREE.MeshStandardMaterial({ map: furBodyTex, roughness: 0.92, metalness: 0 }),
    orangeLight: new THREE.MeshStandardMaterial({ map: furHeadTex, roughness: 0.92 }),
    headOrange: new THREE.MeshStandardMaterial({ map: furHeadTex, roughness: 0.92 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.9 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xf0a0a8, roughness: 0.6 }),
    nose: new THREE.MeshStandardMaterial({ color: 0xe87b84, roughness: 0.45 }),
    eye: new THREE.MeshStandardMaterial({
      color: 0x6dbf3c, roughness: 0.15, metalness: 0.1,
      emissive: 0x1a3a10, emissiveIntensity: 0.25
    }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.2 }),
    eyeShine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    whisker: new THREE.MeshStandardMaterial({ color: 0xf5f0e8, roughness: 0.5 }),
    claw: new THREE.MeshStandardMaterial({ color: 0xe8e0d4, roughness: 0.4 })
  };

  function buildCat() {
    var root = new THREE.Group();
    root.position.set(1.6, 0, 1.4);
    scene.add(root);

    var bodyG = new THREE.Group();
    bodyG.position.y = 0.34;
    root.add(bodyG);

    // body – elongated ellipsoid (more cat-like profile)
    var body = sph(0.28, MAT_CAT.orange, 0, 0, 0, {
      parent: bodyG, sx: 0.92, sy: 0.82, sz: 1.7, seg: 28, seg2: 20
    });
    // white belly/chest
    var belly = sph(0.22, MAT_CAT.white, 0, -0.07, 0.05, {
      parent: bodyG, sx: 0.8, sy: 0.65, sz: 1.5, seg: 20, seg2: 14
    });
    // chest fluff
    sph(0.16, MAT_CAT.white, 0, 0.0, 0.4, {
      parent: bodyG, sx: 0.85, sy: 0.95, sz: 0.65, seg: 16, seg2: 12
    });

    // head
    var headG = new THREE.Group();
    headG.position.set(0, 0.14, 0.58);
    bodyG.add(headG);

    var head = sph(0.185, MAT_CAT.headOrange, 0, 0, 0, {
      parent: headG, sx: 1.0, sy: 0.92, sz: 0.95, seg: 26, seg2: 18
    });
    // muzzle
    sph(0.1, MAT_CAT.white, 0, -0.04, 0.12, {
      parent: headG, sx: 1.2, sy: 0.75, sz: 0.85, seg: 16, seg2: 12
    });
    // nose
    var nose = sph(0.028, MAT_CAT.nose, 0, -0.015, 0.18, {
      parent: headG, sx: 1.2, sy: 0.8, sz: 0.7, seg: 10, seg2: 8
    });
    // mouth line
    var mouth = box(0.01, 0.03, 0.01, MAT_CAT.pupil, 0, -0.05, 0.16, { parent: headG, cast: false });

    // eyes
    function eye(sx) {
      var eg = new THREE.Group();
      eg.position.set(sx * 0.07, 0.03, 0.13);
      headG.add(eg);
      sph(0.048, MAT_CAT.eye, 0, 0, 0, { parent: eg, seg: 14, seg2: 10, sx: 1, sy: 1.1, sz: 0.7 });
      // pupil (vertical slit-ish – use scaled sphere)
      sph(0.022, MAT_CAT.pupil, 0, 0, 0.03, { parent: eg, seg: 10, seg2: 8, sx: 0.5, sy: 1.25, sz: 0.5 });
      sph(0.011, MAT_CAT.eyeShine, 0.014, 0.016, 0.042, { parent: eg, seg: 8, seg2: 6, cast: false, receive: false });
      // eyelid rim
      sph(0.052, MAT_CAT.orange, 0, 0.008, -0.004, { parent: eg, seg: 14, seg2: 10, sx: 1.05, sy: 1.0, sz: 0.55 });
      return eg;
    }
    var eyeL = eye(-1);
    var eyeR = eye(1);

    // ears
    function ear(sx) {
      var earG = new THREE.Group();
      earG.position.set(sx * 0.1, 0.13, -0.01);
      earG.rotation.z = sx * -0.4;
      earG.rotation.x = -0.2;
      headG.add(earG);
      var outer = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.13, 12), MAT_CAT.orange);
      outer.castShadow = true;
      earG.add(outer);
      var inner = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.085, 10), MAT_CAT.pink);
      inner.position.set(0, 0.01, 0.018);
      inner.scale.set(1, 1, 0.6);
      earG.add(inner);
      return earG;
    }
    var earL = ear(-1);
    var earR = ear(1);

    // whiskers
    function whiskers(sx) {
      var wg = new THREE.Group();
      wg.position.set(sx * 0.05, -0.03, 0.13);
      headG.add(wg);
      for (var i = 0; i < 3; i++) {
        var len = rand(0.13, 0.18);
        var w = cyl(0.0025, 0.0025, len, MAT_CAT.whisker, sx * 0.01, -0.005 + i * 0.02, 0, {
          parent: wg, rz: sx * (Math.PI / 2 + rand(-0.3, 0.25)), ry: sx * rand(-0.45, -0.1),
          seg: 5, cast: false
        });
        w.rotation.x = rand(-0.15, 0.15);
      }
    }
    whiskers(-1);
    whiskers(1);

    // legs – pivot at hip/shoulder
    function leg(x, z, front) {
      var pivot = new THREE.Group();
      pivot.position.set(x, -0.08, z);
      bodyG.add(pivot);
      // upper
      cyl(0.065, 0.055, 0.18, MAT_CAT.orange, 0, -0.09, 0, { parent: pivot, seg: 12 });
      // lower
      cyl(0.05, 0.045, 0.16, MAT_CAT.orange, 0, -0.25, 0.01, { parent: pivot, seg: 12 });
      // paw (white socks)
      var paw = sph(0.06, MAT_CAT.white, 0, -0.33, 0.03, {
        parent: pivot, sx: 1.1, sy: 0.7, sz: 1.3, seg: 12, seg2: 8
      });
      return pivot;
    }
    var legFL = leg(-0.13, 0.28, true);
    var legFR = leg(0.13, 0.28, true);
    var legBL = leg(-0.14, -0.22, false);
    var legBR = leg(0.14, -0.22, false);

    // tail – chain
    var tailRoot = new THREE.Group();
    tailRoot.position.set(0, 0.1, -0.45);
    bodyG.add(tailRoot);
    var tailSegs = [];
    var prev = tailRoot;
    for (var ti = 0; ti < 9; ti++) {
      var seg = new THREE.Group();
      seg.position.set(0, ti === 0 ? 0.05 : 0.08, ti === 0 ? -0.02 : -0.01);
      prev.add(seg);
      var r = lerp(0.06, 0.028, ti / 8);
      var m = sph(r, ti >= 7 ? MAT_CAT.white : MAT_CAT.orange, 0, 0, 0, {
        parent: seg, sx: 1, sy: 1, sz: 1.2, seg: 10, seg2: 8
      });
      tailSegs.push(seg);
      prev = seg;
    }

    // hitbox (invisible, generous for clicking)
    var hit = sph(0.6, new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0, depthWrite: false
    }), 0, 0.4, 0, { parent: root, seg: 8, seg2: 6, cast: false, receive: false });
    hit.name = 'catHit';

    return {
      root: root,
      bodyG: bodyG,
      headG: headG,
      eyeL: eyeL, eyeR: eyeR,
      earL: earL, earR: earR,
      legs: [legFL, legFR, legBL, legBR],
      tailSegs: tailSegs,
      tailRoot: tailRoot,
      hit: hit,
      walkPhase: 0,
      blink: 0,
      blinkTimer: rand(1, 4),
      baseY: 0.34
    };
  }

  // ---------------------------------------------------------------- world setup
  buildRoom();
  var world = buildKitchen();
  var cat = buildCat();

  // ---------------------------------------------------------------- cat AI
  var CatState = {
    WANDER: 'wander',
    FOLLOW: 'follow',
    STAY: 'stay',
    INTERACT: 'interact'
  };

  var ai = {
    state: CatState.WANDER,
    stateTime: 0,
    stayTimer: 0,
    speed: 0,
    facing: 0,           // current yaw
    targetFacing: 0,
    waypoint: new THREE.Vector3(),
    hasWaypoint: false,
    pauseTimer: 0.2,
    interactTarget: null,
    interactPhase: 'go', // go | act
    interactTimer: 0,
    ballChase: false,
    jumpY: 0,
    jumpV: 0,
    onTable: false,
    idleAnim: null,
    lastLabel: ''
  };

  function setState(s) {
    if (ai.state === s) return;
    ai.state = s;
    ai.stateTime = 0;
    updateStateLabel();
  }

  function updateStateLabel() {
    var label;
    switch (ai.state) {
      case CatState.WANDER:
        label = 'Zustand: Erkundet die Küche';
        break;
      case CatState.FOLLOW:
        label = 'Zustand: Kommt auf dich zu …';
        break;
      case CatState.STAY:
        label = 'Zustand: Bleibt 5 Sekunden bei dir';
        break;
      case CatState.INTERACT:
        label = 'Zustand: Interagiert mit ' + (ai.interactTarget ? ai.interactTarget.name : 'Gegenstand');
        break;
      default:
        label = 'Zustand: …';
    }
    if (label !== ai.lastLabel) {
      stateLabel.textContent = label;
      ai.lastLabel = label;
    }
  }

  function isBlocked(x, z, pad) {
    pad = pad == null ? 0.28 : pad;
    if (x < ROOM.minX + 0.35 || x > ROOM.maxX - 0.35 ||
        z < ROOM.minZ + 0.35 || z > ROOM.maxZ - 0.35) return true;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      if (x > o.x1 - pad && x < o.x2 + pad &&
          z > o.z1 - pad && z < o.z2 + pad) return true;
    }
    return false;
  }

  function randomWaypoint() {
    for (var tries = 0; tries < 40; tries++) {
      var x = rand(ROOM.minX + 1, ROOM.maxX - 1);
      var z = rand(ROOM.minZ + 1.2, ROOM.maxZ - 1.2);
      if (!isBlocked(x, z, 0.4)) {
        ai.waypoint.set(x, 0, z);
        ai.hasWaypoint = true;
        return true;
      }
    }
    ai.hasWaypoint = false;
    return false;
  }

  // interact points near objects (outside obstacle padding)
  var interactSpots = [
    { name: 'Fressnapf', type: 'bowl', x: world.bowl.x + 0.45, z: world.bowl.z + 0.35, look: [world.bowl.x, world.bowl.z], dur: 4.5 },
    { name: 'Spielball', type: 'ball', x: world.ball.pos.x + 0.5, z: world.ball.pos.z + 0.4, look: null, dur: 6 },
    { name: 'Stuhl', type: 'chair', x: -2.0 - 1.75, z: 1.0, look: [-2.0 - 1.3, 1.0], dur: 4 },
    { name: 'Pflanze', type: 'plant', x: -5.1 + 0.7, z: -4.2 + 0.7, look: [-5.1, -4.2], dur: 3.5 },
    { name: 'Teppich', type: 'rug', x: -2.0 + 1.4, z: 1.0 + 1.7, look: [-2.0, 1.0], dur: 4 },
    { name: 'Kühlschrank', type: 'fridge', x: 4.0, z: -4.35 + 1.0, look: [4.0, -4.35], dur: 3.5 }
  ];

  function pickInteract() {
    var pool = interactSpots.filter(function (s) {
      return !isBlocked(s.x, s.z, 0.2);
    });
    if (!pool.length) pool = interactSpots;
    return pool[randInt(0, pool.length - 1)];
  }

  function getUserPoint() {
    // Open floor, mid-frame for the low camera (not under the camera).
    var open = [
      [1.2, 0.6], [2.0, 0.4], [0.6, 1.0], [2.6, 0.8],
      [1.6, 1.4], [3.0, 1.4], [0.4, 1.8], [2.2, 1.8],
      [3.2, 0.4], [1.0, 2.2], [2.8, 2.2], [1.8, 0.0]
    ];
    for (var i = 0; i < open.length; i++) {
      var cx = open[i][0], cz = open[i][1];
      if (cx < ROOM.minX + 0.8 || cx > ROOM.maxX - 0.8) continue;
      if (cz < ROOM.minZ + 1 || cz > ROOM.maxZ - 0.7) continue;
      if (!isBlocked(cx, cz, 0.32)) {
        return new THREE.Vector3(cx, 0, cz);
      }
    }
    return new THREE.Vector3(1.5, 0, 0.8);
  }

  function triggerFollow() {
    ai.hasWaypoint = false;
    ai.pauseTimer = 0;
    ai.onTable = false;
    ai.jumpY = 0;
    cat.root.position.y = 0;
    setState(CatState.FOLLOW);
    // little happy hop
    ai.jumpV = 2.2;
  }

  // movement with sliding obstacle avoidance
  function moveToward(target, speed, dt) {
    var pos = cat.root.position;
    var dx = target.x - pos.x;
    var dz = target.z - pos.z;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.001) { ai.speed = 0; return dist; }
    var nx = dx / dist, nz = dz / dist;
    var step = Math.min(speed * dt, dist);

    var nextX = pos.x + nx * step;
    var nextZ = pos.z + nz * step;

    if (!isBlocked(nextX, nextZ, 0.26)) {
      pos.x = nextX;
      pos.z = nextZ;
      ai.speed = speed;
    } else if (!isBlocked(nextX, pos.z, 0.26)) {
      pos.x = nextX;
      ai.speed = speed * 0.7;
    } else if (!isBlocked(pos.x, nextZ, 0.26)) {
      pos.z = nextZ;
      ai.speed = speed * 0.7;
    } else {
      // stuck – perpendicular slide
      var px = -nz, pz = nx;
      var sx = pos.x + px * step, sz = pos.z + pz * step;
      if (!isBlocked(sx, sz, 0.26)) {
        pos.x = sx; pos.z = sz; ai.speed = speed * 0.6;
      } else {
        ai.speed = 0;
        ai.hasWaypoint = false;
      }
    }

    // face movement
    if (ai.speed > 0.05) {
      ai.targetFacing = Math.atan2(nx, nz);
    }
    return dist;
  }

  function faceToward(x, z, dt, rate) {
    ai.targetFacing = Math.atan2(x - cat.root.position.x, z - cat.root.position.z);
  }

  // ---------------------------------------------------------------- ball physics
  function updateBall(dt) {
    var b = world.ball;
    var p = b.pos;
    var v = b.vel;
    p.x += v.x * dt;
    p.z += v.z * dt;
    // walls
    if (p.x < ROOM.minX + 0.3) { p.x = ROOM.minX + 0.3; v.x *= -0.7; }
    if (p.x > ROOM.maxX - 0.3) { p.x = ROOM.maxX - 0.3; v.x *= -0.7; }
    if (p.z < ROOM.minZ + 0.3) { p.z = ROOM.minZ + 0.3; v.z *= -0.7; }
    if (p.z > ROOM.maxZ - 0.3) { p.z = ROOM.maxZ - 0.3; v.z *= -0.7; }
    // obstacles
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var pad = b.r + 0.05;
      if (p.x > o.x1 - pad && p.x < o.x2 + pad && p.z > o.z1 - pad && p.z < o.z2 + pad) {
        // push out
        var cx = clamp(p.x, o.x1, o.x2);
        var cz = clamp(p.z, o.z1, o.z2);
        var ox = p.x - cx, oz = p.z - cz;
        var d = Math.sqrt(ox * ox + oz * oz) || 0.001;
        // if inside, push from nearest edge
        if (d < pad) {
          p.x += (ox / d) * (pad - d + 0.02);
          p.z += (oz / d) * (pad - d + 0.02);
          var dot = v.x * (ox / d) + v.z * (oz / d);
          if (dot < 0) {
            v.x -= 1.5 * dot * (ox / d);
            v.z -= 1.5 * dot * (oz / d);
          }
        }
      }
    }
    // friction
    var f = Math.exp(-2.2 * dt);
    v.x *= f;
    v.z *= f;
    if (Math.abs(v.x) < 0.02) v.x = 0;
    if (Math.abs(v.z) < 0.02) v.z = 0;
    // roll
    var speed = Math.sqrt(v.x * v.x + v.z * v.z);
    if (speed > 0.01) {
      b.group.rotation.x += (v.z / b.r) * dt;
      b.group.rotation.z -= (v.x / b.r) * dt;
    }
  }

  function kickBall(fromX, fromZ, power) {
    var b = world.ball;
    var dx = b.pos.x - fromX;
    var dz = b.pos.z - fromZ;
    var d = Math.sqrt(dx * dx + dz * dz) || 1;
    b.vel.x = (dx / d) * power + rand(-0.3, 0.3);
    b.vel.z = (dz / d) * power + rand(-0.3, 0.3);
  }

  // ---------------------------------------------------------------- AI update
  function updateCatAI(realDt, animDt) {
    var dt = realDt; // gameplay timers use wall-clock
    ai.stateTime += dt;
    var pos = cat.root.position;

    switch (ai.state) {
      case CatState.WANDER: {
        if (ai.pauseTimer > 0) {
          ai.pauseTimer -= dt;
          ai.speed = 0;
          // occasional look around
          ai.targetFacing += Math.sin(ai.stateTime * 1.3) * dt * 0.6;
          break;
        }
        if (!ai.hasWaypoint) {
          if (Math.random() < 0.2) {
            ai.pauseTimer = rand(0.6, 1.8);
            ai.idleAnim = Math.random() < 0.5 ? 'groom' : null;
          } else {
            randomWaypoint();
            ai.idleAnim = null;
          }
          break;
        }
        var d = moveToward(ai.waypoint, 1.4, dt);
        if (d < 0.35 || ai.stateTime > 10) {
          ai.hasWaypoint = false;
          ai.pauseTimer = rand(0.4, 1.5);
          ai.stateTime = 0;
        }
        break;
      }

      case CatState.FOLLOW: {
        var userP = getUserPoint();
        var fd = moveToward(userP, 2.3, dt);
        if (fd < 0.85) {
          ai.speed = 0;
          setState(CatState.STAY);
          ai.stayTimer = 5.0;
          // sit facing camera
          faceToward(camera.position.x, camera.position.z, dt);
        }
        break;
      }

      case CatState.STAY: {
        ai.stayTimer -= dt;
        ai.speed = 0;
        // sit facing the camera, gentle sway
        faceToward(camera.position.x, camera.position.z, dt);
        ai.targetFacing = Math.atan2(
          camera.position.x - pos.x,
          camera.position.z - pos.z
        ) + Math.sin(ai.stateTime * 1.5) * 0.1;
        // head looks slightly up toward camera
        if (ai.stayTimer <= 0) {
          ai.interactTarget = pickInteract();
          ai.interactPhase = 'go';
          ai.interactTimer = 0;
          ai.onTable = false;
          setState(CatState.INTERACT);
        }
        break;
      }

      case CatState.INTERACT: {
        var spot = ai.interactTarget;
        if (!spot) { setState(CatState.WANDER); break; }

        if (ai.interactPhase === 'go') {
          var tx = spot.x, tz = spot.z;
          // ball target moves
          if (spot.type === 'ball') {
            tx = world.ball.pos.x + 0.55;
            tz = world.ball.pos.z + 0.45;
          }
          var idist = moveToward(new THREE.Vector3(tx, 0, tz), 1.6, dt);
          if (spot.look) faceToward(spot.look[0], spot.look[1], dt);
          if (idist < 0.4 || ai.stateTime > 12) {
            ai.interactPhase = 'act';
            ai.interactTimer = 0;
            ai.stateTime = 0;
            ai.speed = 0;
          }
        } else {
          ai.interactTimer += dt;
          ai.speed = 0;
          performInteract(spot, dt);
          if (ai.interactTimer > spot.dur) {
            // ball: keep chasing a bit handled inside; else done
            if (spot.type === 'ball' && ai.interactTimer < spot.dur + 2 && Math.random() > 0.02) {
              // stay in interact, re-go if ball rolled away
              var bdx = world.ball.pos.x - pos.x;
              var bdz = world.ball.pos.z - pos.z;
              if (bdx * bdx + bdz * bdz > 1.2) {
                ai.interactPhase = 'go';
                ai.stateTime = 0;
              }
            } else {
              ai.interactTarget = null;
              ai.onTable = false;
              setState(CatState.WANDER);
              ai.pauseTimer = rand(0.5, 2);
              randomWaypoint();
            }
          }
        }
        break;
      }
    }

    // jump / vertical (for chair/table interactions)
    if (ai.jumpV !== 0 || ai.jumpY > 0) {
      ai.jumpV -= 9.5 * animDt;
      ai.jumpY += ai.jumpV * animDt;
      if (ai.jumpY <= 0) {
        ai.jumpY = 0;
        ai.jumpV = 0;
      }
    }
    pos.y = ai.jumpY;

    // smooth facing
    var cur = cat.root.rotation.y;
    var target = ai.targetFacing;
    var diff = ((target - cur + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    cat.root.rotation.y = cur + diff * Math.min(1, animDt * 10);
  }

  function performInteract(spot, dt) {
    var t = ai.interactTimer;
    switch (spot.type) {
      case 'bowl': {
        // head down munching – handled in animation via eatWeight
        cat._eat = Math.min(1, t * 3) * Math.min(1, (spot.dur - t) * 3 + 0.3);
        break;
      }
      case 'ball': {
        cat._play = 1;
        // swipe / kick
        if (t > 0.4 && Math.random() < dt * 2.5) {
          kickBall(cat.root.position.x, cat.root.position.z, rand(1.5, 3.2));
          ai.jumpV = 1.6;
        }
        // face ball
        faceToward(world.ball.pos.x, world.ball.pos.z, dt);
        break;
      }
      case 'chair':
      case 'table': {
        // jump onto chair seat area near table
        if (t < 0.5 && ai.jumpY === 0 && ai.jumpV === 0 && !ai.onTable) {
          ai.jumpV = 3.4;
        }
        if (ai.jumpY > 0.05 && ai.jumpY < 0.4) {
          // rising – move slightly toward chair seat
          var sx = spot.x, sz = spot.z;
          cat.root.position.x = damp(cat.root.position.x, sx, 4, dt);
          cat.root.position.z = damp(cat.root.position.z, sz, 4, dt);
        }
        if (ai.jumpY === 0 && t > 0.6 && !ai.onTable && ai.jumpV === 0) {
          // landed on floor next to chair – jump up onto seat
          ai.jumpV = 3.8;
          ai._chairHop = true;
        }
        if (ai._chairHop && ai.jumpY > 0.35) {
          cat.root.position.x = damp(cat.root.position.x, spot.x + 0.1, 6, dt);
          cat.root.position.z = damp(cat.root.position.z, spot.z, 6, dt);
        }
        if (ai._chairHop && ai.jumpY === 0 && ai.jumpV === 0 && t > 1.2) {
          // second landing – sit on chair (raise base)
          ai.onTable = true;
          ai._chairHop = false;
          ai.jumpY = 0.42;
          ai.jumpV = 0;
        }
        if (ai.onTable) {
          ai.jumpY = damp(ai.jumpY, 0.42, 8, dt);
          if (t > spot.dur - 1.2) {
            // jump down
            ai.onTable = false;
            ai.jumpV = 1.5;
          }
        }
        break;
      }
      case 'plant': {
        // sniff – head close to plant (head lowered via _sniff)
        cat._sniff = Math.min(1, t * 4) * Math.min(1, (spot.dur - t) * 4 + 0.2);
        faceToward(spot.look[0], spot.look[1], dt);
        // small steps closer
        if (t < 1) {
          moveToward(new THREE.Vector3(spot.look[0] + 0.55, 0, spot.look[1] + 0.55), 0.5, dt);
        }
        break;
      }
      case 'rug': {
        // roll / rub
        cat._roll = Math.sin(t * 4) * Math.min(1, t * 2);
        break;
      }
      case 'fridge': {
        cat._sniff = Math.min(1, t * 3);
        faceToward(spot.look[0], spot.look[1], dt);
        // paw at fridge
        if (Math.random() < dt * 3) ai.targetFacing += rand(-0.3, 0.3);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- cat animation
  function animateCat(dt, time) {
    var c = cat;
    var moving = ai.speed > 0.12;
    var runFactor = clamp(ai.speed / 2.0, 0.4, 1.3);

    // walk cycle
    if (moving) {
      c.walkPhase += dt * (6 + ai.speed * 7);
    } else {
      c.walkPhase += dt * 1.2; // idle breathing phase
    }

    var amp = moving ? 0.55 * runFactor : 0.04;
    var ph = c.walkPhase;

    // legs: FL, FR, BL, BR – diagonal pairs
    c.legs[0].rotation.x = Math.sin(ph) * amp;
    c.legs[1].rotation.x = Math.sin(ph + Math.PI) * amp;
    c.legs[2].rotation.x = Math.sin(ph + Math.PI) * amp * 0.9;
    c.legs[3].rotation.x = Math.sin(ph) * amp * 0.9;

    // body bob & roll
    var bob = moving ? Math.abs(Math.sin(ph)) * 0.025 * runFactor : Math.sin(time * 2) * 0.006;
    c.bodyG.position.y = c.baseY + bob + (ai.state === CatState.STAY ? -0.04 : 0);
    c.bodyG.rotation.z = moving ? Math.sin(ph) * 0.04 : 0;
    c.bodyG.rotation.x = moving ? -0.03 * runFactor : 0;

    // sit pose when staying
    if (ai.state === CatState.STAY) {
      c.bodyG.rotation.x = damp(c.bodyG.rotation.x, 0.15, 6, dt);
      c.bodyG.position.y = damp(c.bodyG.position.y, c.baseY - 0.07, 6, dt);
      // front legs straight, back tucked
      c.legs[0].rotation.x = damp(c.legs[0].rotation.x, -0.15, 8, dt);
      c.legs[1].rotation.x = damp(c.legs[1].rotation.x, -0.15, 8, dt);
      c.legs[2].rotation.x = damp(c.legs[2].rotation.x, 0.9, 8, dt);
      c.legs[3].rotation.x = damp(c.legs[3].rotation.x, 0.9, 8, dt);
    }

    // interactions modifiers
    var eat = c._eat || 0;
    var sniff = c._sniff || 0;
    var roll = c._roll || 0;
    var play = c._play || 0;
    c._eat = Math.max(0, eat - dt * 0.5);
    c._sniff = Math.max(0, sniff - dt * 0.5);
    c._play = Math.max(0, play - dt * 0.4);
    if (ai.interactTarget && ai.interactPhase === 'act') {
      // keep weights alive during act
      if (ai.interactTarget.type === 'bowl') c._eat = eat;
      if (ai.interactTarget.type === 'plant' || ai.interactTarget.type === 'fridge') c._sniff = sniff;
      if (ai.interactTarget.type === 'ball') c._play = play;
      if (ai.interactTarget.type === 'rug') c._roll = roll;
    } else {
      c._roll = 0;
    }

    // head: sniff lowers, eat bobs
    var headY = 0.16;
    var headRX = 0;
    if (sniff > 0.01) {
      headY -= sniff * 0.1;
      headRX += sniff * 0.45;
    }
    if (eat > 0.01) {
      headY -= eat * 0.12;
      headRX += eat * 0.5;
      // munch bob
      headY += Math.abs(Math.sin(time * 14)) * 0.02 * eat;
    }
    if (ai.state === CatState.STAY) {
      // look up at camera
      headRX = damp(headRX, -0.35, 5, dt);
      headY = damp(headY, 0.2, 5, dt);
    }
    c.headG.position.y = damp(c.headG.position.y, headY, 8, dt);
    c.headG.rotation.x = damp(c.headG.rotation.x, headRX, 8, dt);
    // head turn toward facing slightly handled by root; add look-around when idle
    if (ai.state === CatState.WANDER && ai.speed < 0.1) {
      c.headG.rotation.y = Math.sin(time * 0.9) * 0.35;
    } else {
      c.headG.rotation.y = damp(c.headG.rotation.y, 0, 6, dt);
    }

    // roll on rug
    if (Math.abs(roll) > 0.05) {
      c.bodyG.rotation.z = roll * 1.2;
      c.bodyG.position.y = c.baseY - 0.08 + Math.abs(roll) * 0.04;
    }

    // tail
    var tailSpeed = moving ? 6 : 2.5;
    var tailAmp = moving ? 0.22 : 0.14;
    if (ai.state === CatState.STAY) tailAmp = 0.3; // happy
    if (ai.state === CatState.FOLLOW) { tailSpeed = 9; tailAmp = 0.35; }
    for (var i = 0; i < c.tailSegs.length; i++) {
      var s = c.tailSegs[i];
      var k = i / c.tailSegs.length;
      s.rotation.x = -0.35 - Math.sin(time * tailSpeed - i * 0.55) * tailAmp * (0.4 + k);
      s.rotation.z = Math.sin(time * (tailSpeed * 0.7) - i * 0.5) * tailAmp * 0.7 * k;
    }
    // tail root up when happy/following
    var tailBase = ai.state === CatState.STAY || ai.state === CatState.FOLLOW ? -0.9 : -0.35;
    c.tailRoot.rotation.x = damp(c.tailRoot.rotation.x, tailBase, 5, dt);

    // ears twitch
    var twitch = Math.sin(time * 7.3) > 0.97 ? 0.2 : 0;
    c.earL.rotation.x = -0.15 + twitch + (sniff > 0.3 ? 0.15 : 0);
    c.earR.rotation.x = -0.15 - twitch * 0.5 + (sniff > 0.3 ? 0.15 : 0);
    if (ai.state === CatState.STAY) {
      c.earL.rotation.z = damp(c.earL.rotation.z, -0.5, 5, dt);
      c.earR.rotation.z = damp(c.earR.rotation.z, 0.5, 5, dt);
    } else {
      c.earL.rotation.z = damp(c.earL.rotation.z, -0.35, 5, dt);
      c.earR.rotation.z = damp(c.earR.rotation.z, 0.35, 5, dt);
    }

    // blink
    c.blinkTimer -= dt;
    if (c.blinkTimer <= 0) {
      c.blink = 1;
      c.blinkTimer = rand(1.5, 5);
    }
    if (c.blink > 0) {
      c.blink -= dt * 10;
      var sc = clamp(1 - Math.sin(clamp(c.blink, 0, 1) * Math.PI) * 0.92, 0.08, 1);
      c.eyeL.scale.y = sc;
      c.eyeR.scale.y = sc;
    } else {
      c.eyeL.scale.y = 1;
      c.eyeR.scale.y = 1;
    }

    // play pounce bob
    if (c._play > 0.1 && ai.interactPhase === 'act') {
      c.bodyG.position.y += Math.abs(Math.sin(time * 8)) * 0.04 * c._play;
    }
  }

  // ---------------------------------------------------------------- input
  var raycaster = new THREE.Raycaster();
  var mouse = new THREE.Vector2();
  var downPos = { x: 0, y: 0 };
  var pointerMoved = false;

  renderer.domElement.addEventListener('pointerdown', function (e) {
    downPos.x = e.clientX; downPos.y = e.clientY;
    pointerMoved = false;
    orbit.moved = false;
  });
  renderer.domElement.addEventListener('pointermove', function (e) {
    if (Math.abs(e.clientX - downPos.x) + Math.abs(e.clientY - downPos.y) > 6) {
      pointerMoved = true;
    }
    // hover cursor
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    var hits = raycaster.intersectObject(cat.root, true);
    renderer.domElement.style.cursor = hits.length ? 'pointer' : 'grab';
  });

  renderer.domElement.addEventListener('pointerup', function (e) {
    if (pointerMoved) return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    var hits = raycaster.intersectObject(cat.root, true);
    if (hits.length) {
      triggerFollow();
    }
  });

  // ---------------------------------------------------------------- resize
  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------------------------------------------------------------- loop
  var clock = new THREE.Clock();
  var elapsed = 0;
  var frames = 0;

  function tick() {
    requestAnimationFrame(tick);
    var rawDt = clock.getDelta();
    // physics/animation step (stability) vs wall-clock for gameplay timers
    var dt = Math.min(rawDt, 0.1);
    var realDt = Math.min(rawDt, 0.6);
    elapsed += realDt;
    frames++;

    updateCatAI(realDt, dt);
    animateCat(dt, elapsed);
    updateBall(dt);
    applyCamera(elapsed);

    // lamp flicker subtle
    lampLight.intensity = 0.85 + Math.sin(elapsed * 3.1) * 0.03;

    renderer.render(scene, camera);

    if (frames === 3) updateStateLabel();
  }

  // ---------------------------------------------------------------- debug API (Playwright)
  function catScreenPos() {
    var v = new THREE.Vector3();
    cat.root.getWorldPosition(v);
    v.y += 0.35;
    v.project(camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1
    };
  }

  window.__game = {
    ready: true,
    getState: function () { return ai.state; },
    getStayTimer: function () { return ai.stayTimer; },
    getSpeed: function () { return ai.speed; },
    getCatWorld: function () {
      return { x: cat.root.position.x, y: cat.root.position.y, z: cat.root.position.z };
    },
    getCatScreen: catScreenPos,
    setCatWorld: function (x, z) {
      cat.root.position.x = x;
      cat.root.position.z = z;
      cat.root.position.y = 0;
      ai.hasWaypoint = false;
      ai.pauseTimer = 0;
      ai.speed = 0;
    },
    getUserPoint: function () {
      var p = getUserPoint();
      return { x: p.x, y: p.y, z: p.z };
    },
    getFrames: function () { return frames; },
    triggerFollow: triggerFollow,
    interactSpots: interactSpots.map(function (s) { return s.name; })
  };

  updateStateLabel();
  applyCamera(0);
  tick();
})();
