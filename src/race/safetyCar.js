export const SAFETY_CAR_SPEED = 30;

export function createSafetyCarState() {
  return {
    active: false,
    phase: "inactive",
    progress: 0,
    speed: SAFETY_CAR_SPEED,
    elapsed: 0,
    phaseElapsed: 0,
    completedLaps: 0,
    reason: ""
  };
}

export function deploySafetyCar(state, progress, reason) {
  if (state.active) return false;
  state.active = true;
  state.phase = "deployed";
  state.progress = progress;
  state.speed = SAFETY_CAR_SPEED;
  state.elapsed = 0;
  state.phaseElapsed = 0;
  state.completedLaps = 0;
  state.reason = reason;
  return true;
}

export function updateSafetyCarState(state, dt, trackLength) {
  if (!state.active || dt <= 0 || trackLength <= 0) return null;
  state.elapsed += dt;
  if (state.phase === "ending") {
    state.phaseElapsed += dt;
    if (state.phaseElapsed >= 4) {
      state.active = false;
      state.phase = "inactive";
      state.reason = "";
      return "green";
    }
  } else {
    const previousLap = Math.floor(state.progress);
    state.progress += state.speed * dt / trackLength;
    if (Math.floor(state.progress) > previousLap) {
      state.completedLaps++;
      if (state.completedLaps >= 1) {
        state.phase = "ending";
        state.phaseElapsed = 0;
        return "ending";
      }
    }
  }
  return null;
}

export function createSafetyCarVisual(THREE, scene, material) {
  const car = new THREE.Group();
  car.name = "safety-car";
  const bodyMaterial = material("#e4bf22", 0.34, 0.22);
  const glassMaterial = material("#17232a", 0.2, 0.12);
  const tireMaterial = material("#111416", 0.9);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.72, 4.25), bodyMaterial);
  body.position.y = 0.67;
  body.castShadow = true;
  car.add(body);
  const bonnet = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 1.25), bodyMaterial);
  bonnet.position.set(0, 1.06, -1.35);
  car.add(bonnet);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 2.05), glassMaterial);
  cabin.position.set(0, 1.28, 0.05);
  cabin.castShadow = true;
  car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.28), tireMaterial);
  roof.position.set(0, 1.64, -0.02);
  car.add(roof);

  for (const x of [-1.03, 1.03]) {
    for (const z of [-1.25, 1.28]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 18), tireMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.4, z);
      wheel.castShadow = true;
      car.add(wheel);
    }
  }

  const redLight = new THREE.MeshStandardMaterial({
    color: "#ff3b32", emissive: "#ff160c", emissiveIntensity: 0.2
  });
  const blueLight = new THREE.MeshStandardMaterial({
    color: "#52bdff", emissive: "#168eff", emissiveIntensity: 0.2
  });
  for (const [x, lightMaterial] of [[-0.24, redLight], [0.24, blueLight]]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.22), lightMaterial);
    light.position.set(x, 1.76, -0.02);
    car.add(light);
  }

  car.userData.redLight = redLight;
  car.userData.blueLight = blueLight;
  car.visible = false;
  scene.add(car);
  return car;
}

export function updateSafetyCarVisual(car, state, track, elapsedTime) {
  car.visible = state.active;
  if (!state.active) return;
  const point = track.centerAt(state.progress);
  const tangent = track.tangentAt(state.progress);
  car.position.set(point.x, point.y + 0.08, point.z);
  car.rotation.order = "YXZ";
  car.rotation.set(
    Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z)),
    Math.atan2(-tangent.x, -tangent.z),
    0
  );
  const flash = Math.floor(elapsedTime * 6) % 2 === 0;
  car.userData.redLight.emissiveIntensity = flash ? 3.5 : 0.2;
  car.userData.blueLight.emissiveIntensity = flash ? 0.2 : 3.5;
}
