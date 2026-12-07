export function createCockpit(THREE, camera, material, mirrorTexture) {
  const cockpit = new THREE.Group();
  const carbon = material("#151a1f", .42, .35);
  const rubber = material("#080a0c", .78);
  const screenMat = new THREE.MeshStandardMaterial({
    color: "#174f3b",
    emissive: "#0c3829",
    emissiveIntensity: .8,
    roughness: .25
  });
  const metal = material("#889197", .36, .72);

  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.05, .28, .12), carbon);
  mirrorFrame.position.set(0, -.12, -1.32);
  cockpit.add(mirrorFrame);
  const mirrorScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(.91, .19),
    new THREE.MeshBasicMaterial({ map: mirrorTexture, color: "#dce5e8", toneMapped: false })
  );
  mirrorScreen.position.set(0, -.12, -1.253);
  cockpit.add(mirrorScreen);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.15, .27, .72), carbon);
  dash.position.set(0, -.77, -1.95);
  cockpit.add(dash);
  const display = new THREE.Mesh(new THREE.BoxGeometry(.68, .34, .035), screenMat);
  display.position.set(0, -.61, -1.62);
  display.scale.set(.52, .58, 1);
  cockpit.add(display);
  const dashTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, .12, .5), carbon);
  dashTop.position.set(0, -.48, -2.1);
  dashTop.rotation.x = -.16;
  cockpit.add(dashTop);

  const wheel = new THREE.Group();
  wheel.position.set(0, -.64, -1.65);
  wheel.scale.setScalar(.76);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.37, .075, 12, 36), rubber);
  wheel.add(rim);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(.43, .23, .15), carbon);
  wheel.add(hub);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(.085, .54, .1), metal);
  wheel.add(spoke);
  const lowerSpoke = new THREE.Mesh(new THREE.BoxGeometry(.35, .08, .1), metal);
  lowerSpoke.position.y = -.2;
  wheel.add(lowerSpoke);
  for (const x of [-.25, .25]) {
    const button = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), screenMat);
    button.position.set(x, .12, .04);
    wheel.add(button);
  }
  cockpit.add(wheel);

  cockpit.visible = false;
  camera.add(cockpit);

  return {
    group: cockpit,
    mirrorScreen,
    setVisible: visible => { cockpit.visible = visible; },
    setSteering: angle => { wheel.rotation.z = -angle * .62; },
    setDisplayColor: color => { screenMat.color.set(color); }
  };
}
