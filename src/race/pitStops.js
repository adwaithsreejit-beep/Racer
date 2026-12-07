export function createPitStopState(compound = "SOFT") {
  return {
    active: false,
    approaching: false,
    remaining: 0,
    stops: 0,
    lastLap: 0,
    compound,
    requestedCompound: null,
    message: "PIT · LEFT SIDE ON PIT STRAIGHT"
  };
}

export function requestPitStop(pit, progress, speed, lane, pitWindow, compound) {
  const fraction = progress - Math.floor(progress);
  const inWindow = fraction >= pitWindow.start && fraction <= pitWindow.end;
  if (pit.active) return { ok: false, message: pit.message = "PIT · SERVICE IN PROGRESS" };
  if (pit.approaching) return { ok: false, message: pit.message = "PIT · BOX APPROACH" };
  if (!inWindow) return { ok: false, message: pit.message = "PIT · USE THE START/FINISH STRAIGHT" };
  if (lane > -8 || lane < -23) return { ok: false, message: pit.message = "PIT · ENTER THE PIT LANE" };
  if (Math.abs(speed) > 23) return { ok: false, message: pit.message = "PIT · SLOW BELOW 83 KM/H" };
  if (pitWindow.boxProgress !== undefined && fraction > pitWindow.boxProgress) {
    return { ok: false, message: pit.message = "PIT · PIT BOX PASSED" };
  }
  const lap = Math.floor(progress) + 1;
  if (pit.lastLap === lap) return { ok: false, message: pit.message = "PIT · ALREADY STOPPED THIS LAP" };

  pit.serviceLap = lap;
  pit.requestedCompound = compound;
  pit.approaching = true;
  pit.message = "PIT · APPROACHING BOX";
  return { ok: true, message: pit.message };
}

export function beginPitService(pit, duration = 5) {
  if (!pit.approaching || pit.active) return false;
  pit.approaching = false;
  pit.active = true;
  pit.remaining = duration;
  pit.message = `PIT · SERVICE ${pit.remaining.toFixed(1)}s`;
  return true;
}

export function updatePitStop(pit, deltaTime) {
  if (!pit.active) return false;
  pit.remaining = Math.max(0, pit.remaining - deltaTime);
  if (pit.remaining > 0) {
    pit.message = `PIT · SERVICE ${pit.remaining.toFixed(1)}s`;
    return false;
  }
  pit.active = false;
  pit.stops += 1;
  pit.lastLap = pit.serviceLap;
  pit.compound = pit.requestedCompound || (pit.compound === "SOFT" ? "MEDIUM" : "SOFT");
  pit.message = `PIT · ${pit.compound} TYRES FITTED`;
  return true;
}
