import assert from "node:assert/strict";
import { test } from "node:test";
import { stepVehicle, tyreCompounds } from "../src/race/vehiclePhysics.js";
import { TRACK_COLLISION_LIMIT } from "../src/tracks/circuits.js";

function makeCar() {
  return {
    speed: 40,
    heading: 0,
    position: {
      x: 0,
      y: 0,
      z: 0,
      copy(point) { this.x = point.x; this.y = point.y; this.z = point.z; return this; },
      addScaledVector(vector, amount) {
        this.x += vector.x * amount;
        this.y += vector.y * amount;
        this.z += vector.z * amount;
        return this;
      }
    },
    steeringAngle: 0,
    damage: 0,
    tyreWear: 0,
    barrierCooldown: 0,
    progress: 0.2
  };
}

const flatTrack = {
  width: 23,
  pitStart: 0.9,
  pitEnd: 0.98,
  project(position, progress) {
    return {
      point: { x: position.x, y: 0, z: position.z },
      tangent: { x: 1, y: 0, z: 0 },
      side: { x: 0, y: 0, z: 1 },
      progress,
      lateral: 0
    };
  }
};

test("intermediates give more wet grip and last longer than slicks in heavy rain", () => {
  const soft = makeCar();
  const intermediate = makeCar();
  const controls = {
    throttle: true,
    steer: 1,
    compound: "SOFT",
    weatherGrip: 0.74,
    weatherWear: 1.18,
    rain: 0.82
  };
  stepVehicle(soft, controls, 1 / 60, flatTrack);
  stepVehicle(intermediate, { ...controls, compound: "INTERMEDIATE" }, 1 / 60, flatTrack);

  assert.ok(intermediate.heading > soft.heading);
  assert.ok(intermediate.tyreWear < soft.tyreWear);
  assert.ok(tyreCompounds.WET.wetGrip > tyreCompounds.INTERMEDIATE.wetGrip);
});

test("partial throttle produces less acceleration than a full pedal input", () => {
  const partialThrottle = makeCar();
  const fullThrottle = makeCar();
  for (let i = 0; i < 60; i++) {
    stepVehicle(partialThrottle, { throttle: 0.35, compound: "MEDIUM" }, 1 / 60, flatTrack);
    stepVehicle(fullThrottle, { throttle: 1, compound: "MEDIUM" }, 1 / 60, flatTrack);
  }
  assert.ok(partialThrottle.speed > 40);
  assert.ok(partialThrottle.speed < fullThrottle.speed);
});

test("track projection follows the predicted forward movement", () => {
  const car = makeCar();
  const track = {
    ...flatTrack,
    length: 1000,
    project(position, expectedProgress) {
      return {
        point: { x: position.x, y: 0, z: position.z },
        tangent: { x: 1, y: 0, z: 0 },
        side: { x: 0, y: 0, z: 1 },
        progress: expectedProgress,
        lateral: 0
      };
    }
  };
  stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 1 / 60, track);

  assert.ok(car.progress > 0.2);
});

test("slope gravity slows a climb and accelerates a descent", () => {
  const makeSlopeTrack = slope => {
    const tangent = { x: 0, y: slope, z: -Math.sqrt(1 - slope * slope) };
    return {
      ...flatTrack,
      length: 1000,
      tangentAt() { return tangent; },
      project(position, progress) {
        return {
          point: { x: position.x, y: 0, z: position.z },
          tangent,
          side: { x: 1, y: 0, z: 0 },
          progress,
          lateral: 0
        };
      }
    };
  };
  const levelCar = makeCar();
  const climbingCar = makeCar();
  const descendingCar = makeCar();
  const coast = { throttle: 0, compound: "MEDIUM" };

  stepVehicle(levelCar, coast, 0.1, makeSlopeTrack(0));
  stepVehicle(climbingCar, coast, 0.1, makeSlopeTrack(0.12));
  stepVehicle(descendingCar, coast, 0.1, makeSlopeTrack(-0.12));

  assert.ok(climbingCar.speed < levelCar.speed);
  assert.ok(descendingCar.speed > levelCar.speed);
});

test("slope movement uses horizontal run while lap progress follows road distance", () => {
  const grade = 0.12;
  const tangent = { x: 0, y: grade, z: -Math.sqrt(1 - grade * grade) };
  const slopeTrack = {
    ...flatTrack,
    length: 1000,
    tangentAt() { return tangent; },
    project(position, progress) {
      return {
        point: { x: position.x, y: 0, z: position.z },
        tangent,
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: 0
      };
    }
  };
  const levelCar = makeCar();
  const climbingCar = makeCar();
  const dt = 0.04;
  stepVehicle(levelCar, { throttle: 0, compound: "MEDIUM" }, dt, flatTrack);
  stepVehicle(climbingCar, { throttle: 0, compound: "MEDIUM" }, dt, slopeTrack);

  assert.ok(Math.abs(climbingCar.position.z) < Math.abs(levelCar.position.z));
  assert.ok(Math.abs(climbingCar.progress - 0.2 - climbingCar.speed * dt / slopeTrack.length) < 1e-8);
});

test("the car holds position at rest on a grade until throttle is applied", () => {
  const car = makeCar();
  car.speed = 0;
  const grade = 0.18;
  const tangent = { x: 0, y: grade, z: -Math.sqrt(1 - grade * grade) };
  const slopeTrack = {
    ...flatTrack,
    tangentAt() { return tangent; },
    project(position, progress) {
      return {
        point: { x: position.x, y: 0, z: position.z },
        tangent,
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: 0
      };
    }
  };
  for (let i = 0; i < 120; i++) {
    stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 1 / 60, slopeTrack);
  }

  assert.equal(car.speed, 0);
  assert.equal(car.progress, 0.2);
});

test("the dedicated pit lane enforces an 80 km/h speed limit", () => {
  const car = makeCar();
  car.speed = 40;
  const pitLaneTrack = {
    ...flatTrack,
    length: 600,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress: 0.92,
        lateral: -18
      };
    }
  };
  const result = stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 1 / 60, pitLaneTrack);

  assert.equal(result.inPitLane, true);
  assert.ok(Math.abs(car.speed) <= 80 / 3.6);
});

test("the marked pit road behaves like pavement rather than gravel", () => {
  const car = makeCar();
  car.speed = 20;
  car.progress = 0.5;
  car.lane = -18;
  car.position.x = -18;
  const pitRoadTrack = {
    ...flatTrack,
    pitStart: 0.4,
    pitEnd: 0.6,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };
  stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 0.04, pitRoadTrack);

  assert.ok(car.speed > 19.9);
});

test("the pit road remains drivable while its entry gradually branches away", () => {
  const car = makeCar();
  car.progress = 0.42;
  car.lane = -8;
  car.position.x = -8;
  const pitRoadTrack = {
    ...flatTrack,
    pitStart: 0.4,
    pitEnd: 0.6,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };

  const result = stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 0.04, pitRoadTrack);

  assert.equal(result.inPitLane, true);
  assert.ok(car.speed > 19.9);
});

test("the car is corrected inward at the visible guardrail boundary", () => {
  const car = makeCar();
  car.speed = 30;
  car.position.x = TRACK_COLLISION_LIMIT + 2;
  const edgeTrack = {
    ...flatTrack,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };

  const result = stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 1 / 60, edgeTrack);

  assert.equal(result.barrierHit, true);
  assert.ok(car.lane <= TRACK_COLLISION_LIMIT);
  assert.ok(car.lane > 0);
});

test("gravel runoff reduces speed more than the racing surface", () => {
  const track = {
    ...flatTrack,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };
  const racingCar = makeCar();
  const gravelCar = makeCar();
  racingCar.speed = gravelCar.speed = 28;
  gravelCar.position.x = 17;
  gravelCar.lane = 17;
  stepVehicle(racingCar, { throttle: 0, compound: "MEDIUM" }, 0.04, track);
  stepVehicle(gravelCar, { throttle: 0, compound: "MEDIUM" }, 0.04, track);

  assert.ok(gravelCar.speed < racingCar.speed);
});

test("the car can steer back onto the track and accelerate after a barrier impact", () => {
  const car = makeCar();
  car.speed = 30;
  car.position.x = TRACK_COLLISION_LIMIT + 2;
  const edgeTrack = {
    ...flatTrack,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };

  stepVehicle(car, { throttle: 0, compound: "MEDIUM" }, 1 / 60, edgeTrack);
  for (let i = 0; i < 360 && car.lane >= edgeTrack.width / 2; i++) {
    stepVehicle(car, { throttle: 1, steer: 1, compound: "MEDIUM" }, 1 / 60, edgeTrack);
  }

  assert.ok(car.lane < edgeTrack.width / 2);
  assert.ok(car.speed > 0);
});

test("full steering produces an easy, predictable low-speed turn", () => {
  const turningCar = makeCar();
  turningCar.speed = 20;
  for (let i = 0; i < 12; i++) {
    stepVehicle(turningCar, { throttle: false, steer: 1, compound: "MEDIUM" }, 1 / 60, flatTrack);
  }
  assert.ok(turningCar.heading > 0.15);
});

test("steering authority remains responsive at speed", () => {
  const turningCar = makeCar();
  turningCar.speed = 45;
  for (let i = 0; i < 12; i++) {
    stepVehicle(turningCar, { throttle: false, steer: 1, compound: "MEDIUM" }, 1 / 60, flatTrack);
  }
  assert.ok(turningCar.heading > 0.13);
});

test("edge recovery stays gentle after the steering adjustment", () => {
  const edgeCar = makeCar();
  edgeCar.speed = 20;
  edgeCar.position.x = 12;
  const edgeTrack = {
    ...flatTrack,
    project(position, progress) {
      return {
        point: { x: 0, y: 0, z: 0 },
        tangent: { x: 0, y: 0, z: -1 },
        side: { x: 1, y: 0, z: 0 },
        progress,
        lateral: position.x
      };
    }
  };
  const result = stepVehicle(edgeCar, { throttle: false, steer: 0, compound: "MEDIUM" }, 1 / 60, edgeTrack);
  assert.ok(edgeCar.lane < 13);
  assert.equal(result.barrierHit, false);
});
