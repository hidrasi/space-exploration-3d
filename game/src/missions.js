// Mission arc + discovery bookkeeping. Pure state transitions: game.js feeds
// events in, this module decides completion and rewards.

import { MISSIONS, SYSTEMS } from './config.js';

export function newMissionState() {
  return { index: 0, progress: 0, done: [] };
}

export function currentMission(ms) {
  return ms.index < MISSIONS.length ? MISSIONS[ms.index] : null;
}

export function missionProgressText(ms) {
  const m = currentMission(ms);
  if (!m) return 'Semua misi selesai — Penjelajah Legendaris!';
  if (m.count) return `Kemajuan: ${Math.min(ms.progress, m.count)}/${m.count}  •  Hadiah ${m.reward} kredit`;
  return `Hadiah ${m.reward} kredit`;
}

// event: {type:'scan'|'mine'|'sell'|'warp'|'kill', target?, qty?}
// Returns the completed mission (with reward to grant) or null.
export function missionEvent(ms, event) {
  const m = currentMission(ms);
  if (!m || event.type !== m.type) return null;
  if (m.target && event.target !== m.target) return null;
  if (m.count) {
    ms.progress += event.qty || 1;
    if (ms.progress < m.count) return null;
  }
  ms.done.push(m.id);
  ms.index += 1;
  ms.progress = 0;
  return m;
}

export function allMissionsDone(ms) { return ms.index >= MISSIONS.length; }

// Discovery log: one entry per planet/site scanned, in scan order.
export function newDiscoveryLog() { return { found: {}, order: [] }; }

export function recordDiscovery(log, id, name, lore, systemName) {
  if (log.found[id]) return false;
  log.found[id] = { name, lore, systemName };
  log.order.push(id);
  return true;
}

export function discoveryTotals(log) {
  const planets = SYSTEMS.reduce((n, s) => n + s.planets.length, 0);
  const sites = SYSTEMS.reduce((n, s) => n + s.sites.length, 0);
  return { found: log.order.length, total: planets + sites, planets, sites };
}

export function scanReward(kind) {
  return { hutan: 180, lautan: 200, vulkanik: 220, gas: 300, es: 240, kawah: 210,
    gurun: 190, kristal: 420, reruntuhan: 500, bangkai: 650, relik: 1500 }[kind] || 150;
}
