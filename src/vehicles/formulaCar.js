export function createFormulaCar(THREE, material, color = "#e83c37", accent = "#f4f1e8") {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color, roughness: .22, metalness: .35, clearcoat: .98, clearcoatRoughness: .14
  });
  const accentPaint = new THREE.MeshPhysicalMaterial({ color: accent, roughness: .3, metalness: .25, clearcoat: .75 });
  const carbon = material("#181d22", .45, .3);
  const rubber = material("#0d0f12", .92);
  const metal = material("#89949a", .3, .8);
  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: "#3a4248",
    roughness: .6,
    metalness: .6,
    emissive: "#ff3800",
    emissiveIntensity: 0
  });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: "#ff3131",
    roughness: .3,
    metalness: .2,
    emissive: "#ff1717",
    emissiveIntensity: 0.06
  });
  const caliperMat = material("#ff3333", .4, .2);
  const sponsorMat = material("#ffffff", .2, .1);

  const wheelGroups = [];

  for (const x of [-1, 1]) {
    for (const z of [-1.28, 1.32]) {
      const mount = new THREE.Group();
      mount.position.set(x * 1.08, .42, z);

      // Tire
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .32, 32), rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      mount.add(wheel);

      // Rim / Hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .33, 20), metal);
      hub.rotation.z = Math.PI / 2;
      mount.add(hub);
      const rimLip = new THREE.Mesh(new THREE.TorusGeometry(.265, .025, 8, 24), accentPaint);
      rimLip.rotation.y = Math.PI / 2;
      rimLip.position.x = x * .17;
      mount.add(rimLip);
      const tireLettering = new THREE.Mesh(new THREE.TorusGeometry(.355, .009, 5, 32), material("#555b5e", .82));
      tireLettering.rotation.y = Math.PI / 2;
      tireLettering.position.x = x * .17;
      mount.add(tireLettering);

      // Brake Disc & Caliper inside wheel
      const brakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .08, 16), brakeDiscMat);
      brakeDisc.rotation.z = Math.PI / 2;
      brakeDisc.position.x = x * -.08;
      mount.add(brakeDisc);

      const caliper = new THREE.Mesh(new THREE.BoxGeometry(.12, .14, .16), caliperMat);
      caliper.position.set(x * -.08, .1, .1);
      mount.add(caliper);

      root.add(mount);
      if (z < 0) wheelGroups.push(mount);
    }
  }

  const add = (geometry, meshMaterial, position, rotation = null) => {
    const mesh = new THREE.Mesh(geometry, meshMaterial);
    mesh.position.set(...position);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  const tubShape = new THREE.Shape();
  tubShape.moveTo(-.52, .47);
  tubShape.lineTo(.52, .47);
  tubShape.lineTo(.44, .76);
  tubShape.lineTo(.31, .88);
  tubShape.lineTo(-.31, .88);
  tubShape.lineTo(-.44, .76);
  tubShape.closePath();
  const tubGeometry = new THREE.ExtrudeGeometry(tubShape, {
    depth: 3.45, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .045, bevelThickness: .045
  });
  tubGeometry.translate(0, 0, -1.68);
  add(tubGeometry, paint, [0, 0, 0]);

  add(new THREE.BoxGeometry(2.35, .14, 4.65), carbon, [0, .43, .06]);
  add(new THREE.BoxGeometry(2.55, .045, 3.6), accentPaint, [0, .51, -.18]);

  // Nose cone
  const nose = add(new THREE.ConeGeometry(.7, 3.4, 4), paint, [0, .57, -1.68], [-Math.PI / 2, 0, Math.PI / 4]);
  nose.scale.set(1, .34, 1);

  const sidepodShape = new THREE.Shape();
  sidepodShape.moveTo(.04, .43);
  sidepodShape.quadraticCurveTo(.16, .37, .43, .43);
  sidepodShape.lineTo(.94, .52);
  sidepodShape.quadraticCurveTo(1.04, .57, .98, .83);
  sidepodShape.quadraticCurveTo(.94, .9, .8, .89);
  sidepodShape.lineTo(.27, .84);
  sidepodShape.quadraticCurveTo(.12, .78, .04, .43);
  const sidepodGeometry = new THREE.ExtrudeGeometry(sidepodShape, {
    depth: 1.65, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .055, bevelThickness: .045
  });
  sidepodGeometry.translate(0, 0, -.83);
  for (const x of [-1, 1]) {
    const sidepod = add(sidepodGeometry, paint, [x * .43, 0, -.03]);
    sidepod.scale.x = x;
    const intake = add(new THREE.BoxGeometry(.035, .17, .58), carbon, [x * 1.385, .64, .02]);
    intake.rotation.y = x * .05;
    const decal = add(new THREE.BoxGeometry(.035, .12, .8), accentPaint, [x * 1.39, .53, -.13]);
    decal.rotation.y = x * .05;
    const sponsor = add(new THREE.BoxGeometry(.025, .09, .3), sponsorMat, [x * 1.41, .67, -.18]);
    sponsor.rotation.y = x * .05;
  }

  const engineCover = add(new THREE.CylinderGeometry(.43, .68, 1.92, 8), paint, [0, .85, .96], [Math.PI / 2, 0, 0]);
  engineCover.scale.y = .38;
  const airbox = add(new THREE.CylinderGeometry(.22, .31, .56, 8), carbon, [0, 1.19, .23], [Math.PI / 2, 0, 0]);
  airbox.scale.y = .7;
  add(new THREE.BoxGeometry(.19, .18, .16), material("#fb473d", .24, .45), [0, 1.25, .48]);
  add(new THREE.BoxGeometry(1.14, .12, .22), carbon, [0, .53, 2.45]);
  for (let i = -1; i <= 1; i++) {
    add(new THREE.BoxGeometry(.08, .3, .46), carbon, [i * .42, .39, 2.5]);
  }

  const linkGeometry = new THREE.CylinderGeometry(.025, .04, 1, 6);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const addSuspensionLink = (start, end) => {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = new THREE.Vector3().subVectors(to, from);
    const link = new THREE.Mesh(linkGeometry, metal);
    link.position.copy(from).add(to).multiplyScalar(.5);
    link.quaternion.setFromUnitVectors(upAxis, direction.clone().normalize());
    link.scale.y = direction.length();
    link.castShadow = true;
    root.add(link);
  };
  for (const x of [-1, 1]) {
    for (const z of [-1.28, 1.32]) {
      addSuspensionLink([x * 1.08, .42, z], [x * .5, .76, z - .36]);
      addSuspensionLink([x * 1.08, .42, z], [x * .51, .55, z + .34]);
    }
  }

  // Cockpit & Halo
  const cockpit = add(
    new THREE.SphereGeometry(.58, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    material("#0c1218", .15, .3),
    [0, .95, -.05]
  );
  cockpit.scale.set(.75, .75, 1.2);
  const halo = add(new THREE.TorusGeometry(.46, .058, 10, 26, Math.PI), carbon, [0, 1.24, -.05], [Math.PI / 2, 0, 0]);
  add(new THREE.CylinderGeometry(.045, .055, .39, 8), carbon, [0, 1.04, -.48], [Math.PI / 2, 0, 0]);

  // Multi-element Rear Wing
  add(new THREE.BoxGeometry(2.7, .12, .64), carbon, [0, .88, 2.05]);
  add(new THREE.BoxGeometry(2.52, .1, .53), paint, [0, 1.02, 2.08]);
  const rearFlap = new THREE.Group();
  rearFlap.position.set(0, 1.15, 2.22);
  const rearFlapMesh = new THREE.Mesh(new THREE.BoxGeometry(2.38, .08, .36), accentPaint);
  rearFlapMesh.castShadow = true;
  rearFlap.add(rearFlapMesh);
  root.add(rearFlap);
  for (const x of [-1, 1]) {
    add(new THREE.BoxGeometry(.08, .68, .68), accentPaint, [x * 1.28, .55, 2.08]);
    add(new THREE.BoxGeometry(.32, .1, .09), brakeLightMat, [x * .46, .66, 2.26]);
    add(new THREE.BoxGeometry(.1, .24, .44), carbon, [x * .48, .82, 1.75]);
  }

  // Multi-element Front Wing with tiered flaps
  add(new THREE.BoxGeometry(2.92, .13, .52), carbon, [0, .31, -3.25]);
  add(new THREE.BoxGeometry(2.66, .1, .42), paint, [0, .39, -3.3]);
  const frontFlap = new THREE.Group();
  frontFlap.position.set(0, .46, -3.4);
  const frontFlapMesh = new THREE.Mesh(new THREE.BoxGeometry(2.48, .065, .29), accentPaint);
  frontFlapMesh.castShadow = true;
  frontFlap.add(frontFlapMesh);
  root.add(frontFlap);
  for (const x of [-1, 1]) {
    add(new THREE.BoxGeometry(.1, .38, .44), paint, [x * 1.39, .5, -3.22]);
  }

  for (let i = 0; i < 3; i++) {
    add(new THREE.BoxGeometry(.09, .09, 2.8), carbon, [-.44 + i * .44, .43, -.15]);
  }

  root.userData.frontWheels = wheelGroups;
  root.userData.halo = halo;
  root.userData.aeroBlend = 0;
  root.userData.setLiveryColor = value => paint.color.set(value);
  root.userData.steering = 0;
  root.userData.brakeHeat = 0;
  root.userData.setSteering = value => {
    root.userData.steering = value;
    for (const wheel of wheelGroups) wheel.rotation.y = value * .38;
  };
  root.userData.setBraking = (isBraking, speedFraction, dt) => {
    const targetHeat = isBraking && speedFraction > 0.15 ? Math.min(1, speedFraction * 1.4) : 0;
    const rate = targetHeat > root.userData.brakeHeat ? 6.5 : 2.2;
    root.userData.brakeHeat += (targetHeat - root.userData.brakeHeat) * Math.min(1, dt * rate);
    brakeDiscMat.emissiveIntensity = root.userData.brakeHeat * 3.8;
    brakeLightMat.emissiveIntensity = isBraking ? 3 : 0.06;
  };
  root.userData.setAero = (straightMode, dt) => {
    const target = straightMode ? 1 : 0;
    root.userData.aeroBlend += (target - root.userData.aeroBlend) * (1 - Math.exp(-dt * 5));
    rearFlap.rotation.x = THREE.MathUtils.lerp(.13, -.24, root.userData.aeroBlend);
    frontFlap.rotation.x = THREE.MathUtils.lerp(.08, -.18, root.userData.aeroBlend);
  };
  return root;
}