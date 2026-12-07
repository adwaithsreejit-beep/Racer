import { resolveVehiclePairContact } from "./collisions.js?v=incident-control-7";

const CONTACT_DISTANCE = 4.4;

export function calculateCrashDamage(impactSpeed, closingSpeed) {
  return Math.round(12 + Math.min(90, Math.abs(impactSpeed)) * 0.28 +
    Math.min(80, Math.abs(closingSpeed)) * 0.65);
}

export function updateAiContacts(drivers, track, dt) {
  const incidents = [];
  for (const driver of drivers) {
    driver.contactCooldown = Math.max(0, (driver.contactCooldown || 0) - dt);
  }

  for (let firstIndex = 0; firstIndex < drivers.length; firstIndex++) {
    const first = drivers[firstIndex];
    for (let secondIndex = firstIndex + 1; secondIndex < drivers.length; secondIndex++) {
      const second = drivers[secondIndex];
      if (first.contactCooldown > 0 || second.contactCooldown > 0) continue;
      const dx = first.mesh.position.x - second.mesh.position.x;
      const dz = first.mesh.position.z - second.mesh.position.z;
      if (Math.hypot(dx, dz) >= CONTACT_DISTANCE) continue;

      const side = track.sideAt((first.progress + second.progress) / 2);
      const firstImpactSpeed = Math.abs(first.speed);
      const secondImpactSpeed = Math.abs(second.speed);
      const closingSpeed = Math.abs(firstImpactSpeed - secondImpactSpeed);
      const contact = resolveVehiclePairContact(
        first.mesh.position,
        second.mesh.position,
        first.lane,
        second.lane,
        first.speed,
        second.speed,
        side
      );
      if (!contact.hit) continue;

      first.lane = contact.firstLane;
      second.lane = contact.secondLane;
      first.speed = contact.firstSpeed;
      second.speed = contact.secondSpeed;
      first.contactCooldown = contact.cooldown;
      second.contactCooldown = contact.cooldown;
      const damage = calculateCrashDamage(Math.max(firstImpactSpeed, secondImpactSpeed), closingSpeed);
      applyDamage(first, damage);
      applyDamage(second, damage);
      placeDriver(first, track);
      placeDriver(second, track);
      first.mesh.userData.setBraking?.(true, first.speed / 97, dt);
      second.mesh.userData.setBraking?.(true, second.speed / 97, dt);
      incidents.push({
        progress: Math.max(first.progress, second.progress),
        damage,
        impactSpeed: Math.max(firstImpactSpeed, secondImpactSpeed),
        closingSpeed,
        severe: Math.max(firstImpactSpeed, secondImpactSpeed) >= 40 && closingSpeed >= 24
      });
    }
  }
  return incidents;
}

function applyDamage(driver, damage) {
  driver.damage = Math.min(100, (driver.damage || 0) + damage);
}

function placeDriver(driver, track) {
  const point = track.centerAt(driver.progress);
  const side = track.sideAt(driver.progress);
  driver.mesh.position.set(
    point.x + side.x * driver.lane,
    point.y + 0.04,
    point.z + side.z * driver.lane
  );
}
