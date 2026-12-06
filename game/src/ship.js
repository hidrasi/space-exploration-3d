// Ship meshes built from primitives: the player's explorer with a readable
// silhouette (long hull, swept wings, glowing engines) and a meaner pirate
// variant. Flight model lives in game.js; this file only builds geometry.

import * as THREE from 'three';
import { glowTexture, hullTexture } from './textures.js';

const glowTex = () => glowTexture('rgba(140,220,255,1)', 'rgba(40,120,255,0)');

export function buildExplorerShip() {
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTexture('#aebfd0', '#ff9a3c'), roughness: 0.42, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3a48, roughness: 0.5, metalness: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xff8c2e, roughness: 0.35, metalness: 0.4, emissive: 0x552200 });

  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 7.2, 14), hullMat);
  hull.rotation.x = Math.PI / 2;
  ship.add(hull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.0, 14), accentMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 5.0;
  ship.add(nose);

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 18, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a4a6e, roughness: 0.08, metalness: 0.2, emissive: 0x0a2e4a }));
  canopy.scale.set(0.9, 0.62, 1.7);
  canopy.position.set(0, 0.72, 2.2);
  ship.add(canopy);

  const wingGeo = new THREE.BoxGeometry(4.6, 0.14, 1.9);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, hullMat);
    wing.position.set(side * 2.9, -0.15, -1.7);
    wing.rotation.z = side * -0.1;
    wing.rotation.y = side * 0.32;
    ship.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 1.5), accentMat);
    tip.position.set(side * 5.05, 0.25, -2.4);
    ship.add(tip);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 3.4, 10), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 1.85, -0.35, -2.2);
    ship.add(pod);
  }

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 1.8), accentMat);
  fin.position.set(0, 1.05, -2.9);
  fin.rotation.x = -0.28;
  ship.add(fin);

  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide }));
  dish.position.set(0, 1.35, -0.6);
  dish.rotation.x = -0.7;
  ship.add(dish);

  // Engine glow cones + sprites; scale flickers with thrust in game.js.
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [x, y, s] of [[0, 0, 1.25], [-1.85, -0.35, 0.8], [1.85, -0.35, 0.8]]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 3.4 * s, 12), flameMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, y, -3.6 - 1.5 * s);
    ship.add(flame);
    flames.push(flame);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    spr.scale.setScalar(3.2 * s);
    spr.position.set(x, y, -3.9);
    ship.add(spr);
    flames.push(spr);
  }

  const light = new THREE.PointLight(0x88ccff, 60, 60);
  light.position.set(0, 1.5, -4);
  ship.add(light);

  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: ship, flames };
}

export function buildPirateShip() {
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTexture('#5e4a52', '#ff3c3c'), roughness: 0.55, metalness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241a20, roughness: 0.6, metalness: 0.7 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, 6.4, 10), hullMat);
  hull.rotation.x = Math.PI / 2;
  ship.add(hull);
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.6, 4), darkMat);
  jaw.rotation.x = Math.PI / 2;
  jaw.rotation.y = Math.PI / 4;
  jaw.position.z = 4.4;
  ship.add(jaw);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.4), hullMat);
    wing.position.set(side * 2.7, 0.3, -1.4);
    wing.rotation.z = side * 0.34;
    wing.rotation.y = side * -0.4;
    ship.add(wing);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.6, 6),
      new THREE.MeshStandardMaterial({ color: 0xff3c3c, emissive: 0x660000, roughness: 0.4 }));
    spike.position.set(side * 4.6, 1.1, -2.2);
    ship.add(spike);
  }
  const eye = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,80,80,1)', 'rgba(255,0,0,0)'), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  eye.scale.setScalar(2.6);
  eye.position.set(0, 0.5, 3.4);
  ship.add(eye);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 10),
    new THREE.MeshBasicMaterial({ color: 0xff7a3c, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -4.6;
  ship.add(flame);
  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return { group: ship, flames: [flame] };
}
