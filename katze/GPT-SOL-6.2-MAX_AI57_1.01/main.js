'use strict';

async function startKitchen() {
  const canvas = document.querySelector('#view');
  const screen = document.querySelector('.scene');
  const status = document.querySelector('#scene-status');
  const hint = document.querySelector('#scene-hint');
  const timer = document.querySelector('#stay-timer');
  const call = document.querySelector('#call');
  const about = document.querySelector('#about');
  document.querySelector('#info').addEventListener('click', () => about.showModal());

  const messages = {
    roam: ['Miso erkundet die Küche.', 'Klick in die Küche, um sie zu rufen.'],
    approach: ['Miso kommt zu dir.', ''],
    stay: ['Miso ist bei dir.', 'Sie bleibt fünf Sekunden.'],
    water: ['Miso trinkt Wasser.', 'Klick in die Küche, um sie zu rufen.'],
    yarn: ['Miso spielt mit dem Wollball.', 'Klick in die Küche, um sie zu rufen.']
  };
  function showState(state) {
    screen.dataset.state = state;
    [status.textContent, hint.textContent] = messages[state];
    call.disabled = state === 'approach' || state === 'stay';
    timer.hidden = state !== 'stay';
    if (state === 'stay') timer.textContent = '5 s';
  }

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, powerPreference: 'high-performance'
    });
    const gl = renderer.getContext();
    const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const software = rendererInfo &&
      /swiftshader|llvmpipe|microsoft basic render|warp/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = software ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfc2ac);
    const environment = new window.Kitchen3D.RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(environment, .03).texture;
    scene.environmentIntensity = .43;
    environment.dispose();
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xfff3db, 0xa7957c, .93));
    const sun = new THREE.DirectionalLight(0xffe2b6, 3.18);
    sun.position.set(-8.8, 4.63, -.90);
    sun.target.position.set(1.45, .03, .84);
    sun.castShadow = true;
    const shadowResolution = software ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowResolution, shadowResolution);
    Object.assign(sun.shadow.camera, { left: -5.7, right: 5.7, top: 5.1, bottom: -5.1, near: .5, far: 20 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -.00018;
    sun.shadow.normalBias = .006;
    sun.shadow.radius = 2.8;
    scene.add(sun, sun.target);
    const fill = new THREE.DirectionalLight(0xeff2ff, .41);
    fill.position.set(1.3, 2.72, 4.5);
    scene.add(fill);

    const mat = await loadMaterials(renderer.capabilities.getMaxAnisotropy());
    const kitchen = buildKitchen(scene, mat);
    const miso = await loadMiso(scene, kitchen, mat, showState);
    const camera = new THREE.PerspectiveCamera(44, 1, .055, 32);
    const centerX = -.15;
    const focus = new THREE.Vector3(centerX, .85, -1.06);
    const viewer = new THREE.Vector3(1.45, 1.075, 4.39);
    const forward = new THREE.Vector3();
    let portrait = 0;
    let closer = 0;

    function size() {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      camera.aspect = width / height;
      portrait = THREE.MathUtils.smoothstep(.97 - camera.aspect, 0, .62);
      camera.fov = THREE.MathUtils.lerp(44, 53, portrait);
      camera.updateProjectionMatrix();
      const pixelBudget = software ? 690000 : 2220000;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55, Math.sqrt(pixelBudget / (width * height))));
      renderer.setSize(width, height, false);
    }
    window.addEventListener('resize', size);
    size();
    camera.position.copy(viewer);
    camera.lookAt(focus);

    const noCameraMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function callMiso() {
      if (about.open) return;
      const reach = noCameraMotion ? 2.66 : 2.24;
      forward.set(centerX - viewer.x, 0, -1.06 - viewer.z).normalize();
      miso.call(point(viewer.x + forward.x * reach, viewer.z + forward.z * reach));
    }
    call.addEventListener('click', callMiso);
    canvas.addEventListener('click', callMiso);
    canvas.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) callMiso();
      }
    });

    const warmup = performance.now();
    miso.update(warmup, 0, viewer);
    renderer.render(scene, camera);
    showState('roam');
    let frame = performance.now();
    renderer.setAnimationLoop(stamp => {
      const dt = THREE.MathUtils.clamp((stamp - frame) / 1000, 0, .275);
      frame = stamp;
      miso.update(stamp, dt, viewer);
      if (miso.state === 'stay') {
        const value = Math.max(1, Math.ceil(miso.remaining(stamp) / 1000)) + ' s';
        if (timer.textContent !== value) timer.textContent = value;
      }

      if (!noCameraMotion) {
        const near = miso.state === 'approach' || miso.state === 'stay';
        closer = THREE.MathUtils.damp(closer, near ? 1 : 0, 3.5, dt);
        viewer.y = 1.075 - .343 * closer;
        const length = viewer.z - focus.z;
        const catDepth = Math.max(1.82, viewer.z - miso.position.z);
        const tracked = viewer.x + (miso.position.x - viewer.x) * length / catDepth;
        const target = THREE.MathUtils.lerp(centerX, THREE.MathUtils.clamp(tracked, -3.27, 2.46), portrait * .84);
        focus.x = THREE.MathUtils.damp(focus.x, target, 3, dt);
        focus.y = .85 - .135 * portrait - .425 * closer;
        camera.position.copy(viewer);
        camera.lookAt(focus);
      }
      renderer.render(scene, camera);
    });
  } catch (error) {
    console.error(error);
    screen.dataset.state = 'error';
    call.disabled = true;
    status.textContent = 'Die Küche konnte nicht geladen werden.';
    hint.textContent = 'Öffne die index.html in einem Browser mit aktiviertem WebGL 2.';
  }
}

startKitchen();
