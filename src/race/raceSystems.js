const DEFAULT_STRAIGHT_ZONES = [[0.88, 0.98], [0.08, 0.13]];
const DEFAULT_DETECTION_ZONES = [[0.84, 0.87], [0.34, 0.37]];

export function createRaceSystems(fuelKg = 12, trackRules = {}) {
  return {
    battery: 100,
    ersMode: 1,
    fuelKg,
    startingFuelKg: fuelKg,
    tyreSurfaceTemp: 82,
    tyreCoreTemp: 88,
    trackRubber: 0,
    overtakeLapIndex: -1,
    overtakeMessage: "OVERTAKE · WAIT FOR DETECTION",
    straightZones: trackRules.straightZones || DEFAULT_STRAIGHT_ZONES,
    detectionZones: trackRules.detectionZones || DEFAULT_DETECTION_ZONES
  };
}

export function isStraightLineZone(progress, zones = DEFAULT_STRAIGHT_ZONES) {
  const fraction = progress - Math.floor(progress);
  return zones.some(([start, end]) => fraction >= start && fraction <= end);
}

export function updateRaceSystems(systems, input) {
  const {
    dt, speed, throttle, braking, steer, weatherGrip = 1, rain = 0, progress,
    detectionGap = Infinity, overtakeButton = false
  } = input;
  const lapIndex = Math.floor(progress);
  const fraction = progress - lapIndex;
  const straightMode = isStraightLineZone(progress, systems.straightZones) && throttle >= 0.9 && !braking;

  systems.fuelKg = Math.max(0, systems.fuelKg - dt * (0.002 + throttle * 0.026));
  systems.trackRubber = Math.min(0.06, systems.trackRubber + dt * 0.000018);

  const speedLoad = Math.min(1, Math.abs(speed) / 85);
  const targetSurface = 66 + speedLoad * 32 + Math.abs(steer) * 8 +
    (braking ? 8 : 0) - rain * 10;
  systems.tyreSurfaceTemp += (targetSurface - systems.tyreSurfaceTemp) * Math.min(1, dt * 0.7);
  const targetCore = systems.tyreSurfaceTemp * 0.72 + 25;
  systems.tyreCoreTemp += (targetCore - systems.tyreCoreTemp) * Math.min(1, dt * 0.12);
  const thermalGrip = Math.max(0.78, 1 -
    Math.abs(systems.tyreCoreTemp - 98) * 0.0026 -
    Math.abs(systems.tyreSurfaceTemp - 98) * 0.0008);

  if (systems.overtakeLapIndex >= 0 && lapIndex > systems.overtakeLapIndex) {
    systems.overtakeLapIndex = -1;
    systems.overtakeMessage = "OVERTAKE · EXPIRED";
  }
  if (inDetectionZone(fraction, systems.detectionZones) && detectionGap <= 1 && systems.overtakeLapIndex !== lapIndex + 1) {
    systems.overtakeLapIndex = lapIndex + 1;
    systems.overtakeMessage = "OVERTAKE · ENABLED NEXT LAP";
  }
  const overtakeUnlocked = systems.overtakeLapIndex === lapIndex;
  const overtakeActive = overtakeUnlocked && overtakeButton && throttle >= 0.9 && systems.battery > 0;
  if (overtakeActive) {
    systems.battery = Math.max(0, systems.battery - dt * 12);
    systems.overtakeMessage = "OVERTAKE · DEPLOYING";
  } else {
    const harvesting = braking ? 4.8 : throttle < 0.9 ? 0.9 : 0.08;
    const deployment = throttle >= 0.9 ? [0, .8, 1.7][systems.ersMode] : 0;
    systems.battery = Math.max(0, Math.min(100, systems.battery + dt * (harvesting - deployment)));
  }
  if (systems.battery <= 0 && overtakeUnlocked) systems.overtakeMessage = "OVERTAKE · BATTERY EMPTY";

  return {
    straightMode,
    overtakeUnlocked,
    overtakeActive,
    battery: systems.battery,
    thermalGrip,
    trackGrip: 1 + systems.trackRubber,
    fuelMassFactor: 1 + systems.fuelKg * 0.004,
    wetDeploymentFactor: rain > 0 ? Math.max(0.55, 1 - rain * 0.3) : 1,
    grip: thermalGrip * (1 + systems.trackRubber) * weatherGrip
  };
}

function inDetectionZone(fraction, zones) {
  return zones.some(([start, end]) => fraction >= start && fraction <= end);
}
