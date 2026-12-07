import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CIRCUITS,
  getCircuit,
  GRAVEL_RUNOFF_INNER_EDGE,
  GRAVEL_RUNOFF_OUTER_EDGE,
  isBarrierClearOfTrack,
  PIT_LANE_OFFSET,
  PIT_TRANSITION_FRACTION,
  TRACK_BARRIER_OFFSET,
  TRACK_COLLISION_LIMIT
} from "../src/tracks/circuits.js";

test("world circuits provide unique layouts, local forecasts, and per-track race zones", () => {
  assert.ok(CIRCUITS.length >= 6);
  assert.equal(new Set(CIRCUITS.map(circuit => circuit.id)).size, CIRCUITS.length);
  assert.equal(new Set(CIRCUITS.map(circuit => circuit.region)).size, CIRCUITS.length);
  for (const circuit of CIRCUITS) {
    assert.ok(circuit.points.length >= 12);
    assert.ok(circuit.forecast.length >= 3);
    assert.ok(circuit.straightZones.length > 0);
    assert.ok(circuit.detectionZones.length > 0);
    for (const [start, end] of [...circuit.straightZones, ...circuit.detectionZones]) {
      assert.ok(start >= 0 && start < end && end <= 1);
    }
  }
});

test("unknown circuit ids safely select the default circuit", () => {
  assert.equal(getCircuit("not-a-circuit").id, "monaco");
});

test("the pit lane joins the inside edge of the racing surface", () => {
  const racingEdge = 23 / 2;
  const pitRoadInnerEdge = PIT_LANE_OFFSET - 4.2;

  assert.ok(Math.abs(racingEdge - pitRoadInnerEdge) < 0.2);
});

test("pit-lane joins use gradual entry and exit transitions", () => {
  assert.ok(PIT_TRANSITION_FRACTION >= 0.25);
  assert.ok(PIT_TRANSITION_FRACTION < 0.5);
});

test("gravel runoff lies beyond the kerbs and ends at the physical track boundary", () => {
  assert.ok(GRAVEL_RUNOFF_INNER_EDGE > 13.35);
  assert.ok(GRAVEL_RUNOFF_OUTER_EDGE < TRACK_BARRIER_OFFSET);
  assert.ok(TRACK_COLLISION_LIMIT < TRACK_BARRIER_OFFSET);
  assert.ok(TRACK_BARRIER_OFFSET - TRACK_COLLISION_LIMIT >= 1.3);
});

test("guardrail sections are omitted where a neighboring track crosses them", () => {
  const centers = Array.from({ length: 41 }, () => ({ x: 100, z: 100 }));
  centers[0] = { x: 0, z: -21.4 };
  centers[20] = { x: 0, z: 10 };

  assert.equal(isBarrierClearOfTrack({ x: 0, z: 0 }, centers, 0, 40), false);
  centers[20] = { x: 0, z: 30 };
  assert.equal(isBarrierClearOfTrack({ x: 0, z: 0 }, centers, 0, 40), true);
});

test("the Green Hell circuit includes its forest, lake, tunnel, and motorway crossings", () => {
  const circuit = getCircuit("nurburgring");
  assert.equal(circuit.name, "NÜRBURGRING NORDSCHLEIFE");
  assert.equal(circuit.scenery, "hills");
  assert.ok(Number.isFinite(circuit.lake));
  assert.ok(circuit.tunnel);
  assert.ok(circuit.overpasses.length >= 2);
});

test("Spa and the Nürburgring include sustained elevation changes", () => {
  for (const id of ["spa", "nurburgring"]) {
    const elevations = getCircuit(id).points.map(point => point[1]);
    assert.ok(Math.max(...elevations) - Math.min(...elevations) >= 5);
  }
});
