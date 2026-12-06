// Boot, renderer, input and the frame loop. Also hosts the screenshot
// presets (?shot=cover|title|dock|senja) and the autopilot test mode
// (?bot=1&fast=8) used by headless play-testing.

import * as THREE from 'three';
import { Game } from './game.js';
import { botInput } from './bot.js';
import * as hud from './hud.js';
import { initAudio } from './audio.js';
import { recordDiscovery } from './missions.js';

const params = new URLSearchParams(location.search);
window.addEventListener('error', (e) => { document.title = 'ERR ' + (e.message || 'unknown'); });

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  game.camera.aspect = innerWidth / innerHeight;
  game.camera.updateProjectionMatrix();
});

const game = new Game(renderer);
hud.initHud();
hud.showScreen('title');
hud.pushLog('Selamat datang, Penjelajah. Stasiun Arunika menyapamu.');
hud.pushLog('Misi pertama: pindai planet <b>Laras</b>.');

const keys = {};
let mouseX = 0, mouseY = 0, firing = false, paused = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyP' && (game.mode === 'play' || paused)) paused = !paused;
  if (e.code === 'KeyL' && game.mode === 'play') {
    game.mode = 'disc'; hud.renderDiscoveries(game.log); hud.showScreen('disc');
  } else if (e.code === 'KeyL' && game.mode === 'disc') {
    game.mode = 'play'; hud.showScreen(null);
  }
  if (e.code === 'KeyG' && game.mode === 'dock') game.undock();
  if (e.code === 'Enter' && game.mode === 'title') startGame();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousemove', (e) => {
  mouseX = (e.clientX / innerWidth) * 2 - 1;
  mouseY = (e.clientY / innerHeight) * 2 - 1;
});
canvas.addEventListener('mousedown', () => { firing = true; initAudio(); });
addEventListener('mouseup', () => { firing = false; });

function startGame() {
  initAudio();
  game.mode = 'play';
  hud.showScreen(null);
  hud.banner('SISTEM ARUNIKA', 'Pindai planet Laras untuk memulai');
}
document.getElementById('startbtn').onclick = startGame;
document.getElementById('undockbtn').onclick = () => game.undock();
document.getElementById('discbtn').onclick = () => { game.mode = 'play'; hud.showScreen(null); };
document.getElementById('againbtn').onclick = () => { game.reset(); startGame(); };

function humanInput() {
  return {
    thrust: {
      x: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
      y: (keys.KeyR ? 1 : 0) - (keys.KeyF ? 0 : 0) + (keys.KeyC ? -1 : 0),
      z: (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
    },
    boost: !!(keys.ShiftLeft || keys.ShiftRight),
    brake: !!keys.Space,
    steer: { x: mouseX, y: mouseY },
    roll: (keys.KeyQ ? 1 : 0) - (keys.KeyE ? 0 : 0),
    fire: firing || !!keys.KeyJ,
    scan: !!keys.KeyF,
    mine: !!keys.KeyE,
    dock: !!keys.KeyG,
    distress: !!keys.KeyH,
  };
}

// ---- screenshot staging ---------------------------------------------------
function stageShot(name) {
  const s = game.state;
  if (name === 'title') return; // title screen over the vista orbit
  game.mode = 'play';
  hud.showScreen(null);
  if (name === 'cover') {
    // Ship foreground, ringed Raksasa + Laras beyond, rich HUD + log.
    const raksasa = game.world.bodies.find((b) => b.id === 'raksasa');
    const rp = raksasa.group.position;
    const outward = rp.clone().setY(0).normalize();
    const side = new THREE.Vector3(-outward.z, 0, outward.x);
    game.shipPos.copy(rp).addScaledVector(outward, -345).addScaledVector(side, 120);
    game.shipPos.y = rp.y + 66;
    game.shipVel.copy(outward).multiplyScalar(10);
    game.lookToward(rp.clone().add(new THREE.Vector3(0, 16, 0)));
    game.snapCamera();
    s.credits = 2840; s.fuel = 78; s.oxygen = 92; s.shield = 54; s.hull = 96;
    s.cargo = { mineral: 6, kristal: 3, rempah: 4 };
    game.ms.index = 3;
    recordDiscovery(game.log, 'laras', 'Laras', '', 'Sistem Arunika');
    recordDiscovery(game.log, 'samudra', 'Samudra', '', 'Sistem Arunika');
    hud.pushLog('✦ <b>Samudra</b> — paus langit terdeteksi di awan rendah (+200 kredit)', true);
    hud.pushLog('⛏ Menambang 1 Kristal Energi dari sabuk asteroid');
    hud.pushLog('★ Misi selesai: <b>Jual Hasil Tambang</b> (+350 kredit)', true);
    hud.banner('SISTEM ARUNIKA', 'Raksasa bercincin di depan — gerbang warp menanti');
  } else if (name === 'dock') {
    s.credits = 3120;
    s.cargo = { mineral: 8, es: 4, kristal: 3, rempah: 2 };
    s.fuel = 34; s.hull = 71; s.oxygen = 58;
    s.upgrades = { mesin: 1, tangki: 1, pemindai: 1 };
    game.ms.index = 2; game.ms.progress = 3;
    game.dock();
    // dock() needs nearest station; force it for staging.
    if (game.mode !== 'dock') {
      game.nearest = { kind: 'station', dist: 120 };
      game.dock();
    }
  } else if (name === 'senja') {
    game.enterSystem('senja');
    game.mode = 'play';
    const laz = game.world.bodies.find((b) => b.id === 'lazuardi');
    const lp = laz.group.position;
    const out2 = lp.clone().setY(0).normalize();
    const side2 = new THREE.Vector3(-out2.z, 0, out2.x);
    game.shipPos.copy(lp).addScaledVector(out2, -230).addScaledVector(side2, 86);
    game.shipPos.y = lp.y + 46;
    game.shipVel.copy(out2).multiplyScalar(12);
    game.lookToward(lp.clone().add(new THREE.Vector3(0, 12, 0)));
    game.snapCamera();
    // Pirates closing in ahead of the ship for a combat frame.
    const fwd = game.forward();
    game.pirates.forEach((p, i) => {
      p.group.position.copy(game.shipPos)
        .addScaledVector(fwd, 120 + i * 42)
        .add(new THREE.Vector3((i - 1) * 34, 10 - i * 7, (i - 1) * 22));
      p.hp = 65;
    });
    s.credits = 5210; s.fuel = 64; s.oxygen = 81; s.shield = 38; s.hull = 83;
    s.cargo = { kristal: 5, artefak: 2, mesin: 3 };
    s.upgrades = { mesin: 2, laser: 1, perisai: 1 };
    game.ms.index = 5; game.ms.progress = 1;
    recordDiscovery(game.log, 'lazuardi', 'Lazuardi', '', 'Sistem Senja');
    hud.pushLog('✦ <b>Lazuardi</b> — menara kristal memantulkan cahaya Senja (+420 kredit)', true);
    hud.pushLog('⚠ <b>Bajak laut mendekat!</b> Perisai 38 — lawan atau lari ke stasiun.');
    hud.banner('SISTEM SENJA', 'Wilayah bajak laut — waspada');
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
const botMode = params.get('bot') === '1';
const fast = Math.min(24, Math.max(1, Number(params.get('fast') || 1)));
if (botMode && !shot) startGame();
if (botMode) renderer.setPixelRatio(1); // swiftshader-friendly for headless tests
const ffSeconds = Number(params.get('ff') || 0);
if (ffSeconds > 0) {
  const dt = 1 / 30;
  for (let t = 0; t < ffSeconds; t += dt) game.update(dt, botInput(game, dt));
  const s = game.state;
  document.title = `BOT t=${game.time.toFixed(0)} mode=${game.mode} sys=${game.system.id} ` +
    `misi=${game.ms.index} kredit=${Math.round(s.credits)} bahanbakar=${Math.round(s.fuel)} ` +
    `lambung=${Math.round(s.hull)} temuan=${game.log.order.length} bunuh=${s.stats.kills} ` +
    `tambang=${s.stats.mined} jual=${s.stats.sold} warp=${s.stats.warps}`;
}

// ---- frame loop -------------------------------------------------------------
let last = performance.now();
let reportT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused) { renderer.render(game.world.scene, game.camera); return; }
  const steps = botMode ? fast : 1;
  for (let i = 0; i < steps; i++) {
    const input = botMode ? botInput(game, dt) : humanInput();
    if (shot === 'senja') input.fire = true;
    game.update(dt, input);
  }
  renderer.render(game.world.scene, game.camera);
  if (botMode) {
    reportT += dt * steps;
    if (reportT > 2) {
      reportT = 0;
      const s = game.state;
      document.title = `BOT t=${game.time.toFixed(0)} mode=${game.mode} sys=${game.system.id} ` +
        `misi=${game.ms.index} kredit=${Math.round(s.credits)} bahanbakar=${Math.round(s.fuel)} ` +
        `lambung=${Math.round(s.hull)} temuan=${game.log.order.length} bunuh=${s.stats.kills} ` +
        `tambang=${s.stats.mined} jual=${s.stats.sold} warp=${s.stats.warps}`;
      document.getElementById('status').textContent = document.title;
    }
  }
}
requestAnimationFrame(frame);

// Test hooks for headless verification.
window.__game = game;
window.__fastForward = (seconds) => {
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) game.update(dt, botInput(game, dt));
  return document.title;
};
