(() => {
  'use strict';

  const canvas = document.querySelector('#scene');
  const loading = document.querySelector('#loading');
  const status = document.querySelector('#status');
  const callButton = document.querySelector('#call-cat');
  const resetButton = document.querySelector('#reset-camera');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    loading.innerHTML = '<div class="loading-inner"><strong>Die Küche konnte nicht geöffnet werden.</strong><small>Bitte verwende einen Browser mit aktiviertem WebGL.</small></div>';
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d9e5dd');
  const camera = new THREE.PerspectiveCamera(37, window.innerWidth / window.innerHeight, 0.1, 100);
  const view = { angle: .53, elevation: .48, distance: 10.8, target: new THREE.Vector3(0, 1.05, -.24) };
  function updateCamera() {
    const horizontal = Math.cos(view.elevation) * view.distance;
    camera.position.set(
      view.target.x + Math.sin(view.angle) * horizontal,
      view.target.y + Math.sin(view.elevation) * view.distance,
      view.target.z + Math.cos(view.angle) * horizontal
    );
    camera.lookAt(view.target);
  }
  updateCamera();

  const hemisphere = new THREE.HemisphereLight(0xeaf5ed, 0x8c7967, 1.17);
  scene.add(hemisphere);
  const sunshine = new THREE.DirectionalLight(0xffe7c6, 1.55);
  sunshine.position.set(-3.5, 7, 4.5);
  sunshine.castShadow = true;
  sunshine.shadow.mapSize.set(2048, 2048);
  Object.assign(sunshine.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: .5, far: 20 });
  sunshine.shadow.bias = -.00016;
  sunshine.shadow.normalBias = .02;
  scene.add(sunshine);
  const softFill = new THREE.DirectionalLight(0xdcecf8, .55);
  softFill.position.set(4, 4, 3);
  scene.add(softFill);

  let seed = 4342;
  function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function material(color, roughness = .8, metalness = 0) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness });
  }
  const palette = {
    wall: material('#ecece2'), wallSide: material('#e8eadd'), trim: material('#f7f5e9'),
    cabinet: material('#879f8f'), cabinetInner: material('#9daf9e'), kick: material('#526b5a'),
    counter: material('#eee9df', .6), backsplash: material('#dce5db', .7),
    brass: material('#b0925a', .33, .75), darkMetal: material('#384441', .42, .65),
    steel: material('#a9b9b6', .3, .7), oven: material('#333c39', .3, .25),
    white: material('#f6f4e9', .55), dark: material('#38423b'), wood: material('#a97850'),
    soil: material('#564b3b'), terracotta: material('#bf8062'), leaf: material('#527a59'),
    leafLight: material('#83a173'), yellow: material('#e8b860'), red: material('#c96e58')
  };
  function box(parent, w, h, d, x, y, z, mat, options = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.cast !== false;
    mesh.receiveShadow = options.receive !== false;
    if (options.rotateY) mesh.rotation.y = options.rotateY;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, rTop, rBottom, height, x, y, z, mat, segments = 24) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function sphere(parent, radius, x, y, z, mat, scale) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), mat);
    mesh.position.set(x, y, z);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function tube(parent, points, radius, mat) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, radius, 8, false), mat);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }
  function texturedCanvas(width, height, draw) {
    const element = document.createElement('canvas');
    element.width = width; element.height = height;
    const ctx = element.getContext('2d'); draw(ctx, width, height);
    const texture = new THREE.CanvasTexture(element);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  const floorMap = texturedCanvas(256, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#b78c6b'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) {
      const x = random() * w;
      ctx.strokeStyle = random() > .5 ? 'rgba(92,55,35,.09)' : 'rgba(248,223,184,.13)';
      ctx.lineWidth = .5 + random() * 2.5;
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 80) ctx.lineTo(x + Math.sin(y / 120 + i) * (1 + random() * 3), y);
      ctx.stroke();
    }
  });
  const plankColors = ['#d1b299','#cba98d','#cfad90','#d8b79a','#c6a183'];
  box(scene, 8.2, .14, 6.4, 0, -.1, 0, palette.wood);
  const plankMats = plankColors.map(c => new THREE.MeshStandardMaterial({ color: c, map: floorMap, roughness: .84 }));
  for (let x = -3.96, i = 0; x < 4; x += .255, i++) {
    box(scene, .247, .035, 6.18, x, -.015, 0, plankMats[i % plankMats.length], { cast: false });
  }

  // Two walls frame the room, leaving the camera-facing sides open.
  box(scene, 8.2, 3.55, .12, 0, 1.72, -3.12, palette.wall, { cast: false });
  box(scene, .12, 3.55, 6.35, -4.07, 1.72, .02, palette.wallSide, { cast: false });
  box(scene, 8.12, .12, .035, 0, .07, -3.035, palette.trim, { cast: false });
  box(scene, .035, .12, 6.15, -3.995, .07, 0, palette.trim, { cast: false });

  // Subtle square ceramic tiles between counter and upper cupboards.
  box(scene, 6.8, .88, .025, .36, 1.43, -3.035, material('#b9c9bc'), { cast: false });
  for (let col = 0; col < 29; col++) {
    for (let row = 0; row < 4; row++) {
      box(scene, .227, .211, .012, -2.96 + col * .233, 1.105 + row * .217, -3.014,
          (col + row) % 8 === 0 ? palette.trim : palette.backsplash, { cast: false });
    }
  }

  // The window includes a locally generated garden view.
  const garden = texturedCanvas(768, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#b8d9e4'); sky.addColorStop(.68, '#e8e8d0'); sky.addColorStop(1, '#b8c9a2');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,248,220,.48)'; ctx.beginPath(); ctx.arc(570, 96, 58, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 100; i++) {
      const x = random() * w, y = 310 + random() * 190, r = 25 + random() * 68;
      ctx.fillStyle = ['#a0ba92','#abc49b','#92ad89','#c1d0a5'][i % 4];
      ctx.globalAlpha = .27 + random() * .22;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .72, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  const gardenMat = new THREE.MeshBasicMaterial({ map: garden });
  box(scene, 1.84, 1.22, .08, -.34, 2.29, -2.995, palette.trim, { cast: false });
  box(scene, 1.65, 1.05, .012, -.34, 2.29, -2.938, gardenMat, { cast: false });
  box(scene, .075, 1.13, .055, -.34, 2.29, -2.918, palette.trim, { cast: false });
  box(scene, 1.73, .07, .055, -.34, 2.29, -2.918, palette.trim, { cast: false });
  box(scene, 1.98, .10, .21, -.34, 1.68, -2.90, palette.trim);

  // Cabinet fronts have recessed panels and simple brass pulls.
  function cabinetDoor(x, z, width, bottom, height, upper = false) {
    box(scene, width - .035, height, .045, x, bottom + height / 2, z, palette.cabinet);
    box(scene, width - .14, height - .15, .014, x, bottom + height / 2, z + .03, palette.cabinetInner);
    const handleX = x + (upper ? width * .28 : width * .27);
    box(scene, .032, upper ? .20 : .16, .04, handleX, bottom + height * .62, z + .06, palette.brass);
  }
  box(scene, 6.23, .12, .73, .42, .085, -2.55, palette.kick);
  const cabinetCenters = [-2.45, -1.63, -.81, .01, .83, 1.65, 2.47, 3.29];
  cabinetCenters.forEach((x, i) => {
    box(scene, .80, .77, .82, x, .515, -2.56, palette.cabinet);
    if (i !== 5) cabinetDoor(x, -2.13, .80, .16, .71);
  });
  box(scene, 6.65, .12, .96, .42, .955, -2.54, palette.counter);

  // The oven, knobs and ceramic cooktop.
  box(scene, .72, .58, .065, 1.65, .47, -2.075, palette.oven);
  box(scene, .58, .32, .018, 1.65, .40, -2.032, material('#596662', .22, .3));
  box(scene, .56, .038, .035, 1.65, .64, -2.005, palette.brass);
  for (let i = 0; i < 4; i++) {
    const knob = cylinder(scene, .028, .028, .025, 1.43 + i * .145, .72, -2.02, palette.steel);
    knob.rotation.x = Math.PI / 2;
  }
  box(scene, .73, .018, .57, 1.65, 1.025, -2.53, palette.oven);
  for (const x of [1.45, 1.84]) for (const z of [-2.68, -2.40]) {
    const burner = new THREE.Mesh(new THREE.RingGeometry(.085, .11, 28), new THREE.MeshStandardMaterial({ color: '#89938a', side: THREE.DoubleSide, roughness: .5 }));
    burner.rotation.x = -Math.PI / 2; burner.position.set(x, 1.039, z); scene.add(burner);
  }
  box(scene, 1.00, .13, .51, 1.65, 2.23, -2.76, palette.steel);
  box(scene, .43, .55, .25, 1.65, 2.56, -2.91, palette.steel);

  // Fridge and upper cupboards.
  box(scene, .82, 2.26, .88, -3.48, 1.15, -2.56, palette.trim);
  box(scene, .77, 1.34, .04, -3.48, 1.63, -2.10, palette.white);
  box(scene, .77, .74, .04, -3.48, .57, -2.10, palette.white);
  box(scene, .035, .46, .045, -3.76, 1.57, -2.055, palette.brass);
  box(scene, .035, .25, .045, -3.76, .68, -2.055, palette.brass);
  for (const x of [-2.51, -1.71, 2.55, 3.32]) {
    box(scene, .76, .83, .40, x, 2.53, -2.80, palette.cabinet);
    cabinetDoor(x, -2.585, .76, 2.14, .77, true);
  }

  // Sink basin and curved faucet.
  box(scene, 1.05, .027, .52, -.35, 1.025, -2.52, palette.steel);
  box(scene, .84, .03, .36, -.35, 1.043, -2.50, material('#607b79', .25, .55));
  box(scene, .74, .025, .27, -.35, 1.058, -2.50, material('#9fb4ae', .18, .55));
  tube(scene, [[-.38,1.02,-2.82],[-.38,1.33,-2.82],[-.38,1.42,-2.76],[-.38,1.40,-2.60],[-.38,1.31,-2.58]], .026, palette.steel);
  cylinder(scene, .065, .075, .035, -.38, 1.02, -2.82, palette.steel);

  // Simple everyday kitchen details.
  function potPlant(parent, x, y, z, scale = 1) {
    const group = new THREE.Group(); group.position.set(x, y, z); group.scale.setScalar(scale); parent.add(group);
    cylinder(group, .16, .11, .24, 0, .12, 0, palette.terracotta);
    cylinder(group, .165, .165, .035, 0, .24, 0, palette.terracotta);
    cylinder(group, .135, .135, .01, 0, .258, 0, palette.soil);
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9, spread = .12 + random() * .08;
      const leaf = sphere(group, .10, Math.cos(angle) * spread, .36 + random() * .11, Math.sin(angle) * spread, i % 3 ? palette.leaf : palette.leafLight, [.55, 1.65, .48]);
      leaf.rotation.z = Math.cos(angle) * -.55;
      leaf.rotation.x = Math.sin(angle) * .55;
    }
    return group;
  }
  potPlant(scene, -1.41, 1.02, -2.69, .65);
  for (let i = 0; i < 3; i++) {
    cylinder(scene, .075, .075, .20, 2.65 + i * .19, 1.14, -2.77, i === 1 ? palette.terracotta : palette.white);
    cylinder(scene, .078, .078, .025, 2.65 + i * .19, 1.25, -2.77, palette.brass);
  }
  box(scene, .46, .018, .29, -.99, 1.04, -2.37, palette.wood);
  sphere(scene, .10, -1.05, 1.12, -2.36, palette.red);
  sphere(scene, .085, -.88, 1.11, -2.36, palette.yellow);
  cylinder(scene, .09, .075, .17, .61, 1.115, -2.72, palette.white);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.065, .014, 8, 20, Math.PI * 1.5), palette.white);
  handle.position.set(.71, 1.12, -2.72); handle.rotation.z = Math.PI / 2; scene.add(handle);

  // Clock and hanging utensils make the side wall feel lived in.
  const clockBack = cylinder(scene, .31, .31, .045, -3.985, 2.54, -.55, palette.wood, 40);
  clockBack.rotation.z = Math.PI / 2;
  const clockFace = cylinder(scene, .27, .27, .05, -3.95, 2.54, -.55, palette.white, 40);
  clockFace.rotation.z = Math.PI / 2;
  box(scene, .025, .14, .025, -3.91, 2.59, -.55, palette.dark, { cast: false });
  box(scene, .025, .025, .12, -3.91, 2.54, -.60, palette.dark, { cast: false });
  tube(scene, [[-3.96,1.89,-1.8],[-3.96,1.89,-.85]], .018, palette.brass);
  for (let i = 0; i < 3; i++) {
    const z = -1.65 + i * .28;
    tube(scene, [[-3.94,1.88,z],[-3.94,1.55,z]], .018, palette.darkMetal);
    sphere(scene, .068, -3.94, 1.50, z, palette.darkMetal, [.35, 1.3, .8]);
  }

  // Dining table, with a place setting and a chair on the far side.
  const table = new THREE.Group(); table.position.set(2.37, 0, .54); scene.add(table);
  box(table, 1.75, .095, 1.27, 0, .85, 0, palette.wood);
  box(table, 1.64, .028, 1.16, 0, .91, 0, plankMats[1], { cast: false });
  for (const x of [-.68, .68]) for (const z of [-.44, .44]) {
    const leg = box(table, .09, .81, .09, x, .42, z, palette.wood);
    leg.rotation.z = x * -.05;
  }
  cylinder(table, .22, .22, .025, -.32, .947, -.05, palette.white, 32);
  cylinder(table, .14, .14, .014, -.32, .965, -.05, material('#d5e2d6'), 32);
  cylinder(table, .10, .075, .16, .27, 1.01, -.18, palette.white);
  const tableHandle = new THREE.Mesh(new THREE.TorusGeometry(.055, .014, 8, 20, Math.PI * 1.5), palette.white);
  tableHandle.position.set(.38, 1.02, -.18); tableHandle.rotation.z = Math.PI / 2; table.add(tableHandle);
  potPlant(table, .48, .93, .28, .70);
  const chair = new THREE.Group(); chair.position.set(3.34, 0, 1.78); chair.rotation.y = -.3; scene.add(chair);
  box(chair, .65, .075, .62, 0, .49, 0, palette.wood);
  for (const x of [-.25, .25]) for (const z of [-.23, .23]) box(chair, .06, .48, .06, x, .24, z, palette.wood);
  for (const x of [-.25, .25]) box(chair, .06, .53, .06, x, .77, .24, palette.wood);
  box(chair, .56, .07, .06, 0, 1.0, .24, palette.wood);
  box(chair, .56, .07, .06, 0, .82, .24, palette.wood);

  // A woven rug and the objects Miso can investigate.
  const rugMap = texturedCanvas(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e8e0ca'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) {
      ctx.fillStyle = y % 25 === 0 ? 'rgba(121,150,126,.48)' : 'rgba(163,144,113,.12)';
      ctx.fillRect(0, y, w, y % 25 === 0 ? 2 : 1);
    }
    ctx.strokeStyle = 'rgba(127,153,130,.7)'; ctx.lineWidth = 6; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.lineWidth = 2; ctx.strokeRect(31, 31, w - 62, h - 62);
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.55), new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1, side: THREE.DoubleSide }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-.42, .012, .66); rug.receiveShadow = true; scene.add(rug);
  const bowl = new THREE.Group(); bowl.position.set(-1.58, .03, -1.25); scene.add(bowl);
  cylinder(bowl, .23, .14, .13, 0, .07, 0, material('#92a99a', .5));
  cylinder(bowl, .19, .19, .015, 0, .14, 0, palette.soil);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    sphere(bowl, .026, Math.cos(a) * .10, .15, Math.sin(a) * .10, palette.wood, [1, .5, 1]);
  }
  const yarn = new THREE.Group(); yarn.position.set(.22, .15, .14); scene.add(yarn);
  sphere(yarn, .15, 0, 0, 0, material('#c67766'));
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.147, .006, 5, 36), material('#e2a397'));
    ring.rotation.set(.5 + i * .34, i * .53, i * .41); yarn.add(ring);
  }
  tube(scene, [[.30,.025,.18],[.48,.025,.30],[.70,.025,.20],[.79,.025,.28]], .008, material('#c67766'));
  potPlant(scene, -3.34, .03, .75, 1.08);

  // Small pendant lamps.
  function pendant(x, z) {
    tube(scene, [[x,3.42,z],[x,2.79,z]], .012, palette.darkMetal);
    const shade = cylinder(scene, .10, .29, .23, x, 2.68, z, material('#759181', .6), 32);
    cylinder(scene, .24, .24, .018, x, 2.56, z, palette.trim, 32);
    return shade;
  }
  pendant(2.04, .32); pendant(2.82, .60);

  const catRoot = new THREE.Group();
  scene.add(catRoot);
  catRoot.position.set(-.50, .015, .80);
  catRoot.rotation.y = .35;
  let mixer = null, currentAction = null, actions = {}, catReady = false, pendingCall = false;
  let mode = 'loading', target = null, interactionTime = 0, stayDeadline = 0, interaction = null;
  let lastStatus = '';
  function setStatus(text) {
    if (text !== lastStatus) { status.textContent = text; lastStatus = text; }
    document.body.dataset.catState = mode;
  }
  function play(name) {
    const next = actions[name] || actions.Idle;
    if (!next || next === currentAction) return;
    next.reset().fadeIn(.25).play();
    if (currentAction) currentAction.fadeOut(.25);
    currentAction = next;
  }
  const destinations = [
    { x: -1.55, z: -.75, lookX: -1.58, lookZ: -1.25, name: 'Miso schnuppert am Napf', animation: 'Idle', kind: 'bowl' },
    { x: -.15, z: -.16, lookX: .22, lookZ: .14, name: 'Miso spielt mit dem Wollknäuel', animation: 'Idle', kind: 'yarn' },
    { x: -2.25, z: .90, lookX: -3.34, lookZ: .75, name: 'Miso untersucht die Pflanze', animation: 'Idle', kind: 'plant' },
    { x: .95, z: 1.05, lookX: 2.10, lookZ: .55, name: 'Miso schaut unter den Tisch', animation: 'Sit', kind: 'table' },
    { x: .30, z: -.83, lookX: -.35, lookZ: -2.4, name: 'Miso erkundet die Küche', animation: 'Idle', kind: 'counter' }
  ];
  let nextDestination = 0, previousDestination = -1;
  const destinationOrder = destinations.map((_, index) => index);
  function wander() {
    mode = 'wander';
    if (nextDestination % destinationOrder.length === 0) {
      for (let i = destinationOrder.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [destinationOrder[i], destinationOrder[j]] = [destinationOrder[j], destinationOrder[i]];
      }
      if (destinationOrder[0] === previousDestination) {
        [destinationOrder[0], destinationOrder[1]] = [destinationOrder[1], destinationOrder[0]];
      }
    }
    const index = destinationOrder[nextDestination % destinationOrder.length];
    previousDestination = index;
    interaction = destinations[index];
    nextDestination++;
    target = new THREE.Vector3(interaction.x + (random() - .5) * .12, .015, interaction.z + (random() - .5) * .12);
    play('Walk'); setStatus('Miso erkundet die Küche');
  }
  function callMiso() {
    if (!catReady) { pendingCall = true; setStatus('Miso kommt gleich'); return; }
    // The near edge of the room represents the viewer's position.
    mode = 'coming';
    const x = THREE.MathUtils.clamp(camera.position.x * .13, -.9, 1.0);
    target = new THREE.Vector3(x, .015, 2.05);
    play('Walk');
    setStatus('Miso kommt zu dir');
  }
  function facePoint(x, z, factor) {
    const desired = Math.atan2(x - catRoot.position.x, z - catRoot.position.z);
    const delta = Math.atan2(Math.sin(desired - catRoot.rotation.y), Math.cos(desired - catRoot.rotation.y));
    catRoot.rotation.y += delta * Math.min(1, factor);
  }
  function updateCat(dt, elapsed) {
    if (!catReady) return;
    mixer.update(dt);
    if (mode === 'wander' || mode === 'coming') {
      const delta = target.clone().sub(catRoot.position); delta.y = 0;
      const distance = delta.length();
      if (distance > .025) {
        facePoint(target.x, target.z, dt * 5.5);
        const step = Math.min(distance, dt * .64);
        catRoot.position.addScaledVector(delta.normalize(), step);
      } else if (mode === 'coming') {
        mode = 'stay'; stayDeadline = performance.now() + 5000; target = null; play('Sit');
        setStatus('Miso bleibt bei dir · 5 s');
      } else {
        mode = 'interact'; interactionTime = 3.5;
        play(interaction.animation);
        setStatus(interaction.name);
      }
    } else if (mode === 'stay') {
      facePoint(camera.position.x, camera.position.z, dt * 4);
      const remaining = (stayDeadline - performance.now()) / 1000;
      if (remaining <= 0) wander();
      else setStatus('Miso bleibt bei dir · ' + Math.ceil(remaining) + ' s');
    } else if (mode === 'interact') {
      facePoint(interaction.lookX, interaction.lookZ, dt * 4);
      interactionTime -= dt;
      if (interaction.kind === 'yarn') {
        yarn.rotation.z = Math.sin(elapsed * 5) * .18;
        yarn.position.x = .22 + Math.sin(elapsed * 5) * .035;
      }
      if (interaction.kind === 'bowl') bowl.rotation.z = Math.sin(elapsed * 4) * .025;
      if (interactionTime <= 0) {
        bowl.rotation.z = 0; yarn.rotation.z = 0; yarn.position.x = .22; wander();
      }
    }
  }

  try {
    const binary = atob(window.CAT_MODEL_BASE64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    new THREE.GLTFLoader().parse(bytes.buffer, '', gltf => {
      const cat = gltf.scene;
      cat.scale.setScalar(2.05);
      cat.traverse(node => {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      catRoot.add(cat);
      mixer = new THREE.AnimationMixer(cat);
      gltf.animations.forEach(clip => { actions[clip.name] = mixer.clipAction(clip); });
      catReady = true;
      if (pendingCall) callMiso(); else wander();
      loading.classList.add('done');
    }, error => {
      console.error('Katzenmodell konnte nicht geladen werden:', error);
      loading.innerHTML = '<div class="loading-inner"><strong>Miso ist gerade nicht zu sehen.</strong><small>Bitte prüfe, ob alle Dateien im Projektordner liegen.</small></div>';
    });
  } catch (error) {
    console.error(error);
    loading.innerHTML = '<div class="loading-inner"><strong>Miso ist gerade nicht zu sehen.</strong><small>Bitte prüfe, ob alle Dateien im Projektordner liegen.</small></div>';
  }

  callButton.addEventListener('click', callMiso);
  resetButton.addEventListener('click', () => {
    view.angle = .53; view.elevation = .48; view.distance = 10.8; updateCamera();
  });
  let pointer = null;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    pointer = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointer) return;
    const dx = event.clientX - pointer.lastX, dy = event.clientY - pointer.lastY;
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 5) pointer.moved = true;
    if (pointer.moved) {
      view.angle = THREE.MathUtils.clamp(view.angle - dx * .005, -.5, 1.10);
      view.elevation = THREE.MathUtils.clamp(view.elevation + dy * .004, .24, .95);
      updateCamera();
    }
    pointer.lastX = event.clientX; pointer.lastY = event.clientY;
  });
  canvas.addEventListener('pointerup', event => {
    if (pointer && !pointer.moved) callMiso();
    pointer = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointercancel', () => { pointer = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    view.distance = THREE.MathUtils.clamp(view.distance + event.deltaY * .006, 7.6, 14.5);
    updateCamera();
  }, { passive: false });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .05);
    updateCat(dt, clock.elapsedTime);
    renderer.render(scene, camera);
  }
  animate();
})();