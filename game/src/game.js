// Core game: ship flight with drift, scanning, mining, docking, warp travel,
// pirate combat, particles and the win/lose flow. main.js feeds input in and
// renders; hud.js and audio.js are driven from here.

import * as THREE from 'three';
import { SYSTEMS, START, systemById } from './config.js';
import { buildSystem, updateSystem } from './world.js';
import { buildExplorerShip, buildPirateShip } from './ship.js';
import { applyUpgrades, buyGood, sellGood, buyService, buyUpgrade, cargoUsed } from './economy.js';
import { newMissionState, missionEvent, allMissionsDone, newDiscoveryLog, recordDiscovery, discoveryTotals, scanReward } from './missions.js';
import * as hud from './hud.js';
import { sfx, setEngine } from './audio.js';
import { clamp, fmt } from './random.js';
import { glowTexture } from './textures.js';

const V = () => new THREE.Vector3();

export class Game {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.5, 30000);
    this.mode = 'title';
    this.time = 0;
    this.reset();
  }

  reset() {
    this.state = {
      credits: START.credits, fuel: START.fuel, oxygen: START.oxygen,
      hull: START.hull, shield: START.shield, cargo: {}, upgrades: {},
      stats: { sold: 0, mined: 0, kills: 0, warps: 0, scans: 0, earned: 0 },
    };
    applyUpgrades(this.state);
    this.ms = newMissionState();
    this.log = newDiscoveryLog();
    this.shipPos = new THREE.Vector3(0, 60, 900);
    this.shipVel = V();
    this.shipQuat = new THREE.Quaternion();
    this.pirates = [];
    this.bolts = [];
    this.particles = [];
    this.scanT = 0; this.mineT = 0; this.fireT = 0; this.hurtT = 0; this.warpT = 0;
    this.nearest = null;
    this.enterSystem('arunika', true);
    const st = this.world.station.position;
    this.shipPos.set(st.x + 130, st.y + 26, st.z + 190);
    this.lookToward(this.world.bodies[0].group.position);
  }

  enterSystem(id, first = false) {
    this.system = systemById(id);
    this.world = buildSystem(this.system);
    // Place planets/station/gate on their orbits immediately, so anything
    // that reads body positions before the first frame sees real places.
    updateSystem(this.world, 0, this.camera.position);
    const ship = buildExplorerShip();
    this.ship = ship.group;
    this.flames = ship.flames;
    this.world.scene.add(this.ship);
    this.pirates = [];
    this.bolts = [];
    for (let i = 0; i < this.system.pirates; i++) this.spawnPirate(true);
    if (!first) hud.banner(this.system.name.toUpperCase(), 'Sistem bintang baru terpetakan sebagian');
  }

  lookToward(target) {
    const m = new THREE.Matrix4().lookAt(target, this.shipPos, new THREE.Vector3(0, 1, 0));
    this.shipQuat.setFromRotationMatrix(m);
  }

  forward() { return new THREE.Vector3(0, 0, 1).applyQuaternion(this.shipQuat); }

  spawnPirate(far = false) {
    const p = buildPirateShip();
    const a = Math.random() * Math.PI * 2;
    const d = far ? 1500 + Math.random() * 900 : 700 + Math.random() * 500;
    p.group.position.set(this.shipPos.x + Math.cos(a) * d, (Math.random() - 0.5) * 160, this.shipPos.z + Math.sin(a) * d);
    this.world.scene.add(p.group);
    this.pirates.push({ group: p.group, vel: V(), hp: 65, fireT: 1 + Math.random() * 2, strafe: Math.random() < 0.5 ? 1 : -1 });
  }

  say(text, disc = false) { hud.pushLog(text, disc); }

  grantCredits(n, why) {
    this.state.credits += n;
    this.state.stats.earned += n;
    if (why) this.say(`${why} <b>+${fmt(n)} kredit</b>`);
  }

  missionCheck(event) {
    const done = missionEvent(this.ms, event);
    if (done) {
      this.grantCredits(done.reward);
      hud.banner('MISI SELESAI', `${done.title}  •  +${fmt(done.reward)} kredit`);
      this.say(`★ Misi selesai: <b>${done.title}</b> (+${fmt(done.reward)} kredit)`, true);
      sfx.mission();
      if (allMissionsDone(this.ms)) this.finish(true);
    }
  }

  // ---- interactions -------------------------------------------------------
  findNearest() {
    let best = null;
    const consider = (obj, kind, pos, range, label) => {
      const d = this.shipPos.distanceTo(pos);
      if (d < range && (!best || d < best.dist)) best = { obj, kind, pos, dist: d, label };
    };
    for (const b of this.world.bodies) {
      consider(b, 'planet', b.group.position, this.state.scanRange + b.radius, `Planet ${b.name}`);
    }
    for (const s of this.world.sites) {
      consider(s, 'site', s.group.position, this.state.scanRange + 40, s.name);
    }
    consider(null, 'station', this.world.station.position, 260, this.system.station.name);
    consider(null, 'gate', this.world.gate.position, 420, `Gerbang Warp → ${systemById(this.system.gate.to).name}`);
    for (const a of this.world.asteroids) {
      if (a.amount > 0) consider(a, 'asteroid', a.pos, 150, a.rich ? 'Asteroid kaya kristal' : 'Asteroid mineral');
    }
    return best;
  }

  doScan(dt) {
    const n = this.nearest;
    if (!n || (n.kind !== 'planet' && n.kind !== 'site')) { this.scanT = 0; return; }
    this.scanT += dt;
    if (this.scanT < 1.5) return;
    this.scanT = 0;
    const o = n.obj;
    const first = recordDiscovery(this.log, o.id, o.name, o.lore, this.system.name);
    this.state.stats.scans++;
    sfx.scan();
    if (first) {
      const reward = scanReward(o.kind);
      this.grantCredits(reward);
      hud.banner(`PENEMUAN: ${o.name.toUpperCase()}`, `+${fmt(reward)} kredit  •  tercatat di log penemuan`);
      this.say(`✦ <b>${o.name}</b> — ${o.lore}`, true);
      if (o.kind === 'bangkai') {
        this.state.cargo.artefak = (this.state.cargo.artefak || 0) + 2;
        this.say('Kargo artefak kuno diamankan: <b>+2 Artefak Kuno</b>', true);
      }
    } else {
      this.grantCredits(25, `Data pindai ${o.name}`);
    }
    this.missionCheck({ type: 'scan', target: o.id });
  }

  doMine(dt) {
    const n = this.nearest;
    if (!n || n.kind !== 'asteroid') { this.mineT = 0; return; }
    this.mineT += dt;
    this.spawnParticles(n.pos, 2, 0xffc98a, 26, 0.5);
    if (this.mineT < 0.55) return;
    this.mineT = 0;
    const a = n.obj;
    if (cargoUsed(this.state.cargo) >= this.state.cargoCap) {
      this.say('Ruang kargo penuh — jual dulu di stasiun.');
      return;
    }
    a.amount--;
    const good = a.rich ? 'kristal' : (Math.random() < 0.3 ? 'es' : 'mineral');
    this.state.cargo[good] = (this.state.cargo[good] || 0) + 1;
    this.state.stats.mined++;
    sfx.pickup();
    this.say(`⛏ Menambang 1 ${good === 'kristal' ? 'Kristal Energi' : good === 'es' ? 'Es Komet' : 'Mineral Besi'} (sisa asteroid ${a.amount})`);
    this.missionCheck({ type: 'mine', qty: 1 });
  }

  dock() {
    if (!this.nearest || this.nearest.kind !== 'station') return;
    this.mode = 'dock';
    this.shipVel.multiplyScalar(0.2);
    sfx.dock();
    hud.showScreen('dock');
    hud.renderDock(this.state, this.system, (action, id) => this.trade(action, id));
    this.say(`Berlabuh di <b>${this.system.station.name}</b>.`);
  }

  undock() {
    this.mode = 'play';
    hud.showScreen(null);
    this.say('Lepas landas. Selamat menjelajah!');
  }

  trade(action, id) {
    let r;
    if (action === 'buy') r = buyGood(this.state, this.system, id, 1);
    else if (action === 'sell') {
      r = sellGood(this.state, this.system, id, 1);
      if (r.ok) this.missionCheck({ type: 'sell', qty: r.qty });
    } else if (action === 'service') r = buyService(this.state, id);
    else r = buyUpgrade(this.state, id);
    if (r.ok) sfx.coin(); else this.say(`⚠ ${r.reason}`);
    hud.renderDock(this.state, this.system, (a, i) => this.trade(a, i));
  }

  startWarp() {
    if (this.state.fuel < 18) { this.say('⚠ Bahan bakar tidak cukup untuk warp (perlu 18).'); return; }
    this.state.fuel -= 18;
    this.mode = 'warp';
    this.warpT = 0;
    sfx.warp();
    hud.banner('WARP!', `Menuju ${systemById(this.system.gate.to).name}`);
  }

  finishWarp() {
    const dest = this.system.gate.to;
    this.enterSystem(dest);
    const g = this.world.gate.position;
    this.shipPos.set(g.x * 0.92, 40, g.z * 0.92);
    this.shipVel.copy(this.forward()).multiplyScalar(90);
    this.state.stats.warps++;
    this.mode = 'play';
    this.say(`Tiba di <b>${this.system.name}</b>. Peta radar diperbarui.`, true);
    this.missionCheck({ type: 'warp', target: dest });
  }

  distress() {
    if (this.state.credits < 300) { this.say('⚠ Kredit tidak cukup untuk sinyal darurat (300).'); return; }
    this.state.credits -= 300;
    const st = this.world.station.position;
    this.shipPos.set(st.x + 150, st.y + 30, st.z + 150);
    this.shipVel.set(0, 0, 0);
    this.state.fuel = Math.max(this.state.fuel, 12);
    this.say('🆘 Kapal penolong menarikmu ke dekat stasiun (−300 kredit).');
    sfx.dock();
  }

  // ---- combat -------------------------------------------------------------
  fireLaser() {
    if (this.fireT > 0) return;
    this.fireT = 0.16;
    const dir = this.forward();
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 7, 6),
      new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    bolt.position.copy(this.shipPos).addScaledVector(dir, 9);
    bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.world.scene.add(bolt);
    this.bolts.push({ mesh: bolt, vel: dir.multiplyScalar(620).add(this.shipVel), life: 1.6, friendly: true });
    sfx.laser();
  }

  pirateFire(p) {
    const dir = this.shipPos.clone().sub(p.group.position).normalize();
    dir.x += (Math.random() - 0.5) * 0.06; dir.y += (Math.random() - 0.5) * 0.06; dir.z += (Math.random() - 0.5) * 0.06;
    dir.normalize();
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.4, 6),
      new THREE.MeshBasicMaterial({ color: 0xff6a4d, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    bolt.position.copy(p.group.position).addScaledVector(dir, 8);
    bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.world.scene.add(bolt);
    this.bolts.push({ mesh: bolt, vel: dir.multiplyScalar(480), life: 2.2, friendly: false });
    sfx.enemyLaser();
  }

  damage(amount) {
    this.hurtT = 4;
    if (this.state.shield > 0) {
      const absorbed = Math.min(this.state.shield, amount);
      this.state.shield -= absorbed;
      amount -= absorbed;
    }
    if (amount > 0) {
      this.state.hull -= amount;
      sfx.hit();
      this.spawnParticles(this.shipPos, 10, 0xffa04d, 40, 0.7);
      if (this.state.hull <= 0) { this.state.hull = 0; this.finish(false); }
    }
  }

  spawnParticles(pos, count, color, speed, life) {
    for (let i = 0; i < count; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), color, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.position.copy(pos);
      spr.scale.setScalar(2.4 + Math.random() * 3.4);
      this.world.scene.add(spr);
      this.particles.push({
        spr, life: life * (0.6 + Math.random() * 0.7), maxLife: life,
        vel: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .normalize().multiplyScalar(speed * (0.4 + Math.random())),
      });
    }
  }

  finish(won) {
    if (this.mode === 'end') return;
    this.mode = 'end';
    if (!won) {
      this.spawnParticles(this.shipPos, 90, 0xff8c3c, 90, 1.6);
      sfx.boom();
    } else sfx.mission();
    const t = discoveryTotals(this.log);
    document.getElementById('endtitle').textContent = won ? '★ PENJELAJAH LEGENDARIS ★' : 'KAPAL HANCUR';
    document.getElementById('endstats').innerHTML =
      `Misi selesai: <b>${this.ms.done.length}/8</b> &nbsp;•&nbsp; Penemuan: <b>${t.found}/${t.total}</b><br>` +
      `Kredit akhir: <b>⬢ ${fmt(this.state.credits)}</b> &nbsp;•&nbsp; Total diperoleh: ⬢ ${fmt(this.state.stats.earned)}<br>` +
      `Ditambang: ${this.state.stats.mined} &nbsp;•&nbsp; Dijual: ${this.state.stats.sold} &nbsp;•&nbsp; ` +
      `Bajak laut dihancurkan: ${this.state.stats.kills} &nbsp;•&nbsp; Warp: ${this.state.stats.warps}`;
    hud.showScreen('end');
  }

  // ---- per-frame update ---------------------------------------------------
  update(dt, input) {
    this.time += dt;
    const camPos = this.camera.position;
    updateSystem(this.world, this.mode === 'title' ? dt * 0.4 : dt, camPos);

    if (this.mode === 'title') {
      // Slow vista orbit: station + Laras + sun in frame behind the title.
      const st = this.world.station.position;
      const a = this.time * 0.045;
      this.camera.position.set(st.x + Math.cos(a) * 330, st.y + 95, st.z + Math.sin(a) * 330);
      this.camera.lookAt(st.x, st.y + 6, st.z);
      this.ship.position.copy(this.shipPos);
      this.ship.quaternion.copy(this.shipQuat);
      return;
    }
    if (this.mode === 'end') {
      this.updateParticles(dt);
      this.camera.position.lerp(this.shipPos.clone().add(new THREE.Vector3(60, 34, 90)), 0.02);
      this.camera.lookAt(this.shipPos);
      return;
    }
    if (this.mode === 'dock' || this.mode === 'disc') {
      this.ship.position.copy(this.shipPos);
      this.ship.quaternion.copy(this.shipQuat);
      this.placeCamera(dt, true);
      hud.renderHud(this.state, this.ms, 0, this.system.name);
      return;
    }

    const s = this.state;
    // Steering: mouse offset yaws/pitches the ship; Q/E roll is folded into strafe.
    const yaw = -input.steer.x * 1.5 * dt;
    const pitch = -input.steer.y * 1.15 * dt;
    const q = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(pitch, yaw, input.roll * 1.6 * dt, 'YXZ'));
    this.shipQuat.multiply(q).normalize();

    if (this.mode === 'warp') {
      this.warpT += dt;
      this.shipVel.copy(this.forward()).multiplyScalar(300 + this.warpT * 900);
      this.shipPos.addScaledVector(this.shipVel, dt);
      this.spawnParticles(this.shipPos.clone().addScaledVector(this.forward(), 60), 6, 0x9ae8ff, 8, 0.5);
      this.camera.fov = 72 + Math.min(38, this.warpT * 30);
      this.camera.updateProjectionMatrix();
      if (this.warpT > 2.1) {
        this.camera.fov = 72; this.camera.updateProjectionMatrix();
        this.finishWarp();
      }
    } else {
      // Thrust + drift physics.
      const thrust = new THREE.Vector3(input.thrust.x, input.thrust.y, input.thrust.z);
      const boosting = input.boost && s.fuel > 0;
      const power = 150 * s.thrustMul * (boosting ? 2.7 : 1);
      if (thrust.lengthSq() > 0 && s.fuel > 0) {
        thrust.normalize().applyQuaternion(this.shipQuat);
        this.shipVel.addScaledVector(thrust, power * dt);
        s.fuel = Math.max(0, s.fuel - dt * (boosting ? 2.6 : 0.85));
      }
      if (input.brake) this.shipVel.multiplyScalar(Math.max(0, 1 - dt * 2.4));
      this.shipVel.multiplyScalar(Math.max(0, 1 - dt * 0.055)); // faint drag
      const maxSpeed = boosting ? 860 : 460;
      if (this.shipVel.length() > maxSpeed) this.shipVel.setLength(maxSpeed);
      this.shipPos.addScaledVector(this.shipVel, dt);
      setEngine(thrust.lengthSq() > 0 ? (boosting ? 1 : 0.55) : 0.12, boosting);

      // Life support + shield regen.
      s.oxygen = Math.max(0, s.oxygen - dt * (s.hull < 35 ? 0.55 : 0.16));
      if (s.oxygen <= 0) { s.hull -= dt * 2.2; if (s.hull <= 0) { s.hull = 0; this.finish(false); } }
      this.hurtT -= dt;
      if (this.hurtT <= 0 && s.shield < s.shieldCap) s.shield = Math.min(s.shieldCap, s.shield + dt * 7);
      if (s.fuel <= 0 && this.shipVel.length() < 14 && !this.strandedWarned) {
        this.strandedWarned = true;
        this.say('⚠ Bahan bakar habis! Tekan <b>H</b> untuk sinyal darurat (300 kredit).');
        sfx.alarm();
      }
      if (s.fuel > 2) this.strandedWarned = false;

      this.nearest = this.findNearest();
      if (input.scan) this.doScan(dt); else this.scanT = 0;
      if (input.mine) this.doMine(dt); else this.mineT = 0;
      if (input.dock) this.dock();
      if (input.distress) this.distress();
      this.fireT -= dt;
      if (input.fire) this.fireLaser();
      // Warp gate trigger: fly through the ring.
      if (this.shipPos.distanceTo(this.world.gate.position) < 52) this.startWarp();
    }

    this.updatePirates(dt);
    this.updateBolts(dt);
    this.updateParticles(dt);

    // Ship mesh + engine flame flicker.
    this.ship.position.copy(this.shipPos);
    this.ship.quaternion.copy(this.shipQuat);
    const thrustLevel = input.thrust.z > 0 || input.boost ? 1 : 0.35;
    this.flames.forEach((f, i) => {
      const flick = 0.85 + Math.random() * 0.35;
      if (f.isMesh) f.scale.set(1, thrustLevel * flick, 1);
      else f.material.opacity = 0.55 + thrustLevel * 0.4;
    });
    this.placeCamera(dt, false);

    // HUD + radar.
    hud.renderHud(s, this.ms, this.shipVel.length(), this.system.name);
    const n = this.nearest;
    let prompt = '';
    if (n) {
      if (n.kind === 'planet' || n.kind === 'site') {
        const found = this.log.found[n.obj.id];
        prompt = this.scanT > 0 ? `Memindai… ${Math.round(this.scanT / 1.5 * 100)}%`
          : found ? 'Sudah dipindai — F untuk data tambahan' : 'Tekan F untuk memindai';
      } else if (n.kind === 'asteroid') prompt = n.obj.amount > 0 ? 'Tahan E untuk menambang' : 'Asteroid sudah habis';
      else if (n.kind === 'station') prompt = 'Tekan G untuk berlabuh';
      else if (n.kind === 'gate') prompt = 'Terbang menembus cincin untuk warp (18 bahan bakar)';
    }
    hud.setTarget(n ? n.label : '', n ? n.dist : 0, prompt);
    const blips = [
      ...this.world.bodies.map((b) => ({ pos: b.group.position, color: '#8fd3ff', size: 3.4 })),
      ...this.world.sites.map((x) => ({ pos: x.group.position, color: '#ffd76a', size: 3.4 })),
      { pos: this.world.station.position, color: '#8fffc9', size: 4 },
      { pos: this.world.gate.position, color: '#66e0ff', size: 4 },
      ...this.pirates.map((p) => ({ pos: p.group.position, color: '#ff5c4d', size: 3.6 })),
    ];
    const heading = Math.atan2(this.forward().x, this.forward().z);
    hud.drawRadar(document.getElementById('radar'), this.shipPos, heading, blips);
  }

  snapCamera() {
    const back = new THREE.Vector3(0, 5.2, -19).applyQuaternion(this.shipQuat);
    this.camera.position.copy(this.shipPos).add(back);
    const look = this.shipPos.clone().addScaledVector(this.forward(), 60);
    look.y += 2.5;
    this.camera.lookAt(look);
  }

  placeCamera(dt, slow) {
    const back = new THREE.Vector3(0, 5.2, -19).applyQuaternion(this.shipQuat);
    const want = this.shipPos.clone().add(back);
    this.camera.position.lerp(want, slow ? 0.03 : 1 - Math.pow(0.0001, dt));
    const look = this.shipPos.clone().addScaledVector(this.forward(), 60);
    look.y += 2.5;
    this.camera.lookAt(look);
  }

  updatePirates(dt) {
    for (const p of this.pirates) {
      const toPlayer = this.shipPos.clone().sub(p.group.position);
      const dist = toPlayer.length();
      const dir = toPlayer.clone().normalize();
      // Approach to firing range, then strafe-orbit the player.
      let want;
      if (dist > 240) want = dir.multiplyScalar(215);
      else {
        const tangent = new THREE.Vector3(-dir.z, 0.18, dir.x).multiplyScalar(p.strafe);
        want = tangent.multiplyScalar(150).addScaledVector(dir, (dist - 170) * 0.9);
      }
      p.vel.lerp(want, 1 - Math.pow(0.01, dt));
      p.group.position.addScaledVector(p.vel, dt);
      const m = new THREE.Matrix4().lookAt(this.shipPos, p.group.position, new THREE.Vector3(0, 1, 0));
      p.group.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(m), 1 - Math.pow(0.001, dt));
      p.fireT -= dt;
      if (dist < 330 && p.fireT <= 0 && this.mode === 'play') {
        p.fireT = 1.1 + Math.random() * 1.1;
        this.pirateFire(p);
      }
    }
  }

  updateBolts(dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      let dead = b.life <= 0;
      if (!dead && b.friendly) {
        for (let j = this.pirates.length - 1; j >= 0; j--) {
          const p = this.pirates[j];
          if (b.mesh.position.distanceTo(p.group.position) < 9) {
            dead = true;
            p.hp -= this.state.laserDmg;
            this.spawnParticles(p.group.position, 7, 0xffc98a, 46, 0.55);
            if (p.hp <= 0) {
              this.world.scene.remove(p.group);
              this.pirates.splice(j, 1);
              this.state.stats.kills++;
              this.spawnParticles(p.group.position, 46, 0xff8c3c, 85, 1.3);
              sfx.boom();
              const loot = 220 + Math.floor(Math.random() * 260);
              this.grantCredits(loot, '💥 Bajak laut hancur! Rampasan');
              if (Math.random() < 0.6 && cargoUsed(this.state.cargo) < this.state.cargoCap) {
                this.state.cargo.kristal = (this.state.cargo.kristal || 0) + 1;
                this.say('Rampasan tambahan: <b>+1 Kristal Energi</b>');
              }
              this.missionCheck({ type: 'kill', qty: 1 });
              setTimeout(() => { if (this.mode === 'play') this.spawnPirate(); }, 9000);
            }
            break;
          }
        }
      } else if (!dead && !b.friendly) {
        if (b.mesh.position.distanceTo(this.shipPos) < 7.5) {
          dead = true;
          this.damage(9);
        }
      }
      if (dead) {
        this.world.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.world.scene.remove(p.spr);
        this.particles.splice(i, 1);
        continue;
      }
      p.spr.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.max(0, 1 - dt * 1.4));
      p.spr.material.opacity = 0.95 * (p.life / p.maxLife);
    }
  }

  // What the autopilot should aim at next, by mission and survival needs.
  botObjective() {
    const s = this.state;
    if (this.mode === 'dock') return { action: 'undock' };
    if (s.fuel < 26 || s.hull < 34) return { pos: this.world.station.position, action: 'dock' };
    const m = this.ms.index < 8 ? ['laras', null, 'station', 'gate', 'kapal-hilang', 'pirate', 'gate', 'relik'][this.ms.index] : null;
    const body = (id) => [...this.world.bodies, ...this.world.sites].find((b) => b.id === id);
    if (m === 'station') return { pos: this.world.station.position, action: 'dock' };
    if (m === 'gate') return { pos: this.world.gate.position, action: 'warp' };
    if (m === 'pirate' && this.pirates.length) return { pos: this.pirates[0].group.position, action: 'fight' };
    if (m && body(m)) return { pos: body(m).group.position, action: 'scan', id: m };
    if (this.ms.index === 1) {
      const a = this.world.asteroids.find((x) => x.amount > 0);
      if (a) return { pos: a.pos, action: 'mine' };
    }
    const unscanned = [...this.world.bodies, ...this.world.sites].find((b) => !this.log.found[b.id]);
    if (unscanned) return { pos: unscanned.group.position, action: 'scan', id: unscanned.id };
    return { pos: this.world.gate.position, action: 'warp' };
  }
}
