export function resolveBarrierCollision(
  lane,
  speed,
  trackWidth,
  deltaTime,
  cooldown = 0,
  wallLimit = trackWidth / 2 + 4.2,
  safeLimit = trackWidth / 2 + 2.2
) {
  if (Math.abs(lane) <= wallLimit) {
    return { lane, speed, hit: false, offTrack: Math.abs(lane) > trackWidth / 2 - 1.5, cooldown: Math.max(0, cooldown - deltaTime) };
  }
  const direction = Math.sign(lane);
  const overshoot = Math.abs(lane) - wallLimit;
  const nextLane = direction * Math.max(safeLimit, wallLimit - overshoot * .35);
  const hit = cooldown <= 0;
  const impactLoss = 12 + Math.min(speed * .48, 28);
  return {
    lane: nextLane,
    speed: hit ? Math.max(0, speed - impactLoss) : speed,
    hit,
    offTrack: true,
    cooldown: hit ? .55 : Math.max(0, cooldown - deltaTime)
  };
}

export function resolveVehicleContact(car, rival, lane, speed, trackSide, cooldown) {
  if (cooldown > 0) return { lane, speed, hit: false, cooldown };
  const dx = car.x - rival.x;
  const dz = car.z - rival.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= 4.4) return { lane, speed, hit: false, cooldown: 0 };

  const lateral = dx * trackSide.x + dz * trackSide.z;
  const pushDirection = Math.sign(lateral || (lane >= 0 ? 1 : -1));
  return {
    lane: lane + pushDirection * Math.min(3.2, 4.4 - distance + .8),
    speed: Math.max(0, speed * .72),
    hit: true,
    cooldown: .8
  };
}

export function resolveVehiclePairContact(first, second, firstLane, secondLane, firstSpeed, secondSpeed, trackSide, cooldown = 0) {
  const dx = first.x - second.x;
  const dz = first.z - second.z;
  const distance = Math.hypot(dx, dz);
  if (cooldown > 0 || distance >= 4.4) {
    return {
      firstLane,
      secondLane,
      firstSpeed,
      secondSpeed,
      hit: false,
      cooldown: Math.max(0, cooldown - 1 / 60)
    };
  }

  const lateralSeparation = dx * trackSide.x + dz * trackSide.z;
  const direction = Math.sign(lateralSeparation || firstLane - secondLane || 1);
  const push = Math.min(3.2, 0.8 + (4.4 - distance) * 0.55);
  return {
    firstLane: firstLane + direction * push,
    secondLane: secondLane - direction * push,
    firstSpeed: Math.sign(firstSpeed) * Math.max(0, Math.abs(firstSpeed) * 0.72),
    secondSpeed: Math.sign(secondSpeed) * Math.max(0, Math.abs(secondSpeed) * 0.72),
    hit: true,
    cooldown: 0.8
  };
}
