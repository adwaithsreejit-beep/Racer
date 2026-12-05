import { GAME_RULES } from './rules.js';

export class RaceEngineer {
    message({ onTrack, speed, steering, braking, flag, tyres }) {
        if (flag === 'red') return 'Red flag. Park safely and wait for race control to restart.';
        if (flag === 'yellow') return 'Yellow flags. Safety car deployed: slow down and hold position.';
        if (tyres < 20) return 'Tyres are fading. Box this lap for a fresh set.';
        if (!onTrack) return 'You are off the racing surface. Ease off and bring it back safely.';
        if (braking && speed > 8) return 'Good braking. Release smoothly as you turn in.';
        if (steering && speed > 10) return 'High speed through there. Be patient with the steering.';
        if (speed < 2) return 'Build the speed, then brake in a straight line for the first corner.';
        if (speed > 10) return 'Nice and clean. Keep the throttle pinned down the straight.';
        return 'Keep it tidy and look for the cleanest line through the next corner.';
    }
}

const RAW_CIRCUIT_LINE = [
    [0.652, 0.848], [0.76, 0.848], [0.84, 0.848], [0.87, 0.84],
    [0.89, 0.82], [0.90, 0.79], [0.90, 0.75], [0.89, 0.72],
    [0.87, 0.68], [0.84, 0.64], [0.82, 0.60], [0.81, 0.55],
    [0.81, 0.48], [0.81, 0.43], [0.80, 0.39], [0.78, 0.35],
    [0.75, 0.32], [0.71, 0.31], [0.67, 0.31], [0.63, 0.32],
    [0.60, 0.34], [0.57, 0.37], [0.54, 0.40], [0.51, 0.43],
    [0.48, 0.46], [0.45, 0.49], [0.42, 0.52], [0.39, 0.55],
    [0.36, 0.58], [0.33, 0.61], [0.30, 0.64], [0.27, 0.67],
    [0.24, 0.70], [0.22, 0.72], [0.22, 0.75], [0.24, 0.78],
    [0.27, 0.81], [0.31, 0.83], [0.36, 0.84], [0.45, 0.84],
    [0.55, 0.84], [0.652, 0.848]
];

function buildCircuitLine(points) {
    const denseLine = [];
    for (let index = 0; index < points.length - 1; index += 1) {
        const current = points[index];
        const next = points[index + 1];
        const distance = Math.hypot(next[0] - current[0], next[1] - current[1]);
        const samples = Math.max(4, Math.ceil(distance * 120));
        for (let step = 0; step < samples; step += 1) {
            const amount = step / samples;
            denseLine.push([
                current[0] + (next[0] - current[0]) * amount,
                current[1] + (next[1] - current[1]) * amount,
            ]);
        }
    }
    if (!denseLine.length) {
        return points;
    }
    return denseLine;
}

export const CIRCUIT_LINE = buildCircuitLine(RAW_CIRCUIT_LINE);

export function sampleCircuit(progress) {
    const distance = ((progress % 1) + 1) % 1;
    const point = distance * (CIRCUIT_LINE.length - 1);
    const index = Math.floor(point);
    const nextIndex = (index + 1) % CIRCUIT_LINE.length;
    const amount = point - index;
    const current = CIRCUIT_LINE[index];
    const next = CIRCUIT_LINE[nextIndex];

    return {
        x: current[0] + (next[0] - current[0]) * amount,
        y: current[1] + (next[1] - current[1]) * amount,
        angle: Math.atan2(next[1] - current[1], next[0] - current[0]),
    };
}

const SECOND_DRIVERS = ['Oscar', 'Carlos', 'Lewis', 'Yuki', 'Alex', 'Nico', 'Pierre', 'Esteban', 'Lance', 'Liam'];

export function createRivals(teams, selectedTeam) {
    const drivers = teams.flatMap((team, index) => [
        { team, name: team.driver, pace: 0.93 + (index % 4) * 0.018 },
        { team, name: SECOND_DRIVERS[index] || `Driver ${index + 2}`, pace: 0.89 + (index % 5) * 0.02 }
    ]).filter((driver) => driver.name !== selectedTeam.driver);

    return drivers.map((driver, index) => ({
        ...driver,
        pace: driver.pace * (
            (driver.team.specs.topSpeed + driver.team.specs.acceleration +
                driver.team.specs.handling + driver.team.specs.braking) / 400
        ),
        id: `${driver.team.id}-${driver.name.toLowerCase()}`,
        progress: (index + 1) * 0.012,
        bestLap: 0,
        finished: false,
        damage: 0,
        pitStops: 0,
        isPitting: false,
        dnf: false,
        collisionCooldown: 0,
        pitOffset: (index % 3) * 0.06
    }));
}

function closestCircuitProgress(point) {
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < CIRCUIT_LINE.length; index += 1) {
        const [x, y] = CIRCUIT_LINE[index];
        const distance = Math.hypot((x - point[0]) * 1.36, y - point[1]);
        if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = index;
        }
    }
    return closestIndex / CIRCUIT_LINE.length;
}

function samplePitLane(points, amount) {
    const lengths = [];
    let totalLength = 0;
    for (let index = 0; index < points.length - 1; index += 1) {
        const length = Math.hypot(
            (points[index + 1][0] - points[index][0]) * 1.36,
            points[index + 1][1] - points[index][1]
        );
        lengths.push(length);
        totalLength += length;
    }
    let remaining = totalLength * amount;
    for (let index = 0; index < lengths.length; index += 1) {
        if (remaining <= lengths[index] || index === lengths.length - 1) {
            const fraction = lengths[index] ? remaining / lengths[index] : 0;
            return {
                x: points[index][0] + (points[index + 1][0] - points[index][0]) * fraction,
                y: points[index][1] + (points[index + 1][1] - points[index][1]) * fraction
            };
        }
        remaining -= lengths[index];
    }
    return { x: points[0][0], y: points[0][1] };
}

function setPitPosition(rival, pitLane, elapsed) {
    const boxIndex = pitLane.points.reduce((closest, point, index) => {
        const distance = Math.hypot(point[0] - pitLane.box[0], point[1] - pitLane.box[1]);
        const bestDistance = Math.hypot(
            pitLane.points[closest][0] - pitLane.box[0],
            pitLane.points[closest][1] - pitLane.box[1]
        );
        return distance < bestDistance ? index : closest;
    }, 0);
    const totalLength = pitLane.points.slice(0, -1).reduce((total, point, index) =>
        total + Math.hypot(
            (pitLane.points[index + 1][0] - point[0]) * 1.36,
            pitLane.points[index + 1][1] - point[1]
        ), 0);
    const boxLength = pitLane.points.slice(0, boxIndex).reduce((total, point, index) =>
        total + Math.hypot(
            (pitLane.points[index + 1][0] - point[0]) * 1.36,
            pitLane.points[index + 1][1] - point[1]
        ), 0);
    const boxProgress = totalLength ? boxLength / totalLength : 0;
    if (elapsed < 55) {
        const amount = (elapsed / 55) * boxProgress;
        Object.assign(rival, samplePitLane(pitLane.points, amount));
    } else if (elapsed < 185) {
        Object.assign(rival, { x: pitLane.box[0], y: pitLane.box[1] });
    } else {
        const amount = boxProgress + ((elapsed - 185) / 55) * (1 - boxProgress);
        Object.assign(rival, samplePitLane(pitLane.points, amount));
    }
}

export function updateRivals(rivals, delta, maxLaps, caution = false, pitLane = null, pitEnabled = true) {
    const entryProgress = pitLane?.points?.length
        ? closestCircuitProgress(pitLane.points[0])
        : 0;
    const exitProgress = pitLane?.points?.length
        ? closestCircuitProgress(pitLane.points[pitLane.points.length - 1])
        : 0;

    for (const rival of rivals) {
        rival.collisionCooldown = Math.max(0, rival.collisionCooldown - delta);
        if (rival.isPitting) {
            rival.pitFramesRemaining -= delta;
            rival.speed = pitLane.speedLimit || GAME_RULES.pitSpeedLimit;
            setPitPosition(rival, pitLane, 240 - Math.max(0, rival.pitFramesRemaining));
            if (rival.pitFramesRemaining <= 0) {
                rival.isPitting = false;
                rival.pitStops += 1;
                rival.damage = Math.max(0, rival.damage - 0.45);
                rival.progress = rival.pitProgressLap + exitProgress;
            }
        } else if (!rival.finished && !rival.dnf) {
            if (
                pitEnabled &&
                pitLane?.points?.length >= 2 &&
                pitLane.box &&
                rival.pitStops === 0 &&
                maxLaps > 2 &&
                rival.progress >= Math.floor(maxLaps / 2) + entryProgress + rival.pitOffset
            ) {
                rival.isPitting = true;
                rival.pitFramesRemaining = 240;
                rival.pitProgressLap = Math.floor(rival.progress);
                rival.speed = pitLane.speedLimit || GAME_RULES.pitSpeedLimit;
                setPitPosition(rival, pitLane, 0);
            } else {
                const damagePace = 1 - rival.damage * 0.55;
                rival.speed = GAME_RULES.maxSpeed * rival.pace * damagePace;
                rival.progress += delta * 0.0012 * rival.pace * damagePace * (caution ? 0.52 : 1);
            }
            if (rival.progress >= maxLaps) {
                rival.progress = maxLaps;
                rival.finished = true;
            }
        }
        if (rival.dnf || rival.isPitting) continue;
        const lapProgress = rival.finished ? 0.999 : ((rival.progress % 1) + 1) % 1;
        const sample = sampleCircuit(lapProgress);
        rival.x = sample.x;
        rival.y = sample.y;
        rival.angle = sample.angle;
        rival.lap = Math.min(maxLaps, Math.max(1, Math.floor(rival.progress) + 1));
    }
}

function collisionDamagePart(car, other) {
    const impactAngle = Math.atan2(other.y - car.y, other.x - car.x) - car.angle;
    const relativeAngle = Math.atan2(Math.sin(impactAngle), Math.cos(impactAngle));
    if (Math.abs(relativeAngle) < Math.PI / 4) return 'front';
    if (Math.abs(relativeAngle) > Math.PI * 3 / 4) return 'rear';
    return relativeAngle < 0 ? 'left' : 'right';
}

function applyCollisionDamage(car, amount, isPlayer = false, part = 'front') {
    let appliedDamage = isPlayer ? amount : amount * 0.2;
    if (isPlayer && typeof car.applyDamage === 'function') {
        car.applyDamage(appliedDamage, part);
    } else {
        const durability = car.team?.specs?.durability;
        if (Number.isFinite(durability)) appliedDamage *= 2 - durability / 100;
        car.damage = Math.min(1, car.damage + appliedDamage);
    }
    car.impactPulse = 1;
    car.collisionCooldown = 180;
    if (isPlayer) {
        car.speed *= Math.max(0.35, 1 - appliedDamage * 1.8);
    } else {
        car.speed *= Math.max(0.35, 1 - appliedDamage * 1.6);
        if (car.damage >= 1) {
            car.dnf = true;
            car.speed = 0;
        }
    }
}

export function resolveCollisions(rivals, player, worldWidth, worldHeight) {
    for (let firstIndex = 0; firstIndex < rivals.length; firstIndex += 1) {
        const first = rivals[firstIndex];
        if (first.dnf || first.isPitting || first.finished) continue;
        for (let secondIndex = firstIndex + 1; secondIndex < rivals.length; secondIndex += 1) {
            const second = rivals[secondIndex];
            if (second.dnf || second.isPitting || second.finished ||
                first.collisionCooldown > 0 || second.collisionCooldown > 0) continue;
            const distance = Math.hypot(
                (first.x - second.x) * worldWidth,
                (first.y - second.y) * worldHeight
            );
            if (distance > 35) continue;
            const relativeSpeed = Math.hypot(
                Math.cos(first.angle) * first.speed - Math.cos(second.angle) * second.speed,
                Math.sin(first.angle) * first.speed - Math.sin(second.angle) * second.speed
            );
            const damage = Math.min(0.06, 0.02 + relativeSpeed * 0.0015);
            applyCollisionDamage(first, damage);
            applyCollisionDamage(second, damage);
        }
    }

    if (player.collisionCooldown > 0) return;
    for (const rival of rivals) {
        if (rival.dnf || rival.isPitting || rival.finished || rival.collisionCooldown > 0) continue;
        const distance = Math.hypot(player.x - rival.x * worldWidth, player.y - rival.y * worldHeight);
        if (distance > 34) continue;
        const relativeSpeed = Math.hypot(
            Math.cos(player.angle) * player.speed - Math.cos(rival.angle) * rival.speed,
            Math.sin(player.angle) * player.speed - Math.sin(rival.angle) * rival.speed
        );
        const damage = Math.min(0.06, 0.02 + relativeSpeed * 0.0015);
        applyCollisionDamage(player, damage, true, collisionDamagePart(player, rival));
        applyCollisionDamage(rival, damage);
        return;
    }
}
