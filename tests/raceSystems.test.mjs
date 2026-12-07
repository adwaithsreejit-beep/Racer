import assert from "node:assert/strict";
import { test } from "node:test";
import { createRaceSystems, isStraightLineZone, updateRaceSystems } from "../src/race/raceSystems.js";

test("straight-line aero requires a mapped zone, full throttle, and no braking", () => {
  const systems = createRaceSystems();
  const input = {
    dt: 1 / 60, speed: 50, throttle: 1, braking: false, steer: 0,
    progress: 0.9, weatherGrip: 1
  };
  assert.equal(isStraightLineZone(.9), true);
  assert.equal(updateRaceSystems(systems, input).straightMode, true);
  assert.equal(updateRaceSystems(systems, { ...input, throttle: 0.89 }).straightMode, false);
  assert.equal(updateRaceSystems(systems, { ...input, braking: true }).straightMode, false);
  assert.equal(isStraightLineZone(.6), false);
});

test("overtake unlocks for the following lap only at a qualifying detection gap", () => {
  const systems = createRaceSystems();
  const input = { dt: .1, speed: 50, throttle: 1, braking: false, steer: 0, weatherGrip: 1 };
  const locked = updateRaceSystems(systems, { ...input, progress: .85, detectionGap: 1.01 });
  assert.equal(locked.overtakeUnlocked, false);
  updateRaceSystems(systems, { ...input, progress: .85, detectionGap: 1 });
  const beforeNextLap = updateRaceSystems(systems, {
    ...input, progress: .99, detectionGap: 0, overtakeButton: true
  });
  assert.equal(beforeNextLap.overtakeActive, false);
  const nextLap = updateRaceSystems(systems, {
    ...input, progress: 1.1, detectionGap: Infinity, overtakeButton: true
  });
  assert.equal(nextLap.overtakeUnlocked, true);
  assert.equal(nextLap.overtakeActive, true);
  assert.ok(nextLap.battery < 100);
});

test("fuel burns, tyres heat, and braking regenerates the ERS battery", () => {
  const systems = createRaceSystems();
  systems.battery = 20;
  const beforeFuel = systems.fuelKg;
  const beforeCore = systems.tyreCoreTemp;
  const result = updateRaceSystems(systems, {
    dt: 1, speed: 65, throttle: 1, braking: true, steer: .2,
    weatherGrip: .8, rain: .5, progress: .2
  });
  assert.ok(systems.fuelKg < beforeFuel);
  assert.ok(systems.tyreSurfaceTemp > 82);
  assert.ok(systems.tyreCoreTemp > beforeCore);
  assert.ok(systems.battery > 20);
  assert.ok(result.fuelMassFactor > 1);
  assert.ok(result.wetDeploymentFactor < 1);
});

test("straight-line and detection zones follow the selected circuit rules", () => {
  const systems = createRaceSystems(12, {
    straightZones: [[0.2, 0.3]],
    detectionZones: [[0.4, 0.42]]
  });
  const input = {
    dt: 0.1, speed: 50, throttle: 1, braking: false, steer: 0,
    weatherGrip: 1, progress: 0.25
  };
  assert.equal(updateRaceSystems(systems, input).straightMode, true);
  assert.equal(updateRaceSystems(systems, { ...input, progress: 0.9 }).straightMode, false);
  updateRaceSystems(systems, { ...input, progress: 0.4, detectionGap: 0.8 });
  assert.equal(systems.overtakeLapIndex, 1);
});
