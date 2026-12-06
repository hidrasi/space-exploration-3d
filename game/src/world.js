// Builds one star system scene: sun with glow, planets with procedural skins
// and fresnel atmospheres, ringed gas giants, an instanced asteroid belt, a
// rotating station, a warp gate and scannable sites. Returns live objects
// with the metadata game.js needs for scan/mine/dock/warp interactions.

import * as THREE from 'three';
import { planetTexture, glowTexture, nebulaTexture, hullTexture } from './textures.js';
import { mulberry32 } from './random.js';

const ATMO_VERT = `
  varying vec3 vNormal; varying vec3 vWorld;
  void main() {
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const ATMO_FRAG = `
  uniform vec3 uColor; uniform vec3 uCam;
  varying vec3 vNormal; varying vec3 vWorld;
  void main() {
    vec3 viewDir = normalize(uCam - vWorld);
    float rim = pow(1.0 - abs(dot(viewDir, normalize(vNormal))), 2.6);
    gl_FragColor = vec4(uColor, rim * 0.95);
  }`;

export function atmosphere(radius, color) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
    uniforms: { uColor: { value: new THREE.Color(color) }, uCam: { value: new THREE.Vector3() } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 40, 28), mat);
}

function starfield(seed, count = 5200, radius = 9000) {
  const rng = mulberry32(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).normalize()
      .multiplyScalar(radius * (0.82 + rng() * 0.18));
    pos.set([v.x, v.y, v.z], i * 3);
    c.setHSL(rng() < 0.7 ? 0.6 : 0.09, rng() * 0.55, 0.62 + rng() * 0.38);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    size: 13, sizeAttenuation: true, vertexColors: true, depthWrite: false,
    map: glowTexture(), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
  }));
}

function orbitLine(radius, color = 0x3a6a9a) {
  const pts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.34 }));
}

function buildStation(name) {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTexture('#9db4c8', '#ffb84d'), roughness: 0.4, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x33424f, roughness: 0.5, metalness: 0.8 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 34, 16), hullMat);
  g.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(24, 3.4, 12, 44), hullMat);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 21), darkMat);
    const a = (i / 4) * Math.PI * 2;
    spoke.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13);
    spoke.rotation.y = -a + Math.PI / 2;
    g.add(spoke);
    const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 9), darkMat);
    dock.position.set(Math.cos(a) * 24, 0, Math.sin(a) * 24);
    dock.rotation.y = -a;
    g.add(dock);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8.5, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a7ab8, roughness: 0.12, metalness: 0.3, emissive: 0x0a2e4a, transparent: true, opacity: 0.9 }));
  dome.position.y = 17;
  g.add(dome);
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,200,90,1)', 'rgba(255,150,40,0)'), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  beacon.scale.setScalar(26);
  beacon.position.y = 27;
  g.add(beacon);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1a3a6e, roughness: 0.25, metalness: 0.7, emissive: 0x061a38 });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(30, 0.4, 10), panelMat);
    panel.position.set(side * 30, -14, 0);
    g.add(panel);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData = { kind: 'station', name };
  return g;
}

function buildGate() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x6a7f92, roughness: 0.35, metalness: 0.85 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(30, 2.6, 12, 56), metal);
  g.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(25.5, 0.9, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0x66e0ff }));
  g.add(inner);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(25, 44),
    new THREE.MeshBasicMaterial({ color: 0x2a9ad8, transparent: true, opacity: 0.34, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(disc);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(3, 9, 3), metal);
    pylon.position.set(Math.cos(a) * 30, Math.sin(a) * 30, 0);
    pylon.rotation.z = a;
    g.add(pylon);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(120,230,255,1)', 'rgba(40,140,255,0)'), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    lamp.scale.setScalar(11);
    lamp.position.set(Math.cos(a) * 30, Math.sin(a) * 30, 0);
    g.add(lamp);
  }
  g.userData = { kind: 'gate', disc, inner };
  return g;
}

function buildSite(site) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.85, metalness: 0.15 });
  const metal = new THREE.MeshStandardMaterial({ map: hullTexture('#7a6a5e', '#ff5c3c'), roughness: 0.6, metalness: 0.6 });
  if (site.kind === 'reruntuhan') {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 15 + (i % 3) * 5, 3.2), stone);
      pillar.position.set(Math.cos(a) * 17, 0, Math.sin(a) * 17);
      pillar.rotation.z = Math.cos(a) * 0.24;
      pillar.rotation.x = Math.sin(a) * 0.24;
      g.add(pillar);
    }
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(4.5, 1),
      new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0x8a5a10, roughness: 0.25, metalness: 0.8 }));
    g.add(orb);
    g.userData.spin = orb;
  } else if (site.kind === 'bangkai') {
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 34, 12), metal);
    hull.rotation.z = Math.PI / 2.4;
    g.add(hull);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(9, 7, 11), metal);
    bridge.position.set(-13, 6, 2);
    bridge.rotation.z = 0.5;
    g.add(bridge);
    for (let i = 0; i < 5; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 3.4), metal);
      crate.position.set(8 + i * 5, -4 + (i % 3) * 4, (i % 2) * 7 - 3);
      crate.rotation.set(i, i * 2, i * 0.7);
      g.add(crate);
    }
  } else { // relik
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(19, 1.7, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xc8a85e, emissive: 0x4a3208, roughness: 0.3, metalness: 0.9 }));
    const ring2 = ring1.clone(); ring2.rotation.x = Math.PI / 2.6; ring2.scale.setScalar(0.78);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(6.5, 0),
      new THREE.MeshStandardMaterial({ color: 0x9ae8ff, emissive: 0x1a6a8a, roughness: 0.15, metalness: 0.4 }));
    g.add(ring1, ring2, core);
    g.userData.spin = core; g.userData.rings = [ring1, ring2];
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,220,140,1)', 'rgba(255,170,60,0)'), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 }));
  glow.scale.setScalar(46);
  g.add(glow);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildSystem(system) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02040a);
  scene.fog = new THREE.FogExp2(0x04060f, 0.000028);

  const sunLight = new THREE.PointLight(system.starColor, 2.6, 0, 0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 40;
  sunLight.shadow.camera.far = 3200;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x33455e, 1.15));
  const hemi = new THREE.HemisphereLight(0x8ab8e8, 0x1a1428, 0.55);
  scene.add(hemi);

  // Sun: emissive core + layered glow sprites.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(system.sunRadius, 40, 28),
    new THREE.MeshBasicMaterial({ color: system.starColor }));
  scene.add(sun);
  for (const [scale, opacity] of [[3.1, 0.8], [5.6, 0.34], [9.5, 0.13]]) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(255,240,210,1)', 'rgba(255,170,80,0)'), transparent: true,
      opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    spr.scale.setScalar(system.sunRadius * scale);
    scene.add(spr);
  }

  scene.add(starfield(system.seed));
  const rng = mulberry32(system.seed * 31);
  system.nebula.forEach((color, i) => {
    for (let j = 0; j < 3; j++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nebulaTexture(color, system.seed + i * 17 + j), transparent: true,
        opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }));
      const a = rng() * Math.PI * 2;
      spr.position.set(Math.cos(a) * 6800, (rng() - 0.5) * 2600, Math.sin(a) * 6800);
      spr.scale.setScalar(5200 + rng() * 3200);
      scene.add(spr);
    }
  });

  const bodies = [];
  for (const p of system.planets) {
    scene.add(orbitLine(p.orbit));
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.radius, 44, 30),
      new THREE.MeshStandardMaterial({ map: planetTexture(p.kind, system.seed + p.orbit), roughness: 0.92, metalness: 0.04 }));
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    const atmo = atmosphere(p.radius, p.atmo);
    group.add(atmo);
    if (p.rings) {
      const ringGeo = new THREE.RingGeometry(p.radius * 1.45, p.radius * 2.35, 72, 1);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        uv.setXY(i, (v.length() - p.radius * 1.45) / (p.radius * 0.9), 0.5);
      }
      const ringTex = (() => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 8;
        const ctx = c.getContext('2d');
        const r2 = mulberry32(system.seed);
        for (let x = 0; x < 256; x++) {
          const a = Math.sin(x * 0.32) * 0.3 + Math.sin(x * 0.07) * 0.35 + r2() * 0.35;
          ctx.fillStyle = `rgba(226,204,168,${Math.max(0.04, Math.min(0.9, a))})`;
          ctx.fillRect(x, 0, 1, 8);
        }
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        map: ringTex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = Math.PI / 2.25;
      group.add(ring);
    }
    scene.add(group);
    bodies.push({ ...p, group, mesh, atmo, type: 'planet', angle: p.angle });
  }

  // Asteroid belt: instanced rocks, a few flagged rich for mining.
  const belt = system.belt;
  const rockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7f74, roughness: 0.95, metalness: 0.25, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, belt.count);
  const dummy = new THREE.Object3D();
  const asteroids = [];
  const brng = mulberry32(system.seed * 7);
  for (let i = 0; i < belt.count; i++) {
    const a = brng() * Math.PI * 2;
    const r = belt.radius + (brng() - 0.5) * belt.spread * 2;
    const y = (brng() - 0.5) * 90;
    const s = 2.2 + brng() * 6.5;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(brng() * 3, brng() * 3, brng() * 3);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    if (i % 9 === 0) asteroids.push({ pos: dummy.position.clone(), size: s, rich: brng() < 0.4, amount: 4 + Math.floor(brng() * 6) });
  }
  rocks.instanceMatrix.needsUpdate = true;
  scene.add(rocks);
  scene.add(orbitLine(belt.radius, 0x5a4a3a));

  const station = buildStation(system.station.name);
  scene.add(station);
  scene.add(orbitLine(system.station.orbit, 0x2a8a6a));

  const gate = buildGate();
  gate.position.set(Math.cos(system.gate.angle) * system.gate.orbit, 0, Math.sin(system.gate.angle) * system.gate.orbit);
  gate.lookAt(0, 0, 0);
  scene.add(gate);
  scene.add(orbitLine(system.gate.orbit, 0x2a6a9a));

  const sites = system.sites.map((s) => {
    const obj = buildSite(s);
    obj.position.set(Math.cos(s.angle) * s.orbit, 24, Math.sin(s.angle) * s.orbit);
    scene.add(obj);
    scene.add(orbitLine(s.orbit, 0x8a6a2a));
    return { ...s, group: obj, type: 'site' };
  });

  return { scene, bodies, asteroids, rocks, station, gate, sites, system };
}

// Advance orbits/rotations; dt in seconds, timeScale lets tests fast-forward.
export function updateSystem(world, dt, camPos) {
  for (const b of world.bodies) {
    b.angle += b.speed * dt * 0.14;
    b.group.position.set(Math.cos(b.angle) * b.orbit, 0, Math.sin(b.angle) * b.orbit);
    b.mesh.rotation.y += dt * 0.02;
    b.atmo.material.uniforms.uCam.value.copy(camPos);
  }
  const st = world.system.station;
  st.angle += dt * 0.0016;
  world.station.position.set(Math.cos(st.angle) * st.orbit, 30, Math.sin(st.angle) * st.orbit);
  world.station.rotation.y += dt * 0.12;
  world.gate.userData.disc.material.opacity = 0.26 + Math.sin(performance.now() * 0.002) * 0.1;
  world.gate.userData.inner.rotation.z += dt * 0.4;
  world.rocks.rotation.y += dt * 0.0018;
  for (const s of world.sites) {
    s.group.rotation.y += dt * 0.05;
    if (s.group.userData.spin) s.group.userData.spin.rotation.y += dt * 0.6;
    if (s.group.userData.rings) {
      s.group.userData.rings[0].rotation.x += dt * 0.3;
      s.group.userData.rings[1].rotation.y += dt * 0.42;
    }
  }
}
