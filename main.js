THREE.ColorManagement.legacyMode = false;

const embedded = new URLSearchParams(window.location.search).has('embed');
if (embedded) {
  document.documentElement.classList.add('embedded-cat');
  document.body.classList.add('embedded-cat');
}
const scene = new THREE.Scene();
scene.background = embedded ? null : new THREE.Color('#fff1f5');
if (!embedded) scene.fog = new THREE.Fog('#fff1f5', 12, 26);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
const cameraTarget = new THREE.Vector3(0, 2, 0);
const orbit = { yaw: 0, pitch: 0.11, radius: 10.6 };

function updateCamera() {
  const horizontal = Math.cos(orbit.pitch) * orbit.radius;
  camera.position.set(
    cameraTarget.x + Math.sin(orbit.yaw) * horizontal,
    cameraTarget.y + Math.sin(orbit.pitch) * orbit.radius,
    cameraTarget.z + Math.cos(orbit.yaw) * horizontal,
  );
  camera.lookAt(cameraTarget);
}
updateCamera();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: embedded });
if (embedded) renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.75;
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#ffffff', '#ffb7cc', 0.85));

const keyLight = new THREE.DirectionalLight('#fff5e8', 1.5);
keyLight.position.set(4, 8, 6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#ffc0d8', 0.6);
rimLight.position.set(-5, 4, -4);
scene.add(rimLight);

const standard = (color, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const mat = {
  fur: standard('#f7c68d'),
  furLight: standard('#fff0d8'),
  stripe: standard('#e39b5b'),
  pink: standard('#ff8ba7', 0.7),
  pinkSoft: standard('#ffc2cf', 0.9),
  dark: standard('#402f2f', 0.5),
  white: standard('#ffffff', 0.4),
  iris: standard('#b97b48', 0.4),
  gold: standard('#ffd34e', 0.3, 0.6),
  whisker: new THREE.MeshBasicMaterial({ color: '#fffaf5' }),
};

function mesh(geometry, material, parent = scene, position = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(...position);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function ball(radius, material, parent, position, scale = [1, 1, 1]) {
  const object = mesh(new THREE.SphereGeometry(radius, 32, 24), material, parent, position);
  object.scale.set(...scale);
  return object;
}

function tube(points, radius, material, parent) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  return mesh(new THREE.TubeGeometry(curve, 24, radius, 8, false), material, parent);
}

const floor = mesh(new THREE.CircleGeometry(16, 64), standard('#ffe3e9'), scene, [0, 0, 0]);
floor.rotation.x = -Math.PI / 2;
floor.castShadow = false;

const rug = mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.08, 64), standard('#ffd0de'), scene, [0, 0.04, 0]);
rug.castShadow = false;

const cat = new THREE.Group();
cat.position.y = 0.08;
scene.add(cat);

const body = ball(1.1, mat.fur, cat, [0, 1.45, 0], [1.05, 1.2, 0.85]);
ball(0.7, mat.furLight, cat, [0, 1.25, 0.6], [1, 1.15, 0.5]);

const head = new THREE.Group();
head.position.set(0, 2.95, 0.12);
cat.add(head);
ball(1, mat.fur, head, [0, 0, 0], [1.06, 0.95, 0.9]);

const earShape = new THREE.Shape();
earShape.moveTo(-0.36, 0);
earShape.quadraticCurveTo(-0.36, 0.52, 0, 0.86);
earShape.quadraticCurveTo(0.36, 0.52, 0.36, 0);
earShape.quadraticCurveTo(0, -0.1, -0.36, 0);

const earGeometry = new THREE.ExtrudeGeometry(earShape, {
  depth: 0.14,
  bevelEnabled: true,
  bevelThickness: 0.05,
  bevelSize: 0.05,
  bevelSegments: 3,
  curveSegments: 12,
});
const innerEarGeometry = new THREE.ExtrudeGeometry(earShape, {
  depth: 0.02,
  bevelEnabled: false,
  curveSegments: 12,
});

const ears = [];
for (const side of [-1, 1]) {
  const ear = new THREE.Group();
  ear.position.set(side * 0.58, 0.62, 0.3);
  ear.rotation.z = -side * 0.16;
  head.add(ear);
  mesh(earGeometry, mat.fur, ear);
  const inner = mesh(innerEarGeometry, mat.pinkSoft, ear, [0, 0.08, 0.21]);
  inner.scale.set(0.62, 0.7, 1);
  ears.push(ear);
}

const eyes = [];
for (const side of [-1, 1]) {
  const group = new THREE.Group();
  group.position.set(side * 0.42, 0.13, 0.86);
  head.add(group);
  ball(0.34, mat.white, group, [0, 0, 0], [1, 1.1, 0.5]);
  const iris = ball(0.25, mat.iris, group, [0, 0, 0.13], [1, 1.05, 0.45]);
  const pupil = ball(0.17, mat.dark, group, [0, 0, 0.19], [0.78, 1.05, 0.4]);
  const shine = ball(0.06, mat.white, group, [-0.07, 0.09, 0.24], [1, 1, 0.5]);
  eyes.push({ group, iris, pupil, shine });
}

ball(0.3, mat.furLight, head, [-0.22, -0.32, 0.88], [1, 0.78, 0.6]);
ball(0.3, mat.furLight, head, [0.22, -0.32, 0.88], [1, 0.78, 0.6]);
ball(0.12, mat.pink, head, [0, -0.22, 1.12], [1.1, 0.8, 0.7]);

for (const side of [-1, 1]) {
  tube(
    [
      [0, -0.29, 1.17],
      [side * 0.08, -0.42, 1.13],
      [side * 0.2, -0.46, 1.07],
      [side * 0.3, -0.39, 1.02],
    ],
    0.018,
    mat.dark,
    head,
  );
  ball(0.18, mat.pinkSoft, head, [side * 0.72, -0.28, 0.72], [1, 0.6, 0.3]);
  for (let i = 0; i < 3; i++) {
    const y = -0.26 + (i - 1) * 0.11;
    tube(
      [
        [side * 0.32, y, 1.0],
        [side * 0.8, y + 0.03 * (1 - i), 0.9],
        [side * 1.45, y + 0.13 * (1 - i), 0.68],
      ],
      0.012,
      mat.whisker,
      head,
    );
  }
}

for (const points of [
  [
    [0, 0.82, 0.5],
    [0, 0.68, 0.64],
    [0, 0.55, 0.73],
  ],
  [
    [-0.26, 0.7, 0.57],
    [-0.29, 0.58, 0.68],
    [-0.32, 0.48, 0.74],
  ],
  [
    [0.26, 0.7, 0.57],
    [0.29, 0.58, 0.68],
    [0.32, 0.48, 0.74],
  ],
]) {
  tube(points, 0.03, mat.stripe, head);
}

for (const side of [-1, 1]) {
  ball(0.32, mat.furLight, cat, [side * 0.45, 0.34, 0.68], [1, 0.72, 1.15]);
  ball(0.3, mat.fur, cat, [side * 0.82, 0.32, 0.14], [0.9, 0.65, 1.1]);
  for (let i = -1; i <= 1; i++) {
    tube(
      [
        [side * 0.45 + i * 0.09, 0.45, 0.98],
        [side * 0.45 + i * 0.09, 0.32, 1.0],
      ],
      0.012,
      mat.stripe,
      cat,
    );
  }
}

const collar = mesh(new THREE.TorusGeometry(0.76, 0.09, 12, 48), mat.pink, cat, [0, 2.12, 0.13]);
collar.rotation.x = Math.PI / 2;
ball(0.16, mat.gold, cat, [0, 2.0, 0.95], [1, 1, 0.8]);
ball(0.05, mat.dark, cat, [0, 1.98, 1.08], [1.2, 0.4, 0.4]);

const tail = new THREE.Group();
tail.position.set(0.85, 0.95, -0.32);
cat.add(tail);

const tailCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0.55, -0.18, 0.05),
  new THREE.Vector3(1.15, 0.2, 0.1),
  new THREE.Vector3(1.5, 1.05, 0.1),
  new THREE.Vector3(1.25, 1.75, 0.15),
]);
mesh(new THREE.TubeGeometry(tailCurve, 48, 0.17, 12, false), mat.fur, tail);

for (const t of [0.32, 0.58, 0.82]) {
  const ring = mesh(
    new THREE.TorusGeometry(0.175, 0.045, 8, 16),
    mat.stripe,
    tail,
    tailCurve.getPointAt(t).toArray(),
  );
  ring.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    tailCurve.getTangentAt(t).normalize(),
  );
}

const heartShape = new THREE.Shape();
heartShape.moveTo(0, -0.5);
heartShape.bezierCurveTo(-0.9, 0.2, -0.45, 0.85, 0, 0.45);
heartShape.bezierCurveTo(0.45, 0.85, 0.9, 0.2, 0, -0.5);
const heartGeometry = new THREE.ExtrudeGeometry(heartShape, {
  depth: 0.08,
  bevelEnabled: true,
  bevelSize: 0.03,
  bevelThickness: 0.03,
  bevelSegments: 2,
  curveSegments: 16,
});
heartGeometry.center();

const heartSpots = [
  [-1.7, 3.5, 0.6],
  [1.7, 4.0, 0.4],
  [-1.35, 2.1, 1.1],
  [1.9, 2.6, 0.9],
  [0.5, 4.7, -0.2],
];
const hearts = heartSpots.map((position, index) => {
  const heart = mesh(heartGeometry, mat.pink, scene, position);
  const size = 0.18 + (index % 3) * 0.05;
  heart.scale.setScalar(size);
  return { heart, size, homeX: position[0], phase: index * 1.7, speed: 0.12 + index * 0.025 };
});

const pointer = new THREE.Vector2();
let dragging = false;
let moved = false;
let lastX = 0;
let lastY = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  dragging = true;
  moved = false;
  lastX = event.clientX;
  lastY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
});

window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  if (dragging) {
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    lastX = event.clientX;
    lastY = event.clientY;
    orbit.yaw -= dx * 0.006;
    orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.004, 0.02, 1.2);
    updateCamera();
  }
});

window.addEventListener('pointerup', () => {
  if (dragging && !moved) pet = 1;
  dragging = false;
});

renderer.domElement.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    orbit.radius = THREE.MathUtils.clamp(orbit.radius + event.deltaY * 0.01, 6, 15);
    updateCamera();
  },
  { passive: false },
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let pet = 0;
let blinkTimer = 2;
let blink = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  pet = Math.max(0, pet - dt * 1.6);
  cat.position.y = 0.08 + Math.sin((1 - pet) * Math.PI) * pet * 0.22;
  cat.scale.set(1 + pet * 0.04, 1 - pet * 0.05, 1 + pet * 0.04);

  body.scale.set(1.05, 1.2 + Math.sin(time * 1.6) * 0.025, 0.85);
  head.rotation.z = THREE.MathUtils.lerp(
    head.rotation.z,
    pointer.x * 0.1 + Math.sin(time * 0.7) * 0.03,
    0.05,
  );
  head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, pointer.x * 0.16, 0.05);
  head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -pointer.y * 0.1, 0.05);
  ears[0].rotation.x = Math.sin(time * 2.3) * 0.05;
  ears[1].rotation.x = Math.sin(time * 2.1 + 1) * 0.05;
  tail.rotation.z = Math.sin(time * 1.8) * 0.14 - 0.04;
  tail.rotation.x = Math.sin(time * 1.1) * 0.08;

  const lookX = pointer.x * 0.055;
  const lookY = pointer.y * 0.04;
  for (const eye of eyes) {
    eye.iris.position.set(lookX, lookY, 0.13);
    eye.pupil.position.set(lookX * 1.2, lookY * 1.2, 0.19);
    eye.shine.position.set(lookX * 1.2 - 0.07, lookY * 1.2 + 0.09, 0.24);
  }

  blinkTimer -= dt;
  if (blinkTimer <= 0) {
    blink = 0.16;
    blinkTimer = 2.2 + Math.random() * 2.5;
  }
  blink = Math.max(0, blink - dt);
  const openness = 1 - Math.sin((blink / 0.16) * Math.PI) * 0.92;
  for (const eye of eyes) eye.group.scale.y = openness;

  for (const item of hearts) {
    item.heart.position.y += item.speed * dt;
    item.heart.position.x = item.homeX + Math.sin(time * 0.8 + item.phase) * 0.1;
    item.heart.rotation.z = Math.sin(time + item.phase) * 0.2;
    item.heart.scale.setScalar(
      item.size * THREE.MathUtils.clamp((5.2 - item.heart.position.y) / 0.8, 0, 1),
    );
    if (item.heart.position.y > 5.2) item.heart.position.y = 0.8;
  }

  renderer.render(scene, camera);
}

animate();
