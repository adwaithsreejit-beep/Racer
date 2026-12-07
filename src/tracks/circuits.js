export const PIT_LANE_OFFSET = 15.8;
export const PIT_TRANSITION_FRACTION = 0.28;
export const GRAVEL_RUNOFF_INNER_EDGE = 13.45;
export const GRAVEL_RUNOFF_OUTER_EDGE = 21.2;
export const TRACK_BARRIER_OFFSET = 21.4;
export const TRACK_COLLISION_LIMIT = TRACK_BARRIER_OFFSET - 1.4;

const CIRCUIT_DATA = [
  {
    id: "monaco",
    name: "MONACO STREET CIRCUIT",
    region: "MONTE CARLO · MONACO",
    character: "TIGHT STREET CIRCUIT",
    scenery: "urban",
    grass: "#4b5c53",
    forecast: ["sunrise", "clear", "drizzle", "rain"],
    pitStart: 0.85,
    pitEnd: 0.98,
    tunnel: [0.735, 0.785],
    harbor: 0.59,
    curbZones: [[0.05, 0.09], [0.23, 0.27], [0.39, 0.43], [0.47, 0.53], [0.61, 0.65], [0.72, 0.84], [0.89, 0.95]],
    straightZones: [[0.08, 0.13], [0.88, 0.98]],
    detectionZones: [[0.34, 0.37], [0.84, 0.87]],
    landmarks: [
      ["SAINTE-DÉVOTE", 0.075], ["CASINO SQUARE", 0.255], ["MIRABEAU", 0.405],
      ["FAIRMONT HAIRPIN", 0.49], ["PORTIER · HARBOR", 0.625],
      ["MONACO TUNNEL", 0.765], ["NOUVELLE CHICANE", 0.825],
      ["TABAC · SWIMMING POOL", 0.895], ["LA RASCASSE", 0.955]
    ],
    points: [
      [-34, 0, -42], [-12, 0.2, -58], [24, 0.4, -64], [62, 0.8, -52],
      [88, 1, -22], [96, 1.2, 18], [82, 1.1, 56], [48, 0.8, 84],
      [2, 0.4, 96], [-44, 0, 88], [-82, -0.5, 64], [-104, -0.8, 24],
      [-108, -0.5, -20], [-94, -0.2, -64], [-68, 0, -92]
    ]
  },
  {
    id: "silverstone",
    name: "SILVERSTONE GRAND PRIX",
    region: "NORTHAMPTONSHIRE · UNITED KINGDOM",
    character: "FAST, FLOWING GP CIRCUIT",
    scenery: "countryside",
    grass: "#4b6044",
    forecast: ["overcast", "drizzle", "clear", "rain"],
    pitStart: 0.91,
    pitEnd: 0.985,
    curbZones: [[0.08, 0.12], [0.21, 0.33], [0.47, 0.55], [0.63, 0.77], [0.91, 0.96]],
    straightZones: [[0.02, 0.09], [0.57, 0.64]],
    detectionZones: [[0.89, 0.91], [0.53, 0.55]],
    landmarks: [["COPSE", 0.10], ["MAGGOTTS", 0.24], ["BECKETTS", 0.31], ["STOWE", 0.52], ["CLUB", 0.74]],
    points: [
      [-65, 0, -55], [-22, 2, -76], [26, 5, -72], [70, 4, -47],
      [82, 2, -12], [59, 1, 7], [74, 0, 37], [56, -2, 70],
      [18, -4, 78], [-3, -1, 55], [-23, 3, 79], [-59, 4, 62],
      [-81, 2, 31], [-56, 0, 8], [-79, -2, -18], [-72, -1, -43]
    ]
  },
  {
    id: "monza",
    name: "AUTODROMO NAZIONALE MONZA",
    region: "MONZA · ITALY",
    character: "HIGH-SPEED TEMPLE OF SPEED",
    scenery: "forest",
    grass: "#3f5b3e",
    forecast: ["clear", "sunrise", "overcast", "drizzle"],
    pitStart: 0.91,
    pitEnd: 0.985,
    curbZones: [[0.11, 0.18], [0.32, 0.4], [0.55, 0.64], [0.69, 0.75], [0.84, 0.89]],
    straightZones: [[0.01, 0.12], [0.42, 0.51], [0.75, 0.83]],
    detectionZones: [[0.88, 0.9], [0.38, 0.4]],
    landmarks: [["CURVA GRANDE", 0.15], ["ROGGIA", 0.35], ["LESMO", 0.58], ["ASCARI", 0.72], ["PARABOLICA", 0.86]],
    points: [
      [-63, 0, -68], [1, 1, -80], [64, 1.8, -65], [78, 1.5, -34],
      [54, 0.7, -12], [78, -0.5, 13], [67, -1.5, 52], [30, -1, 74],
      [-22, 0, 77], [-69, 1.2, 52], [-80, 0.5, 15], [-53, -0.4, -4],
      [-75, 0, -31]
    ]
  },
  {
    id: "suzuka",
    name: "SUZUKA INTERNATIONAL RACING COURSE",
    region: "SUZUKA · JAPAN",
    character: "TECHNICAL FIGURE-EIGHT FLOW",
    scenery: "forest",
    grass: "#3d6046",
    forecast: ["overcast", "drizzle", "rain", "clear"],
    pitStart: 0.88,
    pitEnd: 0.97,
    curbZones: [[0.1, 0.22], [0.26, 0.32], [0.4, 0.47], [0.59, 0.67], [0.77, 0.83]],
    straightZones: [[0.08, 0.15], [0.81, 0.88]],
    detectionZones: [[0.85, 0.87], [0.35, 0.37]],
    landmarks: [["S-CURVES", 0.13], ["DEGNER", 0.27], ["HAIRPIN", 0.43], ["SPOON", 0.62], ["130R", 0.79]],
    points: [
      [-71, 0, -43], [-39, 2, -68], [1, 5, -69], [31, 8, -52],
      [37, 7, -27], [21, 5, -11], [45, 4, 1], [66, 6, 29],
      [51, 9, 59], [12, 7, 72], [-25, 4, 57], [-48, 1, 30],
      [-73, -1, 18], [-83, -0.5, -9], [-58, 0, -22]
    ]
  },
  {
    id: "singapore",
    name: "MARINA BAY NIGHT CIRCUIT",
    region: "MARINA BAY · SINGAPORE",
    character: "TROPICAL NIGHT STREET RACE",
    scenery: "urban",
    grass: "#35524b",
    forecast: ["clear", "drizzle", "storm", "rain"],
    pitStart: 0.90,
    pitEnd: 0.98,
    tunnel: [0.545, 0.585],
    harbor: 0.73,
    curbZones: [[0.07, 0.15], [0.2, 0.26], [0.36, 0.43], [0.5, 0.57], [0.65, 0.76], [0.88, 0.94]],
    straightZones: [[0.04, 0.12], [0.45, 0.51]],
    detectionZones: [[0.87, 0.89], [0.42, 0.44]],
    landmarks: [["MARINA STRAIGHT", 0.09], ["ESPLANADE", 0.22], ["ANDERSON BRIDGE", 0.40], ["BAYFRONT", 0.70], ["PADANG", 0.91]],
    points: [
      [-67, 0, -64], [-10, 0.5, -78], [47, 1.2, -67], [73, 1.5, -38],
      [56, 1, -14], [78, 0.4, 8], [61, -0.3, 33], [78, -1, 57],
      [42, -1.2, 75], [5, -0.6, 60], [-17, 0.2, 79], [-55, 1.3, 61],
      [-76, 1.8, 37], [-48, 1, 15], [-75, 0.2, -10], [-52, -0.3, -32]
    ]
  },
  {
    id: "spa",
    name: "CIRCUIT DE SPA-FRANCORCHAMPS",
    region: "ARDENNES · BELGIUM",
    character: "LONG, ELEVATED FOREST CIRCUIT",
    scenery: "hills",
    grass: "#405a43",
    forecast: ["overcast", "rain", "drizzle", "clear"],
    pitStart: 0.91,
    pitEnd: 0.985,
    tunnel: [0.40, 0.43],
    curbZones: [[0.06, 0.13], [0.18, 0.25], [0.31, 0.37], [0.48, 0.59], [0.75, 0.84]],
    straightZones: [[0.08, 0.16], [0.45, 0.57], [0.75, 0.82]],
    detectionZones: [[0.87, 0.89], [0.39, 0.41]],
    landmarks: [["LA SOURCE", 0.07], ["EAU ROUGE", 0.20], ["LES COMBES", 0.34], ["POUHON", 0.58], ["BLANCHIMONT", 0.80]],
    points: [
      [-68, 0, -57], [-25, 1.6, -78], [20, 0.4, -70], [60, 3.2, -49],
      [78, 5.6, -16], [59, 4.4, 12], [73, 1.6, 45], [45, 0, 76],
      [8, 1.2, 72], [-20, 4, 49], [-52, 3.2, 64], [-76, 0.8, 36],
      [-58, 0, 10], [-81, 2, -12], [-66, 3.2, -36]
    ]
  },
  {
    id: "nurburgring",
    name: "NÜRBURGRING NORDSCHLEIFE",
    region: "EIFEL · GERMANY",
    character: "THE GREEN HELL · FOREST CIRCUIT",
    scenery: "hills",
    grass: "#3d5741",
    forecast: ["overcast", "rain", "clear", "drizzle"],
    pitStart: 0.9,
    pitEnd: 0.985,
    tunnel: [0.37, 0.405],
    lake: 0.28,
    overpasses: [0.17, 0.56, 0.86],
    curbZones: [[0.04, 0.1], [0.16, 0.22], [0.29, 0.35], [0.43, 0.5], [0.58, 0.66], [0.75, 0.82], [0.9, 0.96]],
    straightZones: [[0.02, 0.09], [0.52, 0.59], [0.84, 0.9]],
    detectionZones: [[0.87, 0.89], [0.49, 0.51]],
    landmarks: [],
    points: [
      [-78, 0, -65], [-38, 2.7, -83], [7, 1.35, -73], [48, 4.05, -53],
      [81, 2.25, -37], [92, 0, -9], [72, 1.8, 17], [101, 4.05, 43],
      [82, 2.25, 72], [47, 0.9, 88], [23, 3.6, 65], [-4, 1.35, 81],
      [-31, 4.95, 96], [-67, 3.15, 75], [-91, 0.9, 48], [-73, 0, 18],
      [-101, 2.7, -4], [-84, 4.5, -33], [-51, 6.75, -25], [-34, 3.6, 2],
      [-7, 0.9, 26], [22, 4.5, 37], [51, 1.35, 18], [63, 0, -9],
      [38, 2.7, -32], [8, 0.9, -18], [-17, 5.4, -38], [-48, 1.8, -27]
    ]
  }
];

export const CIRCUITS = Object.freeze(CIRCUIT_DATA.map(circuit => Object.freeze({
  ...circuit,
  points: Object.freeze(circuit.points.map(point => Object.freeze([...point]))),
  forecast: Object.freeze([...circuit.forecast]),
  straightZones: Object.freeze(circuit.straightZones.map(zone => Object.freeze([...zone]))),
  curbZones: Object.freeze(circuit.curbZones.map(zone => Object.freeze([...zone]))),
  detectionZones: Object.freeze(circuit.detectionZones.map(zone => Object.freeze([...zone]))),
  landmarks: Object.freeze(circuit.landmarks.map(landmark => Object.freeze([...landmark]))),
  overpasses: Object.freeze([...(circuit.overpasses || [])])
})));

const circuitsById = new Map(CIRCUITS.map(circuit => [circuit.id, circuit]));

export function getCircuit(id) {
  return circuitsById.get(id) || circuitsById.get("monaco");
}

export function createCircuitTrack(THREE, group, materials, circuit = getCircuit("monaco")) {
  const points = circuit.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(points, true, "centripetal", 0.22);
  const sampleCount = 640;
  const centerCache = [];
  const tangentCache = [];
  const sideCache = [];
  const mapPoints = [];

  for (let i = 0; i <= sampleCount; i++) {
    const p = curve.getPointAt(i / sampleCount);
    const tangent = curve.getTangentAt(i / sampleCount).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    centerCache.push(p);
    tangentCache.push(tangent);
    sideCache.push(side);
    if (i < sampleCount) mapPoints.push(p);
  }

  const roadGeometry = makeRibbon(THREE, centerCache, sideCache, sampleCount, 11.5, -11.5);
  roadGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(
    centerCache.flatMap((_, i) => [0, i / sampleCount * 8, 1, i / sampleCount * 8]),
    2
  ));
  roadGeometry.computeVertexNormals();
  const road = new THREE.Mesh(roadGeometry, materials.asphaltMaterial);
  road.receiveShadow = true;
  road.castShadow = false;
  group.add(road);

  addCurbs(THREE, group, centerCache, sideCache, sampleCount, circuit.curbZones);
  addGravelRunoff(
    THREE,
    group,
    centerCache,
    sideCache,
    sampleCount,
    circuit.pitStart,
    circuit.pitEnd,
    curve.getLength()
  );
  addEdgeLines(THREE, group, centerCache, sideCache, sampleCount);
  addPitLane(
    THREE,
    group,
    curve,
    centerCache,
    sideCache,
    sampleCount,
    circuit.pitStart,
    circuit.pitEnd,
    materials,
    PIT_LANE_OFFSET
  );
  addPitLaneOuterRail(
    THREE,
    group,
    curve,
    centerCache,
    sideCache,
    sampleCount,
    circuit.pitStart,
    circuit.pitEnd,
    PIT_LANE_OFFSET,
    materials
  );
  addGuardRails(THREE, group, centerCache, sideCache, sampleCount, materials, circuit.pitStart, circuit.pitEnd);
  const racingLine = addRacingLine(
    THREE,
    group,
    centerCache,
    tangentCache,
    sideCache,
    sampleCount,
    curve.getLength()
  );
  racingLine.setMode("off");
  addStartFinish(THREE, group, centerCache, tangentCache, materials.whiteMaterial);

  return {
    id: circuit.id,
    name: circuit.name,
    curve,
    length: curve.getLength(),
    mapPoints,
    width: 23,
    pitStart: circuit.pitStart,
    pitEnd: circuit.pitEnd,
    pitLaneOffset: PIT_LANE_OFFSET,
    setRacingLineMode(mode) {
      racingLine.setMode(mode);
    },
    centerAt(t) {
      return centerCache[cacheIndex(t, sampleCount)];
    },
    tangentAt(t) {
      return tangentCache[cacheIndex(t, sampleCount)];
    },
    sideAt(t) {
      return sideCache[cacheIndex(t, sampleCount)];
    },
    project(position, expectedProgress = 0) {
      const expectedFraction = wrapProgress(expectedProgress);
      let closestT = expectedFraction;
      let minimumScore = Infinity;
      const searchSpan = 0.018;
      const searchSteps = 72;
      for (let i = -searchSteps / 2; i <= searchSteps / 2; i++) {
        const t = wrapProgress(expectedFraction + i / searchSteps * searchSpan);
        const point = curve.getPointAt(t);
        const distance = point.distanceToSquared(position);
        const score = projectionScore(distance, t, expectedFraction, this.length);
        if (score < minimumScore) {
          minimumScore = score;
          closestT = t;
        }
      }
      const refinementSpan = 1 / sampleCount;
      const refinementCenter = closestT;
      for (let i = -6; i <= 6; i++) {
        const t = wrapProgress(refinementCenter + i * refinementSpan / 6);
        const point = curve.getPointAt(t);
        const distance = point.distanceToSquared(position);
        const score = projectionScore(distance, t, expectedFraction, this.length);
        if (score < minimumScore) {
          minimumScore = score;
          closestT = t;
        }
      }
      const point = curve.getPointAt(closestT);
      const tangent = curve.getTangentAt(closestT).normalize();
      const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const lateral = new THREE.Vector3().subVectors(position, point).dot(side);
      return { point, tangent, side, progress: closestT, lateral };
    },
    pitBoxPosition() {
      const point = this.centerAt((this.pitStart + this.pitEnd) * 0.5);
      const side = this.sideAt((this.pitStart + this.pitEnd) * 0.5);
      return point.clone().addScaledVector(side, -this.pitLaneOffset);
    }
  };
}

function addRacingLine(THREE, group, centers, tangents, sides, sampleCount, trackLength) {
  const curvature = new Float32Array(sampleCount + 1);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    toneMapped: false
  });

  for (let i = 0; i <= sampleCount; i++) {
    const before = tangents[(i - 4 + sampleCount) % sampleCount];
    const after = tangents[(i + 4) % sampleCount];
    const cross = before.z * after.x - before.x * after.z;
    const dot = clamp(before.x * after.x + before.z * after.z, -1, 1);
    curvature[i] = Math.abs(Math.atan2(cross, dot)) / (trackLength * 8 / sampleCount);
  }

  const makeLine = (first, last) => {
    const lineCenters = centers.slice(first, last + 1);
    const lineSides = sides.slice(first, last + 1);
    const segments = lineCenters.length - 1;
    if (segments < 1) return null;
    const geometry = makeRibbon(THREE, lineCenters, lineSides, segments, 0.42, -0.42);
    const colors = [];
    for (let i = first; i <= last; i++) {
      const braking = clamp((curvature[i] - 0.004) / 0.024, 0, 1);
      const color = new THREE.Color(
        0.16 + braking * 0.84,
        0.88 - braking * 0.58,
        0.34 - braking * 0.2
      );
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const line = new THREE.Mesh(geometry, material);
    line.position.y = 0.045;
    return line;
  };

  const fullLine = makeLine(0, sampleCount);
  const cornersLine = new THREE.Group();
  fullLine.name = "racing-line-full";
  cornersLine.name = "racing-line-corners";
  let runStart = -1;
  for (let i = 0; i <= sampleCount; i++) {
    const inCorner = i < sampleCount && curvature[i] >= 0.006;
    if (inCorner && runStart < 0) runStart = i;
    if (!inCorner && runStart >= 0) {
      const line = makeLine(Math.max(0, runStart - 2), Math.min(sampleCount, i + 2));
      if (line) cornersLine.add(line);
      runStart = -1;
    }
  }

  group.add(fullLine, cornersLine);
  return {
    setMode(mode) {
      fullLine.visible = mode === "full";
      cornersLine.visible = mode === "corners";
    }
  };
}

function wrapProgress(progress) {
  return ((progress % 1) + 1) % 1;
}

function projectionScore(distance, progress, expectedProgress, trackLength) {
  let delta = progress - expectedProgress;
  if (delta > 0.5) delta -= 1;
  else if (delta < -0.5) delta += 1;
  return distance + (delta * trackLength * 3) ** 2;
}

function cacheIndex(progress, sampleCount) {
  const wrapped = ((progress % 1) + 1) % 1;
  return Math.min(sampleCount - 1, Math.floor(wrapped * sampleCount));
}

function makeRibbon(THREE, centers, sides, sampleCount, outerOffset, innerOffset) {
  const positions = new Float32Array((sampleCount + 1) * 6);
  const indices = [];
  for (let i = 0; i <= sampleCount; i++) {
    const center = centers[i];
    const side = sides[i];
    const index = i * 6;
    positions[index] = center.x + side.x * outerOffset;
    positions[index + 1] = center.y + 0.04;
    positions[index + 2] = center.z + side.z * outerOffset;
    positions[index + 3] = center.x + side.x * innerOffset;
    positions[index + 4] = center.y + 0.04;
    positions[index + 5] = center.z + side.z * innerOffset;
    if (i < sampleCount) {
      const left = i * 2;
      const next = left + 2;
      indices.push(left, next, left + 1, left + 1, next, next + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

function addCurbs(THREE, group, centers, sides, sampleCount, curbZones) {
  const curbMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    side: THREE.DoubleSide
  });
  for (const sign of [-1, 1]) {
    const outer = sign * 13.35;
    const inner = sign * 11.55;
    const geometry = makeRibbon(THREE, centers, sides, sampleCount, outer, inner);
    const colorData = [];
    for (let i = 0; i <= sampleCount; i++) {
      const progress = i / sampleCount;
      const activeKerb = curbZones.some(([start, end]) => progress >= start && progress <= end);
      const shade = activeKerb
        ? Math.floor(i / 4) % 2 ? [0.91, 0.89, 0.83] : [0.78, 0.13, 0.12]
        : [0.34, 0.36, 0.37];
      colorData.push(...shade, ...shade);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colorData, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(
      centers.flatMap((_, i) => [0, i / sampleCount, 1, i / sampleCount]), 2
    ));
    geometry.computeVertexNormals();
    const shoulder = new THREE.Mesh(geometry, curbMaterial);
    shoulder.receiveShadow = true;
    group.add(shoulder);
  }
}

function addGravelRunoff(THREE, group, centers, sides, sampleCount, pitStart, pitEnd, trackLength) {
  const texture = createGravelTexture(THREE);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    side: THREE.DoubleSide
  });
  const ranges = [
    { sign: 1, start: 0, end: 1 },
    { sign: -1, start: 0, end: pitStart },
    { sign: -1, start: pitEnd, end: 1 }
  ];

  for (const { sign, start, end } of ranges) {
    const first = Math.max(0, Math.floor(start * sampleCount));
    const last = Math.min(sampleCount, Math.ceil(end * sampleCount));
    const sectionCenters = centers.slice(first, last + 1);
    const sectionSides = sides.slice(first, last + 1);
    const segmentCount = sectionCenters.length - 1;
    if (segmentCount < 1) continue;

    const geometry = makeRibbon(
      THREE,
      sectionCenters,
      sectionSides,
      segmentCount,
      sign * GRAVEL_RUNOFF_OUTER_EDGE,
      sign * GRAVEL_RUNOFF_INNER_EDGE
    );
    const uv = [];
    for (let i = 0; i <= segmentCount; i++) {
      const distance = (first + i) / sampleCount * trackLength / 2;
      uv.push(0, distance, (GRAVEL_RUNOFF_OUTER_EDGE - GRAVEL_RUNOFF_INNER_EDGE) / 2, distance);
    }
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    const gravel = new THREE.Mesh(geometry, material);
    gravel.receiveShadow = true;
    group.add(gravel);
  }
}

function createGravelTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.fillStyle = "#77746d";
  context.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 0x4f1bbcdc;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const stones = ["#625f5a", "#858078", "#99948a", "#706d66", "#aba69b"];
  for (let i = 0; i < 4200; i++) {
    const radius = 0.35 + random() * 1.2;
    context.fillStyle = stones[Math.floor(random() * stones.length)];
    context.beginPath();
    context.ellipse(
      random() * canvas.width,
      random() * canvas.height,
      radius * (0.7 + random() * 0.8),
      radius * (0.55 + random() * 0.7),
      random() * Math.PI,
      0,
      Math.PI * 2
    );
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function addEdgeLines(THREE, group, centers, sides, sampleCount) {
  const lineMaterial = new THREE.MeshStandardMaterial({
    color: "#e5e3db",
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  for (const sign of [-1, 1]) {
    const outer = sign * 11.48;
    const inner = sign * 11.28;
    const geometry = makeRibbon(THREE, centers, sides, sampleCount, outer, inner);
    geometry.computeVertexNormals();
    const line = new THREE.Mesh(geometry, lineMaterial);
    line.receiveShadow = true;
    group.add(line);
  }
}

function addPitLane(THREE, group, curve, trackCenters, sides, sampleCount, start, end, materials, pitLaneOffset) {
  const span = end - start;
  const segmentCount = Math.max(48, Math.ceil(span * sampleCount));
  const centers = [];
  const laneSides = [];

  for (let i = 0; i <= segmentCount; i++) {
    const along = i / segmentCount;
    const progress = start + span * along;
    const side = sides[cacheIndex(progress, sampleCount)];
    const transition = Math.min(
      smoothStep(along / PIT_TRANSITION_FRACTION),
      smoothStep((1 - along) / PIT_TRANSITION_FRACTION)
    );
    const center = curve.getPointAt(progress).clone().addScaledVector(side, -pitLaneOffset * transition);
    centers.push(center);
    laneSides.push(side);
  }

  const roadGeometry = makeRibbon(THREE, centers, laneSides, segmentCount, -4.2, 4.2);
  roadGeometry.computeVertexNormals();
  const road = new THREE.Mesh(roadGeometry, materials.material("#484c50", 0.9));
  road.receiveShadow = true;
  group.add(road);

  for (const [sign, color] of [[-1, "#f2c94c"], [1, "#f1f0e9"]]) {
    const lineMaterial = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      side: THREE.DoubleSide,
      emissive: sign < 0 ? "#4b3905" : "#000000",
      emissiveIntensity: sign < 0 ? 0.18 : 0
    });
    const lineGeometry = makeRibbon(
      THREE,
      centers,
      laneSides,
      segmentCount,
      sign * 4.2,
      sign * 4.04
    );
    lineGeometry.computeVertexNormals();
    const line = new THREE.Mesh(lineGeometry, lineMaterial);
    line.position.y = 0.015;
    group.add(line);
  }

  addPitLaneSign(THREE, group, curve, sides, sampleCount, start, end, materials, pitLaneOffset);

  const wallMaterial = materials.material("#c8c8c1", 0.88);
  const doorMaterial = materials.material("#31383d", 0.78);
  for (let i = 0; i < 7; i++) {
    const along = 0.12 + i * 0.126;
    const progress = start + span * along;
    const garage = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(9, 4.1, 6), wallMaterial);
    body.position.y = 2.05;
    body.castShadow = true;
    body.receiveShadow = true;
    garage.add(body);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.2, 5.2), doorMaterial);
    door.position.set(4.54, 1.65, 0);
    garage.add(door);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(9.4, 0.35, 6.4),
      materials.material("#41484c", 0.76, 0.08)
    );
    roof.position.y = 4.25;
    garage.add(roof);
    const site = findPitGarageSite(
      curve,
      sides,
      trackCenters,
      progress,
      sampleCount,
      curve.getLength(),
      pitLaneOffset + 16.5,
      TRACK_BARRIER_OFFSET + Math.hypot(4.7, 3.2) + 1.5
    );
    if (!site) continue;
    garage.name = "pit-team-garage";
    garage.position.set(
      site.point.x - site.side.x * site.offset,
      site.point.y,
      site.point.z - site.side.z * site.offset
    );
    const tangent = curve.getTangentAt(site.progress);
    garage.rotation.y = Math.atan2(-tangent.x, -tangent.z);
    group.add(garage);
  }
}

function addPitLaneSign(THREE, group, curve, sides, sampleCount, start, end, materials, pitLaneOffset) {
  const progress = start + (end - start) * 0.16;
  const point = curve.getPointAt(progress);
  const tangent = curve.getTangentAt(progress);
  const side = sides[cacheIndex(progress, sampleCount)];
  const sign = new THREE.Group();
  sign.position.copy(point).addScaledVector(side, -pitLaneOffset);
  sign.rotation.order = "YXZ";
  sign.rotation.set(
    Math.atan2(tangent.y, Math.hypot(tangent.x, tangent.z)),
    Math.atan2(-tangent.x, -tangent.z),
    0
  );

  const frameMaterial = materials.material("#f2c94c", 0.58, 0.22);
  for (const x of [-4.6, 4.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.8, 0.3), frameMaterial);
    post.position.set(x, 2.9, 0);
    post.castShadow = true;
    sign.add(post);
  }
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.22, 0.28), frameMaterial);
  crossbar.position.y = 5.65;
  sign.add(crossbar);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext("2d");
  context.fillStyle = "#182126";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#f2c94c";
  context.lineWidth = 12;
  context.strokeRect(7, 7, canvas.width - 14, canvas.height - 14);
  context.fillStyle = "#f5f2e8";
  context.font = "bold 58px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("PIT LANE", canvas.width / 2, canvas.height / 2 + 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(8.9, 1.7),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false })
  );
  board.position.y = 4.7;
  sign.add(board);
  group.add(sign);
}

function addPitLaneOuterRail(THREE, group, curve, centers, sides, sampleCount, start, end, pitLaneOffset, materials) {
  const segmentCount = Math.max(48, Math.ceil((end - start) * sampleCount));
  const railMaterial = materials.material("#566066", 0.52, 0.64);
  const railStart = Math.ceil(segmentCount * PIT_TRANSITION_FRACTION);
  const railEnd = Math.floor(segmentCount * (1 - PIT_TRANSITION_FRACTION));

  for (const height of [0.62, 1.18]) {
    const points = [];
    const addRail = () => {
      if (points.length < 2) {
        points.length = 0;
        return;
      }
      const railPoints = points.splice(0, points.length);
      const railPath = new THREE.CatmullRomCurve3(railPoints, false, "centripetal");
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(railPath, railPoints.length * 2, 0.12, 5, false),
        railMaterial
      );
      rail.castShadow = true;
      group.add(rail);
    };
    for (let i = railStart; i <= railEnd; i++) {
      const progress = start + (end - start) * i / segmentCount;
      const side = sides[cacheIndex(progress, sampleCount)];
      const along = i / segmentCount;
      const transition = Math.min(
        smoothStep(along / PIT_TRANSITION_FRACTION),
        smoothStep((1 - along) / PIT_TRANSITION_FRACTION)
      );
      const center = curve.getPointAt(progress).clone().addScaledVector(side, -pitLaneOffset * transition);
      const index = cacheIndex(progress, sampleCount);
      const point = new THREE.Vector3(
        center.x - side.x * 5.2,
        center.y + height,
        center.z - side.z * 5.2
      );
      if (!isBarrierClearOfTrack(point, centers, index, sampleCount)) {
        addRail();
        continue;
      }
      points.push(point);
    }
    addRail();
  }
}

function smoothStep(value) {
  const amount = Math.max(0, Math.min(1, value));
  return amount * amount * (3 - 2 * amount);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function addGuardRails(THREE, group, centers, sides, sampleCount, materials, pitStart, pitEnd) {
  const railMaterial = materials.material("#566066", 0.52, 0.64);
  for (const sign of [-1, 1]) {
    for (const height of [0.62, 1.18]) {
      const ranges = sign < 0
        ? [[0, pitStart], [pitEnd, 1]]
        : [[0, 1]];
      for (const [rangeStart, rangeEnd] of ranges) {
        const first = Math.max(0, Math.floor(rangeStart * sampleCount));
        const last = Math.min(sampleCount, Math.ceil(rangeEnd * sampleCount));
        const points = [];
        const addRail = () => {
          if (points.length < 2) {
            points.length = 0;
            return;
          }
          const closed = sign > 0 && points.length === sampleCount + 1;
          const curve = new THREE.CatmullRomCurve3(points, closed, "centripetal");
          const rail = new THREE.Mesh(
            new THREE.TubeGeometry(curve, points.length * 2, 0.12, 5, closed),
            railMaterial
          );
          rail.castShadow = true;
          group.add(rail);
          points.length = 0;
        };
        for (let i = first; i <= last; i++) {
          const center = centers[i];
          const side = sides[i];
          const point = new THREE.Vector3(
            center.x + side.x * sign * TRACK_BARRIER_OFFSET,
            center.y + height,
            center.z + side.z * sign * TRACK_BARRIER_OFFSET
          );
          if (!isBarrierClearOfTrack(point, centers, i, sampleCount)) {
            addRail();
            continue;
          }
          points.push(point);
        }
        addRail();
      }
    }
  }
}

export function isBarrierClearOfTrack(barrierPoint, centers, sourceIndex, sampleCount) {
  return isPointClearOfTrack(barrierPoint, centers, sourceIndex, sampleCount, 23 / 2 + 0.6);
}

function isPointClearOfTrack(point, centers, sourceIndex, sampleCount, minimumDistance) {
  const nearbyTrackSamples = sampleCount * 0.012;
  const minimumDistanceSquared = minimumDistance ** 2;
  for (let index = 0; index < sampleCount; index += 2) {
    const progressDistance = Math.abs(index - sourceIndex);
    if (Math.min(progressDistance, sampleCount - progressDistance) <= nearbyTrackSamples) continue;
    const dx = point.x - centers[index].x;
    const dz = point.z - centers[index].z;
    if (dx * dx + dz * dz < minimumDistanceSquared) return false;
  }
  return true;
}

function findPitGarageSite(curve, sides, centers, progress, sampleCount, trackLength, initialOffset, clearance) {
  const shifts = [0, -4, 4, -8, 8, -12, 12, -16, 16];
  for (const shift of shifts) {
    const shiftedProgress = wrapProgress(progress + shift / trackLength);
    const point = curve.getPointAt(shiftedProgress);
    const side = sides[cacheIndex(shiftedProgress, sampleCount)];
    const sourceIndex = cacheIndex(shiftedProgress, sampleCount);
    for (let offset = initialOffset; offset <= initialOffset + 120; offset += 3) {
      const candidate = {
        x: point.x - side.x * offset,
        z: point.z - side.z * offset
      };
      if (isPointClearOfTrack(candidate, centers, sourceIndex, sampleCount, clearance)) {
        return { point, side, offset, progress: shiftedProgress };
      }
    }
  }
  return null;
}

function addStartFinish(THREE, group, centers, tangents, whiteMaterial) {
  const center = centers[0];
  const tangent = tangents[0];
  const heading = Math.atan2(-tangent.x, -tangent.z);
  const line = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const tile = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.035, 0.65),
      i % 2 ? whiteMaterial : new THREE.MeshStandardMaterial({ color: "#171b1e", roughness: 0.75 })
    );
    tile.position.set(-10.65 + i * 1.42, 0.09, 0);
    line.add(tile);
  }
  line.position.copy(center);
  line.rotation.y = heading;
  group.add(line);
}
