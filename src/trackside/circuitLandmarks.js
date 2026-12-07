export function createCircuitLandmarks(THREE, group, track, circuit, material) {
  if (Number.isFinite(circuit.harbor)) addHarbor(THREE, group, track, circuit, material);
  if (Number.isFinite(circuit.lake)) addLake(THREE, group, track, circuit, material);
  for (const progress of circuit.overpasses || []) {
    addMotorwayBridge(THREE, group, track, progress, material);
  }
}

function createWaterMaterial(THREE, color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12
  });
}

function addHarbor(THREE, group, track, circuit, material) {
  const progress = circuit.harbor;
  const point = track.centerAt(progress);
  const side = track.sideAt(progress);
  const position = point.clone().addScaledVector(side, 69);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 64),
    createWaterMaterial(THREE, "#174b5c")
  );
  water.rotation.set(-Math.PI / 2, Math.atan2(-side.z, side.x), 0);
  water.position.set(position.x, point.y - 0.42, position.z);
  group.add(water);

  const quay = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.5, 5),
    material("#77776f", 0.84)
  );
  quay.position.copy(position).addScaledVector(side, -30);
  quay.position.y = point.y + 0.05;
  quay.rotation.y = Math.atan2(-track.tangentAt(progress).x, -track.tangentAt(progress).z);
  group.add(quay);

  const yacht = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(12, 1.25, 3.1), material("#f0eee7", 0.48));
  hull.position.y = 0.8;
  yacht.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.6, 2.45), material("#d6d2c8", 0.55));
  deck.position.set(-0.6, 2.05, 0);
  yacht.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.1, 1.95), material("#536974", 0.34, 0.1));
  cabin.position.set(-0.6, 3.4, 0);
  yacht.add(cabin);
  yacht.position.copy(position);
  yacht.rotation.y = Math.atan2(-track.tangentAt(progress).x, -track.tangentAt(progress).z);
  group.add(yacht);
}

function addLake(THREE, group, track, circuit, material) {
  const progress = circuit.lake;
  const point = track.centerAt(progress);
  const side = track.sideAt(progress);
  const lakePosition = point.clone().addScaledVector(side, 75);
  const shore = new THREE.Mesh(
    new THREE.CircleGeometry(44, 64),
    material("#71684c", 0.95)
  );
  shore.rotation.x = -Math.PI / 2;
  shore.rotation.y = Math.atan2(-side.x, side.z);
  shore.scale.set(1.25, 0.82, 1);
  shore.position.set(lakePosition.x, point.y - 0.12, lakePosition.z);
  group.add(shore);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(34, 64),
    createWaterMaterial(THREE, "#245765")
  );
  water.rotation.x = -Math.PI / 2;
  water.rotation.y = shore.rotation.y;
  water.scale.set(1.25, 0.82, 1);
  water.position.set(lakePosition.x, point.y - 0.04, lakePosition.z);
  group.add(water);

  const dock = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.35, 54),
    material("#746650", 0.9)
  );
  dock.position.copy(lakePosition).addScaledVector(side, -27);
  dock.position.y = point.y + 0.18;
  dock.rotation.y = Math.atan2(-track.tangentAt(progress).x, -track.tangentAt(progress).z) + Math.PI / 2;
  group.add(dock);
}

function addMotorwayBridge(THREE, group, track, progress, material) {
  const point = track.centerAt(progress);
  const tangent = track.tangentAt(progress);
  const bridge = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(track.width + 34, 0.85, 11),
    material("#41484a", 0.78, 0.08)
  );
  deck.position.y = 8.2;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridge.add(deck);

  const shoulder = new THREE.Mesh(
    new THREE.BoxGeometry(track.width + 36, 0.38, 0.55),
    material("#b2b2a7", 0.8)
  );
  shoulder.position.set(0, 8.8, 0);
  bridge.add(shoulder);

  for (const x of [-track.width * 0.5 - 8, track.width * 0.5 + 8]) {
    const support = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 8, 2.2),
      material("#777b78", 0.9)
    );
    support.position.set(x, 4, 0);
    support.castShadow = true;
    bridge.add(support);
  }

  bridge.position.set(point.x, point.y, point.z);
  bridge.rotation.y = Math.atan2(-tangent.x, -tangent.z);
  group.add(bridge);
}
