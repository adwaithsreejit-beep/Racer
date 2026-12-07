import assert from "node:assert/strict";
import { test } from "node:test";
import { initializeAiDrivers, updateAiDrivers } from "../src/race/ai.js";

function makeDriver(phase, lane = 0) {
  return {
    phase,
    lane,
    mesh: {
      position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
      rotation: {},
      userData: {
        brakeCount: 0,
        setSteering(value) { this.steering = value; },
        setBraking(braking) { if (braking) this.brakeCount++; }
      }
    }
  };
}

const straightTrack = {
  centerAt(progress) { return { x: progress * 100, y: 0, z: 0 }; },
  sideAt() { return { x: 0, y: 0, z: 1 }; },
  tangentAt() { return { x: 1, y: 0, z: 0 }; }
};

test("AI chooses rain tyres and adapts pace to wet grip", () => {
  const dry = [makeDriver(0.2)];
  const wet = [makeDriver(0.2)];
  initializeAiDrivers(dry);
  initializeAiDrivers(wet);

  for (let i = 0; i < 600; i++) {
    updateAiDrivers(dry, {
      dt: 1 / 60, track: straightTrack, trackLength: 1000, playerProgress: -10, rain: 0
    });
    updateAiDrivers(wet, {
      dt: 1 / 60, track: straightTrack, trackLength: 1000, playerProgress: -10, rain: 0.82
    });
  }

  assert.equal(wet[0].compound, "WET");
  assert.ok(wet[0].speed < dry[0].speed);
  assert.ok(wet[0].progress > 0.2);
});

test("AI searches for a clear lane when a rival is close ahead", () => {
  const drivers = [makeDriver(0.2), makeDriver(0.212)];
  initializeAiDrivers(drivers);
  updateAiDrivers(drivers, {
    dt: 1 / 60,
    track: straightTrack,
    trackLength: 1000,
    playerProgress: -10,
    rain: 0
  });

  assert.notEqual(drivers[0].targetLane, 0);
  assert.notEqual(drivers[0].mesh.position.x, undefined);
});

test("AI moves away from a stationary player approaching the start line", () => {
  const drivers = [makeDriver(0.98)];
  initializeAiDrivers(drivers);

  updateAiDrivers(drivers, {
    dt: 1 / 60,
    track: straightTrack,
    trackLength: 1000,
    playerProgress: 0,
    playerLane: 0
  });

  assert.ok(Math.abs(drivers[0].targetLane) >= 6);
});

test("AI continues to detect a stationary player after completing a lap", () => {
  const drivers = [makeDriver(2.98)];
  initializeAiDrivers(drivers);

  updateAiDrivers(drivers, {
    dt: 1 / 60,
    track: straightTrack,
    trackLength: 1000,
    playerProgress: 0,
    playerLane: 0,
    playerSpeed: 0
  });

  assert.ok(Math.abs(drivers[0].targetLane) >= 6);
});

test("AI competitiveness scales clean-race pace between slider extremes", () => {
  const easy = [makeDriver(0.2)];
  const hard = [makeDriver(0.2)];
  initializeAiDrivers(easy);
  initializeAiDrivers(hard);

  for (let i = 0; i < 600; i++) {
    updateAiDrivers(easy, {
      dt: 1 / 60, track: straightTrack, trackLength: 1000, playerProgress: -10, difficulty: 0
    });
    updateAiDrivers(hard, {
      dt: 1 / 60, track: straightTrack, trackLength: 1000, playerProgress: -10, difficulty: 110
    });
  }

  assert.ok(easy[0].speed < hard[0].speed);
});

test("AI launches at player-like acceleration instead of reaching race pace instantly", () => {
  const drivers = [makeDriver(0.2)];
  initializeAiDrivers(drivers);

  for (let i = 0; i < 60; i++) {
    updateAiDrivers(drivers, {
      dt: 1 / 60,
      track: straightTrack,
      trackLength: 1000,
      playerProgress: -10,
      playerSpeed: 0,
      difficulty: 55
    });
  }

  assert.ok(drivers[0].speed > 0);
  assert.ok(drivers[0].speed < 14);
});

test("AI lane changes are gradual rather than an instant lateral snap", () => {
  const drivers = [makeDriver(0.2), makeDriver(0.212)];
  initializeAiDrivers(drivers);

  updateAiDrivers(drivers, {
    dt: 1 / 60,
    track: straightTrack,
    trackLength: 1000,
    playerProgress: -10
  });

  assert.notEqual(drivers[0].targetLane, 0);
  assert.ok(Math.abs(drivers[0].lane) <= 5 / 60);
});

test("AI pace responds to uphill and downhill grades", () => {
  const makeSlopeTrack = slope => ({
    ...straightTrack,
    tangentAt() { return { x: 0, y: slope, z: -Math.sqrt(1 - slope * slope) }; }
  });
  const uphill = [makeDriver(0.2)];
  const downhill = [makeDriver(0.2)];
  initializeAiDrivers(uphill);
  initializeAiDrivers(downhill);

  for (let i = 0; i < 60; i++) {
    updateAiDrivers(uphill, {
      dt: 1 / 60, track: makeSlopeTrack(0.1), trackLength: 1000, playerProgress: -10, difficulty: 55
    });
    updateAiDrivers(downhill, {
      dt: 1 / 60, track: makeSlopeTrack(-0.1), trackLength: 1000, playerProgress: -10, difficulty: 55
    });
  }

  assert.ok(uphill[0].speed < downhill[0].speed);
});

test("AI brakes for tight-radius turns and steers its front wheels into the corner", () => {
  const radius = 30;
  const curvedTrack = {
    ...straightTrack,
    tangentAt(progress) {
      const angle = progress * 1000 / radius;
      return { x: Math.cos(angle), y: 0, z: Math.sin(angle) };
    }
  };
  const drivers = [makeDriver(0.2)];
  initializeAiDrivers(drivers);
  drivers[0].speed = 48;

  for (let i = 0; i < 150; i++) {
    updateAiDrivers(drivers, {
      dt: 1 / 60,
      track: curvedTrack,
      trackLength: 1000,
      playerProgress: -10
    });
  }

  assert.ok(drivers[0].speed < 30);
  assert.ok(drivers[0].mesh.userData.brakeCount > 0);
  assert.ok(Math.abs(drivers[0].mesh.userData.steering) > 0.1);
});

test("AI wear triggers a controlled pit entry, service, and tyre reset", () => {
  const track = {
    ...straightTrack,
    pitStart: 0.3,
    pitEnd: 0.7
  };
  const drivers = [makeDriver(0.1)];
  initializeAiDrivers(drivers);
  drivers[0].tyreWear = 68;

  for (let i = 0; i < 2400 && drivers[0].pitStops === 0; i++) {
    updateAiDrivers(drivers, {
      dt: 1 / 60,
      track,
      trackLength: 1000,
      playerProgress: -10
    });
  }

  assert.equal(drivers[0].pitStops, 1);
  assert.equal(drivers[0].tyreWear, 0);
  assert.equal(drivers[0].compound, "HARD");
  assert.ok(["exit", "merge", "running"].includes(drivers[0].pitState));
});
