import { createCircuitTrack, getCircuit } from "./circuits.js";

export function createMonacoTrack(THREE, scene, materials) {
  const group = new THREE.Group();
  const track = createCircuitTrack(THREE, group, materials, getCircuit("monaco"));
  scene.add(group);
  return track;
}
