import { tyreCompounds, vehicleHandling } from "./vehiclePhysics.js?v=incident-control-7";
import { PIT_LANE_OFFSET, PIT_TRANSITION_FRACTION } from "../tracks/circuits.js?v=incident-control-7";

const AI_BASE_CORNERING_G = 1.55;
const AI_AERO_GRIP = 0.0035;
const AI_BRAKING_G = 1.3;

export function initializeAiDrivers(drivers) {
  for (const [index, driver] of drivers.entries()) {
    driver.progress = driver.phase;
    driver.skill = 0.78 + (index % 5) * 0.045;
    driver.wetSkill = 0.55 + (index % 4) * 0.1;
    driver.aggression = 0.45 + (index % 4) * 0.13;
    driver.speed = 0;
    driver.decisionTimer = index * 0.17;
    driver.targetLane = driver.lane;
    driver.compound = "MEDIUM";
    driver.tyreWear = 0;
    driver.pitRequested = false;
    driver.pitState = "running";
    driver.pitTimer = 0;
    driver.pitStops = 0;
    driver.braking = false;
    driver.skid = 0;
    driver.damage = 0;
    driver.contactCooldown = 0;
  }
}

export function updateAiDrivers(drivers, {
  dt, track, trackLength, playerProgress, playerLane = 0, playerSpeed = 0, rain = 0, difficulty = 55,
  safetyCar = null
}) {
  if (!trackLength || dt <= 0) return;
  const difficultyScale = 0.72 + Math.max(0, Math.min(110, difficulty)) / 110 * 0.66;
  const traffic = drivers.map(driver => ({
    progress: driver.progress,
    lane: driver.lane,
    speed: driver.speed
  }));
  traffic.push({ progress: playerProgress, lane: playerLane, speed: playerSpeed, isPlayer: true });

  for (const driver of drivers) {
    if (driver.pitStops === 0) driver.compound = chooseAiCompound(rain);
    const turn = getTurnSeverity(track, driver.progress, trackLength);
    const compound = tyreCompounds[driver.compound];
    driver.tyreWear = Math.min(100, (driver.tyreWear || 0) +
      dt * (0.18 + driver.speed * 0.012) * compound.wear);
    if (driver.tyreWear >= 68) driver.pitRequested = true;
    const tireGrip = compound.grip + (compound.wetGrip - compound.grip) * rain;
    const baseSpeed = (35 + driver.skill * 23) * difficultyScale;
    const wetAdaptation = 1 - rain * (1 - driver.wetSkill) * 0.24;
    const tireAdaptation = rain > 0
      ? 1 - rain * (1 - tireGrip) * 0.22
      : driver.compound === "INTERMEDIATE" ? 0.9 : 1;
    const paceAdaptation = wetAdaptation * tireAdaptation;
    let targetSpeed = baseSpeed * paceAdaptation;
    const brakingDeceleration = Math.max(
      8,
      (AI_BRAKING_G * 9.81 + driver.speed ** 2 * AI_AERO_GRIP) * tireGrip
    );
    const previewDistance = Math.min(110, Math.max(50, driver.speed * 2.2));
    for (let distance = 0; distance <= previewDistance; distance += 8) {
      const previewTurn = getTurnSeverity(
        track,
        driver.progress + distance / trackLength,
        trackLength
      );
      const safeCornerSpeed = getCornerSpeed(previewTurn.curvature, tireGrip, baseSpeed);
      const safeSpeed = Math.sqrt(safeCornerSpeed ** 2 + 2 * brakingDeceleration * distance);
      targetSpeed = Math.min(targetSpeed, safeSpeed * paceAdaptation);
    }
    if (safetyCar?.active) {
      let gap = safetyCar.progress - driver.progress;
      gap -= Math.floor(gap);
      targetSpeed = Math.min(targetSpeed, safetyCar.speed + clamp(gap * trackLength * 0.18, 0, 7));
    }

    driver.decisionTimer -= dt;
    const closeTraffic = traffic.map(other => ({
      ...other,
      gap: longitudinalGap(other.progress, driver.progress)
    })).filter(other =>
      other.gap > 0.002 &&
      other.gap * trackLength < Math.max(30, driver.speed * 3.5 + 24)
    );
    const parkedPlayer = closeTraffic.find(other => other.isPlayer && other.speed < 1);
    if (driver.decisionTimer <= 0 || closeTraffic.some(other => other.speed < driver.speed * 0.55)) {
      driver.decisionTimer = 0.55 + (1 - driver.aggression) * 0.65;
      const idealLine = Math.max(-4.5, Math.min(4.5, -turn.direction * turn.severity * 3.2));
      if (parkedPlayer) {
        if (Math.abs(driver.targetLane - parkedPlayer.lane) < 6.2) {
          const nearbyCars = closeTraffic.filter(other =>
            !other.isPlayer && other.gap * trackLength < 40
          );
          driver.targetLane = [-7.4, 7.4].reduce((best, lane) => {
            const crowding = nearbyCars.filter(other => Math.abs(other.lane - lane) < 4.8).length;
            const cost = crowding * 100 + Math.abs(lane - driver.lane) * 0.08;
            return cost < best.cost ? { lane, cost } : best;
          }, { lane: driver.targetLane, cost: Infinity }).lane;
        }
      } else if (closeTraffic.some(other => Math.abs(other.lane - driver.lane) < 3.8)) {
        const options = [idealLine, -7.4, 7.4, -5.2, 5.2, 0];
        driver.targetLane = options.reduce((best, lane) => {
          const blocked = closeTraffic.filter(other =>
            Math.abs(other.lane - lane) < (other.isPlayer && other.speed < 1 ? 6.2 : 4.8)
          ).length;
          const preferredLineCost = Math.abs(lane - idealLine) * 0.18;
          const laneChangeCost = Math.abs(lane - driver.lane) * 0.08;
          const cost = blocked * 100 + preferredLineCost + laneChangeCost;
          return cost < best.cost ? { lane, cost } : best;
        }, { lane: driver.lane, cost: Infinity }).lane;
        const blockers = closeTraffic.filter(other =>
          Math.abs(other.lane - driver.targetLane) <
          (other.isPlayer && other.speed < 1 ? 6.2 : 4.8)
        );
        if (blockers.length) {
          const nearest = blockers.reduce((best, other) =>
            other.gap < best.gap ? other : best
          );
          const safeSpeed = nearest.speed + Math.max(0, (nearest.gap * trackLength - 5) * 0.65);
          targetSpeed = Math.min(targetSpeed, safeSpeed);
        }
      } else {
        driver.targetLane = idealLine;
      }
    }

    if (parkedPlayer) {
      const distance = parkedPlayer.gap * trackLength;
      if (Math.abs(driver.lane - parkedPlayer.lane) < 5.5 && distance < driver.speed * 1.2 + 16) {
        const safeSpeed = Math.sqrt(24 * Math.max(0, distance - 10));
        targetSpeed = Math.min(targetSpeed, safeSpeed);
      }
    }

    let laneChangeRate = 3;
    const pit = getAiPitTarget(driver, track, trackLength, rain);
    if (pit) {
      driver.targetLane = pit.lane;
      laneChangeRate = 7;
      if (pit.speedLimit !== null) targetSpeed = Math.min(targetSpeed, pit.speedLimit);
      if (pit.startService) {
        driver.pitState = "service";
        driver.pitTimer = 4.5;
        driver.speed = 0;
        driver.progress = Math.floor(driver.progress) + pit.boxProgress;
        driver.lane = pit.lane;
        placeAiDriver(driver, track);
        driver.mesh.userData.setBraking?.(false, 0, dt);
        continue;
      }
    }

    if (driver.pitState === "service") {
      driver.pitTimer = Math.max(0, driver.pitTimer - dt);
      driver.speed = 0;
      driver.lane = getPitLaneCenter(track, driver.progress - Math.floor(driver.progress));
      placeAiDriver(driver, track);
      driver.mesh.userData.setBraking?.(false, 0, dt);
      if (driver.pitTimer === 0) {
        driver.pitStops++;
        driver.tyreWear = 0;
        driver.compound = chooseAiCompound(rain);
        driver.pitRequested = false;
        driver.pitState = "exit";
      }
      continue;
    }

    const speedDifference = targetSpeed - driver.speed;
    const accelerationLimit = 12.5 * Math.max(0.15, 1 - driver.speed / vehicleHandling.maxSpeed);
    driver.braking = speedDifference < -0.4 && driver.speed > 5;
    driver.speed += clamp(
      speedDifference,
      -brakingDeceleration * dt,
      accelerationLimit * dt
    );
    const grade = track.tangentAt(driver.progress).y;
    driver.speed = Math.max(
      0,
      Math.min(vehicleHandling.maxSpeed, driver.speed - 9.81 * Math.max(-0.35, Math.min(0.35, grade)) * dt)
    );
    const previousLane = driver.lane;
    driver.lane += clamp(driver.targetLane - driver.lane, -laneChangeRate * dt, laneChangeRate * dt);
    const lateralSpeed = (driver.lane - previousLane) / dt;
    driver.progress += driver.speed * dt / trackLength;
    const point = track.centerAt(driver.progress);
    const side = track.sideAt(driver.progress);
    const tangent = track.tangentAt(driver.progress);
    driver.mesh.position.set(
      point.x + side.x * driver.lane,
      point.y + 0.04,
      point.z + side.z * driver.lane
    );
    driver.mesh.rotation.order = "YXZ";
    driver.mesh.rotation.x = Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z));
    const lateralDemand = driver.speed ** 2 * Math.abs(turn.curvature);
    const gripLimit = (AI_BASE_CORNERING_G * 9.81 + driver.speed ** 2 * AI_AERO_GRIP) * tireGrip;
    driver.skid = clamp((lateralDemand / Math.max(gripLimit, 1) - 0.92) * 0.55, 0, 0.2);
    const laneSteering = clamp((driver.targetLane - driver.lane) * 0.08, -0.25, 0.25);
    const cornerSteering = Math.atan(vehicleHandling.wheelbase * turn.curvature) /
      vehicleHandling.maxSteeringAngle;
    driver.mesh.rotation.y = Math.atan2(-tangent.x, -tangent.z) +
      Math.atan2(-lateralSpeed, Math.max(driver.speed, 4)) + turn.direction * driver.skid;
    driver.mesh.rotation.z = clamp(
      -turn.direction * lateralDemand / Math.max(9.81 * tireGrip, 1) * 0.012,
      -0.06,
      0.06
    );
    driver.mesh.userData.setSteering?.(clamp(cornerSteering + laneSteering, -1, 1));
    driver.mesh.userData.setBraking?.(
      driver.braking,
      driver.speed / vehicleHandling.maxSpeed,
      dt
    );
  }
}

export function getTurnSeverity(track, progress, trackLength = 1000) {
  const before = track.tangentAt(progress - 0.006);
  const after = track.tangentAt(progress + 0.006);
  const cross = before.z * after.x - before.x * after.z;
  const dot = Math.max(-1, Math.min(1, before.x * after.x + before.z * after.z));
  const angle = Math.atan2(cross, dot);
  const curvature = angle / Math.max(1, trackLength * 0.012);
  return {
    severity: Math.min(1, Math.abs(curvature) / 0.02),
    direction: Math.sign(curvature),
    curvature
  };
}

function getAiPitTarget(driver, track, trackLength, rain) {
  if (!Number.isFinite(track.pitStart) || !Number.isFinite(track.pitEnd) ||
      track.pitEnd <= track.pitStart) return null;

  const fraction = driver.progress - Math.floor(driver.progress);
  const boxProgress = (track.pitStart + track.pitEnd) * 0.5;
  const distanceToEntry = ((track.pitStart - fraction + 1) % 1) * trackLength;
  if (driver.pitRequested && driver.pitState === "running" && distanceToEntry <= 190) {
    driver.pitState = "approach";
  }

  if (driver.pitState === "approach" &&
      fraction >= track.pitStart && fraction <= track.pitEnd) {
    driver.pitState = "lane";
  }
  if ((driver.pitState === "lane" || driver.pitState === "exit") &&
      fraction > track.pitEnd) {
    driver.pitState = "merge";
  }
  if (driver.pitState === "merge") {
    const turn = getTurnSeverity(track, driver.progress, trackLength);
    driver.targetLane = Math.max(-4.5, Math.min(4.5, -turn.direction * turn.severity * 3.2));
    if (Math.abs(driver.lane) < 1.6) driver.pitState = "running";
    return { lane: driver.targetLane, speedLimit: null, startService: false };
  }
  if (driver.pitState !== "approach" && driver.pitState !== "lane" &&
      driver.pitState !== "exit") return null;

  const lane = getPitLaneCenter(track, fraction);
  const onPitRoad = fraction >= track.pitStart && fraction <= track.pitEnd;
  if (driver.pitState === "lane" && fraction > boxProgress) {
    const distancePastBox = (fraction - boxProgress) * trackLength;
    if (distancePastBox <= 4 && driver.speed <= 6) {
      return { lane, speedLimit: 0, startService: true, boxProgress };
    }
    driver.pitState = "merge";
    return { lane, speedLimit: 80 / 3.6, startService: false };
  }

  let speedLimit = onPitRoad ? 80 / 3.6 : null;
  const distanceToBox = ((boxProgress - fraction + 1) % 1) * trackLength;
  if (driver.pitState === "lane" && distanceToBox < trackLength * 0.5) {
    speedLimit = Math.min(speedLimit, Math.sqrt(2 * 8 * Math.max(0, distanceToBox)));
    if (distanceToBox <= 1.5 && driver.speed <= 1.4) {
      return { lane, speedLimit: 0, startService: true, boxProgress };
    }
  }

  return { lane, speedLimit, startService: false, boxProgress };
}

function getPitLaneCenter(track, fraction) {
  if (fraction < track.pitStart || fraction > track.pitEnd) return 0;
  const along = (fraction - track.pitStart) / (track.pitEnd - track.pitStart);
  const transition = Math.min(
    smoothStep(along / PIT_TRANSITION_FRACTION),
    smoothStep((1 - along) / PIT_TRANSITION_FRACTION)
  );
  return -(track.pitLaneOffset ?? PIT_LANE_OFFSET) * transition;
}

function chooseAiCompound(rain) {
  return rain > 0.67 ? "WET" : rain > 0.18 ? "INTERMEDIATE" : "HARD";
}

function placeAiDriver(driver, track) {
  const point = track.centerAt(driver.progress);
  const side = track.sideAt(driver.progress);
  const tangent = track.tangentAt(driver.progress);
  driver.mesh.position.set(
    point.x + side.x * driver.lane,
    point.y + 0.04,
    point.z + side.z * driver.lane
  );
  driver.mesh.rotation.order = "YXZ";
  driver.mesh.rotation.x = Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z));
  driver.mesh.rotation.y = Math.atan2(-tangent.x, -tangent.z);
  driver.mesh.rotation.z = 0;
}

function getCornerSpeed(curvature, grip, maximumSpeed) {
  const effectiveCurvature = Math.abs(curvature) - AI_AERO_GRIP * grip;
  if (effectiveCurvature <= 0.001) return maximumSpeed;
  return Math.min(
    maximumSpeed,
    Math.sqrt(AI_BASE_CORNERING_G * 9.81 * grip / effectiveCurvature)
  );
}

function longitudinalGap(otherProgress, ownProgress) {
  let gap = otherProgress - ownProgress;
  return gap - Math.floor(gap + 0.5);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function smoothStep(value) {
  const amount = clamp(value, 0, 1);
  return amount * amount * (3 - 2 * amount);
}
