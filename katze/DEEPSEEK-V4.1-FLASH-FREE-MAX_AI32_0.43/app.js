(function () {
  'use strict';

  const canvas = document.getElementById('scene');
  const loadingEl = document.getElementById('loading');
  const statusEl = document.getElementById('status-text');
  const hintEl = document.getElementById('hint');
  const bubbleEl = document.getElementById('bubble');
  const errorEl = document.getElementById('error');

  function fatal(message) {
    errorEl.style.display = 'flex';
    errorEl.textContent = message;
    loadingEl.classList.add('hidden');
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    fatal('WebGL konnte nicht gestartet werden. Bitte einen aktuellen Browser verwenden.');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171310);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 60);

  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
  const smooth = (t) => t * t * (3 - 2 * t);

  function normAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  function angleLerp(a, b, t) {
    return a + normAngle(b - a) * t;
  }

  function dampAngle(a, b, lambda, dt) {
    return angleLerp(a, b, 1 - Math.exp(-lambda * dt));
  }

  function makeTexture(w, h, draw, repeat) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (repeat) t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 8;
    return t;
  }

  const floorTex = makeTexture(768, 768, (ctx, w, h) => {
    ctx.fillStyle = '#a9774c';
    ctx.fillRect(0, 0, w, h);
    const rows = 6;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const l = 42 + Math.random() * 10;
      ctx.fillStyle = 'hsl(28, 34%, ' + l + '%)';
      ctx.fillRect(0, r * rh, w, rh - 1.5);
      for (let i = 0; i < 90; i++) {
        const y = r * rh + Math.random() * rh;
        const x = Math.random() * w;
        const len = 20 + Math.random() * 170;
        ctx.strokeStyle = 'rgba(' + (Math.random() > 0.5 ? '60,34,16' : '220,170,120') + ',' + (0.04 + Math.random() * 0.06) + ')';
        ctx.lineWidth = 0.8 + Math.random() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len * 0.3, y + rand(-3, 3), x + len * 0.7, y + rand(-3, 3), x + len, y + rand(-2, 2));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(48,26,12,0.4)';
      ctx.fillRect(0, r * rh, w, 2);
      const seams = 2 + Math.floor(Math.random() * 2);
      for (let s = 0; s < seams; s++) {
        const x = Math.random() * w;
        ctx.fillStyle = 'rgba(48,26,12,0.3)';
        ctx.fillRect(x, r * rh, 2, rh);
      }
    }
  }, [2, 2.6]);

  const wallTex = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efe6d7';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(120,100,80,0.04)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }, [3, 2]);

  const tileTex = makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d9d2c3';
    ctx.fillRect(0, 0, w, h);
    const n = 4;
    const s = w / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const l = 88 + Math.random() * 5;
        ctx.fillStyle = 'hsl(40, 20%, ' + l + '%)';
        ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x * s + 5, y * s + 5, s - 10, 8);
        for (let i = 0; i < 30; i++) {
          ctx.fillStyle = 'rgba(150,140,120,' + (0.03 + Math.random() * 0.04) + ')';
          ctx.fillRect(x * s + Math.random() * s, y * s + Math.random() * s, 4 + Math.random() * 14, 1);
        }
      }
    }
  }, [4.5, 0.9]);

  const marbleTex = makeTexture(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f4f1e9');
    g.addColorStop(0.5, '#eae6dd');
    g.addColorStop(1, '#f6f2ea');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = 'rgba(120,120,118,' + (0.05 + Math.random() * 0.12) + ')';
      ctx.lineWidth = 0.6 + Math.random() * 2.2;
      ctx.beginPath();
      let x = Math.random() * w;
      let y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += rand(-70, 90);
        y += rand(-40, 50);
        ctx.bezierCurveTo(x + rand(-40, 40), y + rand(-30, 30), x + rand(-40, 40), y + rand(-30, 30), x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(160,155,145,' + (Math.random() * 0.05) + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }, [1.6, 1]);

  const woodTex = makeTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9a6a3e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      const y = Math.random() * h;
      ctx.strokeStyle = 'rgba(' + (Math.random() > 0.5 ? '60,34,16' : '210,160,105') + ',' + (0.05 + Math.random() * 0.09) + ')';
      ctx.lineWidth = 0.7 + Math.random() * 2.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 40) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
      ctx.stroke();
    }
  }, [1, 1]);

  const rugTex = makeTexture(640, 420, (ctx, w, h) => {
    ctx.fillStyle = '#e6d8bd';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b5684a';
    ctx.fillRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#e9dcc2';
    ctx.fillRect(34, 34, w - 68, h - 68);
    ctx.strokeStyle = 'rgba(122,82,54,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const cx = 70 + (i % 5) * 125;
      const cy = 120 + Math.floor(i / 5) * 165;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 38);
      ctx.lineTo(cx + 38, cy);
      ctx.lineTo(cx, cy + 38);
      ctx.lineTo(cx - 38, cy);
      ctx.closePath();
      ctx.stroke();
    }
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(90,60,35,0.05)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }, [1, 1]);

  const windowTex = makeTexture(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#a9d3e8');
    g.addColorStop(0.55, '#d8e9ef');
    g.addColorStop(0.72, '#e9e3cf');
    g.addColorStop(1, '#a8b98b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const sun = ctx.createRadialGradient(360, 130, 10, 360, 130, 190);
    sun.addColorStop(0, 'rgba(255,246,210,0.95)');
    sun.addColorStop(0.3, 'rgba(255,240,200,0.35)');
    sun.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 6; i++) {
      const x = Math.random() * w;
      const y = 40 + Math.random() * 190;
      const r = 25 + Math.random() * 45;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.arc(x + r * 0.7, y + 6, r * 0.72, 0, TAU);
      ctx.arc(x - r * 0.7, y + 10, r * 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#8fa273';
    ctx.beginPath();
    ctx.moveTo(0, 400);
    for (let x = 0; x <= w; x += 40) ctx.lineTo(x, 385 + Math.sin(x * 0.02) * 22);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#778c63';
    ctx.beginPath();
    ctx.moveTo(0, 445);
    for (let x = 0; x <= w; x += 50) ctx.lineTo(x, 430 + Math.cos(x * 0.016) * 16);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const x = 70 + i * 120;
      ctx.fillStyle = '#b9976c';
      ctx.fillRect(x, 360 + i * 5, 60, 50);
      ctx.fillStyle = '#8d5a3d';
      ctx.beginPath();
      ctx.moveTo(x - 8, 360 + i * 5);
      ctx.lineTo(x + 30, 330 + i * 5);
      ctx.lineTo(x + 68, 360 + i * 5);
      ctx.closePath();
      ctx.fill();
    }
  }, [1, 1]);

  const furTex = makeTexture(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#dd9559');
    g.addColorStop(0.45, '#d1854a');
    g.addColorStop(1, '#bd6f3c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,215,160,0.10)' : 'rgba(95,48,18,0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand(-2, 2), y + 4 + Math.random() * 7);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = (i + 0.5) * (w / 16);
      ctx.strokeStyle = 'rgba(112,55,22,0.16)';
      ctx.lineWidth = 12 + Math.random() * 12;
      ctx.beginPath();
      ctx.moveTo(x + rand(-14, 14), -20);
      for (let y = 0; y <= h + 20; y += 42) ctx.lineTo(x + Math.sin(y * 0.02 + i) * 16, y);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      ctx.strokeStyle = 'rgba(245,205,155,0.10)';
      ctx.lineWidth = 5 + Math.random() * 5;
      ctx.beginPath();
      const baseX = (i + 0.5) * (w / 9);
      ctx.moveTo(baseX, -10);
      for (let y = 0; y <= h + 10; y += 60) ctx.lineTo(baseX + Math.sin(y * 0.025 + i) * 12, y);
      ctx.stroke();
    }
  }, [2, 1.4]);

  const yarnTex = makeTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c85c4b';
    ctx.fillRect(0, 0, w, h);
    for (let i = -h; i < w + h; i += 11) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,225,200,0.5)' : 'rgba(120,40,30,0.45)';
      ctx.lineWidth = 3 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = 'rgba(255,240,220,0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }, [1, 1]);

  const artTex = makeTexture(512, 640, (ctx, w, h) => {
    ctx.fillStyle = '#efe4d1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b06b4a';
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.fillStyle = '#6d7d5a';
    for (let i = 0; i < 7; i++) {
      const cx = 120 + Math.random() * 280;
      const cy = 120 + Math.random() * 380;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rand(-0.8, 0.8));
      ctx.beginPath();
      ctx.ellipse(0, 0, 20 + Math.random() * 26, 60 + Math.random() * 70, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#5b4a35';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(110, 540);
    ctx.bezierCurveTo(200, 420, 290, 500, 390, 300);
    ctx.stroke();
  }, [1, 1]);

  const noteTex = makeTexture(128, 96, (ctx, w, h) => {
    ctx.fillStyle = '#fbf6e8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,90,90,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(14, 24 + i * 16);
      ctx.lineTo(w - 14, 24 + i * 16);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c2543e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w - 30, 26, 12, 0, TAU);
    ctx.stroke();
  }, [1, 1]);

  const clockTex = makeTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#faf5ea';
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#5b4a36';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,70,50,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, TAU);
    ctx.stroke();
  }, [1, 1]);

  const curtainTex = makeTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e9dfcc';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      const g = ctx.createLinearGradient(x, 0, x + 16, 0);
      g.addColorStop(0, 'rgba(120,100,75,0.16)');
      g.addColorStop(0.5, 'rgba(255,250,240,0.2)');
      g.addColorStop(1, 'rgba(120,100,75,0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 16, h);
    }
  }, [1, 1]);

  const steamTex = makeTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, [1, 1]);

  const shadowTex = makeTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, [1, 1]);

  const mats = {
    wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }),
    floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.04 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.95 }),
    tile: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35 }),
    marble: new THREE.MeshPhysicalMaterial({ map: marbleTex, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x7a5334, roughness: 0.7 }),
    cabinet: new THREE.MeshStandardMaterial({ color: 0xa9b29b, roughness: 0.55 }),
    cabinetLight: new THREE.MeshStandardMaterial({ color: 0xeee3d0, roughness: 0.6 }),
    cabinetInset: new THREE.MeshStandardMaterial({ color: 0x99a28c, roughness: 0.6 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf2e8d8, roughness: 0.85 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 0.85, roughness: 0.32 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc3c7c9, metalness: 0.85, roughness: 0.3 }),
    fridge: new THREE.MeshStandardMaterial({ color: 0xb4b8bb, metalness: 0.7, roughness: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x252321, metalness: 0.45, roughness: 0.42 }),
    glassDark: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.3, roughness: 0.15 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xb2663f, roughness: 0.8 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x4e7042, roughness: 0.7, side: THREE.DoubleSide }),
    leafLight: new THREE.MeshStandardMaterial({ color: 0x6d8c55, roughness: 0.75, side: THREE.DoubleSide }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }),
    curtain: new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 0.95, side: THREE.DoubleSide }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.3 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x9fc6cf, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.8 }),
    fruitOrange: new THREE.MeshStandardMaterial({ color: 0xd97b2c, roughness: 0.6 }),
    fruitRed: new THREE.MeshStandardMaterial({ color: 0xa8332b, roughness: 0.55 }),
    fruitGreen: new THREE.MeshStandardMaterial({ color: 0x8a9c3d, roughness: 0.6 }),
    paper: new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.9 }),
    art: new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xd8ecf2, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  };

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3a2f26, 0.6));

  const sun = new THREE.DirectionalLight(0xfff0d2, 1.55);
  sun.position.set(-3.2, 5.4, -5.2);
  sun.target.position.set(0.4, 0, 0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -5;
  sun.shadow.camera.right = 5;
  sun.shadow.camera.top = 5;
  sun.shadow.camera.bottom = -5;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 16;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const windowGlow = new THREE.PointLight(0xfff2d8, 0.35, 8, 2);
  windowGlow.position.set(-0.6, 1.9, -2.0);
  scene.add(windowGlow);

  const tableLight = new THREE.PointLight(0xffd9a3, 0.5, 6, 2);
  tableLight.position.set(1.5, 2.02, 0.35);
  scene.add(tableLight);

  const room = new THREE.Group();
  scene.add(room);

  function addMesh(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    (parent || room).add(m);
    return m;
  }

  function addBox(w, h, d, mat, x, y, z, parent) {
    return addMesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  }

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.2), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.2), mats.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 2.72;
  ceiling.receiveShadow = true;
  room.add(ceiling);

  const backWall = addBox(6.6, 2.72, 0.12, mats.wall, 0, 1.36, -2.66);
  backWall.castShadow = false;
  const leftWall = addBox(0.12, 2.72, 5.4, mats.wall, -3.26, 1.36, 0);
  leftWall.castShadow = false;
  const rightWall = addBox(0.12, 2.72, 5.4, mats.wall, 3.26, 1.36, 0);
  rightWall.castShadow = false;

  addBox(6.3, 0.11, 0.025, mats.cream, 0, 0.055, -2.592);
  addBox(0.025, 0.11, 5.1, mats.cream, -3.192, 0.055, 0);
  addBox(0.025, 0.11, 5.1, mats.cream, 3.192, 0.055, 0);

  const winX = -0.575;
  const winY = 1.78;
  const winW = 1.32;
  const winH = 0.94;

  const view = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), new THREE.MeshBasicMaterial({ map: windowTex, toneMapped: false }));
  view.position.set(winX, winY, -2.588);
  room.add(view);

  const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mats.glass);
  windowGlass.position.set(winX, winY, -2.566);
  room.add(windowGlass);

  addBox(winW + 0.12, 0.07, 0.07, mats.cream, winX, winY + winH / 2 + 0.035, -2.55);
  addBox(winW + 0.12, 0.07, 0.07, mats.cream, winX, winY - winH / 2 - 0.035, -2.55);
  addBox(0.07, winH + 0.14, 0.07, mats.cream, winX - winW / 2 - 0.035, winY, -2.55);
  addBox(0.07, winH + 0.14, 0.07, mats.cream, winX + winW / 2 + 0.035, winY, -2.55);
  addBox(0.035, winH, 0.03, mats.cream, winX, winY, -2.552);
  addBox(winW, 0.03, 0.03, mats.cream, winX, winY + 0.05, -2.552);
  addBox(winW + 0.24, 0.05, 0.22, mats.cream, winX, winY - winH / 2 - 0.085, -2.48);

  const curtainL = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1.12), mats.curtain);
  curtainL.position.set(winX - winW / 2 - 0.16, winY + 0.02, -2.51);
  room.add(curtainL);
  const curtainR = curtainL.clone();
  curtainR.position.x = winX + winW / 2 + 0.16;
  room.add(curtainR);

  const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, winW + 0.7, 10), mats.brass);
  curtainRod.rotation.z = Math.PI / 2;
  curtainRod.position.set(winX, winY + winH / 2 + 0.12, -2.5);
  curtainRod.castShadow = true;
  room.add(curtainRod);

  const splash = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 0.59), mats.tile);
  splash.position.set(-0.25, 1.245, -2.594);
  splash.receiveShadow = true;
  room.add(splash);

  addBox(3.9, 0.86, 0.65, mats.cabinet, -0.25, 0.47, -2.275);
  addBox(3.82, 0.1, 0.6, mats.black, -0.25, 0.05, -2.25);
  addBox(4.02, 0.055, 0.73, mats.marble, -0.25, 0.9275, -2.235);

  function makeShakerDoor(w, h, faceMat, frameMat, handleMat, handleAtBottom) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), faceMat);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    const rail = 0.055;
    const z = 0.014;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, rail, 0.022), frameMat);
    top.position.set(0, h / 2 - rail / 2, z);
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);
    const bottom = top.clone();
    bottom.position.y = -h / 2 + rail / 2;
    g.add(bottom);
    const left = new THREE.Mesh(new THREE.BoxGeometry(rail, h - rail * 2, 0.022), frameMat);
    left.position.set(-w / 2 + rail / 2, 0, z);
    left.castShadow = true;
    left.receiveShadow = true;
    g.add(left);
    const right = left.clone();
    right.position.x = w / 2 - rail / 2;
    g.add(right);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, handleAtBottom ? 0.11 : 0.13, 8), handleMat);
    handle.position.set(w / 2 - 0.075, handleAtBottom ? -h / 2 + 0.11 : h / 2 - 0.11, z + 0.04);
    handle.castShadow = true;
    g.add(handle);
    return g;
  }

  const moduleCenters = [-1.875, -1.225, -0.575, 0.075, 0.725, 1.375];
  moduleCenters.forEach((cx) => {
    if (cx === 0.725) return;
    const drawer = makeShakerDoor(0.6, 0.13, mats.cabinet, mats.cabinetInset, mats.brass, false);
    drawer.position.set(cx, 0.815, -1.938);
    room.add(drawer);
    const door = makeShakerDoor(0.6, 0.63, mats.cabinet, mats.cabinetInset, mats.brass, false);
    door.position.set(cx, 0.44, -1.938);
    room.add(door);
  });

  addBox(0.24, 0.3, 0.02, mats.cream, -0.575, 0.58, -1.918);
  addBox(0.24, 0.05, 0.022, mats.terracotta, -0.575, 0.48, -1.917);

  addBox(0.62, 0.62, 0.035, mats.black, 0.725, 0.44, -1.932);
  addBox(0.5, 0.3, 0.012, mats.glassDark, 0.725, 0.42, -1.91);
  const ovenHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 10), mats.steel);
  ovenHandle.rotation.z = Math.PI / 2;
  ovenHandle.position.set(0.725, 0.73, -1.89);
  ovenHandle.castShadow = true;
  room.add(ovenHandle);

  addBox(0.66, 0.014, 0.58, mats.black, 0.725, 0.961, -2.2);
  [[-0.14, -0.13], [0.14, -0.13], [-0.14, 0.13], [0.14, 0.13]].forEach((p) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.007, 8, 28), mats.steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.725 + p[0], 0.969, -2.2 + p[1]);
    room.add(ring);
  });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.13, 24), mats.steel);
  pot.position.set(0.585, 1.035, -2.14);
  pot.castShadow = true;
  pot.receiveShadow = true;
  room.add(pot);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 24), mats.steel);
  potLid.position.set(0.585, 1.106, -2.14);
  potLid.castShadow = true;
  room.add(potLid);
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), mats.black);
  potKnob.position.set(0.585, 1.122, -2.14);
  room.add(potKnob);

  addBox(0.64, 0.012, 0.44, mats.steel, -0.575, 0.959, -2.2);
  addBox(0.56, 0.014, 0.36, mats.glassDark, -0.575, 0.958, -2.2);

  const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.025, 16), mats.steel);
  faucetBase.position.set(-0.575, 0.965, -2.46);
  faucetBase.castShadow = true;
  room.add(faucetBase);
  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 14), mats.steel);
  faucetStem.position.set(-0.575, 1.09, -2.46);
  faucetStem.castShadow = true;
  room.add(faucetStem);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.16, 12), mats.steel);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(-0.575, 1.205, -2.39);
  spout.castShadow = true;
  room.add(spout);
  const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.055, 12), mats.steel);
  spoutTip.position.set(-0.575, 1.18, -2.315);
  spoutTip.castShadow = true;
  room.add(spoutTip);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 8), mats.brass);
  lever.rotation.z = Math.PI / 2;
  lever.position.set(-0.51, 1.0, -2.46);
  lever.castShadow = true;
  room.add(lever);

  const soap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.11, 12), mats.ceramic);
  soap.position.set(-0.95, 1.01, -2.38);
  soap.castShadow = true;
  room.add(soap);
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.05, 8), mats.black);
  pump.position.set(-0.95, 1.085, -2.38);
  room.add(pump);
  addBox(0.07, 0.025, 0.09, new THREE.MeshStandardMaterial({ color: 0xe3c94d, roughness: 0.9 }), -0.35, 0.972, -2.06);

  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), mats.steel);
  kettle.position.set(1.15, 1.02, -2.32);
  kettle.scale.set(1, 0.9, 1);
  kettle.castShadow = true;
  room.add(kettle);
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 16, Math.PI), mats.black);
  kettleHandle.position.set(1.15, 1.1, -2.32);
  kettleHandle.castShadow = true;
  room.add(kettleHandle);

  const board = addBox(0.32, 0.42, 0.025, mats.wood, 1.35, 1.16, -2.53);
  board.rotation.x = -0.18;

  const crock = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.14, 16), mats.terracotta);
  crock.position.set(1.5, 1.03, -2.3);
  crock.castShadow = true;
  room.add(crock);
  for (let i = 0; i < 4; i++) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 6), mats.woodDark);
    stick.position.set(1.5 + rand(-0.02, 0.02), 1.16, -2.3 + rand(-0.02, 0.02));
    stick.rotation.z = rand(-0.15, 0.15);
    room.add(stick);
  }

  addBox(0.9, 0.8, 0.34, mats.cabinetLight, -1.75, 1.95, -2.43);
  addBox(1.55, 0.8, 0.34, mats.cabinetLight, 0.925, 1.95, -2.43);

  const upperDoors = [
    { x: -1.975, w: 0.42 },
    { x: -1.525, w: 0.42 },
    { x: 0.5375, w: 0.73 },
    { x: 1.3125, w: 0.73 }
  ];
  upperDoors.forEach((d) => {
    const door = makeShakerDoor(d.w, 0.76, mats.cabinetLight, mats.cream, mats.brass, true);
    door.position.set(d.x, 1.95, -2.255);
    room.add(door);
  });

  addBox(0.94, 0.06, 0.38, mats.cabinetLight, -1.75, 2.38, -2.43);
  addBox(1.59, 0.06, 0.38, mats.cabinetLight, 0.925, 2.38, -2.43);

  const underLight = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.012, 0.04), new THREE.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }));
  underLight.position.set(0.925, 1.548, -2.3);
  room.add(underLight);

  addBox(0.72, 1.9, 0.72, mats.fridge, -2.78, 0.95, -2.22);
  addBox(0.7, 0.9, 0.03, mats.fridge, -2.78, 1.41, -1.845);
  addBox(0.7, 0.86, 0.03, mats.fridge, -2.78, 0.47, -1.845);
  addBox(0.7, 0.012, 0.03, mats.black, -2.78, 0.94, -1.843);
  const fridgeHandle1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 10), mats.steel);
  fridgeHandle1.position.set(-2.5, 1.42, -1.815);
  fridgeHandle1.castShadow = true;
  room.add(fridgeHandle1);
  const fridgeHandle2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10), mats.steel);
  fridgeHandle2.position.set(-2.5, 0.62, -1.815);
  fridgeHandle2.castShadow = true;
  room.add(fridgeHandle2);

  [0xd8695a, 0xe4b54a, 0x6f9f8c, 0x5877a8].forEach((c, i) => {
    addBox(0.035, 0.035, 0.012, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }), -3.0 + i * 0.08, 1.5 + (i % 2) * 0.1, -1.826);
  });
  const note = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), mats.paper);
  note.position.set(-2.72, 1.36, -1.827);
  room.add(note);

  const fridgePlant = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.11, 12), mats.terracotta);
  fridgePlant.position.set(-2.78, 1.955, -2.3);
  fridgePlant.castShadow = true;
  room.add(fridgePlant);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), i % 2 ? mats.leaf : mats.leafLight);
    leaf.scale.set(0.5, 1.2, 0.3);
    leaf.position.set(-2.78 + Math.cos(i / 5 * TAU) * 0.05, 2.05, -2.3 + Math.sin(i / 5 * TAU) * 0.05);
    leaf.rotation.z = Math.cos(i / 5 * TAU) * 0.5;
    room.add(leaf);
  }

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.055, 40), mats.wood);
  tableTop.position.set(1.5, 0.75, 0.35);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  room.add(tableTop);
  [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]].forEach((p) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.72, 10), mats.woodDark);
    leg.position.set(1.5 + p[0], 0.36, 0.35 + p[1]);
    leg.rotation.z = p[0] > 0 ? -0.04 : 0.04;
    leg.castShadow = true;
    leg.receiveShadow = true;
    room.add(leg);
  });

  const bowlProfile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    bowlProfile.push(new THREE.Vector2(0.02 + Math.sin(t * Math.PI * 0.5) * 0.15, t * 0.09));
  }
  const fruitBowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 24), mats.ceramic);
  fruitBowl.position.set(1.5, 0.78, 0.35);
  fruitBowl.castShadow = true;
  fruitBowl.receiveShadow = true;
  room.add(fruitBowl);
  [[0.05, 0.02, mats.fruitOrange, 0.045], [-0.05, 0.0, mats.fruitRed, 0.04], [0.0, -0.05, mats.fruitGreen, 0.042]].forEach((f) => {
    const fr = new THREE.Mesh(new THREE.SphereGeometry(f[3], 16, 12), f[2]);
    fr.position.set(1.5 + f[0], 0.855, 0.35 + f[1]);
    fr.castShadow = true;
    room.add(fr);
  });

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 16), mats.cream);
  mug.position.set(1.24, 0.822, 0.18);
  mug.castShadow = true;
  room.add(mug);
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 8, 16), mats.cream);
  mugHandle.position.set(1.29, 0.822, 0.18);
  mugHandle.rotation.y = Math.PI / 2;
  room.add(mugHandle);

  function makeChair(x, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    room.add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), mats.wood);
    seat.position.y = 0.46;
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);
    [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach((p) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.45, 8), mats.woodDark);
      leg.position.set(p[0], 0.225, p[1]);
      leg.castShadow = true;
      g.add(leg);
    });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), mats.woodDark);
    postL.position.set(-0.18, 0.71, 0.19);
    postL.castShadow = true;
    g.add(postL);
    const postR = postL.clone();
    postR.position.x = 0.18;
    g.add(postR);
    const back1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.035), mats.wood);
    back1.position.set(0, 0.88, 0.19);
    back1.castShadow = true;
    g.add(back1);
    const back2 = back1.clone();
    back2.position.y = 0.7;
    g.add(back2);
    return g;
  }

  makeChair(1.5, 1.35, 0);
  makeChair(1.5, -0.55, Math.PI);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), mats.rug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.2, 0.006, 0.95);
  rug.receiveShadow = true;
  room.add(rug);

  const yarnGroup = new THREE.Group();
  yarnGroup.position.set(-0.45, 0.062, 1.45);
  scene.add(yarnGroup);
  const yarnBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 18), new THREE.MeshStandardMaterial({ map: yarnTex, roughness: 0.95 }));
  yarnBall.castShadow = true;
  yarnBall.receiveShadow = true;
  yarnGroup.add(yarnBall);
  for (let i = 0; i < 3; i++) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0035, 6, 28), new THREE.MeshStandardMaterial({ color: 0xe6cfae, roughness: 0.9 }));
    loop.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    yarnGroup.add(loop);
  }

  const threadGeo = new THREE.BufferGeometry();
  const threadPositions = new Float32Array(11 * 3);
  threadGeo.setAttribute('position', new THREE.BufferAttribute(threadPositions, 3));
  const thread = new THREE.Line(threadGeo, new THREE.LineBasicMaterial({ color: 0xc85c4b, transparent: true, opacity: 0.85 }));
  scene.add(thread);

  addBox(0.55, 0.008, 0.72, new THREE.MeshStandardMaterial({ color: 0xb6a48c, roughness: 1 }), -2.55, 0.004, 0.95);

  function makeBowl(x, z, water) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    room.add(g);
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector2(0.015 + Math.sin(t * Math.PI * 0.5) * 0.105, t * 0.055));
    }
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mats.ceramic);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    g.add(bowl);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), water ? mats.water : new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }));
    inner.rotation.x = -Math.PI / 2;
    inner.position.y = 0.048;
    g.add(inner);
    return g;
  }

  makeBowl(-2.55, 0.82, false);
  makeBowl(-2.55, 1.1, true);

  const kibble = [];
  for (let i = 0; i < 16; i++) {
    const k = new THREE.Mesh(new THREE.DodecahedronGeometry(0.011, 0), new THREE.MeshStandardMaterial({ color: 0x6e4a2b, roughness: 0.9 }));
    const a = Math.random() * TAU;
    const r = Math.random() * 0.065;
    k.position.set(-2.55 + Math.cos(a) * r, 0.058 + Math.random() * 0.012, 0.82 + Math.sin(a) * r);
    k.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    k.castShadow = true;
    room.add(k);
    kibble.push(k);
  }

  const plantPot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.36, 20), mats.terracotta);
  plantPot.position.set(-2.72, 0.18, 2.0);
  plantPot.castShadow = true;
  plantPot.receiveShadow = true;
  room.add(plantPot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.02, 20), mats.soil);
  soil.position.set(-2.72, 0.365, 2.0);
  room.add(soil);

  const plantLeaves = [];
  for (let i = 0; i < 8; i++) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.09, 0.12, 0.075, 0.3, 0, 0.42);
    shape.bezierCurveTo(-0.075, 0.3, -0.09, 0.12, 0, 0);
    const leaf = new THREE.Mesh(new THREE.ShapeGeometry(shape, 10), i % 2 ? mats.leaf : mats.leafLight);
    leaf.castShadow = true;
    const holder = new THREE.Group();
    holder.position.set(-2.72, 0.36, 2.0);
    holder.rotation.y = (i / 8) * TAU + rand(-0.2, 0.2);
    holder.rotation.z = 0.35 + rand(-0.15, 0.25);
    leaf.rotation.z = rand(-0.2, 0.2);
    leaf.position.y = 0.04;
    holder.add(leaf);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.36, 6), mats.leaf);
    stem.position.set(0, 0.18, 0);
    stem.rotation.z = 0.3;
    holder.add(stem);
    room.add(holder);
    plantLeaves.push({ holder: holder, baseZ: holder.rotation.z, phase: rand(0, TAU) });
  }

  addBox(0.26, 0.035, 1.35, mats.wood, 3.07, 1.5, -0.45);
  addBox(0.26, 0.035, 1.35, mats.wood, 3.07, 1.95, -0.45);

  const jarMat = new THREE.MeshPhysicalMaterial({ color: 0xd9e3d2, roughness: 0.12, transparent: true, opacity: 0.55 });
  for (let i = 0; i < 5; i++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16 + (i % 2) * 0.05, 14), jarMat);
    jar.position.set(3.07, 1.62 + (i % 2) * 0.02, -1.0 + i * 0.22);
    jar.castShadow = true;
    room.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 14), mats.brass);
    lid.position.set(3.07, 1.72 + (i % 2) * 0.02 + (i % 2) * 0.05, -1.0 + i * 0.22);
    room.add(lid);
  }

  const plates = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 20), mats.ceramic);
  plates.position.set(3.07, 1.99, 0.25);
  plates.castShadow = true;
  room.add(plates);

  const wallClock = new THREE.Group();
  wallClock.position.set(3.17, 2.2, 0.75);
  wallClock.rotation.y = -Math.PI / 2;
  room.add(wallClock);
  const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.045, 28), mats.woodDark);
  clockBody.rotation.x = Math.PI / 2;
  clockBody.castShadow = true;
  wallClock.add(clockBody);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28), new THREE.MeshStandardMaterial({ map: clockTex, transparent: true, roughness: 0.6 }));
  clockFace.position.z = 0.024;
  wallClock.add(clockFace);
  const hourPivot = new THREE.Group();
  hourPivot.position.z = 0.03;
  wallClock.add(hourPivot);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.004), mats.black);
  hourHand.position.set(0, 0.042, 0);
  hourPivot.add(hourHand);
  const minutePivot = new THREE.Group();
  minutePivot.position.z = 0.034;
  wallClock.add(minutePivot);
  const minuteHand = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.12, 0.004), mats.black);
  minuteHand.position.set(0, 0.06, 0);
  minutePivot.add(minuteHand);
  const clockPin = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), mats.brass);
  clockPin.position.z = 0.04;
  wallClock.add(clockPin);

  const art = new THREE.Group();
  art.position.set(-3.185, 1.65, 0.4);
  art.rotation.y = Math.PI / 2;
  room.add(art);
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.64, 0.03), mats.woodDark);
  artFrame.castShadow = true;
  art.add(artFrame);
  const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.58), mats.art);
  artCanvas.position.z = 0.02;
  art.add(artCanvas);

  function makePendant(x, z, y) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    room.add(g);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 2.72 - y, 6), mats.black);
    cord.position.y = y + (2.72 - y) / 2;
    g.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.2, 0.2, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x34463a, metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide }));
    shade.position.y = y;
    shade.castShadow = true;
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe6b8, toneMapped: false }));
    bulb.position.y = y - 0.03;
    g.add(bulb);
    return g;
  }

  makePendant(1.5, 0.35, 2.08);
  makePendant(-0.575, -2.05, 2.16);

  function softShadow(x, z, w, h, opacity) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.0035, z);
    m.renderOrder = 1;
    room.add(m);
  }

  softShadow(1.5, 0.35, 1.5, 1.5, 0.28);
  softShadow(1.5, 1.35, 0.75, 0.75, 0.24);
  softShadow(1.5, -0.55, 0.75, 0.75, 0.24);

  const dustGeo = new THREE.BufferGeometry();
  const dustCount = 110;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = rand(-2.8, 2.8);
    dustPos[i * 3 + 1] = rand(0.2, 2.5);
    dustPos[i * 3 + 2] = rand(-2.4, 2.4);
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xfff1d8, size: 0.018, transparent: true, opacity: 0.32, depthWrite: false }));
  scene.add(dust);

  const steam = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false }));
    s.position.set(0.585 + rand(-0.04, 0.04), 1.16, -2.14 + rand(-0.04, 0.04));
    s.scale.set(0.12, 0.12, 1);
    s.userData.phase = i / 6;
    scene.add(s);
    steam.push(s);
  }

  const furBodyTex = furTex.clone();
  furBodyTex.needsUpdate = true;
  furBodyTex.repeat.set(2.2, 1.3);
  const furHeadTex = furTex.clone();
  furHeadTex.needsUpdate = true;
  furHeadTex.repeat.set(1.3, 1.0);
  const furLimbTex = furTex.clone();
  furLimbTex.needsUpdate = true;
  furLimbTex.repeat.set(0.8, 1.0);

  const catMat = {
    body: new THREE.MeshStandardMaterial({ map: furBodyTex, roughness: 0.88 }),
    head: new THREE.MeshStandardMaterial({ map: furHeadTex, roughness: 0.88 }),
    limb: new THREE.MeshStandardMaterial({ map: furLimbTex, roughness: 0.9 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf3e9dc, roughness: 0.92 }),
    pink: new THREE.MeshStandardMaterial({ color: 0xdc8b86, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.9 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.25 }),
    iris: new THREE.MeshStandardMaterial({ color: 0xd9a12c, roughness: 0.18, emissive: 0x4a2f00, emissiveIntensity: 0.55 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x080606, roughness: 0.1 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    ear: new THREE.MeshStandardMaterial({ color: 0xe3a3a0, roughness: 0.7 }),
    tongue: new THREE.MeshStandardMaterial({ color: 0xdf8a86, roughness: 0.45 })
  };

  const catRoot = new THREE.Group();
  catRoot.position.set(-0.2, 0, 1.25);
  scene.add(catRoot);

  const catBody = new THREE.Group();
  catBody.position.y = 0.26;
  catRoot.add(catBody);

  function catPart(geo, mat, x, y, z, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  const torso = catPart(new THREE.SphereGeometry(1, 40, 28), catMat.body, 0, 0, 0, catBody);
  torso.scale.set(0.135, 0.12, 0.21);

  const belly = catPart(new THREE.SphereGeometry(1, 28, 20), catMat.white, 0, -0.045, 0.02, catBody);
  belly.scale.set(0.105, 0.07, 0.145);

  const chest = catPart(new THREE.SphereGeometry(1, 28, 20), catMat.white, 0, -0.005, 0.155, catBody);
  chest.scale.set(0.078, 0.09, 0.06);

  [-1, 1].forEach((s) => {
    const thigh = catPart(new THREE.SphereGeometry(1, 22, 16), catMat.body, s * 0.078, 0.005, -0.115, catBody);
    thigh.scale.set(0.06, 0.075, 0.085);
  });

  const head = new THREE.Group();
  head.position.set(0, 0.17, 0.205);
  catBody.add(head);

  const skull = catPart(new THREE.SphereGeometry(0.105, 36, 26), catMat.head, 0, 0, 0, head);
  skull.scale.set(1.03, 0.95, 1.0);

  [-1, 1].forEach((s) => {
    const cheek = catPart(new THREE.SphereGeometry(0.05, 20, 16), catMat.head, s * 0.063, -0.018, 0.048, head);
    cheek.scale.set(0.9, 0.8, 0.9);
  });

  const muzzle = catPart(new THREE.SphereGeometry(1, 22, 16), catMat.white, 0, -0.035, 0.092, head);
  muzzle.scale.set(0.056, 0.043, 0.05);

  [-1, 1].forEach((s) => {
    const pad = catPart(new THREE.SphereGeometry(1, 18, 14), catMat.white, s * 0.024, -0.048, 0.116, head);
    pad.scale.set(0.028, 0.022, 0.022);
  });

  const chin = catPart(new THREE.SphereGeometry(1, 16, 12), catMat.white, 0, -0.065, 0.1, head);
  chin.scale.set(0.03, 0.02, 0.025);

  const nose = catPart(new THREE.SphereGeometry(1, 16, 12), catMat.pink, 0, -0.014, 0.14, head);
  nose.scale.set(0.02, 0.015, 0.013);

  const mouthGeo = new THREE.BufferGeometry();
  mouthGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -0.028, 0.139, 0, -0.04, 0.137,
    0, -0.04, 0.137, -0.014, -0.049, 0.132,
    0, -0.04, 0.137, 0.014, -0.049, 0.132
  ], 3));
  const mouth = new THREE.LineSegments(mouthGeo, new THREE.LineBasicMaterial({ color: 0x5b3a26 }));
  head.add(mouth);

  const whiskerPositions = [];
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      const y0 = -0.035 - i * 0.008;
      const x0 = s * 0.045;
      const x1 = s * (0.15 + i * 0.01);
      const y1 = y0 + 0.02 - i * 0.015;
      whiskerPositions.push(x0, y0, 0.122, x1, y1, 0.08 + i * 0.01);
    }
  });
  const whiskerGeo = new THREE.BufferGeometry();
  whiskerGeo.setAttribute('position', new THREE.Float32BufferAttribute(whiskerPositions, 3));
  const whiskers = new THREE.LineSegments(whiskerGeo, new THREE.LineBasicMaterial({ color: 0xf6ecdd, transparent: true, opacity: 0.6 }));
  head.add(whiskers);

  const eyeGroups = [];
  [-1, 1].forEach((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.044, 0.022, 0.086);
    g.rotation.y = s * 0.1;
    head.add(g);
    catPart(new THREE.SphereGeometry(0.029, 20, 16), catMat.eye, 0, 0, 0, g);
    const iris = catPart(new THREE.SphereGeometry(0.0205, 20, 16), catMat.iris, 0, 0, 0.017, g);
    iris.scale.set(1, 1, 0.72);
    const pupil = catPart(new THREE.SphereGeometry(0.011, 16, 12), catMat.pupil, 0, 0, 0.03, g);
    pupil.scale.set(0.55, 1.75, 0.5);
    catPart(new THREE.SphereGeometry(0.0042, 8, 8), catMat.glint, -0.005, 0.008, 0.037, g);
    eyeGroups.push(g);
  });

  const ears = [];
  [-1, 1].forEach((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.058, 0.09, -0.002);
    g.rotation.z = -s * 0.26;
    g.rotation.x = -0.12;
    head.add(g);
    const outer = catPart(new THREE.ConeGeometry(0.052, 0.11, 16), catMat.head, 0, 0, 0, g);
    outer.scale.z = 0.55;
    const inner = catPart(new THREE.ConeGeometry(0.033, 0.078, 14), catMat.ear, 0, -0.007, 0.016, g);
    inner.scale.z = 0.3;
    ears.push({ group: g, baseZ: g.rotation.z, sign: s });
  });

  const tongue = catPart(new THREE.SphereGeometry(1, 14, 10), catMat.tongue, 0, -0.056, 0.128, head);
  tongue.scale.set(0.016, 0.006, 0.03);
  tongue.rotation.x = 0.35;
  tongue.visible = false;

  const legs = [];

  function buildLeg(front, side) {
    const hip = new THREE.Group();
    hip.position.set(side * (front ? 0.072 : 0.082), front ? 0.05 : 0.012, front ? 0.145 : -0.135);
    catBody.add(hip);
    const upperR = front ? 0.031 : 0.036;
    const upperL = front ? 0.09 : 0.07;
    catPart(new THREE.CapsuleGeometry(upperR, upperL, 4, 10), front ? catMat.limb : catMat.body, 0, -(upperR + upperL / 2), 0, hip);
    const knee = new THREE.Group();
    knee.position.y = -(2 * upperR + upperL);
    hip.add(knee);
    const lowerR = front ? 0.023 : 0.025;
    const lowerL = front ? 0.08 : 0.05;
    catPart(new THREE.CapsuleGeometry(lowerR, lowerL, 4, 10), catMat.white, 0, -(lowerR + lowerL / 2), 0, knee);
    const paw = catPart(new THREE.SphereGeometry(front ? 0.033 : 0.035, 18, 14), catMat.white, 0, -(2 * lowerR + lowerL) - 0.008, 0.012, knee);
    paw.scale.set(1, 0.62, 1.25);
    const baseHip = front ? 0 : 0.18;
    const baseKnee = front ? 0.03 : -0.35;
    hip.rotation.x = baseHip;
    knee.rotation.x = baseKnee;
    legs.push({
      hip: hip,
      knee: knee,
      front: front,
      side: side,
      baseHip: baseHip,
      baseKnee: baseKnee,
      offset: front ? (side < 0 ? 0 : Math.PI) : (side < 0 ? Math.PI : 0)
    });
  }

  buildLeg(true, -1);
  buildLeg(true, 1);
  buildLeg(false, -1);
  buildLeg(false, 1);

  const tailRoot = new THREE.Group();
  tailRoot.position.set(0, 0.06, -0.235);
  tailRoot.rotation.x = 0.75;
  catBody.add(tailRoot);
  const tailSegs = [];
  const tailLens = [0.05, 0.055, 0.055, 0.055, 0.05, 0.045, 0.04];
  let tailParent = tailRoot;
  let tailRadius = 0.028;
  for (let i = 0; i < tailLens.length; i++) {
    const seg = new THREE.Group();
    if (i > 0) seg.position.z = -tailLens[i - 1];
    tailParent.add(seg);
    const nextR = Math.max(0.013, tailRadius - 0.0025);
    const geo = new THREE.CylinderGeometry(tailRadius, nextR, tailLens[i], 10);
    geo.rotateX(Math.PI / 2);
    catPart(geo, catMat.limb, 0, 0, -tailLens[i] / 2, seg);
    if (i === 2 || i === 4 || i === 6) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(tailRadius * 1.02, 0.0035, 6, 16), catMat.dark);
      ring.position.z = -tailLens[i] / 2;
      seg.add(ring);
    }
    tailSegs.push(seg);
    tailParent = seg;
    tailRadius = nextR;
  }
  catPart(new THREE.SphereGeometry(0.017, 12, 10), catMat.dark, 0, 0, -tailLens[tailLens.length - 1], tailParent);

  const catShadow = new THREE.Group();
  const catShadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.05), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.34, depthWrite: false }));
  catShadowPlane.rotation.x = -Math.PI / 2;
  catShadowPlane.renderOrder = 1;
  catShadow.add(catShadowPlane);
  catShadow.position.y = 0.004;
  scene.add(catShadow);

  const yarn = {
    group: yarnGroup,
    vel: new THREE.Vector3(),
    radius: 0.055,
    anchor: new THREE.Vector3(-1.0, 0.012, 1.9)
  };

  const colliders = [
    { x: 1.5, z: 0.35, r: 0.62 },
    { x: 1.5, z: 1.35, r: 0.32 },
    { x: 1.5, z: -0.55, r: 0.32 },
    { x: -2.72, z: 2.0, r: 0.32 },
    { x: -2.55, z: 0.96, r: 0.2 }
  ];

  let currentTask = null;
  let freeDelay = 1.2;
  let lastFreeType = 'wander';
  let heading = 0.5;
  const moveVel = new THREE.Vector3();
  let walkingNow = false;
  let walkPhase = 0;
  let sitAmount = 0;
  let sitTarget = 0;
  let jumpTuck = 0;
  let eatAmount = 0;
  let pawSwipe = 0;
  let lookTargetOverride = null;
  let stayRemaining = 0;
  let blinkTimer = 0;
  let blinkNext = rand(2.5, 5.5);
  let earTwitch = 0;
  let earNext = rand(3, 7);
  let lastStatus = '';
  let bubbleTimer = 0;
  let audioCtx = null;
  let simTime = 0;
  let paused = false;
  let cameraLocked = false;

  function setStatus(text) {
    if (text !== lastStatus) {
      lastStatus = text;
      statusEl.textContent = text;
    }
  }

  function say(text, duration) {
    bubbleEl.textContent = text;
    bubbleEl.classList.add('show');
    bubbleTimer = duration || 1.7;
  }

  function ensureAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (err) {
        audioCtx = null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function meow() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(880, now);
    filter.Q.value = 1.7;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(370, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(430, now + 0.33);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.5);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  function userLookPoint() {
    return new THREE.Vector3(camera.position.x, 1.4, camera.position.z);
  }

  function userGroundPoint() {
    const p = new THREE.Vector3(camera.position.x, 0, camera.position.z);
    const dir = new THREE.Vector3(-camera.position.x, 0, -camera.position.z);
    if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
    dir.normalize();
    p.addScaledVector(dir, 1.35);
    p.x = clamp(p.x, -2.45, 2.45);
    p.z = clamp(p.z, -1.3, 2.12);
    colliders.forEach((c) => {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 0.26;
      if (d < min && d > 0.0001) {
        p.x = c.x + dx / d * min;
        p.z = c.z + dz / d * min;
      }
    });
    p.x = clamp(p.x, -2.55, 2.55);
    p.z = clamp(p.z, -1.4, 2.2);
    return p;
  }

  function faceToward(point, dt, rate) {
    const dx = point.x - catRoot.position.x;
    const dz = point.z - catRoot.position.z;
    if (Math.hypot(dx, dz) > 0.04) {
      heading = dampAngle(heading, Math.atan2(dx, dz), rate || 9, dt);
    }
  }

  function walkToward(target, speed, dt) {
    walkingNow = true;
    const dx = target.x - catRoot.position.x;
    const dz = target.z - catRoot.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.07) {
      moveVel.multiplyScalar(Math.exp(-12 * dt));
      return true;
    }
    let vx = dx / dist;
    let vz = dz / dist;
    colliders.forEach((c) => {
      const ox = catRoot.position.x - c.x;
      const oz = catRoot.position.z - c.z;
      const d = Math.hypot(ox, oz);
      const safe = c.r + 0.18;
      if (d < safe && d > 0.001) {
        const push = (safe - d) / safe * 1.7;
        vx += ox / d * push;
        vz += oz / d * push;
      }
    });
    const vl = Math.hypot(vx, vz) || 1;
    vx /= vl;
    vz /= vl;
    moveVel.x = damp(moveVel.x, vx * speed, 7, dt);
    moveVel.z = damp(moveVel.z, vz * speed, 7, dt);
    catRoot.position.x = clamp(catRoot.position.x + moveVel.x * dt, -2.62, 2.62);
    catRoot.position.z = clamp(catRoot.position.z + moveVel.z * dt, -1.6, 2.22);
    const sp = Math.hypot(moveVel.x, moveVel.z);
    if (sp > 0.04) {
      heading = dampAngle(heading, Math.atan2(moveVel.x, moveVel.z), 9, dt);
    }
    return false;
  }

  function pickWanderTarget() {
    for (let i = 0; i < 40; i++) {
      const p = new THREE.Vector3(rand(-2.35, 2.5), 0, rand(-1.3, 2.05));
      let ok = true;
      for (let j = 0; j < colliders.length; j++) {
        const c = colliders[j];
        if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + 0.5) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      if (p.distanceTo(catRoot.position) < 0.9) continue;
      return p;
    }
    return new THREE.Vector3(0, 0, 1.4);
  }

  function startTask(task) {
    task.timer = 0;
    currentTask = task;
  }

  function endTask() {
    currentTask = null;
    freeDelay = rand(0.8, 2.2);
    sitTarget = 0;
    pawSwipe = 0;
    eatAmount = 0;
    jumpTuck = 0;
    lookTargetOverride = null;
    moveVel.multiplyScalar(0.2);
    if (catRoot.position.y > 0.001) catRoot.position.y = 0;
    setStatus('Mimi streift durch die Küche');
  }

  function startWander() {
    startTask({ type: 'wander', phase: 'walk', target: pickWanderTarget() });
    setStatus('Mimi erkundet die Küche');
  }

  function startYarn() {
    const away = new THREE.Vector3(0, 0, 0.9).sub(yarn.group.position);
    away.y = 0;
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    away.normalize();
    const target = yarn.group.position.clone().addScaledVector(away, 0.62);
    target.y = 0;
    target.x = clamp(target.x, -2.4, 2.4);
    target.z = clamp(target.z, -1.2, 2.1);
    startTask({ type: 'yarn', phase: 'walk', target: target, lastSwipe: 0 });
    setStatus('Mimi schleicht zum Wollknäuel');
  }

  function startBowl() {
    kibble.forEach((k) => { k.visible = true; });
    startTask({ type: 'bowl', phase: 'walk', target: new THREE.Vector3(-2.04, 0, 0.95), eaten: 0 });
    setStatus('Mimi hat Hunger');
  }

  function startChair() {
    const approach = new THREE.Vector3(2.28, 0, 1.35);
    startTask({ type: 'chair', phase: 'walk', target: approach, approach: approach.clone(), seat: new THREE.Vector3(1.5, 0, 1.35) });
    setStatus('Mimi springt gleich auf den Stuhl');
  }

  function startFridge() {
    startTask({ type: 'fridge', phase: 'walk', target: new THREE.Vector3(-2.52, 0, -1.33) });
    setStatus('Mimi bettelt am Kühlschrank');
  }

  function startRub() {
    startTask({ type: 'rub', phase: 'walk', target: new THREE.Vector3(-0.575, 0, -1.56) });
    setStatus('Mimi schmust mit dem Küchenschrank');
  }

  function startWindow() {
    startTask({ type: 'window', phase: 'walk', target: new THREE.Vector3(-0.575, 0, -1.35) });
    setStatus('Mimi beobachtet die Vögel');
  }

  function chooseFreeTask() {
    const roll = Math.random();
    let type;
    if (roll < 0.26) type = 'wander';
    else if (roll < 0.46) type = 'yarn';
    else if (roll < 0.61) type = 'bowl';
    else if (roll < 0.75) type = 'chair';
    else if (roll < 0.85) type = 'fridge';
    else if (roll < 0.93) type = 'rub';
    else type = 'window';
    if (type === lastFreeType && type !== 'wander') type = 'wander';
    lastFreeType = type;
    if (type === 'wander') startWander();
    else if (type === 'yarn') startYarn();
    else if (type === 'bowl') startBowl();
    else if (type === 'chair') startChair();
    else if (type === 'fridge') startFridge();
    else if (type === 'rub') startRub();
    else startWindow();
  }

  function startSummon() {
    ensureAudio();
    meow();
    if (catRoot.position.y > 0.001) catRoot.position.y = 0;
    startTask({ type: 'summon', phase: 'walk', target: userGroundPoint() });
    sitTarget = 0;
    jumpTuck = 0;
    pawSwipe = 0;
    eatAmount = 0;
    lookTargetOverride = null;
    setStatus('Mimi kommt zu dir …');
    hintEl.classList.add('fade');
    say('Miau!');
  }

  function requestSummon() {
    if (currentTask && currentTask.type === 'chair' && catRoot.position.y > 0.05) {
      if (currentTask.phase !== 'jumpDown') {
        currentTask.phase = 'jumpDown';
        currentTask.timer = 0;
        currentTask.from = catRoot.position.clone();
        currentTask.to = currentTask.approach.clone();
        currentTask.pendingSummon = true;
        sitTarget = 0;
        setStatus('Mimi kommt gleich …');
        return;
      }
    }
    startSummon();
  }

  function kickYarn() {
    const d = new THREE.Vector3().subVectors(yarn.group.position, catRoot.position);
    d.y = 0;
    if (d.lengthSq() < 0.0001) d.set(0, 0, 1);
    d.normalize();
    yarn.vel.addScaledVector(d, 1.25);
    say('Miau!', 0.9);
  }

  function hideKibble(index) {
    const k = kibble[index % kibble.length];
    if (k) k.visible = false;
  }

  function updateTask(dt) {
    const T = currentTask;
    if (!T) return;
    T.timer += dt;

    if (T.type === 'wander') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.55, dt)) {
          T.phase = 'idle';
          T.timer = 0;
          sitTarget = 0.12;
        }
      } else {
        sitTarget = 0.12;
        if (T.timer > 1.4) endTask();
      }
      return;
    }

    if (T.type === 'summon') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 1.1, dt)) {
          T.phase = 'stay';
          T.timer = 0;
          sitTarget = 1;
          faceToward(userLookPoint(), 1, 10);
          say('Miau!');
          setStatus('Mimi bleibt 5 Sekunden bei dir');
        }
      } else {
        sitTarget = 1;
        faceToward(userLookPoint(), dt, 6);
        lookTargetOverride = userLookPoint();
        stayRemaining = Math.max(0, 5 - T.timer);
        if (T.timer >= 5) {
          say('Bis gleich!');
          setStatus('Mimi streift wieder durch die Küche');
          endTask();
        } else {
          setStatus('Mimi bleibt noch ' + Math.ceil(stayRemaining) + ' s bei dir');
        }
      }
      return;
    }

    if (T.type === 'yarn') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.6, dt)) {
          T.phase = 'paw';
          T.timer = 0;
          T.lastSwipe = 0;
          sitTarget = 0.1;
        }
      } else if (T.phase === 'paw') {
        faceToward(yarn.group.position, dt, 10);
        lookTargetOverride = new THREE.Vector3(yarn.group.position.x, 0.09, yarn.group.position.z);
        pawSwipe = 1;
        const s = Math.sin(T.timer * 11);
        if (s > 0.8 && T.lastSwipe <= 0.8) kickYarn();
        T.lastSwipe = s;
        if (T.timer > 2.4) {
          T.phase = 'watch';
          T.timer = 0;
          pawSwipe = 0;
        }
      } else {
        lookTargetOverride = new THREE.Vector3(yarn.group.position.x, 0.09, yarn.group.position.z);
        if (T.timer > 1.2) endTask();
      }
      return;
    }

    if (T.type === 'bowl') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.6, dt)) {
          T.phase = 'eat';
          T.timer = 0;
          T.eaten = 0;
          sitTarget = 0.25;
        }
      } else {
        faceToward(new THREE.Vector3(-2.5, 0, 0.86), dt, 8);
        lookTargetOverride = new THREE.Vector3(-2.5, 0.12, 0.86);
        eatAmount = 1;
        if (T.timer > T.eaten * 0.5 + 0.35 && T.eaten < 10) {
          hideKibble(T.eaten);
          T.eaten++;
        }
        if (T.timer > 4.0) endTask();
      }
      return;
    }

    if (T.type === 'chair') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.6, dt)) {
          T.phase = 'jumpUp';
          T.timer = 0;
          T.from = catRoot.position.clone();
          T.to = T.seat.clone();
          sitTarget = 0;
        }
      } else if (T.phase === 'jumpUp') {
        const s = Math.min(1, T.timer / 0.6);
        const e = smooth(s);
        catRoot.position.x = lerp(T.from.x, T.to.x, e);
        catRoot.position.z = lerp(T.from.z, T.to.z, e);
        catRoot.position.y = lerp(0, 0.485, e) + Math.sin(s * Math.PI) * 0.18;
        jumpTuck = 1;
        heading = dampAngle(heading, Math.atan2(T.to.x - T.from.x, T.to.z - T.from.z), 10, dt);
        if (s >= 1) {
          T.phase = 'sit';
          T.timer = 0;
          catRoot.position.y = 0.485;
          sitTarget = 1;
          jumpTuck = 0;
        }
      } else if (T.phase === 'sit') {
        catRoot.position.y = 0.485;
        sitTarget = 1;
        faceToward(new THREE.Vector3(1.5, 0, 0.05), dt, 3);
        lookTargetOverride = new THREE.Vector3(1.5, 0.9, 0.15);
        if (T.timer > 2.8) {
          T.phase = 'jumpDown';
          T.timer = 0;
          T.from = catRoot.position.clone();
          T.to = T.approach.clone();
          sitTarget = 0;
        }
      } else {
        const s = Math.min(1, T.timer / 0.55);
        const e = smooth(s);
        catRoot.position.x = lerp(T.from.x, T.to.x, e);
        catRoot.position.z = lerp(T.from.z, T.to.z, e);
        catRoot.position.y = lerp(0.485, 0, e) + Math.sin(s * Math.PI) * 0.1;
        jumpTuck = 1;
        if (s >= 1) {
          catRoot.position.y = 0;
          jumpTuck = 0;
          if (T.pendingSummon) {
            T.pendingSummon = false;
            startSummon();
          } else {
            endTask();
          }
        }
      }
      return;
    }

    if (T.type === 'fridge') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.6, dt)) {
          T.phase = 'beg';
          T.timer = 0;
          sitTarget = 0.08;
          say('Miau?');
          meow();
        }
      } else {
        faceToward(new THREE.Vector3(-2.78, 0, -2.1), dt, 8);
        lookTargetOverride = new THREE.Vector3(-2.8, 1.55, -2.0);
        pawSwipe = 0.55 + 0.45 * Math.sin(T.timer * 5);
        if (T.timer > 2.8) {
          pawSwipe = 0;
          endTask();
        }
      }
      return;
    }

    if (T.type === 'rub') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.55, dt)) {
          T.phase = 'rub';
          T.timer = 0;
        }
      } else {
        faceToward(new THREE.Vector3(catRoot.position.x, 0, -1.95), dt, 5);
        sitTarget = 0.12;
        lookTargetOverride = new THREE.Vector3(catRoot.position.x, 0.8, -1.95);
        if (T.timer > 2.8) endTask();
      }
      return;
    }

    if (T.type === 'window') {
      if (T.phase === 'walk') {
        if (walkToward(T.target, 0.55, dt)) {
          T.phase = 'gaze';
          T.timer = 0;
          sitTarget = 1;
        }
      } else {
        faceToward(new THREE.Vector3(-0.575, 0, -2.4), dt, 5);
        lookTargetOverride = new THREE.Vector3(-0.575, 1.95, -2.55);
        sitTarget = 1;
        if (T.timer > 3.4) endTask();
      }
    }
  }

  function updateYarn(dt) {
    const g = yarn.group;
    if (yarn.vel.lengthSq() > 0.00001) {
      const speed = yarn.vel.length();
      const axis = new THREE.Vector3(yarn.vel.z, 0, -yarn.vel.x).normalize();
      g.position.x += yarn.vel.x * dt;
      g.position.z += yarn.vel.z * dt;
      g.rotateOnWorldAxis(axis, speed * dt / yarn.radius);
      yarn.vel.multiplyScalar(Math.exp(-2.4 * dt));
      if (g.position.x < -2.6) { g.position.x = -2.6; yarn.vel.x *= -0.5; }
      if (g.position.x > 2.6) { g.position.x = 2.6; yarn.vel.x *= -0.5; }
      if (g.position.z < -1.5) { g.position.z = -1.5; yarn.vel.z *= -0.5; }
      if (g.position.z > 2.1) { g.position.z = 2.1; yarn.vel.z *= -0.5; }
      colliders.forEach((c) => {
        const dx = g.position.x - c.x;
        const dz = g.position.z - c.z;
        const d = Math.hypot(dx, dz);
        const min = c.r + 0.06;
        if (d < min && d > 0.0001) {
          g.position.x = c.x + dx / d * min;
          g.position.z = c.z + dz / d * min;
          const dot = yarn.vel.x * dx / d + yarn.vel.z * dz / d;
          if (dot < 0) {
            yarn.vel.x -= 2 * dot * dx / d;
            yarn.vel.z -= 2 * dot * dz / d;
            yarn.vel.multiplyScalar(0.6);
          }
        }
      });
      if (yarn.vel.lengthSq() < 0.00002) yarn.vel.set(0, 0, 0);
    }
    const arr = threadGeo.attributes.position.array;
    for (let i = 0; i <= 10; i++) {
      const s = i / 10;
      const x = lerp(yarn.anchor.x, g.position.x, s);
      const z = lerp(yarn.anchor.z, g.position.z, s);
      arr[i * 3] = x;
      arr[i * 3 + 1] = 0.012 + Math.sin(s * Math.PI) * 0.008;
      arr[i * 3 + 2] = z;
    }
    threadGeo.attributes.position.needsUpdate = true;
  }

  function updateCatAnimation(dt, t) {
    sitAmount = damp(sitAmount, sitTarget, 5.5, dt);
    const speed = Math.hypot(moveVel.x, moveVel.z);
    const moving = clamp(speed / 0.5, 0, 1);
    if (!walkingNow) {
      moveVel.multiplyScalar(Math.exp(-8 * dt));
    }
    if (speed > 0.03) walkPhase += dt * (5 + speed * 7);

    catRoot.rotation.y = heading;

    catBody.position.y = 0.26 - 0.055 * sitAmount + Math.sin(walkPhase * 2) * 0.006 * moving + Math.sin(t * 2.1) * 0.0035 * (1 - moving);
    catBody.position.z = -0.02 * sitAmount;
    catBody.rotation.x = -0.38 * sitAmount + Math.sin(walkPhase * 2) * 0.012 * moving;
    catBody.rotation.z = Math.sin(walkPhase) * 0.025 * moving;

    torso.scale.set(0.135 * (1 + 0.008 * Math.sin(t * 2.3)), 0.12 * (1 + 0.006 * Math.sin(t * 2.3)), 0.21);

    legs.forEach((L) => {
      const swing = Math.sin(walkPhase + L.offset);
      let hip = L.baseHip + swing * 0.5 * moving * (1 - sitAmount);
      let knee = L.baseKnee + Math.max(0, -Math.sin(walkPhase + L.offset + 0.9)) * 0.6 * moving * (1 - sitAmount);
      if (L.front) {
        hip += 0.38 * sitAmount;
        knee += 0.05 * sitAmount;
      } else {
        hip += 1.0 * sitAmount;
        knee += -1.55 * sitAmount;
      }
      hip += (L.front ? -0.7 : 0.55) * jumpTuck;
      knee += (L.front ? 1.0 : -0.9) * jumpTuck;
      if (L.front && L.side > 0 && pawSwipe > 0) {
        const sw = Math.max(0, Math.sin(t * 10.5));
        hip = -1.05 - 0.35 * pawSwipe * sw;
        knee = 0.75 + 0.25 * pawSwipe * sw;
      }
      L.hip.rotation.x = damp(L.hip.rotation.x, hip, 16, dt);
      L.knee.rotation.x = damp(L.knee.rotation.x, knee, 16, dt);
    });

    tailRoot.rotation.x = damp(tailRoot.rotation.x, 0.75 + 0.1 * sitAmount, 5, dt);
    tailRoot.rotation.y = damp(tailRoot.rotation.y, Math.sin(t * 1.4) * 0.18 * (1 - sitAmount), 4, dt);
    for (let i = 0; i < tailSegs.length; i++) {
      const seg = tailSegs[i];
      const tx = -0.06 + Math.sin(t * 2.2 - i * 0.55) * 0.05 * (1 - sitAmount) + sitAmount * (i < 3 ? 0.12 : -0.03);
      const ty = Math.sin(t * 1.7 - i * 0.5) * 0.1 * (1 - sitAmount) + sitAmount * 0.28;
      seg.rotation.x = damp(seg.rotation.x, tx, 5, dt);
      seg.rotation.y = damp(seg.rotation.y, ty, 5, dt);
    }

    let targetYaw = 0;
    let targetPitch = 0;
    let targetRoll = 0;

    if (lookTargetOverride) {
      const hp = new THREE.Vector3();
      head.getWorldPosition(hp);
      const dir = lookTargetOverride.clone().sub(hp);
      const distXZ = Math.hypot(dir.x, dir.z);
      let localYaw = normAngle(Math.atan2(dir.x, dir.z) - heading);
      localYaw = clamp(localYaw, -0.95, 0.95);
      targetYaw = localYaw;
      targetPitch = clamp(-Math.atan2(dir.y, Math.max(distXZ, 0.15)) * 0.8, -0.55, 0.6) - catBody.rotation.x;
      targetRoll = clamp(localYaw * 0.25, -0.2, 0.2);
    } else {
      targetYaw = Math.sin(t * 0.55) * 0.28 + Math.sin(t * 0.23 + 1.3) * 0.12;
      targetPitch = Math.sin(t * 0.7 + 0.5) * 0.06 - 0.02 - catBody.rotation.x;
      targetRoll = Math.sin(t * 0.4) * 0.05;
    }

    if (eatAmount > 0.2) {
      targetPitch = 0.62 - catBody.rotation.x;
      targetYaw = 0;
      targetRoll = 0.08;
    }

    head.rotation.y = damp(head.rotation.y, targetYaw, 6, dt);
    head.rotation.x = damp(head.rotation.x, targetPitch, 6, dt);
    head.rotation.z = damp(head.rotation.z, targetRoll, 6, dt);

    blinkNext -= dt;
    if (blinkNext <= 0) {
      blinkTimer = 0.16;
      blinkNext = rand(2.5, 6.5);
    }
    let eyeScale = 1;
    if (blinkTimer > 0) {
      blinkTimer -= dt;
      const p = 1 - Math.max(0, blinkTimer) / 0.16;
      eyeScale = 1 - 0.92 * Math.sin(p * Math.PI);
    }
    eyeGroups.forEach((g) => { g.scale.y = eyeScale; });

    earNext -= dt;
    if (earNext <= 0) {
      earTwitch = 0.25;
      earNext = rand(3, 8);
    }
    let earOff = 0;
    if (earTwitch > 0) {
      earTwitch -= dt;
      earOff = Math.sin((0.25 - Math.max(0, earTwitch)) / 0.25 * Math.PI) * 0.16;
    }
    ears.forEach((ear) => {
      ear.group.rotation.z = ear.baseZ + earOff * (ear.sign > 0 ? 1 : 0.7);
    });

    tongue.visible = eatAmount > 0.3;
    if (tongue.visible) {
      tongue.position.z = 0.125 + Math.sin(t * 11) * 0.012;
      tongue.scale.y = 0.006 + Math.abs(Math.sin(t * 11)) * 0.004;
    }

    catShadow.position.set(catRoot.position.x, 0.004 + catRoot.position.y, catRoot.position.z);
    catShadow.rotation.y = heading;
    catShadowPlane.material.opacity = 0.34 * clamp(1 - catRoot.position.y * 1.2, 0.18, 1);
  }

  function updateWorld(dt, t) {
    steam.forEach((s) => {
      const p = (t * 0.18 + s.userData.phase) % 1;
      s.position.y = 1.16 + p * 0.42;
      s.position.x = 0.585 + Math.sin(t * 0.8 + s.userData.phase * 6) * 0.035;
      s.material.opacity = Math.sin(p * Math.PI) * 0.22;
      const sc = 0.11 + p * 0.22;
      s.scale.set(sc, sc, 1);
    });

    const now = new Date();
    const hourAngle = (now.getHours() % 12) / 12 * TAU + now.getMinutes() / 60 * TAU / 12;
    const minuteAngle = now.getMinutes() / 60 * TAU;
    hourPivot.rotation.z = -hourAngle;
    minutePivot.rotation.z = -minuteAngle;

    plantLeaves.forEach((l) => {
      l.holder.rotation.z = l.baseZ + Math.sin(t * 1.1 + l.phase) * 0.015;
    });

    dust.rotation.y = t * 0.012;
    dust.position.y = Math.sin(t * 0.15) * 0.02;
  }

  const camTarget = new THREE.Vector3(0.05, 0.9, 0.0);
  let camAz = 0.12;
  let camAzT = 0.12;
  let camPolar = 1.26;
  let camPolarT = 1.26;
  let camRadius = 5.6;
  let camRadiusT = 5.6;

  function updateCamera(dt) {
    camAz = damp(camAz, camAzT, 6, dt);
    camPolar = damp(camPolar, camPolarT, 6, dt);
    camRadius = damp(camRadius, camRadiusT, 6, dt);
    const sp = Math.sin(camPolar);
    camera.position.set(
      camTarget.x + camRadius * sp * Math.sin(camAz),
      camTarget.y + camRadius * Math.cos(camPolar),
      camTarget.z + camRadius * sp * Math.cos(camAz)
    );
    camera.lookAt(camTarget);
  }

  const bubbleWorld = new THREE.Vector3();

  function updateBubble(dt) {
    if (bubbleTimer > 0) {
      bubbleTimer -= dt;
      if (bubbleTimer <= 0) bubbleEl.classList.remove('show');
    }
    head.getWorldPosition(bubbleWorld);
    bubbleWorld.y += 0.16;
    bubbleWorld.project(camera);
    if (bubbleWorld.z > 1 || bubbleWorld.z < -1) {
      bubbleEl.style.opacity = 0;
      return;
    }
    bubbleEl.style.opacity = 1;
    bubbleEl.style.left = ((bubbleWorld.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    bubbleEl.style.top = ((-bubbleWorld.y * 0.5 + 0.5) * window.innerHeight) + 'px';
  }

  let pointer = null;
  let dragAmount = 0;

  canvas.addEventListener('pointerdown', (e) => {
    ensureAudio();
    pointer = { x: e.clientX, y: e.clientY, id: e.pointerId, time: performance.now() };
    dragAmount = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pointer && pointer.id === e.pointerId) {
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      dragAmount += Math.hypot(dx, dy);
      camAzT = clamp(camAzT - dx * 0.0045, -0.62, 0.62);
      camPolarT = clamp(camPolarT - dy * 0.0035, 1.03, 1.43);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (pointer && pointer.id === e.pointerId) {
      const quick = dragAmount < 8 && performance.now() - pointer.time < 600;
      canvas.classList.remove('dragging');
      pointer = null;
      if (quick) requestSummon();
    }
  });

  canvas.addEventListener('pointercancel', () => {
    pointer = null;
    canvas.classList.remove('dragging');
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camRadiusT = clamp(camRadiusT + e.deltaY * 0.0022, 4.1, 7.2);
  }, { passive: false });

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let firstFrame = true;

  function simulate(dt) {
    simTime += dt;
    walkingNow = false;
    if (currentTask) {
      updateTask(dt);
    } else {
      freeDelay -= dt;
      if (freeDelay <= 0) chooseFreeTask();
    }
    updateCatAnimation(dt, simTime);
    updateYarn(dt);
    updateWorld(dt, simTime);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!paused) simulate(dt);
    if (!cameraLocked) updateCamera(dt);
    updateBubble(dt);

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      requestAnimationFrame(() => loadingEl.classList.add('hidden'));
    }
  }

  resize();
  updateCamera(1);
  setStatus('Mimi erkundet die Küche');
  animate();

  window.__kitchen = {
    get state() {
      return {
        mode: currentTask ? currentTask.type : 'free',
        phase: currentTask ? currentTask.phase : null,
        sit: Number(sitAmount.toFixed(3)),
        stay: Number(stayRemaining.toFixed(2)),
        cat: [Number(catRoot.position.x.toFixed(2)), Number(catRoot.position.y.toFixed(2)), Number(catRoot.position.z.toFixed(2))],
        heading: Number(heading.toFixed(2)),
        yarn: [Number(yarn.group.position.x.toFixed(2)), Number(yarn.group.position.z.toFixed(2))],
        triangles: renderer.info.render.triangles
      };
    },
    summon: requestSummon,
    force: function (name) {
      if (name === 'wander') startWander();
      else if (name === 'yarn') startYarn();
      else if (name === 'bowl') startBowl();
      else if (name === 'chair') startChair();
      else if (name === 'fridge') startFridge();
      else if (name === 'rub') startRub();
      else if (name === 'window') startWindow();
      else if (name === 'free') endTask();
    },
    setCamera: function (az, polar, radius) {
      camAzT = clamp(az, -0.62, 0.62);
      camPolarT = clamp(polar, 1.03, 1.43);
      camRadiusT = clamp(radius, 4.1, 7.2);
    },
    snapCamera: function () {
      camAz = camAzT;
      camPolar = camPolarT;
      camRadius = camRadiusT;
      updateCamera(1);
    },
    step: function (seconds) {
      let acc = Math.max(0, seconds);
      while (acc > 0.00001) {
        const dt = Math.min(1 / 60, acc);
        simulate(dt);
        acc -= dt;
      }
    },
    pause: function (value) {
      paused = !!value;
    },
    lockCamera: function (px, py, pz, tx, ty, tz) {
      cameraLocked = true;
      camera.position.set(px, py, pz);
      camera.lookAt(tx, ty, tz);
    },
    unlockCamera: function () {
      cameraLocked = false;
    },
    camera: camera,
    scene: scene,
    cat: catRoot
  };
})();
