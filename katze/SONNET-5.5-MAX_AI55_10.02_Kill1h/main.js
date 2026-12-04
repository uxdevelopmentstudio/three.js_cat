/* ------------------------------------------------------------------
 * main.js – Renderer, Kamera ("der User"), Eingabe, HUD, Hauptschleife
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  const K = (window.KATZE = window.KATZE || {});
  const U = K.util;
  const T = THREE;
  const $ = (id) => document.getElementById(id);

  const errBox = $('err');
  function showErr(msg) { errBox.style.display = 'block'; errBox.textContent += msg + '\n'; }
  window.addEventListener('error', (e) => showErr((e.message || e) + ' @' + (e.filename || '') + ':' + e.lineno));
  window.addEventListener('unhandledrejection', (e) => showErr('Promise: ' + (e.reason && e.reason.stack || e.reason)));

  const params = new URLSearchParams(location.search);
  T.ColorManagement.legacyMode = false;

  const app = $('app');
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  if (params.get('dpr')) pixelRatio = parseFloat(params.get('dpr'));
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  app.appendChild(renderer.domElement);
  K.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new T.Scene();
  scene.background = new T.Color(0x1b1713);
  const camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 80);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  /* ---------------- der User (= die Kamera) ---------------- */
  const HOME = { x: 0.35, z: 2.0, yaw: Math.PI + 0.05, pitch: -0.1, fov: 62 };
  const user = {
    x: HOME.x, z: HOME.z, yaw: HOME.yaw, pitch: HOME.pitch, fov: HOME.fov,
    eye: 1.6, standEye: 1.6, crouchEye: 0.95, lastLook: -10, keys: {}, vx: 0, vz: 0,
  };
  K.user = user;
  let world = null, cat = null, brain = null, audio = null, tex = null;
  let simTime = 0;

  function userBlocked(x, z, r) {
    const b = world.bounds;
    if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return true;
    for (const c of world.colliders) {
      if (c.type === 'box') {
        const cx = U.clamp(x, c.x0, c.x1), cz = U.clamp(z, c.z0, c.z1);
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r) return true;
      } else if ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < (c.r + r) * (c.r + r)) return true;
    }
    return false;
  }
  function moveUser(dx, dz) {
    const r = 0.27;
    if (!userBlocked(user.x + dx, user.z + dz, r)) { user.x += dx; user.z += dz; return; }
    if (!userBlocked(user.x + dx, user.z, r)) user.x += dx;
    else if (!userBlocked(user.x, user.z + dz, r)) user.z += dz;
  }
  function updateUser(dt) {
    const k = user.keys;
    const f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
    const s = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const turn = (k.arrowleft ? 1 : 0) - (k.arrowright ? 1 : 0);
    if (turn) { user.yaw += turn * 1.8 * dt; user.lastLook = simTime; }
    if (f || s) {
      const sp = (k.shift ? 2.6 : 1.5) * dt;
      const fx = Math.sin(user.yaw), fz = Math.cos(user.yaw);
      const rx = -Math.cos(user.yaw), rz = Math.sin(user.yaw);
      const dx = (fx * f + rx * s) * sp, dz = (fz * f + rz * s) * sp;
      moveUser(dx, dz);
    }
    // sanftes "Hinhocken", wenn Mimi beim User ist (setzt brain.cameraAssist)
    const assist = brain && brain.assist ? brain.assist : null;
    let eyeT = user.standEye;
    if (assist && assist.crouch > 0 && $('assistToggle') !== false) eyeT = U.lerp(user.standEye, user.crouchEye, assist.crouch);
    user.eye = U.damp(user.eye, eyeT, 3.0, dt);
    if (assist && assist.look > 0 && simTime - user.lastLook > 1.0) {
      const tx = assist.x - user.x, tz = assist.z - user.z, ty = assist.y - user.eye;
      const wantYaw = Math.atan2(tx, tz), hd = Math.hypot(tx, tz);
      const wantPitch = Math.atan2(ty, hd);
      const w = assist.look;
      user.yaw = U.dampAngle(user.yaw, wantYaw, 1.6 * w, dt);
      user.pitch = U.damp(user.pitch, U.clamp(wantPitch + 0.05, -1.2, 0.3), 1.6 * w, dt);
    }
    if (user.free) return;
    camera.position.set(user.x, user.eye, user.z);
    camera.rotation.y = user.yaw + Math.PI;
    camera.rotation.x = user.pitch;
    if (Math.abs(camera.fov - user.fov) > 0.01) { camera.fov = user.fov; camera.updateProjectionMatrix(); }
  }

  /* ---------------- Eingabe ---------------- */
  let drag = null;
  app.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0, id: e.pointerId };
    try { app.setPointerCapture(e.pointerId); } catch (err) {}
    if (audio) audio.unlock();
  });
  app.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
    if (drag.moved > 7) {
      const k = 0.0042 * (user.fov / 62);
      user.yaw += dx * k;
      user.pitch = U.clamp(user.pitch + dy * k, -1.3, 1.3);
      user.lastLook = simTime;
      app.classList.add('drag');
    }
  });
  const endDrag = (e, cancelled) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const wasClick = !cancelled && drag.moved <= 7 && performance.now() - drag.t < 700;
    drag = null; app.classList.remove('drag');
    if (wasClick) callCat();
  };
  app.addEventListener('pointerup', (e) => endDrag(e, false));
  app.addEventListener('pointercancel', (e) => endDrag(e, true));
  app.addEventListener('wheel', (e) => {
    e.preventDefault();
    user.fov = U.clamp(user.fov + Math.sign(e.deltaY) * 3, 38, 82);
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) callCat(); return; }
    user.keys[k] = true; if (e.shiftKey) user.keys.shift = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) e.preventDefault();
    if (audio) audio.unlock();
  });
  window.addEventListener('keyup', (e) => { user.keys[e.key.toLowerCase()] = false; if (!e.shiftKey) user.keys.shift = false; });
  window.addEventListener('blur', () => { user.keys = {}; });
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  });

  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }
  K.toast = toast;
  function callCat() {
    if (!brain) return;
    if (audio) audio.unlock();
    brain.callToUser({ x: user.x, z: user.z, yaw: user.yaw, eye: user.eye });
  }
  K.callCat = callCat;
  $('btnCall').addEventListener('click', (e) => { e.stopPropagation(); callCat(); });
  $('btnCall').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('btnSound').addEventListener('click', (e) => {
    e.stopPropagation();
    if (audio) { audio.setMuted(!audio.muted); $('btnSound').textContent = audio.muted ? '🔇' : '🔊'; }
  });
  $('btnView').addEventListener('click', (e) => { e.stopPropagation(); resetView(); });
  ['btnCall', 'btnSound', 'btnView'].forEach((id) => $(id).addEventListener('pointerdown', (e) => e.stopPropagation()));
  function resetView() { user.x = HOME.x; user.z = HOME.z; user.yaw = HOME.yaw; user.pitch = HOME.pitch; user.fov = HOME.fov; }

  /* ---------------- HUD ---------------- */
  const stEl = $('status'), stText = $('statusText'), cnt = $('count'), bar = $('bar');
  let lastStatus = '';
  function updateHud() {
    if (!brain) return;
    const s = brain.statusInfo();
    const key = s.text + '|' + s.visit;
    if (key !== lastStatus) { stText.textContent = s.text; stEl.classList.toggle('visit', !!s.visit); lastStatus = key; }
    if (s.visit) {
      cnt.textContent = s.remaining.toFixed(1).replace('.', ',') + ' s';
      bar.style.width = (100 * s.remaining / 5) + '%';
    } else bar.style.width = '0';
  }

  /* ---------------- Simulation ---------------- */
  function simStep(dt) {
    simTime += dt;
    if (world) world.update(dt, simTime);
    if (brain) brain.update(dt);
    if (cat) cat.update(dt, simTime);
    if (audio && brain) audio.update(dt, brain);
    updateUser(dt);
  }
  function advance(seconds, step) {
    step = step || 1 / 30;
    let n = Math.round(seconds / step);
    for (let i = 0; i < n; i++) simStep(step);
  }

  let last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 60, lowCount = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    if (!world) return;
    const n = Math.max(1, Math.ceil(dt / (1 / 40)));
    for (let i = 0; i < n; i++) simStep(dt / n);
    updateHud();
    renderer.render(scene, camera);
    // adaptive Qualität
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 2) {
      fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
      if (fps < 24 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - 0.5); renderer.setPixelRatio(pixelRatio); }
      else if (fps < 22 && cat && cat.setQuality) { lowCount++; if (lowCount > 1) cat.setQuality(Math.max(0.35, (cat.quality || 1) - 0.25)); }
    }
  }

  /* ---------------- Aufbau ---------------- */
  const msgEl = $('loadMsg');
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  async function step(msg, fn) { msgEl.textContent = msg; await nextFrame(); fn(); }

  (async function boot() {
    try {
      await step('Texturen werden gemalt …', () => { tex = K.makeTextures(); });
      await step('Küche wird eingerichtet …', () => {
        world = K.buildKitchen(renderer, tex);
        K.buildProps(world);
        kit_merge();
        scene.add(world.root);
        scene.environment = world.envTexture;
        scene.background = new T.Color(0x201a15);
      });
      if (K.buildCat) await step('Mimi bekommt ihr Fell …', () => { cat = K.buildCat(renderer, world); scene.add(cat.root); });
      if (K.Brain) await step('Mimi wacht auf …', () => { brain = new K.Brain(world, cat); });
      if (K.Audio) { audio = new K.Audio(); }
      updateUser(0.016);
      advance(0.5);
      renderer.compile(scene, camera);
      $('loading').classList.add('done');
      setTimeout(() => { $('loading').style.display = 'none'; }, 800);
      if (brain) setTimeout(() => toast('Klicke irgendwo – Mimi kommt zu dir 🐾', 4200), 900);
      requestAnimationFrame((t) => { last = t; frame(t); });
    } catch (e) {
      showErr('Startfehler: ' + (e && e.stack || e));
      msgEl.textContent = 'Fehler beim Start – siehe unten';
    }
  })();
  function kit_merge() { K.kit.mergeStatic(world.root); }

  /* ---------------- Debug / Test-API ---------------- */
  window.__katze = {
    get renderer() { return renderer; }, scene, camera, user, K,
    get world() { return world; }, get cat() { return cat; }, get brain() { return brain; }, get audio() { return audio; },
    advance, resetView, callCat,
    view(x, z, yawDeg, pitchDeg, eye, fov) {
      user.free = false; user.x = x; user.z = z; user.yaw = yawDeg * Math.PI / 180; user.pitch = pitchDeg * Math.PI / 180;
      if (eye) { user.eye = eye; user.standEye = eye; }
      if (fov) user.fov = fov;
      updateUser(0.016);
    },
    lookAt(px, py, pz, cx, cy, cz, fov) { // freie Kamera für Screenshots
      user.free = true; camera.position.set(cx, cy, cz); camera.lookAt(px, py, pz); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    render() { renderer.render(scene, camera); },
    get fps() { return fps; },
    info() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geoms: renderer.info.memory.geometries, tex: renderer.info.memory.textures }; },
  };
})();
