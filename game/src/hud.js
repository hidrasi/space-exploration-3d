// HUD rendering: resource bars, mission tracker, discovery ticker, radar
// minimap, dock trade table + upgrades, banners and end screens. DOM only;
// game.js owns the state and calls in here.

import { GOODS, UPGRADES } from './config.js';
import { priceTable, cargoUsed, serviceCost, SERVICES, upgradeCost, upgradeLevel } from './economy.js';
import { currentMission, missionProgressText } from './missions.js';
import { fmt, clamp } from './random.js';

const $ = (id) => document.getElementById(id);
const els = {};
let bannerTimer = 0;

export function initHud() {
  for (const id of ['hud', 'f-fuel', 'n-fuel', 'f-oxy', 'n-oxy', 'f-shield', 'n-shield',
    'f-hull', 'n-hull', 'kredit', 'kargo', 'mtitle', 'mdesc', 'mprog', 'loglines',
    'target', 'prompt', 'speedv', 'sysname', 'banner', 'bannerbig', 'bannersmall']) els[id] = $(id);
}

function bar(fillId, numId, value, cap) {
  els[fillId].style.width = `${clamp(value / cap * 100, 0, 100)}%`;
  els[numId].textContent = `${Math.ceil(value)}/${cap}`;
}

export function renderHud(state, ms, speed, systemName) {
  bar('f-fuel', 'n-fuel', state.fuel, state.fuelCap);
  bar('f-oxy', 'n-oxy', state.oxygen, state.oxyCap);
  bar('f-shield', 'n-shield', state.shield, state.shieldCap);
  bar('f-hull', 'n-hull', state.hull, state.hullCap);
  els.kredit.textContent = `⬢ ${fmt(state.credits)} kredit`;
  const goods = GOODS.filter((g) => state.cargo[g.id] > 0)
    .map((g) => `${g.icon} ${state.cargo[g.id]}`).join('  ');
  els.kargo.textContent = `Kargo ${cargoUsed(state.cargo)}/${state.cargoCap}${goods ? '  •  ' + goods : ''}`;
  const m = currentMission(ms);
  els.mtitle.textContent = m ? `${ms.index + 1}. ${m.title}` : 'Penjelajah Legendaris';
  els.mdesc.textContent = m ? m.desc : 'Semua misi selesai. Terus jelajahi Nusantara Bintang!';
  els.mprog.textContent = missionProgressText(ms);
  els.speedv.textContent = fmt(speed);
  els.sysname.textContent = systemName.toUpperCase();
}

export function setTarget(name, dist, prompt) {
  els.target.textContent = name ? `${name}  •  ${fmt(dist)} km` : '';
  els.prompt.textContent = prompt || '';
}

const logBuffer = [];
export function pushLog(text, isDiscovery = false) {
  logBuffer.unshift({ text, isDiscovery });
  if (logBuffer.length > 7) logBuffer.pop();
  els.loglines.innerHTML = logBuffer
    .map((l) => `<div class="${l.isDiscovery ? 'disc' : ''}">${l.text}</div>`).join('');
}

export function banner(big, small, ms = 3200) {
  els.bannerbig.textContent = big;
  els.bannersmall.textContent = small || '';
  els.banner.style.opacity = '1';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { els.banner.style.opacity = '0'; }, ms);
}

export function drawRadar(canvas, shipPos, heading, blips) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, C = W / 2, RANGE = 3000;
  ctx.clearRect(0, 0, W, W);
  ctx.fillStyle = 'rgba(4,16,34,0.9)';
  ctx.beginPath(); ctx.arc(C, C, C - 2, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(96,190,255,0.4)';
  for (const r of [C * 0.36, C * 0.68, C - 3]) {
    ctx.beginPath(); ctx.arc(C, C, r, 0, 7); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(C, 2); ctx.lineTo(C, W - 2); ctx.moveTo(2, C); ctx.lineTo(W - 2, C); ctx.stroke();
  const cos = Math.cos(-heading), sin = Math.sin(-heading);
  for (const b of blips) {
    let dx = (b.pos.x - shipPos.x) / RANGE, dz = (b.pos.z - shipPos.z) / RANGE;
    const d = Math.hypot(dx, dz);
    if (d > 0.96) { dx *= 0.96 / d; dz *= 0.96 / d; }
    const rx = dx * cos - dz * sin, rz = dx * sin + dz * cos;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(C + rx * (C - 6), C + rz * (C - 6), b.size || 3, 0, 7);
    ctx.fill();
  }
  // Ship arrow at centre, pointing up.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(C, C - 7); ctx.lineTo(C - 4.5, C + 5); ctx.lineTo(C + 4.5, C + 5);
  ctx.closePath(); ctx.fill();
}

export function renderDock(state, system, onTrade) {
  $('dockname').textContent = system.station.name.toUpperCase();
  $('dockwhere').textContent = `${system.name}  •  Kreditmu: ⬢ ${fmt(state.credits)}  •  Kargo ${cargoUsed(state.cargo)}/${state.cargoCap}`;
  const prices = priceTable(system);
  let html = '<tr><th>Barang</th><th class="num">Harga</th><th class="num">Punya</th><th></th></tr>';
  for (const g of GOODS) {
    const have = state.cargo[g.id] || 0;
    html += `<tr><td>${g.icon} ${g.name}</td><td class="num">${prices[g.id]}</td><td class="num">${have}</td>
      <td class="num"><button class="tbtn" data-buy="${g.id}" ${state.credits < prices[g.id] || cargoUsed(state.cargo) >= state.cargoCap ? 'disabled' : ''}>Beli</button><button class="tbtn sell" data-sell="${g.id}" ${have <= 0 ? 'disabled' : ''}>Jual</button></td></tr>`;
  }
  $('tradetable').innerHTML = html;
  let svc = '';
  for (const s of SERVICES) {
    const cost = serviceCost(state, s.id);
    svc += `<div class="upg"><span>${s.name}</span><span>${cost > 0
      ? `<button class="tbtn" data-service="${s.id}" ${state.credits < cost ? 'disabled' : ''}>⬢ ${fmt(cost)}</button>`
      : '<span class="pips">PENUH</span>'}</span></div>`;
  }
  $('services').innerHTML = svc;
  let upg = '';
  for (const u of UPGRADES) {
    const lvl = upgradeLevel(state, u.id);
    const cost = upgradeCost(state, u.id);
    const pips = '●'.repeat(lvl) + '○'.repeat(3 - lvl);
    upg += `<div class="upg"><span>${u.name} <span class="pips">${pips}</span><br><small style="color:#a9cdea">${u.desc}</small></span>
      <span>${cost === null ? '<span class="pips">MAKS</span>'
        : `<button class="tbtn" data-upgrade="${u.id}" ${state.credits < cost ? 'disabled' : ''}>⬢ ${fmt(cost)}</button>`}</span></div>`;
  }
  $('upgrades').innerHTML = upg;
  document.querySelectorAll('#dock [data-buy]').forEach((b) => b.onclick = () => onTrade('buy', b.dataset.buy));
  document.querySelectorAll('#dock [data-sell]').forEach((b) => b.onclick = () => onTrade('sell', b.dataset.sell));
  document.querySelectorAll('#dock [data-service]').forEach((b) => b.onclick = () => onTrade('service', b.dataset.service));
  document.querySelectorAll('#dock [data-upgrade]').forEach((b) => b.onclick = () => onTrade('upgrade', b.dataset.upgrade));
}

export function renderDiscoveries(log) {
  const list = $('disclist');
  if (!log.order.length) {
    list.innerHTML = '<div class="entry">Belum ada penemuan. Pindai planet dengan tombol F.</div>';
    return;
  }
  list.innerHTML = log.order.map((id) => {
    const e = log.found[id];
    return `<div class="entry"><b>${e.name}</b> <span>— ${e.systemName}</span><br>${e.lore}</div>`;
  }).join('');
}

export function showScreen(id) {
  for (const s of ['title', 'dock', 'disc', 'end']) $(s).style.display = s === id ? 'flex' : 'none';
  els.hud.style.display = id === 'title' || id === 'end' ? 'none' : 'block';
}
