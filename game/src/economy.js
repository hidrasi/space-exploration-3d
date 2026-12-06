// Economy: deterministic per-system prices (so routes are a real decision),
// cargo bookkeeping, station services and the upgrade ladder. Pure logic.

import { GOODS, UPGRADES } from './config.js';
import { mulberry32 } from './random.js';

// Each system is cheap in some goods and dear in others; the table is fixed
// per system seed so a good route stays good all run.
const priceCache = new Map();
export function priceTable(system) {
  if (priceCache.has(system.id)) return priceCache.get(system.id);
  const rng = mulberry32(system.seed * 7919);
  const table = {};
  for (const g of GOODS) {
    const swing = 0.55 + rng() * 1.15; // 0.55x .. 1.70x of base
    table[g.id] = Math.max(4, Math.round(g.base * swing));
  }
  priceCache.set(system.id, table);
  return table;
}

export function cargoUsed(cargo) {
  return Object.values(cargo).reduce((a, b) => a + b, 0);
}

export function cargoValue(cargo, system) {
  const t = priceTable(system);
  return GOODS.reduce((sum, g) => sum + (cargo[g.id] || 0) * t[g.id], 0);
}

// Returns {ok, reason} and mutates state only on success.
export function buyGood(state, system, goodId, qty = 1) {
  const price = priceTable(system)[goodId] * qty;
  if (state.credits < price) return { ok: false, reason: 'Kredit tidak cukup' };
  if (cargoUsed(state.cargo) + qty > state.cargoCap) return { ok: false, reason: 'Ruang kargo penuh' };
  state.credits -= price;
  state.cargo[goodId] = (state.cargo[goodId] || 0) + qty;
  return { ok: true, price };
}

export function sellGood(state, system, goodId, qty = 1) {
  const have = state.cargo[goodId] || 0;
  qty = Math.min(qty, have);
  if (qty <= 0) return { ok: false, reason: 'Tidak ada barang itu' };
  const price = priceTable(system)[goodId] * qty;
  state.credits += price;
  state.cargo[goodId] -= qty;
  state.stats.sold += qty;
  return { ok: true, price, qty };
}

export const SERVICES = [
  { id: 'fuel', name: 'Isi Bahan Bakar Penuh', per: 2 },
  { id: 'oxy', name: 'Isi Oksigen Penuh', per: 1 },
  { id: 'repair', name: 'Perbaiki Lambung Penuh', per: 4 },
];

export function serviceCost(state, serviceId) {
  const s = SERVICES.find((x) => x.id === serviceId);
  if (!s) return 0;
  const missing = serviceId === 'fuel' ? state.fuelCap - state.fuel
    : serviceId === 'oxy' ? state.oxyCap - state.oxygen
    : state.hullCap - state.hull;
  return Math.ceil(Math.max(0, missing) * s.per);
}

export function buyService(state, serviceId) {
  const cost = serviceCost(state, serviceId);
  if (cost <= 0) return { ok: false, reason: 'Sudah penuh' };
  if (state.credits < cost) return { ok: false, reason: 'Kredit tidak cukup' };
  state.credits -= cost;
  if (serviceId === 'fuel') state.fuel = state.fuelCap;
  if (serviceId === 'oxy') state.oxygen = state.oxyCap;
  if (serviceId === 'repair') state.hull = state.hullCap;
  return { ok: true, cost };
}

export function upgradeLevel(state, id) { return state.upgrades[id] || 0; }
export function upgradeCost(state, id) {
  const u = UPGRADES.find((x) => x.id === id);
  const lvl = upgradeLevel(state, id);
  return lvl >= u.costs.length ? null : u.costs[lvl];
}

export function buyUpgrade(state, id) {
  const cost = upgradeCost(state, id);
  if (cost === null) return { ok: false, reason: 'Sudah maksimum' };
  if (state.credits < cost) return { ok: false, reason: 'Kredit tidak cukup' };
  state.credits -= cost;
  state.upgrades[id] = upgradeLevel(state, id) + 1;
  applyUpgrades(state);
  return { ok: true, cost };
}

// Derived ship stats from upgrade levels; called after every purchase.
export function applyUpgrades(state) {
  const u = state.upgrades;
  state.fuelCap = 100 + 60 * (u.tangki || 0);
  state.oxyCap = 100 + 40 * (u.tangki || 0);
  state.cargoCap = 20 + 15 * (u.kargo || 0);
  state.shieldCap = 60 + 50 * (u.perisai || 0);
  state.hullCap = 100;
  state.thrustMul = Math.pow(1.35, u.mesin || 0);
  state.scanRange = 340 * Math.pow(1.6, u.pemindai || 0);
  state.laserDmg = 14 * Math.pow(1.6, u.laser || 0);
  state.fuel = Math.min(state.fuel, state.fuelCap);
  state.oxygen = Math.min(state.oxygen, state.oxyCap);
  state.shield = Math.min(state.shield, state.shieldCap);
}
