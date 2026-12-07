import assert from "node:assert/strict";
import { test } from "node:test";
import { createCircuitTerrain, hasRoadClearance } from "../src/tracks/scenery.js";

const track = {
  width: 23,
  pitStart: 0.4,
  pitEnd: 0.6,
  mapPoints: Array.from({ length: 101 }, () => ({ x: 0, z: 0 })),
  sideAt() { return { x: 1, z: 0 }; }
};

test("scenery clearance includes the main road and the pit lane", () => {
  const radius = 15.2;

  assert.equal(hasRoadClearance(track, 0, 0, radius), false);
  assert.equal(hasRoadClearance(track, -21.5, 0, radius), false);
  assert.equal(hasRoadClearance(track, -42, 0, radius), true);
});

test("terrain sampling returns the rendered mesh height so scenery roots stay grounded", () => {
  class BufferAttribute {
    constructor(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
    }
  }
  class BufferGeometry {
    setAttribute(name, attribute) {
      this.attributes = this.attributes || {};
      this.attributes[name] = attribute;
    }
    setIndex(index) { this.index = index; }
    computeVertexNormals() {}
  }
  class MeshStandardMaterial {
    constructor(options) { this.options = options; }
  }
  class Mesh {
    constructor(geometry, material) {
      this.geometry = geometry;
      this.material = material;
    }
  }

  const THREE = { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial };
  const group = { add(mesh) { this.mesh = mesh; } };
  const mapPoints = Array.from({ length: 32 }, (_, index) => {
    const angle = index / 32 * Math.PI * 2;
    return {
      x: Math.cos(angle) * 70,
      y: Math.sin(angle * 2) * 5,
      z: Math.sin(angle) * 70
    };
  });
  const terrainHeightAt = createCircuitTerrain(
    THREE,
    group,
    { mapPoints },
    { id: "test-hills", scenery: "hills", grass: "#456" }
  );
  const positions = group.mesh.geometry.attributes.position.array;
  const cells = 128;
  const size = 520;
  const x = 13.7;
  const z = 8.3;
  const gridX = (x + size / 2) / size * cells;
  const gridZ = (z + size / 2) / size * cells;
  const column = Math.floor(gridX);
  const row = Math.floor(gridZ);
  const fractionX = gridX - column;
  const fractionZ = gridZ - row;
  const topLeft = (row * (cells + 1) + column) * 3 + 1;
  const topRight = topLeft + 3;
  const bottomLeft = topLeft + (cells + 1) * 3;
  const bottomRight = bottomLeft + 3;
  const meshHeight = fractionX + fractionZ <= 1
    ? positions[topLeft] * (1 - fractionX - fractionZ) +
      positions[bottomLeft] * fractionZ +
      positions[topRight] * fractionX
    : positions[topRight] * (1 - fractionZ) +
      positions[bottomLeft] * (1 - fractionX) +
      positions[bottomRight] * (fractionX + fractionZ - 1);

  assert.ok(Math.abs(terrainHeightAt(x, z) - meshHeight) < 1e-6);
  assert.ok(Math.abs(terrainHeightAt(mapPoints[0].x, mapPoints[0].z) -
    (mapPoints[0].y - 0.12)) < 0.5);
});
