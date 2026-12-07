import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createSafetyCarState,
  deploySafetyCar,
  updateSafetyCarState
} from "../src/race/safetyCar.js";

test("the safety car paces the field and releases it after a full lap", () => {
  const safetyCar = createSafetyCarState();

  assert.equal(deploySafetyCar(safetyCar, 0.4, "CAR COLLISION"), true);
  assert.equal(safetyCar.active, true);
  assert.equal(updateSafetyCarState(safetyCar, 20, 600), "ending");
  assert.equal(safetyCar.phase, "ending");
  assert.equal(updateSafetyCarState(safetyCar, 3.9, 600), null);
  assert.equal(updateSafetyCarState(safetyCar, 0.2, 600), "green");
  assert.equal(safetyCar.active, false);
  assert.equal(safetyCar.phase, "inactive");
});
