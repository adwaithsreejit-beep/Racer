import { resolveBarrierCollision } from "./collisions.js?v=incident-control-7";
import {
  GRAVEL_RUNOFF_INNER_EDGE,
  PIT_LANE_OFFSET,
  PIT_TRANSITION_FRACTION,
  TRACK_COLLISION_LIMIT
} from "../tracks/circuits.js?v=incident-control-7";

const MAX_SPEED = 97;
const MAX_REVERSE_SPEED = 13.9;
const REVERSE_ACCELERATION = 5.5;
const WHEELBASE = 3.6;
const MAX_STEERING_ANGLE = .55;
const BASE_CORNERING_G = 2.5;
const DOWNFORCE_COEFFICIENT = .004;

export const tyreCompounds = Object.freeze({
  SOFT: Object.freeze({ grip: 1.06, wetGrip: 0.62, wear: 1.34, wetWear: 1.58 }),
  MEDIUM: Object.freeze({ grip: 1, wetGrip: 0.78, wear: 1, wetWear: 1.22 }),
  HARD: Object.freeze({ grip: 0.95, wetGrip: 0.84, wear: 0.76, wetWear: 1.02 }),
  INTERMEDIATE: Object.freeze({ grip: 0.9, wetGrip: 1.15, wear: 1.18, wetWear: 0.84 }),
  WET: Object.freeze({ grip: 0.76, wetGrip: 1.2, wear: 1.28, wetWear: 0.78 })
});

export function stepVehicle(vehicle, controls, deltaTime, track) {
  const dt = Math.min(deltaTime, .04);
  let speedMagnitude = Math.abs(vehicle.speed);
  const previousLane = vehicle.lane || 0;
  const previousProgressInLap = vehicle.progress - Math.floor(vehicle.progress);
  const previousPitLaneOffset = track.pitLaneOffset ?? PIT_LANE_OFFSET;
  const previousPitLaneCenter = getPitLaneCenter(track, previousProgressInLap, previousPitLaneOffset);
  const onPitRoad = previousProgressInLap >= track.pitStart &&
    previousProgressInLap <= track.pitEnd &&
    Math.abs(previousLane - previousPitLaneCenter) <= 4.2;
  const gravelDepth = onPitRoad ? 0 : clamp(
    (Math.abs(previousLane) - GRAVEL_RUNOFF_INNER_EDGE) /
      (TRACK_COLLISION_LIMIT - GRAVEL_RUNOFF_INNER_EDGE),
    0,
    1
  );
  const steer = controls.steer ?? 0;
  const braking = controls.brake ?? false;
  const reverse = controls.reverse ?? false;
  const compound = tyreCompounds[controls.compound || vehicle.compound || "SOFT"] || tyreCompounds.SOFT;
  const weatherGrip = controls.weatherGrip ?? 1;
  const weatherWear = controls.weatherWear ?? 1;
  const rain = Math.max(0, Math.min(1, controls.rain ?? 0));
  const compoundGrip = compound.grip + (compound.wetGrip - compound.grip) * rain;
  const compoundWear = compound.wear + (compound.wetWear - compound.wear) * rain;
  const surfaceGrip = controls.surfaceGrip ?? 1;
  const progressTangent = track.tangentAt?.(vehicle.progress);
  const trackHorizontalScale = progressTangent
    ? Math.hypot(progressTangent.x, progressTangent.z)
    : 1;
  const grade = progressTangent
    ? clamp(progressTangent.y, -0.35, 0.35)
    : 0;
  const slopeAlignment = progressTangent && trackHorizontalScale > 0
    ? (-Math.sin(vehicle.heading) * progressTangent.x - Math.cos(vehicle.heading) * progressTangent.z) /
      trackHorizontalScale
    : 1;
  vehicle.tyreWear = Math.min(100, (vehicle.tyreWear || 0) + dt *
    (.18 + speedMagnitude * .012 + Math.abs(steer) * .45) * compoundWear * weatherWear);
  const tyreGrip = Math.max(.62, 1 - vehicle.tyreWear * .0038);
  const grip = Math.max(
    .3,
    (1 - vehicle.damage / 150) * compoundGrip * weatherGrip * tyreGrip * surfaceGrip *
      (1 - gravelDepth * .42)
  );
  const maxSpeed = controls.straightMode ? MAX_SPEED + 7 : MAX_SPEED;
  const paceSpeedLimit = Number.isFinite(controls.paceSpeedLimit)
    ? Math.max(0, controls.paceSpeedLimit)
    : Infinity;
  const paceLimitReached = vehicle.speed > 0 && vehicle.speed >= paceSpeedLimit;
  if (paceLimitReached) {
    vehicle.speed = Math.max(paceSpeedLimit, vehicle.speed - 18 * dt);
  } else if (braking) {
    if (vehicle.speed > 0) {
      vehicle.speed = Math.max(0, vehicle.speed - 30 * dt);
    } else if (reverse) {
      vehicle.speed = Math.max(-MAX_REVERSE_SPEED, vehicle.speed - REVERSE_ACCELERATION * dt);
    } else {
      vehicle.speed = Math.min(0, vehicle.speed + 30 * dt);
    }
  } else {
    const throttle = controls.throttle === true ? 1 : clamp(Number(controls.throttle) || 0, 0, 1);
    const hillHold = throttle === 0 && speedMagnitude < 0.35;
    const traction = Math.max(.52, 1 - Math.abs(steer) * Math.min(1, speedMagnitude / 38) * .36);
    const ersPower = controls.ersBattery > 0
      ? controls.ersMode === 2 ? 1.8 : controls.ersMode === 1 ? .65 : 0
      : 0;
    const electricBoost = controls.overtake ? 4.2 : ersPower;
    const throttleAcceleration = throttle
      ? (12.5 * Math.pow(throttle, 1.35) * traction / (controls.fuelMassFactor ?? 1) +
        electricBoost * (controls.wetDeploymentFactor ?? 1)) * (1 - speedMagnitude / maxSpeed)
      : 0;
    const slopeAcceleration = hillHold ? 0 : -9.81 * grade * slopeAlignment;
    const aeroDrag = controls.straightMode ? .72 : 1;
    const gravelDrag = gravelDepth * (2.5 + gravelDepth * 8.5);
    const rollingAndAeroDrag = .18 + speedMagnitude * .004 +
      speedMagnitude * speedMagnitude * .00016 * aeroDrag + gravelDrag;
    const dragDelta = Math.min(speedMagnitude, rollingAndAeroDrag * dt);
    if (hillHold) vehicle.speed = 0;
    else vehicle.speed += (throttleAcceleration + slopeAcceleration) * dt - Math.sign(vehicle.speed) * dragDelta;
    vehicle.speed = Math.max(-MAX_REVERSE_SPEED, Math.min(maxSpeed, vehicle.speed));
  }
  speedMagnitude = Math.abs(vehicle.speed);

  const speedSensitiveAngle = MAX_STEERING_ANGLE / (1 + speedMagnitude * .045);
  const targetSteer = steer * speedSensitiveAngle;
  const steeringResponse = 1 - Math.exp(-dt * (speedMagnitude < 8 ? 8 : 9));
  vehicle.steeringAngle += (targetSteer - vehicle.steeringAngle) * steeringResponse;
  const requestedYawRate = vehicle.speed / WHEELBASE * Math.tan(vehicle.steeringAngle) * grip;
  const downforce = controls.straightMode ? 0.9 : 1.35;
  const maximumLateralAcceleration = grip * (
    BASE_CORNERING_G * 9.81 + speedMagnitude ** 2 * DOWNFORCE_COEFFICIENT * downforce
  );
  const gripYawLimit = maximumLateralAcceleration / Math.max(speedMagnitude, 4);
  const yawRate = gripYawLimit * Math.tanh(requestedYawRate / Math.max(gripYawLimit, 0.001));
  vehicle.heading = Math.atan2(
    Math.sin(vehicle.heading + yawRate * dt),
    Math.cos(vehicle.heading + yawRate * dt)
  );

  const forwardX = -Math.sin(vehicle.heading);
  const forwardZ = -Math.cos(vehicle.heading);
  vehicle.position.x += forwardX * vehicle.speed * trackHorizontalScale * dt;
  vehicle.position.z += forwardZ * vehicle.speed * trackHorizontalScale * dt;

  const forwardAlignment = progressTangent && trackHorizontalScale > 0
    ? (forwardX * progressTangent.x + forwardZ * progressTangent.z) / trackHorizontalScale
    : 1;
  const expectedProgress = track.length > 0
    ? vehicle.progress + vehicle.speed * forwardAlignment * dt / track.length
    : vehicle.progress;
  const projection = track.project(vehicle.position, expectedProgress);
  vehicle.position.y = projection.point.y || 0;
  vehicle.progress = unwrapProgress(projection.progress, vehicle.progress);
  vehicle.lane = projection.lateral;
  vehicle.barrierCooldown = Math.max(0, vehicle.barrierCooldown - dt);

  const progressInLap = vehicle.progress - Math.floor(vehicle.progress);
  const inPitEntry = progressInLap >= track.pitStart && progressInLap <= track.pitEnd;
  const pitLaneOffset = track.pitLaneOffset ?? PIT_LANE_OFFSET;
  const pitLaneCenter = getPitLaneCenter(track, progressInLap, pitLaneOffset);
  const inPitLane = inPitEntry && Math.abs(vehicle.lane - pitLaneCenter) <= 4.2;
  if (inPitLane && speedMagnitude > 80 / 3.6) {
    vehicle.speed = Math.sign(vehicle.speed) * (80 / 3.6);
    speedMagnitude = Math.abs(vehicle.speed);
  }
  let barrierHit = false;
  if (inPitEntry && vehicle.lane < -track.width / 2) {
    const pitWallLimit = pitLaneOffset + 3.8;
    const pitSafeLimit = pitLaneOffset + 2.8;
    const collision = resolveBarrierCollision(
      vehicle.lane,
      speedMagnitude,
      track.width,
      dt,
      vehicle.barrierCooldown,
      pitWallLimit,
      pitSafeLimit
    );
    const speedDirection = Math.sign(vehicle.speed);
    vehicle.speed = speedDirection * collision.speed;
    vehicle.barrierCooldown = collision.cooldown;
    barrierHit = collision.hit;
    if (collision.lane !== vehicle.lane) {
      vehicle.lane = collision.lane;
      vehicle.position.copy(projection.point).addScaledVector(projection.side, vehicle.lane);
    }
  } else if (!inPitEntry || vehicle.lane >= 0) {
    const assistStart = TRACK_COLLISION_LIMIT - 2;
    const assistEnd = TRACK_COLLISION_LIMIT;
    const assistStrength = clamp(
      (Math.abs(vehicle.lane) - assistStart) / (assistEnd - assistStart),
      0,
      1
    );
    if (assistStrength > 0) {
      const correction = Math.min(
        Math.abs(vehicle.lane) - assistStart,
        dt * (0.35 + speedMagnitude * 0.02) * assistStrength
      );
      vehicle.lane -= Math.sign(vehicle.lane) * correction;
      vehicle.position.copy(projection.point).addScaledVector(projection.side, vehicle.lane);
      projection.lateral = vehicle.lane;
    }

    const speedDirection = Math.sign(vehicle.speed);
    const collision = resolveBarrierCollision(
      vehicle.lane,
      speedMagnitude,
      track.width,
      dt,
      vehicle.barrierCooldown,
      TRACK_COLLISION_LIMIT,
      TRACK_COLLISION_LIMIT - 0.8
    );
    vehicle.speed = speedDirection * collision.speed;
    vehicle.barrierCooldown = collision.cooldown;
    barrierHit = collision.hit;
    if (collision.lane !== vehicle.lane) {
      vehicle.lane = collision.lane;
      vehicle.position.copy(projection.point).addScaledVector(projection.side, vehicle.lane);
    }
  }

  return {
    projection,
    forward: { x: forwardX, z: forwardZ },
    inPitLane,
    barrierHit
  };
}

function unwrapProgress(progress, previousProgress) {
  let delta = progress - (previousProgress - Math.floor(previousProgress));
  if (delta < -.5) delta += 1;
  else if (delta > .5) delta -= 1;
  return previousProgress + delta;
}

function getPitLaneCenter(track, fraction, pitLaneOffset) {
  if (fraction < track.pitStart || fraction > track.pitEnd) return 0;
  const along = (fraction - track.pitStart) / (track.pitEnd - track.pitStart);
  const transition = Math.min(
    smoothStep(along / PIT_TRANSITION_FRACTION),
    smoothStep((1 - along) / PIT_TRANSITION_FRACTION)
  );
  return -pitLaneOffset * transition;
}

function smoothStep(value) {
  const amount = clamp(value, 0, 1);
  return amount * amount * (3 - 2 * amount);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export const vehicleHandling = Object.freeze({
  maxSpeed: MAX_SPEED,
  maxReverseSpeed: MAX_REVERSE_SPEED,
  wheelbase: WHEELBASE,
  maxSteeringAngle: MAX_STEERING_ANGLE,
  maxLateralG: BASE_CORNERING_G,
  downforceCoefficient: DOWNFORCE_COEFFICIENT
});
