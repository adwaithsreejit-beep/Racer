import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.165.0/build/three.module.js";
import { CIRCUITS, createCircuitTrack, getCircuit } from "./tracks/circuits.js?v=incident-control-7";
import { createCircuitScenery, createCircuitTerrain } from "./tracks/scenery.js?v=incident-control-7";
import { createFormulaCar } from "./vehicles/formulaCar.js?v=incident-control-7";
import { createCockpit } from "./vehicles/cockpit.js";
import { resolveVehiclePairContact } from "./race/collisions.js?v=incident-control-7";
import { calculateCrashDamage, updateAiContacts } from "./race/incidents.js?v=incident-control-7";
import {
  createSafetyCarState,
  createSafetyCarVisual,
  deploySafetyCar,
  SAFETY_CAR_SPEED,
  updateSafetyCarState,
  updateSafetyCarVisual
} from "./race/safetyCar.js?v=incident-control-7";
import { beginPitService, createPitStopState, requestPitStop, updatePitStop } from "./race/pitStops.js?v=incident-control-7";
import { stepVehicle, vehicleHandling, tyreCompounds } from "./race/vehiclePhysics.js?v=incident-control-7";
import { getWeather, createWeatherEffects } from "./race/weather.js";
import { createPitCrew } from "./race/pitCrew.js";
import { createPodiumCelebration } from "./race/podium.js";
import { createCircuitLandmarks } from "./trackside/circuitLandmarks.js";
import { createMultiplayer } from "./race/multiplayer.js";
import { createRaceSystems, updateRaceSystems } from "./race/raceSystems.js";
import { initializeAiDrivers, updateAiDrivers } from "./race/ai.js?v=incident-control-7";

const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

// --- ULTRA-REALISTIC GRAPHICS & POST-PROCESSING ---
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const environmentCanvas = document.createElement("canvas");
environmentCanvas.width = 512;
environmentCanvas.height = 256;
const environmentContext = environmentCanvas.getContext("2d");
const environmentGradient = environmentContext.createLinearGradient(0, 0, 0, 256);
environmentGradient.addColorStop(0, "#15243a");
environmentGradient.addColorStop(0.42, "#8498a5");
environmentGradient.addColorStop(0.49, "#f3d9b7");
environmentGradient.addColorStop(0.52, "#7b807b");
environmentGradient.addColorStop(1, "#20272a");
environmentContext.fillStyle = environmentGradient;
environmentContext.fillRect(0, 0, 512, 256);
environmentContext.fillStyle = "rgba(255,235,203,.58)";
environmentContext.fillRect(0, 122, 512, 3);
for (let x = 0; x < 512; x += 32) {
  const height = 8 + Math.abs(Math.sin(x * 0.17)) * 20;
  environmentContext.fillStyle = x % 3 ? "#344047" : "#4a5254";
  environmentContext.fillRect(x, 129 - height, 19, height);
}
const environmentTexture = new THREE.CanvasTexture(environmentCanvas);
environmentTexture.mapping = THREE.EquirectangularReflectionMapping;
environmentTexture.colorSpace = THREE.SRGBColorSpace;
scene.environment = pmremGenerator.fromEquirectangular(environmentTexture).texture;
scene.environmentIntensity = 0.82;
environmentTexture.dispose();
pmremGenerator.dispose();

scene.background = new THREE.Color("#ffccaa");
scene.fog = new THREE.FogExp2("#ffccaa", 0.0022);
const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, .1, 900);
scene.add(camera);
const clock = new THREE.Clock();
const rearViewTarget = new THREE.WebGLRenderTarget(384, 144, { depthBuffer: true });
rearViewTarget.texture.colorSpace = THREE.SRGBColorSpace;
const rearViewCamera = new THREE.PerspectiveCamera(88, 384 / 144, .1, 260);
rearViewCamera.up.set(0, 1, 0);
let rearViewElapsed = 0;

const ambientLight = new THREE.HemisphereLight("#ffe0cc", "#333d40", 1.8);
scene.add(ambientLight);
const sun = new THREE.DirectionalLight("#ff9944", 3.6);
sun.position.set(-120, 180, 90);
sun.castShadow = true;

// --- 4K TIGHT-FRUSTUM SHADOW MAP ---
sun.shadow.mapSize.width = 4096;
sun.shadow.mapSize.height = 4096;
sun.shadow.camera.left = -65;
sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65;
sun.shadow.camera.bottom = -65;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 420;
sun.shadow.bias = -.00005;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(sun.target);

const material = (color, roughness = .8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function createAsphaltTexture() {
  const size = 256;
  const surface = document.createElement("canvas");
  surface.width = size;
  surface.height = size;
  const context = surface.getContext("2d");
  context.fillStyle = "#d9d9d5";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 4200; i++) {
    const color = Math.random() > .53 ? "35,39,42" : "255,255,255";
    context.fillStyle = `rgba(${color},${Math.random() * .15})`;
    const speck = Math.random() > .9 ? 2 : 1;
    context.fillRect(Math.random() * size, Math.random() * size, speck, speck);
  }
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

const asphaltMaterial = material("#34373a", .93);
asphaltMaterial.map = createAsphaltTexture();
asphaltMaterial.needsUpdate = true;
const grassMaterial = material("#48584b");
const grass = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), grassMaterial);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -30;
grass.receiveShadow = true;
scene.add(grass);

const circuitWorlds = new Map();
for (const circuit of CIRCUITS) {
  const group = new THREE.Group();
  const circuitTrack = createCircuitTrack(THREE, group, {
    asphaltMaterial,
    whiteMaterial: material("#f1f0e9", .66),
    material
  }, circuit);
  const terrainHeightAt = createCircuitTerrain(THREE, group, circuitTrack, circuit);
  createCircuitLandmarks(THREE, group, circuitTrack, circuit, material);
  createCircuitScenery(THREE, group, circuitTrack, circuit, material, terrainHeightAt);
  group.visible = false;
  scene.add(group);
  circuitWorlds.set(circuit.id, { group, track: circuitTrack });
}
let activeCircuit = getCircuit("monaco");
let activeWorld = circuitWorlds.get(activeCircuit.id);
activeWorld.group.visible = true;
let track = activeWorld.track;
let trackLength = track.length;
track.setRacingLineMode("off");
const weatherEffects = createWeatherEffects(THREE, scene);

// --- TIRE SMOKE & WET SPRAY PARTICLE SYSTEM ---
function createTireParticles() {
  const count = 140;
  const positions = new Float32Array(count * 3);
  const velocities = Array.from({ length: count }, () => new THREE.Vector3());
  const lives = new Float32Array(count);
  let cursor = 0;

  for (let i = 0; i < count; i++) positions[i * 3 + 1] = -50;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: "#eef3f7",
    size: 0.85,
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });

  const points = new THREE.Points(geometry, particleMat);
  points.frustumCulled = false;
  scene.add(points);

  const wheelOffsets = [
    new THREE.Vector3(-1.08, 0.25, -1.28),
    new THREE.Vector3(1.08, 0.25, -1.28),
    new THREE.Vector3(-1.08, 0.28, 1.32),
    new THREE.Vector3(1.08, 0.28, 1.32)
  ];

  return {
    update(dt, carPos, heading, speed, isBraking, isWet) {
      const speedAbs = Math.abs(speed);
      const emitSmoke = !isWet && isBraking && speedAbs > 24;
      const emitSpray = isWet && speedAbs > 10;

      if (emitSmoke || emitSpray) {
        particleMat.color.set(emitSpray ? "#cde2ee" : "#f2f4f5");
        particleMat.size = emitSpray ? 1.15 : 0.95;
        particleMat.opacity = emitSpray ? 0.34 : 0.46;

        const spawns = emitSpray ? 4 : 2;
        for (let s = 0; s < spawns; s++) {
          const idx = cursor;
          cursor = (cursor + 1) % count;
          const offset = wheelOffsets[emitSpray ? s : (s + 2)].clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
          positions[idx * 3] = carPos.x + offset.x + (Math.random() - 0.5) * 0.25;
          positions[idx * 3 + 1] = carPos.y + offset.y;
          positions[idx * 3 + 2] = carPos.z + offset.z + (Math.random() - 0.5) * 0.25;

          const backX = Math.sin(heading);
          const backZ = Math.cos(heading);
          velocities[idx].set(
            backX * (speedAbs * 0.22 + 2) + (Math.random() - 0.5) * 1.8,
            emitSpray ? 1.6 + Math.random() * 1.4 : 0.7 + Math.random() * 0.8,
            backZ * (speedAbs * 0.22 + 2) + (Math.random() - 0.5) * 1.8
          );
          lives[idx] = emitSpray ? 0.45 : 0.65;
        }
      }

      for (let i = 0; i < count; i++) {
        if (lives[i] > 0) {
          lives[i] -= dt;
          positions[i * 3] += velocities[i].x * dt;
          positions[i * 3 + 1] += velocities[i].y * dt;
          positions[i * 3 + 2] += velocities[i].z * dt;
          velocities[i].multiplyScalar(0.95);
          if (lives[i] <= 0) positions[i * 3 + 1] = -50;
        }
      }
      geometry.attributes.position.needsUpdate = true;
    }
  };
}
const tireParticles = createTireParticles();

let car = createFormulaCar(THREE, material);
scene.add(car);
const pitCrew = createPitCrew(THREE, scene, material);
const cockpit = createCockpit(THREE, camera, material, rearViewTarget.texture);
const rivals = [];
for (let i = 0; i < 7; i++) {
  const rival = createFormulaCar(
    THREE,
    material,
    ["#f2eee4", "#357ac2", "#d7a928", "#36a88a", "#b750c7", "#e77930", "#647382"][i],
    "#dce5e8"
  );
  rival.scale.setScalar(1.02);
  scene.add(rival);
  rivals.push({
    mesh: rival,
    phase: (i + 1) * .02,
    lane: [-4.3, 4.3, -1.8, 2.2, -5.3, 5.2, .7][i]
  });
}
const remoteCar = createFormulaCar(THREE, material, "#36c9c4", "#e7f2ef");
remoteCar.visible = false;
scene.add(remoteCar);
let remoteProgressRender = null;
const safetyCarMesh = createSafetyCarVisual(THREE, scene, material);

const clouds = new THREE.Group();
const cloudMaterial = new THREE.MeshBasicMaterial({ color: "#ffeedd", transparent: true, opacity: .45 });
for (let i = 0; i < 16; i++) {
  const cluster = new THREE.Group();
  for (let j = 0; j < 4; j++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), cloudMaterial);
    puff.position.set(j * 3 - 5, Math.sin(j * 2.1), Math.cos(j) * 1.5);
    puff.scale.set(4 + j % 3, 1.7 + j % 2, 2.2);
    cluster.add(puff);
  }
  cluster.position.set(-280 + (i * 149) % 550, 76 + (i % 4) * 14, -260 + (i * 211) % 520);
  clouds.add(cluster);
}
scene.add(clouds);

const state = {
  running: false,
  countdown: false,
  paused: false,
  speed: 0,
  throttlePedal: 0,
  position: track.centerAt(0),
  heading: Math.atan2(-track.tangentAt(0).x, -track.tangentAt(0).z),
  steeringAngle: 0,
  progress: 0,
  lane: 0,
  steer: 0,
  elapsed: 0,
  lapElapsed: 0,
  lap: 1,
  lapTarget: 3,
  mode: "race",
  aiDifficulty: 55,
  qualifyingStage: 0,
  qualifyingStageElapsed: 0,
  gear: 1,
  finished: false,
  cockpitView: false,
  damage: 0,
  tyreWear: 0,
  raceSystems: createRaceSystems(),
  straightMode: false,
  compound: "SOFT",
  weather: getWeather("sunrise") || { label: "SUNRISE", grip: 1, wear: 0.95, rain: 0, sunColor: "#ff9944", skyColor: "#ffccaa" },
  dynamicWeather: false,
  weatherStage: 0,
  nextWeatherChange: 0,
  weatherTransition: null,
  barrierCooldown: 0,
  vehicleCooldown: 0,
  safetyCar: createSafetyCarState(),
  contactMessage: "",
  contactMessageTime: 0,
  pit: createPitStopState()
};
const podium = createPodiumCelebration(document.querySelector("#podium"));
car.position.copy(state.position);
setCarOrientation(car, state.heading, track.tangentAt(0));
const keys = new Set();
const ids = {
  speed: document.querySelector("#speed"),
  gear: document.querySelector("#gear"),
  rpm: document.querySelector("#rpm"),
  engine: document.querySelector("#engine"),
  timer: document.querySelector("#timer"),
  lap: document.querySelector("#lap"),
  countdown: document.querySelector("#countdown"),
  raceUi: document.querySelector("#raceUi"),
  intro: document.querySelector("#intro"),
  footer: document.querySelector("#footer"),
  paused: document.querySelector("#paused"),
  minimap: document.querySelector("#minimap"),
  drs: document.querySelector("#drs"),
  pitStatus: document.querySelector("#pitStatus"),
  pitPrompt: document.querySelector("#pitPrompt"),
  collisionNotice: document.querySelector("#collisionNotice"),
  cameraLabel: document.querySelector("#cameraLabel"),
  racingLineStatus: document.querySelector("#racingLineStatus"),
  safetyCarStatus: document.querySelector("#safetyCarStatus"),
  damage: document.querySelector("#damage"),
  position: document.querySelector("#position"),
  flag: document.querySelector("#flag"),
  circuitSelect: document.querySelector("#circuitSelect"),
  racingLineSelect: document.querySelector("#racingLineSelect"),
  circuitName: document.querySelector("#circuitName"),
  trackStatus: document.querySelector("#trackStatus"),
  trackMapLabel: document.querySelector("#trackMapLabel"),
  sessionMode: document.querySelector("#sessionMode"),
  sessionSummary: document.querySelector("#sessionSummary"),
  lapLabel: document.querySelector("#lapLabel"),
  sessionClockLabel: document.querySelector("#sessionClockLabel"),
  sessionClock: document.querySelector("#sessionClock"),
  raceTitle: document.querySelector(".race-meta b"),
  weatherSelect: document.querySelector("#weatherSelect"),
  tyreSelect: document.querySelector("#tyreSelect"),
  pitTyreSelect: document.querySelector("#pitTyreSelect"),
  conditions: document.querySelector("#conditions"),
  weatherStatus: document.querySelector("#weatherStatus"),
  tyreStatus: document.querySelector("#tyreStatus"),
  gripStatus: document.querySelector("#gripStatus"),
  aeroStatus: document.querySelector("#aeroStatus"),
  ersStatus: document.querySelector("#ersStatus"),
  fuelStatus: document.querySelector("#fuelStatus"),
  tyreTemperature: document.querySelector("#tyreTemperature"),
  start: document.querySelector("#start"),
  teamNameInput: document.querySelector("#teamNameInput"),
  liveryColorInput: document.querySelector("#liveryColorInput"),
  multiplayerName: document.querySelector("#multiplayerName"),
  roomCodeInput: document.querySelector("#roomCodeInput"),
  lobbyDetails: document.querySelector("#lobbyDetails"),
  roomCodeDisplay: document.querySelector("#roomCodeDisplay"),
  copyRoomCodeButton: document.querySelector("#copyRoomCodeButton"),
  lobbyPlayers: document.querySelector("#lobbyPlayers"),
  lobbyStatus: document.querySelector("#lobbyStatus"),
  createRoomButton: document.querySelector("#createRoomButton"),
  joinRoomButton: document.querySelector("#joinRoomButton"),
  readyButton: document.querySelector("#readyButton"),
  hostStartButton: document.querySelector("#hostStartButton"),
  leaveRoomButton: document.querySelector("#leaveRoomButton"),
  aiDifficultySlider: document.querySelector("#aiDifficultySlider"),
  aiDifficultyValue: document.querySelector("#aiDifficultyValue")
};
const mapCtx = ids.minimap.getContext("2d");
ids.multiplayerName.value = `Driver-${Math.floor(100 + Math.random() * 900)}`;
let multiplayer;

// --- UPGRADED WEB AUDIO SYNTHESIZER ---
let audioContext;
let engineOscillator;
let harmonicOscillator;
let engineGain;
let tireScreechNode;
let tireGain;
let lastGear = 1;

// --- LEADERBOARD LOGIC ---
const LEADERBOARD_KEY = "apex_grid_time_trial_leaderboard";

function getLeaderboard() {
  try {
    const data = localStorage.getItem(LEADERBOARD_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
}

function saveLeaderboardEntry(teamName, timeInSeconds, compound) {
  const leaderboard = getLeaderboard();
  leaderboard.push({
    team: teamName || "SCUDERIA APEX",
    time: timeInSeconds,
    formattedTime: formatTime(timeInSeconds),
    compound: compound,
    date: new Date().toLocaleDateString()
  });
  leaderboard.sort((a, b) => a.time - b.time);
  const top5 = leaderboard.slice(0, 5);
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(top5));
  } catch (e) {
    console.error("Could not save leaderboard to localStorage", e);
  }
  renderLeaderboard();
}

function renderLeaderboard() {
  const listEl = document.querySelector("#leaderboardList");
  if (!listEl) return;
  const leaderboard = getLeaderboard();
  if (leaderboard.length === 0) {
    listEl.innerHTML = `<li style="color: #7a868f;">No time trial records yet.</li>`;
    return;
  }
  listEl.innerHTML = leaderboard.map((entry, index) => `
    <li style="display: flex; justify-content: space-between; align-items: center; padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,.06);">
      <span><b>#${index + 1}</b> ${entry.team} <small style="color:#9da6ad;">(${entry.compound})</small></span>
      <span style="font-family: 'DM Mono', monospace; color: #7adea4;">${entry.formattedTime}</span>
    </li>
  `).join("");
}

renderLeaderboard();

function startEngineAudio() {
  if (engineOscillator) {
    audioContext.resume();
    return;
  }
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  
  engineGain = audioContext.createGain();
  engineGain.gain.value = 0.015;
  engineGain.connect(audioContext.destination);

  engineOscillator = audioContext.createOscillator();
  engineOscillator.type = "sawtooth";
  engineOscillator.frequency.value = 65;
  engineOscillator.connect(engineGain);
  engineOscillator.start();

  harmonicOscillator = audioContext.createOscillator();
  harmonicOscillator.type = "square";
  harmonicOscillator.frequency.value = 130;
  
  const harmonicGain = audioContext.createGain();
  harmonicGain.gain.value = 0.35;
  harmonicOscillator.connect(harmonicGain);
  harmonicGain.connect(engineGain);
  harmonicOscillator.start();

  const bufferSize = audioContext.sampleRate * 2;
  const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  tireScreechNode = audioContext.createBufferSource();
  tireScreechNode.buffer = noiseBuffer;
  tireScreechNode.loop = true;

  const bandpass = audioContext.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 1200;
  bandpass.Q.value = 3.5;

  tireGain = audioContext.createGain();
  tireGain.gain.value = 0.0;

  tireScreechNode.connect(bandpass);
  bandpass.connect(tireGain);
  tireGain.connect(audioContext.destination);
  tireScreechNode.start();
}

function triggerGearShiftPop() {
  if (!audioContext || audioContext.state !== "running") return;
  const pop = audioContext.createOscillator();
  const popGain = audioContext.createGain();
  pop.type = "triangle";
  pop.frequency.setValueAtTime(180, audioContext.currentTime);
  pop.frequency.exponentialRampToValueAtTime(40, audioContext.currentTime + 0.08);
  popGain.gain.setValueAtTime(0.04, audioContext.currentTime);
  popGain.gain.linearRampToValueAtTime(0.0, audioContext.currentTime + 0.08);
  pop.connect(popGain);
  popGain.connect(audioContext.destination);
  pop.start();
  pop.stop(audioContext.currentTime + 0.08);
}

ids.sessionMode.addEventListener("change", () => {
  const val = ids.sessionMode.value;
  let summary = "3 LAPS";
  if (val.startsWith("race-")) {
    summary = `${val.split("-")[1]} LAPS`;
  } else if (val === "sprint") {
    summary = "SQ1 · SQ2 · SQ3";
  } else if (val === "time-trial") {
    summary = "1 LAP";
  }
  ids.sessionSummary.textContent = summary;
});

const sunriseFallback = { label: "SUNRISE", grip: 1, wear: 0.95, rain: 0, sunColor: "#ff9944", skyColor: "#ffccaa" };

function resolveWeather(key) {
  const selected = key === "auto" ? activeCircuit.forecast[0] : key;
  return getWeather(selected) || sunriseFallback;
}

function updateSetupSummary() {
  const weather = resolveWeather(ids.weatherSelect.value);
  const label = ids.weatherSelect.value === "auto" ? `FORECAST · ${weather.label}` : weather.label;
  ids.conditions.textContent = `${label} · ${weather.rain > 0.4 ? "WET" : "DRY"}`;
}
ids.weatherSelect.addEventListener("change", updateSetupSummary);
updateSetupSummary();

function setAiDifficulty(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 110) return false;
  const difficulty = Math.round(parsed / 5) * 5;
  state.aiDifficulty = difficulty;
  ids.aiDifficultySlider.value = String(difficulty);
  ids.aiDifficultyValue.textContent = String(difficulty);
  return true;
}

ids.aiDifficultySlider.addEventListener("input", () => setAiDifficulty(ids.aiDifficultySlider.value));
ids.aiDifficultySlider.addEventListener("change", () => {
  if (multiplayer?.isHost()) multiplayer.updateHostConfig(currentRoomConfig());
});

function selectCircuit(id) {
  if (state.running) return;
  const circuit = getCircuit(id);
  const world = circuitWorlds.get(circuit.id);
  if (!world) return;
  if (activeWorld) activeWorld.group.visible = false;
  activeCircuit = circuit;
  activeWorld = world;
  activeWorld.group.visible = true;
  track = activeWorld.track;
  trackLength = track.length;
  setRacingLineMode(ids.racingLineSelect.value);
  grassMaterial.color.set(circuit.grass);
  ids.circuitName.textContent = circuit.name;
  ids.trackStatus.textContent = `${circuit.character} · ${circuit.region}`;
  ids.trackMapLabel.textContent = circuit.name;
  scene.background.set(resolveWeather(ids.weatherSelect.value).skyColor);
  scene.fog.color.set(resolveWeather(ids.weatherSelect.value).skyColor);
  state.position = track.centerAt(0).clone();
  state.heading = Math.atan2(-track.tangentAt(0).x, -track.tangentAt(0).z);
  state.progress = 0;
  car.position.copy(state.position);
  setCarOrientation(car, state.heading, track.tangentAt(0));
  rivals.forEach((rival, index) => {
    placeOnTrack(rival.mesh, (index + 1) * 0.02, rival.lane);
  });
  drawMap(0);
  updateSetupSummary();
}

ids.circuitSelect.addEventListener("change", () => selectCircuit(ids.circuitSelect.value));

function setRacingLineMode(mode) {
  const safeMode = ["off", "corners", "full"].includes(mode) ? mode : "corners";
  track.setRacingLineMode(safeMode);
  ids.racingLineSelect.value = safeMode;
  ids.racingLineStatus.textContent = `RACING LINE · ${safeMode.toUpperCase()}`;
}

ids.racingLineSelect.addEventListener("change", () => setRacingLineMode(ids.racingLineSelect.value));

function currentRoomConfig() {
  return {
    circuit: ids.circuitSelect.value,
    mode: ids.sessionMode.value,
    weather: ids.weatherSelect.value,
    aiDifficulty: state.aiDifficulty
  };
}

function applyRoomConfig(config) {
  if (!config) return;
  const modes = new Set(["race", "race-5", "race-10", "race-20", "sprint", "time-trial"]);
  const weather = new Set(["auto", "sunrise", "clear", "overcast", "drizzle", "rain", "storm"]);
  if (CIRCUITS.some(circuit => circuit.id === config.circuit)) {
    ids.circuitSelect.value = config.circuit;
    ids.circuitSelect.dispatchEvent(new Event("change"));
  }
  if (modes.has(config.mode)) {
    ids.sessionMode.value = config.mode;
    ids.sessionMode.dispatchEvent(new Event("change"));
  }
  if (weather.has(config.weather)) {
    ids.weatherSelect.value = config.weather;
    ids.weatherSelect.dispatchEvent(new Event("change"));
  }
  if (Number.isFinite(config.aiDifficulty)) setAiDifficulty(config.aiDifficulty);
}

function renderLobby(data) {
  const active = Boolean(data.config || data.roomCode);
  if (!data.host && Number.isFinite(data.config?.aiDifficulty)) {
    setAiDifficulty(data.config.aiDifficulty);
  }
  ids.lobbyDetails.classList.toggle("hidden", !active);
  ids.createRoomButton.disabled = active;
  ids.joinRoomButton.disabled = active;
  ids.roomCodeDisplay.textContent = data.host && data.roomCode ? `ROOM ${data.roomCode}` : "";
  ids.lobbyPlayers.textContent = data.waiting
    ? `YOU · ${data.localName || "DRIVER"}${data.host ? " · HOST" : ""} · ${data.ready ? "CONFIRMED" : "NOT CONFIRMED"}   /   WAITING FOR DRIVER`
    : `${data.localName} · ${data.ready ? "CONFIRMED" : "NOT CONFIRMED"}    VS    ${data.remoteName} · ${data.remoteReady ? "CONFIRMED" : "NOT CONFIRMED"}`;
  ids.readyButton.textContent = data.ready ? "WITHDRAW CONFIRMATION" : "CONFIRM DRIVER";
  ids.readyButton.disabled = data.waiting;
  ids.hostStartButton.classList.toggle("hidden", !data.host);
  ids.hostStartButton.disabled = !data.canStart;
  ids.copyRoomCodeButton.classList.toggle("hidden", !data.host || !data.roomCode);
  ids.leaveRoomButton.classList.toggle("hidden", !active);
  ids.start.classList.toggle("hidden", active);
  ids.sessionMode.disabled = active && !data.host;
  ids.weatherSelect.disabled = active && !data.host;
  ids.circuitSelect.disabled = active && !data.host;
  ids.aiDifficultySlider.disabled = active && !data.host;
  ids.lobbyStatus.classList.remove("error");
}

multiplayer = createMultiplayer({
  onStatus(message, error = false) {
    ids.lobbyStatus.textContent = message;
    ids.lobbyStatus.classList.toggle("error", error);
  },
  onLobby: renderLobby,
  onStart({ startAt, config }) {
    applyRoomConfig(config);
    startRace(startAt);
  },
  onPlayer() {},
  onPause(paused) {
    if (!state.running) return;
    state.paused = paused;
    ids.paused.classList.toggle("show", state.paused);
    if (state.paused) audioContext?.suspend();
    else audioContext?.resume();
  }
});

async function runLobbyAction(action) {
  try {
    await action();
  } catch (error) {
    ids.lobbyStatus.textContent = error.message || "Could not connect to multiplayer.";
    ids.lobbyStatus.classList.add("error");
  }
}

ids.createRoomButton.addEventListener("click", () => {
  runLobbyAction(() => multiplayer.createRoom(ids.multiplayerName.value, currentRoomConfig()));
});
ids.joinRoomButton.addEventListener("click", () => {
  runLobbyAction(() => multiplayer.joinRoom(ids.multiplayerName.value, ids.roomCodeInput.value));
});
ids.readyButton.addEventListener("click", () => {
  const lobby = multiplayer.getLobbyState();
  multiplayer.setReady(!lobby.ready);
});
ids.hostStartButton.addEventListener("click", () => {
  if (multiplayer.start()) startEngineAudio();
});
ids.leaveRoomButton.addEventListener("click", () => multiplayer.leave());
ids.copyRoomCodeButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(multiplayer.getLobbyState().roomCode);
    ids.lobbyStatus.textContent = "Room code copied. Send it to the other driver.";
    ids.lobbyStatus.classList.remove("error");
  } catch (error) {
    console.warn("Could not copy the room code:", error);
    ids.lobbyStatus.textContent = "Copy the room code shown above and send it to the other driver.";
    ids.lobbyStatus.classList.add("error");
  }
});
ids.roomCodeInput.addEventListener("input", () => {
  ids.roomCodeInput.value = ids.roomCodeInput.value.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
});
ids.sessionMode.addEventListener("change", () => multiplayer.updateHostConfig(currentRoomConfig()));
ids.weatherSelect.addEventListener("change", () => multiplayer.updateHostConfig(currentRoomConfig()));
ids.circuitSelect.addEventListener("change", () => multiplayer.updateHostConfig(currentRoomConfig()));
function requirePlayerConfirmationAgain() {
  const lobby = multiplayer.getLobbyState();
  if (!state.running && lobby.roomCode && lobby.ready) multiplayer.setReady(false);
}
ids.tyreSelect.addEventListener("change", requirePlayerConfirmationAgain);
ids.teamNameInput.addEventListener("input", requirePlayerConfirmationAgain);
ids.liveryColorInput.addEventListener("input", requirePlayerConfirmationAgain);

function applyWeatherLook(weather) {
  const rain = Math.max(0, Math.min(1, weather.rain));
  const asphaltColor = new THREE.Color("#34373a").lerp(new THREE.Color("#252b31"), rain * 0.7);
  sun.color.set(weather.sunColor);
  sun.intensity = 3.6 - rain * 1.15;
  ambientLight.intensity = weather.ambientIntensity || 1.4;
  scene.background.set(weather.skyColor);
  scene.fog.color.set(weather.skyColor);
  asphaltMaterial.color.copy(asphaltColor);
  asphaltMaterial.roughness = 0.93 - rain * 0.72;
  asphaltMaterial.metalness = 0.04 + rain * 0.32;
  scene.environmentIntensity = 0.55 + rain * 0.42;
  weatherEffects.setWeather(weather);
}

function advanceRaceWeather(dt) {
  if (state.dynamicWeather && state.elapsed >= state.nextWeatherChange) {
    state.weatherStage = (state.weatherStage + 1) % activeCircuit.forecast.length;
    const nextWeather = getWeather(activeCircuit.forecast[state.weatherStage]);
    state.weatherTransition = { from: state.weather, to: nextWeather, elapsed: 0, duration: 12 };
    state.nextWeatherChange += 45;
    ids.weatherStatus.textContent = `WEATHER · ${nextWeather.label} APPROACHING`;
  }

  const transition = state.weatherTransition;
  if (!transition) return;
  transition.elapsed += dt;
  const blend = Math.min(1, transition.elapsed / transition.duration);
  const color = key => new THREE.Color(transition.from[key]).lerp(new THREE.Color(transition.to[key]), blend);
  state.weather = {
    ...transition.to,
    rain: THREE.MathUtils.lerp(transition.from.rain, transition.to.rain, blend),
    grip: THREE.MathUtils.lerp(transition.from.grip, transition.to.grip, blend),
    wear: THREE.MathUtils.lerp(transition.from.wear, transition.to.wear, blend),
    sunColor: `#${color("sunColor").getHexString()}`,
    skyColor: `#${color("skyColor").getHexString()}`,
    ambientIntensity: THREE.MathUtils.lerp(
      transition.from.ambientIntensity || 1.4,
      transition.to.ambientIntensity || 1.4,
      blend
    )
  };
  applyWeatherLook(state.weather);
  if (blend >= 1) {
    state.weather = transition.to;
    state.weatherTransition = null;
    ids.weatherStatus.textContent = `WEATHER · ${state.weather.label}`;
  }
}

function startRace(synchronizedStartAt = Date.now() + 3500) {
  try {
    startEngineAudio();
    if (audioContext && audioContext.state === "suspended") {
      audioContext.resume();
    }
  } catch (e) {
    console.warn("AudioContext skipped or blocked:", e);
  }

  state.mode = ids.sessionMode.value;
  if (state.mode.startsWith("race-")) {
    state.lapTarget = parseInt(state.mode.split("-")[1], 10);
    state.mode = "race";
  } else {
    state.lapTarget = state.mode === "time-trial" ? 1 : 3;
  }

  state.weather = resolveWeather(ids.weatherSelect.value);
  state.dynamicWeather = ids.weatherSelect.value === "auto";
  state.weatherStage = 0;
  state.nextWeatherChange = 45;
  state.weatherTransition = null;
  state.compound = ids.tyreSelect.value;
  ids.pitTyreSelect.value = state.compound;
  state.tyreWear = 0;
  const fuelLoad = state.mode === "sprint" ? 60 : state.mode === "time-trial" ? 3 : state.lapTarget * 4.5;
  state.raceSystems = createRaceSystems(fuelLoad, {
    straightZones: activeCircuit.straightZones,
    detectionZones: activeCircuit.detectionZones
  });
  state.straightMode = false;
  state.damage = 0;
  state.safetyCar = createSafetyCarState();
  ids.safetyCarStatus.classList.remove("active");
  ids.safetyCarStatus.textContent = "SAFETY CAR · STANDBY";
  applyWeatherLook(state.weather);

  state.qualifyingStage = 0;
  state.qualifyingStageElapsed = 0;

  const customLiveryColor = ids.liveryColorInput.value;
  scene.remove(car);
  car = createFormulaCar(THREE, material, customLiveryColor, "#f4f1e8");
  scene.add(car);

  ids.raceTitle.textContent = state.mode === "sprint"
    ? `${activeCircuit.region} · SQ1`
    : state.mode === "time-trial" ? `${activeCircuit.region} · TIME TRIAL` : `${activeCircuit.region} · GRAND PRIX`;
  document.querySelector("#podium h2").textContent = `${activeCircuit.region} PODIUM`;
  ids.lapLabel.textContent = state.mode === "sprint" ? "QUALIFYING" : "LAP";
  ids.sessionClockLabel.style.display = state.mode === "sprint" ? "block" : "none";
  ids.sessionClock.style.display = state.mode === "sprint" ? "block" : "none";
  ids.lap.textContent = state.mode === "sprint" ? "SQ1" : `01 / ${state.lapTarget.toString().padStart(2, "0")}`;
  
  state.lane = multiplayer.isConnected() ? (multiplayer.isHost() ? -2.2 : 2.2) : 0;
  state.position.copy(track.centerAt(0)).addScaledVector(track.sideAt(0), state.lane);
  car.position.copy(state.position);
  state.heading = Math.atan2(-track.tangentAt(0).x, -track.tangentAt(0).z);
  setCarOrientation(car, state.heading, track.tangentAt(0));
  state.steeringAngle = 0;
  state.lapElapsed = 0;
  state.elapsed = 0;
  state.finished = false;
  initializeAiDrivers(rivals);
  rivals.forEach(rival => placeOnTrack(rival.mesh, rival.progress, rival.lane));
  state.pit = createPitStopState(state.compound);
  podium.hide();
  document.querySelector("#podium p").textContent = "CHEQUERED FLAG · RACE COMPLETE";
  ids.pitStatus.textContent = state.pit.message;
  ids.weatherStatus.textContent = `WEATHER · ${state.weather.label}`;
  ids.tyreStatus.textContent = `${state.compound} · 100%`;
  ids.gripStatus.textContent = `GRIP · ${Math.round(state.weather.grip * tyreCompounds[state.compound].grip * 100)}%`;
  ids.flag.textContent = "● GREEN FLAG";
  state.speed = 0;
  state.throttlePedal = 0;
  state.progress = 0;
  state.lap = 1;
  ids.intro.classList.add("hidden");
  ids.footer.classList.add("hidden");
  ids.raceUi.classList.add("active");
  remoteCar.visible = false;
  remoteProgressRender = null;
  const lobby = multiplayer.getLobbyState();
  document.querySelector("#opponentStatus").textContent = multiplayer.isConnected()
    ? `${lobby.remoteName.toUpperCase()} · ONLINE`
    : "SOLO RACE";
  state.running = true;
  state.countdown = true;
  state.startAt = synchronizedStartAt;
  ids.countdown.textContent = "3";
  ids.countdown.classList.remove("hidden");
}

document.querySelector("#start").addEventListener("click", () => startRace());

function updateCountdown() {
  if (!state.countdown) return;
  const remaining = state.startAt - Date.now();
  if (remaining <= 0) {
    state.countdown = false;
    ids.countdown.classList.add("hidden");
    return;
  }
  const count = Math.ceil(remaining / 1000) - 1;
  ids.countdown.textContent = count <= 0 ? "GO" : count.toString();
}

function toggleCockpit() {
  state.cockpitView = !state.cockpitView;
  cockpit.setVisible(state.cockpitView);
  car.userData.halo.visible = !state.cockpitView;
  ids.cameraLabel.textContent = state.cockpitView ? "COCKPIT CAM · C" : "CHASE CAM · C";
  document.body.classList.toggle("cockpit-view", state.cockpitView);
}

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === "c") toggleCockpit();
  if (key === "l" && state.running && !state.countdown) cycleRacingLineMode();
  if (key === "e" && state.running && !state.countdown) {
    state.raceSystems.ersMode = (state.raceSystems.ersMode + 1) % 3;
  }
  if (key === "i" && state.running && !state.countdown) {
    const result = requestPitStop(state.pit, state.progress, state.speed, state.lane, {
      start: track.pitStart,
      end: track.pitEnd,
      boxProgress: (track.pitStart + track.pitEnd) * 0.5
    }, ids.pitTyreSelect.value);
    state.pit.message = result.message;
    ids.pitStatus.textContent = result.message;
    state.contactMessageTime = result.ok ? 2 : 3;
    if (!result.ok) state.contactMessage = result.message;
  }
  if (key === "p" && state.running && !state.countdown) {
    state.paused = !state.paused;
    ids.paused.classList.toggle("show", state.paused);
    multiplayer.setPaused(state.paused);
    if (state.paused) audioContext?.suspend();
    else audioContext?.resume();
  }
});

function cycleRacingLineMode() {
  const modes = ["off", "corners", "full"];
  const current = modes.indexOf(ids.racingLineSelect.value);
  setRacingLineMode(modes[(current + 1) % modes.length]);
}
window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = Math.floor(seconds % 60).toString().padStart(2, "0");
  const millis = Math.floor(seconds % 1 * 1000).toString().padStart(3, "0");
  return `${mins}:${secs}.${millis}`;
}

function mapPoint(point, width, height, bounds) {
  const scale = Math.min(
    (width - 24) / Math.max(1, bounds.maxX - bounds.minX),
    (height - 20) / Math.max(1, bounds.maxZ - bounds.minZ)
  );
  const offsetX = (width - (bounds.maxX - bounds.minX) * scale) / 2;
  const offsetY = (height - (bounds.maxZ - bounds.minZ) * scale) / 2;
  return {
    x: offsetX + (point.x - bounds.minX) * scale,
    y: offsetY + (point.z - bounds.minZ) * scale
  };
}

function drawMap(progress) {
  const width = ids.minimap.width, height = ids.minimap.height;
  const bounds = track.mapPoints.reduce((result, point) => ({
    minX: Math.min(result.minX, point.x),
    maxX: Math.max(result.maxX, point.x),
    minZ: Math.min(result.minZ, point.z),
    maxZ: Math.max(result.maxZ, point.z)
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
  mapCtx.clearRect(0, 0, width, height);
  mapCtx.beginPath();
  for (let i = 0; i <= track.mapPoints.length; i++) {
    const point = mapPoint(track.mapPoints[i % track.mapPoints.length], width, height, bounds);
    if (i === 0) mapCtx.moveTo(point.x, point.y);
    else mapCtx.lineTo(point.x, point.y);
  }
  mapCtx.closePath();
  mapCtx.strokeStyle = "rgba(255,255,255,.52)";
  mapCtx.lineWidth = 9;
  mapCtx.stroke();
  mapCtx.strokeStyle = "#59636a";
  mapCtx.lineWidth = 5;
  mapCtx.stroke();
  const start = mapPoint(track.centerAt(0), width, height, bounds);
  mapCtx.fillStyle = "#f4f3ec";
  mapCtx.fillRect(start.x - 1, start.y - 7, 2, 14);
  const player = mapPoint(state.position, width, height, bounds);
  mapCtx.beginPath();
  mapCtx.arc(player.x, player.y, 6, 0, Math.PI * 2);
  mapCtx.fillStyle = "#ff4a42";
  mapCtx.shadowColor = "#ff4a42";
  mapCtx.shadowBlur = 12;
  mapCtx.fill();
  mapCtx.shadowBlur = 0;
  const opponent = multiplayer?.getLatestSnapshot();
  if (opponent) {
    const rival = mapPoint(track.centerAt(opponent.progress), width, height, bounds);
    mapCtx.beginPath();
    mapCtx.arc(rival.x, rival.y, 5, 0, Math.PI * 2);
    mapCtx.fillStyle = "#36c9c4";
    mapCtx.fill();
  }
}

function placeOnTrack(target, progress, offset) {
  const point = track.centerAt(progress);
  const tangent = track.tangentAt(progress);
  const side = track.sideAt(progress);
  target.position.set(point.x + side.x * offset, point.y + .04, point.z + side.z * offset);
  setCarOrientation(target, Math.atan2(-tangent.x, -tangent.z), tangent);
  return { point, tangent, side };
}

function setCarOrientation(target, heading, tangent, roll = 0) {
  target.rotation.order = "YXZ";
  target.rotation.set(
    Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z)),
    heading,
    roll
  );
}

function getDetectionGap() {
  let gap = Infinity;
  const compare = opponentProgress => {
    let distance = (opponentProgress - state.progress) % 1;
    if (distance > 0.5) distance -= 1;
    else if (distance < -0.5) distance += 1;
    if (distance <= 0) return;
    gap = Math.min(gap, distance * trackLength / Math.max(20, Math.abs(state.speed)));
  };
  for (const rival of rivals) compare(rival.progress);
  const opponent = multiplayer.getLatestSnapshot();
  if (opponent) compare(opponent.progress);
  return gap;
}

function registerImpact(message, amount) {
  state.damage = Math.min(100, state.damage + amount);
  state.contactMessage = message;
  state.contactMessageTime = 2.5;
  ids.collisionNotice.textContent = message;
  ids.collisionNotice.classList.add("show");
}

function deploySafetyCarForIncident(progress, reason) {
  if (!deploySafetyCar(state.safetyCar, progress, reason)) return false;
  ids.safetyCarStatus.classList.add("active");
  ids.safetyCarStatus.textContent = `SAFETY CAR · ${reason}`;
  ids.collisionNotice.textContent = `SAFETY CAR DEPLOYED · ${reason}`;
  ids.collisionNotice.classList.add("show");
  state.contactMessageTime = 4;
  return true;
}

function updateRace(dt) {
  if (!state.running || state.paused || state.countdown) return;
  state.elapsed += dt;
  advanceRaceWeather(dt);
  updateAiDrivers(rivals, {
    dt,
    track,
    trackLength,
    playerProgress: state.progress,
    playerLane: state.lane,
    playerSpeed: state.speed,
    rain: state.weather.rain,
    difficulty: state.aiDifficulty,
    safetyCar: state.safetyCar
  });
  const incidents = updateAiContacts(rivals, track, dt);
  const majorIncident = incidents.find(incident => incident.severe);
  if (majorIncident && !state.safetyCar.active) {
    deploySafetyCarForIncident(majorIncident.progress, "MAJOR AI CRASH");
  }
  const safetyCarEvent = updateSafetyCarState(state.safetyCar, dt, trackLength);
  if (safetyCarEvent === "ending") ids.safetyCarStatus.textContent = "SAFETY CAR · IN THIS LAP";
  if (safetyCarEvent === "green") ids.safetyCarStatus.textContent = "SAFETY CAR · GREEN FLAG";
  ids.safetyCarStatus.classList.toggle("active", state.safetyCar.active);
  if (state.safetyCar.active) {
    ids.safetyCarStatus.textContent = state.safetyCar.phase === "ending"
      ? "SAFETY CAR · IN THIS LAP"
      : `SAFETY CAR · ${state.safetyCar.reason}`;
  }
  updateSafetyCarVisual(safetyCarMesh, state.safetyCar, track, state.elapsed);
  state.lapElapsed += dt;
  state.vehicleCooldown = Math.max(0, state.vehicleCooldown - dt);
  state.contactMessageTime = Math.max(0, state.contactMessageTime - dt);
  ids.collisionNotice.classList.toggle(
    "show",
    state.contactMessageTime > 0 && (state.damage > 0 || state.safetyCar.active)
  );

  if (state.mode === "sprint") {
    const stageDurations = [720, 600, 480];
    state.qualifyingStageElapsed += dt;
    const remaining = Math.max(0, stageDurations[state.qualifyingStage] - state.qualifyingStageElapsed);
    ids.sessionClock.textContent = formatTime(remaining);
    if (remaining === 0) {
      state.qualifyingStage++;
      state.qualifyingStageElapsed = 0;
      state.lapElapsed = 0;
      if (state.qualifyingStage >= stageDurations.length) {
        state.running = false;
        state.finished = true;
        ids.flag.textContent = "● SESSION COMPLETE";
        podium.celebrate();
      } else {
        const stage = state.qualifyingStage + 1;
        ids.raceTitle.textContent = `SPRINT QUALIFYING · SQ${stage}`;
        ids.lap.textContent = `SQ${stage}`;
        ids.sessionClock.textContent = formatTime(stageDurations[state.qualifyingStage]);
      }
    }
  }

  const throttleTarget = !state.pit.active && (keys.has("w") || keys.has("arrowup")) ? 1 : 0;
  const pedalRate = throttleTarget > state.throttlePedal ? 2.8 : 5.5;
  state.throttlePedal += Math.sign(throttleTarget - state.throttlePedal) *
    Math.min(Math.abs(throttleTarget - state.throttlePedal), dt * pedalRate);
  const throttle = state.throttlePedal;
  const braking = keys.has("s") || keys.has("arrowdown") || keys.has(" ");
  const reverse = keys.has("s") || keys.has("arrowdown");
  const steerInput = (keys.has("a") || keys.has("arrowleft") ? 1 : 0) -
    (keys.has("d") || keys.has("arrowright") ? 1 : 0);
  const systems = updateRaceSystems(state.raceSystems, {
    dt,
    speed: state.speed,
    throttle,
    braking,
    steer: steerInput,
    weatherGrip: state.weather.grip,
    rain: state.weather.rain,
    progress: state.progress,
    detectionGap: getDetectionGap(),
    overtakeButton: keys.has("m")
  });
  state.straightMode = systems.straightMode;
  car.userData.setAero(state.straightMode, dt);

  if (state.pit.active) {
    const complete = updatePitStop(state.pit, dt);
    state.speed = 0;
    state.position.copy(track.pitBoxPosition());
    car.position.copy(state.position);
    const pitProgress = (track.pitStart + track.pitEnd) * 0.5;
    const pitTangent = track.tangentAt(pitProgress);
    state.heading = Math.atan2(-pitTangent.x, -pitTangent.z);
    setCarOrientation(car, state.heading, pitTangent);
    car.userData.setBraking?.(false, 0, dt);
    tireParticles.update(dt, state.position, state.heading, 0, false, false);
    ids.pitPrompt.classList.remove("show");
    if (complete) {
      state.progress = Math.floor(state.progress) + pitProgress;
      state.damage = 0;
      state.tyreWear = 0;
      state.raceSystems.tyreSurfaceTemp = 82;
      state.raceSystems.tyreCoreTemp = 88;
      state.compound = state.pit.compound;
      ids.pitTyreSelect.value = state.compound;
      state.contactMessage = "PIT STOP COMPLETE · CAR REPAIRED";
      state.contactMessageTime = 3;
    }
    const pitPosition = car.position.clone().add(new THREE.Vector3(0, 1.62, 0));
    if (state.cockpitView) {
      camera.position.copy(pitPosition).addScaledVector(pitTangent, .55);
      camera.lookAt(pitPosition.clone().addScaledVector(pitTangent, 32));
    } else {
      camera.position.lerp(car.position.clone().add(new THREE.Vector3(0, 6.1, 0)).addScaledVector(pitTangent, -15.8), 1 - Math.exp(-dt * 3.2));
      camera.lookAt(car.position.clone().addScaledVector(pitTangent, 8).add(new THREE.Vector3(0, 1.6, 0)));
    }
  } else {
    const fraction = state.progress - Math.floor(state.progress);
    const pitBoxProgress = (track.pitStart + track.pitEnd) * 0.5;
    let paceSpeedLimit = state.safetyCar.active ? SAFETY_CAR_SPEED : Infinity;
    if (state.pit.approaching) {
      const boxDistance = (pitBoxProgress - fraction) * trackLength;
      if (boxDistance >= -4) {
        paceSpeedLimit = Math.min(
          paceSpeedLimit,
          80 / 3.6,
          Math.sqrt(2 * 16 * Math.max(0, boxDistance))
        );
      }
    }
    const vehiclePose = stepVehicle(state, {
      throttle,
      brake: braking,
      reverse,
      steer: steerInput,
      straightMode: systems.straightMode,
      overtake: systems.overtakeActive,
      ersMode: state.raceSystems.ersMode,
      ersBattery: state.raceSystems.battery,
      fuelMassFactor: systems.fuelMassFactor,
      surfaceGrip: systems.thermalGrip * systems.trackGrip,
      wetDeploymentFactor: systems.wetDeploymentFactor,
      compound: state.compound,
      weatherGrip: state.weather.grip,
      weatherWear: state.weather.wear,
      rain: state.weather.rain,
      paceSpeedLimit
    }, dt, track);
    state.steer = state.steeringAngle / vehicleHandling.maxSteeringAngle;
    if (vehiclePose.barrierHit) registerImpact("BARRIER CONTACT · SPEED LOST", 9);
    if (state.pit.approaching) {
      const boxDistance = (pitBoxProgress - (state.progress - Math.floor(state.progress))) * trackLength;
      if (boxDistance <= 0 && boxDistance >= -4 && Math.abs(state.speed) <= 5) {
        state.progress = Math.floor(state.progress) + pitBoxProgress;
        state.position.copy(track.pitBoxPosition());
        state.speed = 0;
        car.position.copy(state.position);
        beginPitService(state.pit);
      } else if (boxDistance < -4) {
        state.pit.approaching = false;
        state.pit.message = "PIT · BOX MISSED";
      }
    }
    const speedFraction = Math.abs(state.speed) / vehicleHandling.maxSpeed;
    const progress = state.progress % 1;
    car.position.copy(state.position);
    car.userData.setSteering(state.steer);
    car.userData.setBraking?.(braking, speedFraction, dt);
    setCarOrientation(car, state.heading, vehiclePose.projection.tangent, -state.steer * speedFraction * .035);
    tireParticles.update(dt, state.position, state.heading, state.speed, braking, state.weather.rain > 0);

    if (state.vehicleCooldown <= 0) {
      for (const rival of rivals) {
        const playerImpactSpeed = Math.abs(state.speed);
        const rivalImpactSpeed = Math.abs(rival.speed);
        const contact = resolveVehiclePairContact(
          car.position,
          rival.mesh.position,
          state.lane,
          rival.lane,
          state.speed,
          rival.speed,
          vehiclePose.projection.side,
          state.vehicleCooldown
        );
        if (contact.hit) {
          state.lane = contact.firstLane;
          rival.lane = contact.secondLane;
          state.speed = contact.firstSpeed;
          rival.speed = contact.secondSpeed;
          state.vehicleCooldown = contact.cooldown;
          state.position.copy(vehiclePose.projection.point).addScaledVector(vehiclePose.projection.side, state.lane);
          car.position.copy(state.position);
          placeOnTrack(rival.mesh, rival.progress, rival.lane);
          const closingSpeed = Math.abs(playerImpactSpeed - rivalImpactSpeed);
          const damage = calculateCrashDamage(Math.max(playerImpactSpeed, rivalImpactSpeed), closingSpeed);
          state.damage = Math.min(100, state.damage + damage);
          rival.damage = Math.min(100, (rival.damage || 0) + damage);
          registerImpact("CAR CONTACT · CHECK YOUR LINE", damage);
          if (closingSpeed >= 24 && Math.max(playerImpactSpeed, rivalImpactSpeed) >= 40 &&
              !state.safetyCar.active) {
            deploySafetyCarForIncident(
              Math.max(state.progress, rival.progress),
              "HIGH-SPEED CAR CRASH"
            );
          }
          break;
        }
      }
    }

    const newLap = Math.floor(state.progress) + 1;
    if (newLap > state.lap) {
      state.lap = newLap;
      state.lapElapsed = 0;
      if (state.mode !== "sprint" && state.lap > state.lapTarget) {
        state.finished = true;
        state.running = false;
        ids.flag.textContent = "● CHEQUERED FLAG";
        
        if (state.mode === "time-trial") {
          const teamName = ids.teamNameInput.value.trim() || "SCUDERIA APEX";
          saveLeaderboardEntry(teamName, state.elapsed, state.compound);
        }

        podium.celebrate();
      }
    }

    const headingForward = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
    const worldPosition = state.position.clone().add(new THREE.Vector3(0, 1.62, 0));
    if (state.cockpitView) {
      camera.position.copy(worldPosition).addScaledVector(headingForward, .55);
      camera.lookAt(worldPosition.clone().addScaledVector(headingForward, 32).add(new THREE.Vector3(0, -.18, 0)));
      cockpit.setSteering(state.steer);
    } else {
      const target = state.position.clone().add(new THREE.Vector3(0, 6.1, 0)).addScaledVector(headingForward, -15.8);
      camera.position.lerp(target, 1 - Math.exp(-dt * 3.2));
      camera.lookAt(state.position.clone().addScaledVector(headingForward, 8).add(new THREE.Vector3(0, 1.6, 0)));
    }
    camera.fov = THREE.MathUtils.damp(camera.fov, 54 + speedFraction * 5, 1.7, dt);
    camera.updateProjectionMatrix();

    const inPitLane = vehiclePose.inPitLane;
    const canPit = inPitLane && state.speed <= 23 && !state.pit.active &&
      !state.pit.approaching && progress <= (track.pitStart + track.pitEnd) * 0.5 &&
      state.pit.lastLap !== Math.floor(state.progress) + 1;
    ids.pitPrompt.classList.toggle("show", canPit);
  }

  multiplayer.broadcast({
    progress: state.progress,
    lane: state.lane,
    speed: state.speed,
    heading: state.heading,
    steer: state.steer,
    name: ids.teamNameInput.value.trim() || "SCUDERIA APEX",
    color: ids.liveryColorInput.value
  });

  const speedKmh = Math.round(Math.abs(state.speed) * 3.6);
  state.gear = Math.min(8, Math.max(1, Math.floor(speedKmh / 42) + 1));
  const rpm = 1800 + Math.abs(state.speed) / vehicleHandling.maxSpeed * (state.gear < 4 ? 8300 : 6800);
  ids.speed.textContent = speedKmh.toString().padStart(3, "0");
  ids.gear.textContent = state.speed < -.5 ? "R" : speedKmh < 3 ? "1" : state.gear.toString();
  ids.engine.innerHTML = `${(rpm / 1000).toFixed(1)} <span>×1000 RPM</span>`;
  ids.rpm.style.width = `${Math.min(100, (rpm - 1500) / 80)}%`;
  ids.pitStatus.textContent = state.pit.message;
  ids.damage.textContent = `${Math.max(0, 100 - state.damage)}%`;
  ids.tyreStatus.textContent = `${state.compound} · ${Math.max(0, 100 - Math.round(state.tyreWear))}%`;
  const compound = tyreCompounds[state.compound] || tyreCompounds.MEDIUM;
  const compoundGrip = compound.grip + (compound.wetGrip - compound.grip) * state.weather.rain;
  ids.gripStatus.textContent = `GRIP · ${Math.round(state.weather.grip * compoundGrip *
    (1 - state.tyreWear * .0038) * systems.thermalGrip * systems.trackGrip * (1 - state.damage / 150) * 100)}%`;
  ids.aeroStatus.textContent = state.straightMode ? "AERO · STRAIGHT" : "AERO · CORNERING";
  ids.ersStatus.textContent = `ERS ${["LOW", "BAL", "HIGH"][state.raceSystems.ersMode]} · ${Math.round(state.raceSystems.battery)}%`;
  ids.fuelStatus.textContent = `FUEL · ${state.raceSystems.fuelKg.toFixed(1)} KG`;
  ids.tyreTemperature.textContent = `TYRES · ${Math.round(state.raceSystems.tyreSurfaceTemp)}° / ${Math.round(state.raceSystems.tyreCoreTemp)}°C`;
  ids.drs.textContent = systems.overtakeActive ? "OVERTAKE · ACTIVE"
    : state.raceSystems.overtakeMessage;
  if (state.mode !== "sprint") {
    ids.lap.textContent = `${Math.min(state.lap, state.lapTarget).toString().padStart(2, "0")} / ${state.lapTarget.toString().padStart(2, "0")}`;
  }
  ids.timer.textContent = formatTime(state.lapElapsed);
  const opponent = multiplayer.getLatestSnapshot();
  const competitorsAhead = rivals.filter(rival => rival.progress > state.progress).length +
    (opponent && opponent.progress > state.progress ? 1 : 0);
  ids.position.textContent = `P ${(competitorsAhead + 1).toString().padStart(2, "0")}`;

  // Update Audio Harmonics & Tire Screech
  if (engineOscillator && audioContext.state === "running") {
    const targetFreq = 50 + (rpm / 38);
    engineOscillator.frequency.setTargetAtTime(targetFreq, audioContext.currentTime, .06);
    harmonicOscillator.frequency.setTargetAtTime(targetFreq * 2, audioContext.currentTime, .06);
    engineGain.gain.setTargetAtTime(.008 + (Math.abs(state.speed) / 97) * .025, audioContext.currentTime, .1);

    if (state.gear !== lastGear) {
      if (state.gear > lastGear) triggerGearShiftPop();
      lastGear = state.gear;
    }

    const speedAbs = Math.abs(state.speed);
    const slipIntensity = Math.abs(state.steer) * (speedAbs / 45);
    const isHardBraking = keys.has("s") || keys.has("arrowdown") || keys.has(" ");
    const screechAmount = (slipIntensity > 0.65 || (isHardBraking && speedAbs > 35)) ? Math.min(0.035, slipIntensity * 0.025) : 0;
    tireGain.gain.setTargetAtTime(screechAmount, audioContext.currentTime, 0.05);
  }

  drawMap(state.progress);
  updateRemoteCar(dt);
  pitCrew.update(car.position, state.heading, dt, state.pit.active);
  weatherEffects.update(dt, state.position);

  // Keep 4K shadow frustum centered on the player car
  sun.position.set(state.position.x - 120, state.position.y + 180, state.position.z + 90);
  sun.target.position.copy(state.position);
}

function updateRemoteCar(dt) {
  const snapshot = multiplayer.getLatestSnapshot();
  if (!snapshot || !multiplayer.isConnected()) {
    remoteCar.visible = false;
    remoteProgressRender = null;
    return;
  }
  remoteCar.visible = true;
  if (snapshot.color && /^#[\da-f]{6}$/i.test(snapshot.color)) {
    remoteCar.userData.setLiveryColor?.(snapshot.color);
  }
  const snapshotAge = Math.min(.12, Math.max(0, (performance.now() - snapshot.receivedAt) / 1000));
  const predictedProgress = snapshot.progress + (snapshot.speed || 0) * snapshotAge / track.length;
  if (remoteProgressRender === null) remoteProgressRender = predictedProgress;
  else remoteProgressRender += (predictedProgress - remoteProgressRender) * (1 - Math.exp(-dt * 14));
  const pose = placeOnTrack(remoteCar, remoteProgressRender, snapshot.lane || 0);
  setCarOrientation(
    remoteCar,
    Number.isFinite(snapshot.heading) ? snapshot.heading : Math.atan2(-pose.tangent.x, -pose.tangent.z),
    pose.tangent
  );
  remoteCar.userData.setSteering(snapshot.steer || 0);
  remoteCar.userData.setAero(false, dt);
}

function updateRearViewMirror(frameDelta) {
  if (!state.running || !state.cockpitView) {
    rearViewElapsed = 0;
    return;
  }
  rearViewElapsed += frameDelta;
  if (rearViewElapsed < 0.1) return;
  rearViewElapsed %= 0.1;

  const forward = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  const mirrorPosition = car.position.clone()
    .add(new THREE.Vector3(0, 1.42, 0))
    .addScaledVector(forward, 0.45);
  rearViewCamera.position.copy(mirrorPosition);
  rearViewCamera.lookAt(mirrorPosition.clone().addScaledVector(forward, -34));

  const cockpitVisible = cockpit.group.visible;
  const shadowAutoUpdate = renderer.shadowMap.autoUpdate;
  cockpit.group.visible = false;
  renderer.shadowMap.autoUpdate = false;
  try {
    renderer.setRenderTarget(rearViewTarget);
    renderer.clear();
    renderer.render(scene, rearViewCamera);
  } finally {
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadowAutoUpdate;
    cockpit.group.visible = cockpitVisible;
  }
}

function animate() {
  requestAnimationFrame(animate);
  updateCountdown();
  const frameDelta = Math.min(clock.getDelta(), .25);
  simulationAccumulator += frameDelta;
  while (simulationAccumulator >= simulationStep) {
    updateRace(simulationStep);
    simulationAccumulator -= simulationStep;
  }
  updateRearViewMirror(frameDelta);
  if (!state.running && state.progress === 0) {
    const progress = (clock.elapsedTime * .018 + .11) % 1;
    const point = track.centerAt(progress);
    const tangent = track.tangentAt(progress);
    const preview = point.clone().addScaledVector(track.sideAt(progress), 5);
    camera.position.lerp(preview.clone().add(new THREE.Vector3(0, 8, 0)).addScaledVector(tangent, -19), .018);
    camera.lookAt(preview.clone().addScaledVector(tangent, 8).add(new THREE.Vector3(0, 1, 0)));
    car.position.copy(preview);
    setCarOrientation(car, Math.atan2(-tangent.x, -tangent.z), tangent);
    rivals.forEach((rival, index) => {
      const rivalProgress = (progress + rival.phase) % 1;
      placeOnTrack(rival.mesh, rivalProgress, rival.lane);
    });
  }
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

drawMap(0);
const simulationStep = 1 / 60;
let simulationAccumulator = 0;
animate();