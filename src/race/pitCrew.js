export function createPitCrew(THREE, scene, material) {
  const crew = new THREE.Group();
  const suit = material("#d8443d", .72);
  const helmet = material("#e8e7df", .4, .08);
  const dark = material("#20272b", .66);
  const workers = [];

  for (let i = 0; i < 4; i++) {
    const worker = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.24, .32, .9, 8), suit);
    body.position.y = .76;
    worker.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), helmet);
    head.position.y = 1.4;
    worker.add(head);
    const arms = [];
    for (const sign of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(sign * .27, 1.05, -.02);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .56, 7), suit);
      upper.position.y = -.2;
      upper.rotation.z = sign * .55;
      arm.add(upper);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), dark);
      glove.position.set(sign * .17, -.48, -.04);
      arm.add(glove);
      worker.add(arm);
      arms.push(arm);
    }
    worker.position.set([-2.4, -1.6, 1.6, 2.4][i], 0, i < 2 ? -1.9 : 1.6);
    worker.rotation.y = i < 2 ? Math.PI : 0;
    crew.add(worker);
    workers.push({ worker, arms, phase: i * 1.7 });
  }

  crew.visible = false;
  scene.add(crew);
  return {
    update(position, heading, deltaTime, active) {
      crew.visible = active;
      if (!active) return;
      crew.position.set(position.x, position.y, position.z);
      crew.rotation.y = heading;
      const time = performance.now() / 1000;
      for (const { worker, arms, phase } of workers) {
        worker.position.y = Math.abs(Math.sin(time * 7 + phase)) * .12;
        arms[0].rotation.x = Math.sin(time * 9 + phase) * .75;
        arms[1].rotation.x = -Math.sin(time * 9 + phase + 1) * .75;
      }
    }
  };
}
