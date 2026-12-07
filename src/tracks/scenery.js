import { PIT_LANE_OFFSET, PIT_TRANSITION_FRACTION, TRACK_BARRIER_OFFSET } from "./circuits.js?v=incident-control-7";

export function createCircuitScenery(THREE, group, track, circuit, material, terrainHeightAt) {
  if (circuit.tunnel) addTunnel(THREE, group, track, circuit, material);
  if (circuit.scenery === "urban") {
    addCityBuildings(THREE, group, track, circuit, material, terrainHeightAt);
  } else {
    addTracksideNature(THREE, group, track, circuit, material, terrainHeightAt);
  }
}

export function createCircuitTerrain(THREE, group, track, circuit) {
  const cells = 128;
  const size = 520;
  const samples = track.mapPoints.filter((_, index) => index % 2 === 0);
  const positions = new Float32Array((cells + 1) * (cells + 1) * 3);
  const indices = [];
  const phase = circuit.id.length * 0.73;
  const amplitude = circuit.scenery === "hills" ? 18 : circuit.scenery === "urban" ? 4 : 9;
  const waterFeatures = [];

  if (Number.isFinite(circuit.lake)) {
    const point = track.centerAt(circuit.lake);
    const side = track.sideAt(circuit.lake);
    waterFeatures.push({
      x: point.x + side.x * 75,
      z: point.z + side.z * 75,
      radius: 48,
      level: point.y - 0.22
    });
  }
  if (Number.isFinite(circuit.harbor)) {
    const point = track.centerAt(circuit.harbor);
    const side = track.sideAt(circuit.harbor);
    waterFeatures.push({
      x: point.x + side.x * 69,
      z: point.z + side.z * 69,
      radius: 55,
      level: point.y - 0.5
    });
  }

  const computeTerrainHeight = (x, z) => {
    let nearestDistanceSquared = Infinity;
    let groundLevel = 0;
    for (const point of samples) {
      const dx = x - point.x;
      const dz = z - point.z;
      const distanceSquared = dx * dx + dz * dz;
      if (distanceSquared < nearestDistanceSquared) {
        nearestDistanceSquared = distanceSquared;
        groundLevel = point.y;
      }
    }

    const distance = Math.sqrt(nearestDistanceSquared);
    const blend = smoothStep((distance - 14) / 42);
    const broadRidge = Math.sin(x * 0.009 + phase) * Math.cos(z * 0.008 - phase);
    const rollingSlope = Math.sin((x - z * 0.58) * 0.021 + phase * 1.7);
    const softRidge = Math.cos((x * 0.017 + z * 0.013) - phase * 2);
    let height = groundLevel - 0.12 +
      blend * amplitude * (broadRidge * 0.62 + rollingSlope * 0.25 + softRidge * 0.13);

    for (const feature of waterFeatures) {
      const dx = x - feature.x;
      const dz = z - feature.z;
      const depression = 1 - smoothStep(Math.sqrt(dx * dx + dz * dz) / feature.radius);
      height += (feature.level - height) * depression;
    }
    return height;
  };

  for (let row = 0; row <= cells; row++) {
    const z = (row / cells - 0.5) * size;
    for (let column = 0; column <= cells; column++) {
      const x = (column / cells - 0.5) * size;
      const index = (row * (cells + 1) + column) * 3;
      positions[index] = x;
      positions[index + 1] = computeTerrainHeight(x, z);
      positions[index + 2] = z;
      if (row < cells && column < cells) {
        const topLeft = row * (cells + 1) + column;
        const topRight = topLeft + 1;
        const bottomLeft = topLeft + cells + 1;
        const bottomRight = bottomLeft + 1;
        indices.push(topLeft, bottomLeft, topRight, topRight, bottomLeft, bottomRight);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: circuit.grass, roughness: 1 })
  );
  terrain.receiveShadow = true;
  terrain.frustumCulled = false;
  group.add(terrain);
  return (x, z) => {
    const gridX = clamp((x + size / 2) / size * cells, 0, cells);
    const gridZ = clamp((z + size / 2) / size * cells, 0, cells);
    const column = Math.min(cells - 1, Math.floor(gridX));
    const row = Math.min(cells - 1, Math.floor(gridZ));
    const fractionX = gridX - column;
    const fractionZ = gridZ - row;
    const topLeft = (row * (cells + 1) + column) * 3 + 1;
    const topRight = topLeft + 3;
    const bottomLeft = topLeft + (cells + 1) * 3;
    const bottomRight = bottomLeft + 3;
    if (fractionX + fractionZ <= 1) {
      return positions[topLeft] * (1 - fractionX - fractionZ) +
        positions[bottomLeft] * fractionZ +
        positions[topRight] * fractionX;
    }
    return positions[topRight] * (1 - fractionZ) +
      positions[bottomLeft] * (1 - fractionX) +
      positions[bottomRight] * (fractionX + fractionZ - 1);
  };
}

function addTunnel(THREE, group, track, circuit, material) {
  const [start, end] = circuit.tunnel;
  const length = track.curve.getLength() * (end - start);
  const segments = Math.max(12, Math.ceil(length / 8));
  const concrete = material("#343a3d", 0.88);
  const darkConcrete = material("#252a2d", 0.92);
  const tunnel = new THREE.Group();
  group.add(tunnel);

  for (let i = 0; i < segments; i++) {
    const progress = start + (end - start) * (i + 0.5) / segments;
    const point = track.centerAt(progress);
    const tangent = track.tangentAt(progress);
    const heading = Math.atan2(-tangent.x, -tangent.z);
    const nextPoint = track.centerAt(start + (end - start) * (i + 1) / segments);
    const segmentLength = point.distanceTo(nextPoint) + 0.65;
    const lining = new THREE.Group();
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(track.width + 8, 0.9, segmentLength),
      i % 4 === 0 ? darkConcrete : concrete
    );
    roof.position.set(0, 7.3, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    lining.add(roof);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 7.2, segmentLength),
        i % 4 === 0 ? darkConcrete : concrete
      );
      wall.position.set(side * (track.width * 0.5 + 2.2), 3.6, 0);
      wall.castShadow = true;
      wall.receiveShadow = true;
      lining.add(wall);
    }

    if (i % 3 === 0) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.12, 0.34),
        new THREE.MeshStandardMaterial({
          color: "#ffe8a6",
          emissive: "#ffc95a",
          emissiveIntensity: 1.1,
          roughness: 0.3
        })
      );
      lamp.position.set(0, 6.7, 0);
      lining.add(lamp);
    }

    lining.position.set(point.x, point.y, point.z);
    lining.rotation.y = heading;
    tunnel.add(lining);
  }

  for (const progress of [start, end]) {
    const point = track.centerAt(progress);
    const tangent = track.tangentAt(progress);
    const heading = Math.atan2(-tangent.x, -tangent.z);
    const portal = new THREE.Group();
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(track.width + 12, 1.1, 1.4), darkConcrete);
    lintel.position.y = 7.75;
    portal.add(lintel);
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7.7, 1.4), darkConcrete);
      pier.position.set(side * (track.width * 0.5 + 3), 3.85, 0);
      portal.add(pier);
    }
    portal.position.set(point.x, point.y, point.z);
    portal.rotation.y = heading;
    tunnel.add(portal);
  }
}

function addCityBuildings(THREE, group, track, circuit, material, terrainHeightAt) {
  const facadeTexture = makeWindowTexture(THREE);
  const glass = new THREE.MeshBasicMaterial({ map: facadeTexture, side: THREE.DoubleSide });
  const facadeColors = ["#9a8b7b", "#bab1a1", "#877e76", "#b3a68f", "#9d9a8d"];
  const count = circuit.id === "singapore" ? 20 : 14;

  for (let i = 0; i < count; i++) {
    const progress = (i + 0.04) / count;
    if (circuit.tunnel && progress > circuit.tunnel[0] - 0.025 && progress < circuit.tunnel[1] + 0.025) continue;
    const point = track.centerAt(progress);
    const tangent = track.tangentAt(progress);
    const side = track.sideAt(progress);
    const sideSign = i % 2 === 0 ? 1 : -1;
    const width = 11 + (i * 7 % 9);
    const depth = 9 + (i * 5 % 6);
    const floors = circuit.id === "singapore" ? 4 + (i * 11 % 8) : 2 + (i * 7 % 6);
    const height = floors * 3.1;
    const yaw = Math.atan2(-tangent.x, -tangent.z);
    const clearanceRadius = TRACK_BARRIER_OFFSET + Math.hypot(width / 2, depth / 2) + 2;
    let location = null;
    for (let offset = 38 + (i * 13 % 18); offset <= 108; offset += 7) {
      const x = point.x + side.x * sideSign * offset;
      const z = point.z + side.z * sideSign * offset;
      if (hasRoadClearance(track, x, z, clearanceRadius)) {
        location = { x, z };
        break;
      }
    }
    if (!location) continue;
    const building = new THREE.Group();
    building.name = "city-building";
    building.userData.roadClearanceRadius = clearanceRadius;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, depth),
      new THREE.MeshStandardMaterial({
        color: facadeColors[i % facadeColors.length],
        map: facadeTexture,
        roughness: 0.88
      })
    );
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    building.add(body);

    const roadFacing = new THREE.Mesh(new THREE.PlaneGeometry(depth * 0.9, height * 0.82), glass);
    roadFacing.position.set(-sideSign * (width / 2 + 0.015), height * 0.51, 0);
    roadFacing.rotation.y = sideSign > 0 ? -Math.PI / 2 : Math.PI / 2;
    building.add(roadFacing);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.55, 0.38, depth + 0.55),
      material(circuit.id === "monaco" ? "#736758" : "#50565a", 0.88)
    );
    roof.position.y = height + 0.16;
    building.add(roof);

    building.position.set(location.x, terrainHeightAt(location.x, location.z), location.z);
    building.rotation.y = yaw;
    group.add(building);
  }
}

function makeWindowTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.fillStyle = "#292f33";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < 7; row++) {
    for (let column = 0; column < 6; column++) {
      context.fillStyle = (row + column) % 4 === 0 ? "#a5b4b2" : "#d3b77b";
      context.fillRect(13 + column * 40, 12 + row * 35, 22, 18);
      context.fillStyle = "rgba(20,25,29,.7)";
      context.fillRect(13 + column * 40, 30 + row * 35, 22, 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addTracksideNature(THREE, group, track, circuit, material, terrainHeightAt) {
  const trunkGeometry = new THREE.CylinderGeometry(0.28, 0.42, 3.5, 6);
  const crownGeometry = new THREE.ConeGeometry(2.2, 6.5, 7);
  const trunkMaterial = material("#514333", 0.94);
  const crownMaterial = material(circuit.scenery === "hills" ? "#52604b" : "#38563f", 0.93);
  const count = circuit.id === "nurburgring" ? 88 : circuit.scenery === "hills" ? 38 : 54;

  for (let i = 0; i < count; i++) {
    const progress = (i + 0.15) / count;
    const point = track.centerAt(progress);
    const side = track.sideAt(progress);
    const sideSign = i % 2 === 0 ? 1 : -1;
    const offset = circuit.id === "nurburgring"
      ? 22 + (i * 13 % 34)
      : 24 + (i * 17 % 42);
    const clearanceRadius = TRACK_BARRIER_OFFSET + 2.2 + 1.5;
    let location = null;
    for (let candidateOffset = offset; candidateOffset <= offset + 36; candidateOffset += 6) {
      const x = point.x + side.x * sideSign * candidateOffset;
      const z = point.z + side.z * sideSign * candidateOffset;
      if (hasRoadClearance(track, x, z, clearanceRadius)) {
        location = { x, z };
        break;
      }
    }
    if (!location) continue;

    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 1.65;
    tree.add(trunk);
    const crown = new THREE.Mesh(crownGeometry, crownMaterial);
    crown.position.y = 5.2 + (i % 3) * 0.8;
    tree.add(crown);
    tree.position.set(location.x, terrainHeightAt(location.x, location.z), location.z);
    tree.rotation.y = i * 1.71;
    group.add(tree);
  }

}

function smoothStep(value) {
  const amount = Math.max(0, Math.min(1, value));
  return amount * amount * (3 - 2 * amount);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function hasRoadClearance(track, x, z, clearanceRadius) {
  const minimumDistanceSquared = clearanceRadius * clearanceRadius;
  const pitLaneOffset = track.pitLaneOffset ?? PIT_LANE_OFFSET;
  const pitClearanceRadius = clearanceRadius - track.width * 0.5 + 4.2;
  const pitDistanceSquared = pitClearanceRadius * pitClearanceRadius;
  for (let i = 0; i < track.mapPoints.length; i++) {
    const point = track.mapPoints[i];
    const dx = x - point.x;
    const dz = z - point.z;
    if (dx * dx + dz * dz < minimumDistanceSquared) return false;

    const progress = i / track.mapPoints.length;
    if (progress < track.pitStart || progress > track.pitEnd) continue;
    const along = (progress - track.pitStart) / (track.pitEnd - track.pitStart);
    const transition = Math.min(
      smoothStep(along / PIT_TRANSITION_FRACTION),
      smoothStep((1 - along) / PIT_TRANSITION_FRACTION)
    );
    const side = track.sideAt(progress);
    const pitDx = x - (point.x - side.x * pitLaneOffset * transition);
    const pitDz = z - (point.z - side.z * pitLaneOffset * transition);
    if (pitDx * pitDx + pitDz * pitDz < pitDistanceSquared) return false;
  }
  return true;
}
