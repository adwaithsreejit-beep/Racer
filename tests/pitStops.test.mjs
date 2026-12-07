import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beginPitService,
  createPitStopState,
  requestPitStop,
  updatePitStop
} from "../src/race/pitStops.js";

test("pit requests approach the box before service starts", () => {
  const pit = createPitStopState();
  const result = requestPitStop(
    pit,
    0.92,
    12,
    -15,
    { start: 0.88, end: 0.98, boxProgress: 0.93 },
    "HARD"
  );

  assert.equal(result.ok, true);
  assert.equal(pit.approaching, true);
  assert.equal(pit.active, false);
  assert.equal(beginPitService(pit), true);
  assert.equal(pit.active, true);
  assert.equal(pit.remaining, 5);
  assert.equal(updatePitStop(pit, 5), true);
  assert.equal(pit.compound, "HARD");
  assert.equal(pit.approaching, false);
});

test("pit requests are rejected after the box or before entering the pit lane", () => {
  const pit = createPitStopState();
  const window = { start: 0.88, end: 0.98, boxProgress: 0.93 };

  assert.equal(requestPitStop(pit, 0.94, 12, -15, window, "MEDIUM").ok, false);
  assert.equal(requestPitStop(pit, 0.92, 12, 0, window, "MEDIUM").ok, false);
  assert.equal(pit.approaching, false);
});
