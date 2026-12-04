"use strict";

// Minimal orbit controller for file:// usage:
// drag = rotate, wheel = zoom, middle drag / ctrl-drag = pan.
function Orbit(camera, el) {
  const clampNum = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const t = new THREE.Vector3(0, 0.3, 0);
  const st = {
    rotating: false,
    panning: false,
    x: 0,
    y: 0,
    sph: new THREE.Spherical()
  };

  const v = camera.position.clone().sub(t);
  st.sph.radius = v.length();
  st.sph.theta = Math.atan2(v.x, v.z);
  st.sph.phi = Math.acos(clampNum(v.y / st.sph.radius, -1, 1));
  st.sph.radius = clampNum(st.sph.radius, 2, 30);

  function update() {
    const p = new THREE.Vector3(
      st.sph.radius * Math.sin(st.sph.theta) * Math.sin(st.sph.phi),
      st.sph.radius * Math.cos(st.sph.phi),
      st.sph.radius * Math.cos(st.sph.theta) * Math.sin(st.sph.phi)
    ).add(t);
    camera.position.copy(p);
    camera.lookAt(t);
  }

  el.addEventListener("pointerdown", e => {
    if (e.button === 0) {
      st.rotating = true;
      st.x = e.clientX;
      st.y = e.clientY;
    } else if (e.button === 2 || e.ctrlKey || e.metaKey) {
      st.panning = true;
      st.x = e.clientX;
      st.y = e.clientY;
    }
  });
  window.addEventListener("pointermove", e => {
    if (st.rotating) {
      st.sph.theta -= (e.clientX - st.x) * 0.008;
      st.sph.phi = clampNum(st.sph.phi - (e.clientY - st.y) * 0.008, 0.15, Math.PI - 0.15);
      st.x = e.clientX;
      st.y = e.clientY;
      update();
    } else if (st.panning) {
      const dir = t.clone().sub(camera.position);
      dir.normalize();
      const right = new THREE.Vector3(0, 1, 0).cross(dir);
      const up = dir.clone().cross(right);
      t.add(
        right.multiplyScalar(-(e.clientX - st.x) * 0.05),
        up.multiplyScalar(-(e.clientY - st.y) * 0.05)
      );
      st.x = e.clientX;
      st.y = e.clientY;
      update();
    }
  });
  window.addEventListener("pointerup", () => {
    st.rotating = false;
    st.panning = false;
  });
  el.addEventListener("wheel", e => {
    st.sph.radius = clampNum(st.sph.radius * Math.exp(-e.deltaY * 0.0012), 1.5, 30);
    update();
  });
  update();
  return { update };
}
