import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateCrashDamage, updateAiContacts } from "../src/race/incidents.js";

function makeDriver(progress) {
  return {
    progress,
    lane: 0,
    speed: 100,
    damage: 0,
    contactCooldown: 0,
    mesh: {
      position: {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) { this.x = x; this.y = y; this.z = z; }
      },
      userData: { setBraking() {} }
    }
  };
}

test("repeated contacts cause damage without removing an AI from the race", () => {
  const first = makeDriver(0.2);
  const second = makeDriver(0.2);
  const track = {
    sideAt() { return { x: 0, z: 1 }; },
    centerAt() { return { x: 0, y: 0, z: 0 }; }
  };

  assert.ok(calculateCrashDamage(100, 0) >= 30);
  for (let contact = 0; contact < 3; contact++) {
    first.mesh.position.set(0, 0, 0);
    second.mesh.position.set(0, 0, 0);
    first.contactCooldown = 0;
    second.contactCooldown = 0;
    updateAiContacts([first, second], track, 1 / 60);
  }

  assert.ok(first.damage >= 50);
  assert.ok(first.speed > 0);
});

test("only high-speed closing impacts are marked severe enough for a safety car", () => {
  const first = makeDriver(0.2);
  const second = makeDriver(0.2);
  second.speed = 20;
  const track = {
    sideAt() { return { x: 0, z: 1 }; },
    centerAt() { return { x: 0, y: 0, z: 0 }; }
  };

  const [incident] = updateAiContacts([first, second], track, 1 / 60);

  assert.equal(incident.severe, true);
});
