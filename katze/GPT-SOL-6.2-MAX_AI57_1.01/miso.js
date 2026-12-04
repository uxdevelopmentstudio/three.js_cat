'use strict';

const floorLimits = { minX: -3.41, maxX: 3.36, minZ: -1.824, maxZ: 3.42 };
const STOP_TIME = 5000;
const CAT_SCALE = 1.32;
const point = (x, z) => new THREE.Vector2(x, z);

// Route around furniture using the sight lines between inflated obstacle corners.
function segmentHits(a, b, rect) {
  let entry = 0;
  let exit = 1;
  for (const [start, finish, min, max] of [
    [a.x, b.x, rect.minX, rect.maxX],
    [a.y, b.y, rect.minZ, rect.maxZ]
  ]) {
    const delta = finish - start;
    if (Math.abs(delta) < 1e-7) {
      if (start < min || start > max) return false;
      continue;
    }
    const t1 = (min - start) / delta;
    const t2 = (max - start) / delta;
    entry = Math.max(entry, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
    if (entry > exit) return false;
  }
  return true;
}

function routeBetween(start, destination, obstacles) {
  const clear = (a, b) => obstacles.every(rect => !segmentHits(a, b, rect));
  if (clear(start, destination)) return [destination];

  const epsilon = .026;
  const nodes = [start, destination];
  for (const {minX, maxX, minZ, maxZ} of obstacles) {
    for (const x of [minX - epsilon, maxX + epsilon]) {
      for (const z of [minZ - epsilon, maxZ + epsilon]) {
        if (x >= floorLimits.minX && x <= floorLimits.maxX &&
            z >= floorLimits.minZ && z <= floorLimits.maxZ) nodes.push(point(x, z));
      }
    }
  }

  const cost = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const seen = new Set();
  cost[0] = 0;
  for (;;) {
    let next = -1;
    let best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!seen.has(i) && cost[i] < best) {
        best = cost[i];
        next = i;
      }
    }
    if (next === -1) return null;
    if (next === 1) break;
    seen.add(next);
    for (let i = 1; i < nodes.length; i++) {
      if (seen.has(i)) continue;
      const updated = cost[next] + nodes[next].distanceTo(nodes[i]);
      if (updated < cost[i] && clear(nodes[next], nodes[i])) {
        cost[i] = updated;
        previous[i] = next;
      }
    }
  }

  const result = [];
  for (let node = 1; node !== 0; node = previous[node]) result.push(nodes[node]);
  return result.reverse();
}

async function loadMiso(scene, kitchen, materials, onChange) {
  const bytes = Uint8Array.from(atob(window.KitchenAssets.cat), char => char.charCodeAt(0));
  const { scene: catMesh, animations } = await new window.Kitchen3D.GLTFLoader().parseAsync(bytes.buffer, '');
  const actor = group(scene, -.27, 0, 1.37);
  actor.rotation.y = .23;
  actor.add(catMesh);
  catMesh.scale.setScalar(CAT_SCALE);
  let eyelids;
  let previousOpening = -1;
  catMesh.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false;
    if (object.material.name === 'Eye_Gold') {
      object.material.color.multiply(new THREE.Color(0xebd8b0));
      object.material.roughness = .30;
      object.material.clearcoat = .64;
      object.material.clearcoatRoughness = .21;
      const positions = object.geometry.attributes.position;
      const lidHeights = new Float32Array(positions.count);
      const offsets = new Float32Array(positions.count);
      for (let i = 0; i < positions.count; i++) {
        lidHeights[i] = .2627 + .115 * (Math.abs(positions.getX(i)) - .0199);
        offsets[i] = positions.getY(i) - .2627;
      }
      eyelids = { positions, lidHeights, offsets };
    }
    if (object.material.name === 'Whisker') {
      object.material.color.multiply(new THREE.Color(0xdacdbc));
    }
  });
  const mixer = new THREE.AnimationMixer(catMesh);
  const clips = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  let action = clips.get('Idle');
  action.play();

  const bodyShade = shadow(scene, materials.shade, 0, 0, .40, .62, .66);
  bodyShade.position.y = .019;
  const paws = ['Front_Paw_L', 'Front_Paw_R', 'Hind_Paw_L', 'Hind_Paw_R'].map(name =>
    [catMesh.getObjectByName(name), shadow(scene, materials.shade, 0, 0, .12, .112, .62)]);
  const poseOffsets = ['Chest', 'Neck1', 'Neck2', 'Head', 'Jaw', 'Front_Upper_R', 'Front_Lower_R', 'Front_Pastern_R'];
  const poses = Object.fromEntries(poseOffsets.map(name => {
    const bone = catMesh.getObjectByName(name);
    return [name, { bone, rotation: bone.quaternion.clone() }];
  }));
  const rightAxis = new THREE.Vector3(1, 0, 0);
  const bend = new THREE.Quaternion();
  const pawWorld = new THREE.Vector3();
  let wasPosed = false;

  const walks = [
    'yarn', point(-.98, .46), 'water', point(-2.11, .84), point(1.89, 1.24),
    'yarn', point(1.264, -1.40), 'water', point(-1.41, 2.26), point(.92, 1.52)
  ];
  let next = 0;
  let stop = null;
  let path = [];
  let speed = 0;
  let waitUntil = 0;
  let state = 'roam';
  let stayUntil = 0;
  let taskStarted = 0;
  let ballMoved = false;

  function setState(mode) {
    if (state === mode) return;
    state = mode;
    onChange(mode);
  }

  function useAnimation(name, rate = 1) {
    const following = clips.get(name);
    following.setEffectiveTimeScale(rate);
    if (following === action) return;
    following.reset().setEffectiveTimeScale(rate).setEffectiveWeight(1).play();
    action.crossFadeTo(following, .22, false);
    action = following;
  }

  function turnToward(x, z, dt) {
    const yaw = Math.atan2(x - actor.position.x, z - actor.position.z);
    const difference = Math.atan2(Math.sin(yaw - actor.rotation.y), Math.cos(yaw - actor.rotation.y));
    actor.rotation.y += THREE.MathUtils.clamp(difference, -5.9 * dt, 5.9 * dt);
    return Math.abs(difference);
  }

  function obstacleAround(position, margin) {
    return {
      minX: position.x - margin, maxX: position.x + margin,
      minZ: position.z - margin, maxZ: position.z + margin
    };
  }

  function navigate(destination) {
    const obstacles = [...kitchen.obstacles, obstacleAround(kitchen.bowl.position, .188),
      obstacleAround(kitchen.yarn.position, .112)];
    const planned = routeBetween(point(actor.position.x, actor.position.z), destination, obstacles);
    if (!planned) return false;
    path = planned;
    return true;
  }

  function walkPath(dt, urgent) {
    const waypoint = path[0];
    if (!waypoint) return true;
    const dx = waypoint.x - actor.position.x;
    const dz = waypoint.y - actor.position.z;
    const distance = Math.hypot(dx, dz);
    const turn = turnToward(waypoint.x, waypoint.y, dt);
    const normalSpeed = urgent ? .91 : .52;
    const alignment = Math.max(0, Math.cos(turn));
    const desired = normalSpeed * alignment * Math.min(1, distance * 12 + .20);
    speed = THREE.MathUtils.damp(speed, desired, 10.5, dt);
    const step = Math.min(distance, speed * alignment * dt);
    if (distance <= Math.max(.012, step)) {
      actor.position.x = waypoint.x;
      actor.position.z = waypoint.y;
      path.shift();
      if (!path.length) speed = 0;
    } else {
      actor.position.x += dx / distance * step;
      actor.position.z += dz / distance * step;
    }
    if (speed * alignment > .06) {
      useAnimation(urgent ? 'Trot' : 'Walk', THREE.MathUtils.clamp(speed * alignment / normalSpeed, .64, 1.18));
    } else {
      useAnimation('Idle');
    }
    return path.length === 0;
  }

  function newStop() {
    const visit = walks[next];
    if (visit === 'yarn') {
      const ball = kitchen.yarn.position;
      return { kind: 'yarn', spot: point(ball.x - .187, ball.z + .094), focus: ball };
    }
    if (visit === 'water') {
      const water = kitchen.bowl.position;
      return { kind: 'water', spot: point(water.x + .271, water.z + .025), focus: water };
    }
    return { kind: 'walk', spot: visit };
  }

  function finishStop(stamp, pause) {
    next = (next + 1) % walks.length;
    waitUntil = stamp + pause;
    stop = null;
    setState('roam');
  }

  function applyPose(age, mode) {
    const ease = THREE.MathUtils.smoothstep;
    function tilt(name, angle) {
      const bone = poses[name].bone;
      bone.quaternion.multiply(bend.setFromAxisAngle(rightAxis, angle));
    }
    if (mode === 'water') {
      const down = ease(age, .06, .74) * (1 - ease(age, 2.9, 3.63));
      const lap = Math.max(0, Math.sin((age - .75) * 13)) * down;
      tilt('Chest', .05 * down);
      tilt('Neck1', (1.21 + .044 * lap) * down);
      tilt('Neck2', .25 * down);
      tilt('Head', .18 * down);
      tilt('Jaw', .14 * lap);
      kitchen.bowl.ripple(age, ease(age, .78, 1) * (1 - ease(age, 2.82, 3.35)));
      return;
    }
    const curious = ease(age, .08, .58) * (1 - ease(age, 1.58, 2.18));
    const reach = ease(age, .53, 1.03) * (1 - ease(age, 1.12, 1.53));
    tilt('Neck1', .34 * curious);
    tilt('Head', .27 * curious);
    tilt('Front_Upper_R', -.61 * reach);
    tilt('Front_Lower_R', .22 * reach);
    tilt('Front_Pastern_R', -.17 * reach);
    if (!ballMoved && age >= 1.06) {
      kitchen.yarn.tap(actor.rotation.y);
      ballMoved = true;
    }
  }

  function contactShadows() {
    bodyShade.position.x = actor.position.x;
    bodyShade.position.z = actor.position.z;
    bodyShade.rotation.z = actor.rotation.y;
    for (const [bone, decal] of paws) {
      bone.getWorldPosition(pawWorld);
      decal.position.x = pawWorld.x;
      decal.position.z = pawWorld.z;
      decal.material.opacity = .72 * (1 - THREE.MathUtils.smoothstep(pawWorld.y, .012, .12));
    }
  }

  function updateEyes(stamp) {
    if (!eyelids) return;
    const blink = (stamp + 2940) % 5270;
    const opening = .83 - .77 * THREE.MathUtils.smoothstep(blink, 20, 115) *
      (1 - THREE.MathUtils.smoothstep(blink, 144, 260));
    if (opening === previousOpening) return;
    previousOpening = opening;
    const {positions, lidHeights, offsets} = eyelids;
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, lidHeights[i] + offsets[i] * opening);
    }
    positions.needsUpdate = true;
  }

  return {
    position: actor.position,
    get state() { return state; },
    remaining(stamp) { return Math.max(0, stayUntil - stamp); },
    call(spot) {
      if (state === 'approach' || state === 'stay') return;
      if (!navigate(spot)) return;
      stop = null;
      kitchen.bowl.ripple(0, 0);
      setState('approach');
    },
    update(stamp, dt, viewer) {
      if (waitUntil === 0) waitUntil = stamp + 2250;
      if (state === 'approach' && walkPath(dt, true)) {
        stayUntil = performance.now() + STOP_TIME;
        useAnimation('Sit');
        setState('stay');
        setTimeout(() => {
          waitUntil = performance.now();
          setState('roam');
        }, STOP_TIME);
      } else if (state === 'stay') {
        turnToward(viewer.x, viewer.z, dt);
      } else if (state === 'roam' && stamp >= waitUntil) {
        if (!stop) {
          stop = newStop();
          if (!navigate(stop.spot)) finishStop(stamp, 300);
        }
        if (stop && walkPath(dt, false)) {
          useAnimation('Idle');
          if (!stop.focus) {
            finishStop(stamp, 650);
          } else if (turnToward(stop.focus.x, stop.focus.z, dt) < .09) {
            taskStarted = stamp;
            ballMoved = false;
            setState(stop.kind);
          }
        }
      } else if (state === 'water' && stamp - taskStarted >= 3700) {
        kitchen.bowl.ripple(0, 0);
        finishStop(stamp, 550);
      } else if (state === 'yarn' && stamp - taskStarted >= 2450) {
        finishStop(stamp, 480);
      }

      if (wasPosed) {
        for (const {bone, rotation} of Object.values(poses)) bone.quaternion.copy(rotation);
      }
      mixer.update(dt);
      wasPosed = state === 'water' || state === 'yarn';
      if (wasPosed) {
        for (const {bone, rotation} of Object.values(poses)) rotation.copy(bone.quaternion);
        applyPose((stamp - taskStarted) / 1000, state);
      }
      kitchen.yarn.update(dt);
      updateEyes(stamp);
      contactShadows();
    }
  };
}
