// Autopilot: steers the ship through the mission arc by itself. Used for
// play-testing (?bot=1) and to stage lively screenshots. It only produces
// the same input object a human does, so the whole game loop is exercised.

import * as THREE from 'three';

export function botInput(game, dt) {
  const input = {
    thrust: { x: 0, y: 0, z: 0 }, boost: false, brake: false,
    steer: { x: 0, y: 0 }, roll: 0, fire: false, scan: false, mine: false,
    dock: false, distress: false,
  };
  if (game.mode === 'dock') {
    // Sell everything, refuel/repair, then leave.
    game.trade('sell', 'mineral'); game.trade('sell', 'es');
    game.trade('sell', 'kristal'); game.trade('sell', 'rempah');
    game.trade('sell', 'mesin'); game.trade('sell', 'artefak');
    game.trade('service', 'fuel'); game.trade('service', 'oxy'); game.trade('service', 'repair');
    game.undock();
    return input;
  }
  if (game.mode !== 'play') return input;

  const obj = game.botObjective();
  if (!obj || !obj.pos) return input;
  const to = obj.pos.clone().sub(game.shipPos);
  const dist = to.length();
  const dir = to.clone().normalize();

  // Desired velocity: fast far away, gentle on approach; stop near targets
  // that need a channel (scan/mine/dock).
  const stopDist = obj.action === 'fight' ? 150 : obj.action === 'warp' ? 0 : 120;
  const speed = Math.min(760, Math.max(0, (dist - stopDist) * 0.55));
  const wantVel = dir.multiplyScalar(speed);
  const dv = wantVel.sub(game.shipVel);

  // Face the velocity we want (or the target when fighting).
  const faceDir = obj.action === 'fight' ? to.clone().normalize()
    : (dv.length() > 12 ? dv.clone().normalize() : game.forward());
  const local = faceDir.clone().applyQuaternion(game.shipQuat.clone().invert());
  input.steer.x = THREE.MathUtils.clamp(-Math.atan2(local.x, local.z) * 1.6, -1, 1);
  input.steer.y = THREE.MathUtils.clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)) * 1.6, -1, 1);

  // Thrust along ship axes toward dv.
  const dvLocal = dv.clone().applyQuaternion(game.shipQuat.clone().invert());
  input.thrust.z = THREE.MathUtils.clamp(dvLocal.z / 90, -1, 1);
  input.thrust.x = THREE.MathUtils.clamp(dvLocal.x / 90, -1, 1);
  input.thrust.y = THREE.MathUtils.clamp(dvLocal.y / 90, -1, 1);
  input.boost = dist > 1100 && local.z > 0.92;
  input.brake = dist < stopDist + 60 && game.shipVel.length() > 90;

  if (obj.action === 'scan' && dist < game.state.scanRange * 0.92) input.scan = true;
  if (obj.action === 'mine' && dist < 135) input.mine = true;
  if (obj.action === 'dock' && dist < 240) input.dock = true;
  if (obj.action === 'fight' && dist < 420 && local.z > 0.94) input.fire = true;
  return input;
}
