import { GAME_RULES, TYRE_COMPOUNDS } from './rules.js';
import { clamp, lerp } from './math.js';

const GEAR_RATIOS = [0, 3.2, 2.45, 1.95, 1.6, 1.35, 1.16, 1.02, 0.91];
const GEAR_MAX_SPEEDS = [0, 2.3, 3.8, 5.4, 7.0, 8.6, 10.1, 11.4, 12.8];

export class CarPhysics {
    constructor() {
        this.reset(0, 0, 0);
    }

    reset(x, y, angle) {
        this.x = x;
        this.y = y;
        this.speed = 0;
        this.angle = angle;
        this.angularVelocity = 0;
        this.steeringAngle = 0;
        this.gear = 0;
        this.rpm = 0.2;

        this.onTrack = true;
        this.inPitLane = false;
        this.tyreWear = 0;
        this.tyreTemp = 72; // °C (optimal: 85–105°C)
        this.tyres = [
            { id: 'fl', label: 'FL', side: -1, axle: 'front', wear: 0, temp: 72, burst: false },
            { id: 'fr', label: 'FR', side: 1, axle: 'front', wear: 0, temp: 72, burst: false },
            { id: 'rl', label: 'RL', side: -1, axle: 'rear', wear: 0, temp: 72, burst: false },
            { id: 'rr', label: 'RR', side: 1, axle: 'rear', wear: 0, temp: 72, burst: false }
        ];

        this.caution = false;
        this.damage = 0;
        this.bodyParts = { front: 0, rear: 0, left: 0, right: 0 };
        this.impactPulse = 0;
        this.impactCooldown = 0;
        this.collisionCooldown = 0;

        this.lateralSpeed = 0;
        this.weightBalance = 0.5; // 0 = full front (braking), 1 = full rear (accelerating)
        this.slipRatio = 0;

        this.energy = 100;
        this.boostActive = false;
        this.wetness = 0;
        this.tyreCompound = 'medium';

        this.setup = {
            power: 100,
            downforce: 50
        };

        this.performance = {
            topSpeed: 1,
            acceleration: 1,
            handling: 1,
            braking: 1,
            durability: 1,
            tyreWear: 1,
            aeroLevel: 0.5
        };
    }

    setCarSetup(specs, tuning = {}) {
        const powerValue = Number(tuning.power);
        const downforceValue = Number(tuning.downforce);
        const power = clamp(Number.isFinite(powerValue) ? powerValue : 100, 90, 110);
        const downforce = clamp(Number.isFinite(downforceValue) ? downforceValue : 50, 0, 100);
        this.setup = { power, downforce };

        const rating = (key) => clamp(Number(specs[key]), 0, 100) / 100;
        this.performance = {
            topSpeed: rating('topSpeed') * (1 + (power - 100) * 0.0025) * (1 - (downforce - 50) * 0.0011),
            acceleration: rating('acceleration') * (power / 100),
            handling: rating('handling') * (1 + (downforce - 50) * 0.0018),
            braking: rating('braking'),
            durability: 2 - rating('durability'),
            tyreWear: 1 + Math.max(0, power - 100) * 0.0045,
            aeroLevel: downforce / 100
        };
    }

    applyDamage(amount, part = 'front') {
        amount *= this.performance.durability;
        this.damage = clamp(this.damage + amount, 0, 1);
        this.bodyParts[part] = clamp(this.bodyParts[part] + amount * 2.5, 0, 1);
    }

    getThermalGripFactor(temp) {
        // Optimal grip between 85°C and 105°C
        if (temp < 85) {
            return clamp(0.84 + ((temp - 40) / 45) * 0.16, 0.80, 1.0);
        }
        if (temp > 105) {
            return clamp(1.0 - ((temp - 105) / 45) * 0.18, 0.80, 1.0);
        }
        return 1.02; // Peak thermal window bonus
    }

    updateGearbox(step) {
        if (this.speed < 0.35) {
            this.gear = 0;
            this.rpm = lerp(this.rpm, 0.22, 0.2 * step);
            return;
        }

        let targetGear = 1;
        for (let g = 1; g <= 8; g += 1) {
            if (this.speed >= GEAR_MAX_SPEEDS[g - 1] * 0.92) {
                targetGear = g;
            }
        }
        this.gear = targetGear;
        const prevMax = GEAR_MAX_SPEEDS[this.gear - 1] * 0.85;
        const currMax = GEAR_MAX_SPEEDS[this.gear] * this.performance.topSpeed;
        this.rpm = clamp((this.speed - prevMax) / Math.max(0.5, currMax - prevMax), 0.25, 1.0);
    }

    update(input, delta, surfaceCheck, pitLaneCheck = () => false) {
        const throttleInput = Number(input.isDown('ArrowUp') || input.isDown('KeyW'));
        const brakeInput = Number(input.isDown('ArrowDown') || input.isDown('KeyS'));
        const steerLeft = Number(input.isDown('ArrowLeft') || input.isDown('KeyA'));
        const steerRight = Number(input.isDown('ArrowRight') || input.isDown('KeyD'));
        const rawSteer = steerRight - steerLeft;
        const boostRequested = input.isDown('Space');

        // Sub-step at high resolution for crisp cornering & zero tunnelling
        const steps = Math.max(2, Math.ceil(delta * 2));
        const step = delta / steps;

        for (let index = 0; index < steps; index += 1) {
            this.impactPulse = Math.max(0, this.impactPulse - step * 0.12);
            this.impactCooldown = Math.max(0, this.impactCooldown - step);
            this.collisionCooldown = Math.max(0, this.collisionCooldown - step);

            const compound = TYRE_COMPOUNDS[this.tyreCompound];
            const performance = this.performance;

            // 1. Progressive steering with speed-sensitive lock reduction
            const speedRatio = clamp(this.speed / GAME_RULES.maxSpeed, 0, 1);
            const maxLockAtSpeed = lerp(1.0, 0.56, Math.pow(speedRatio, 1.25));
            const targetSteer = rawSteer * maxLockAtSpeed;
            const steerResponse = rawSteer !== 0 ? 0.22 : 0.30; // Faster self-centering
            this.steeringAngle = lerp(this.steeringAngle, targetSteer, clamp(steerResponse * step, 0, 1));

            // 2. Aerodynamic downforce (scales with v^2, penalized by front/rear wing damage)
            const wingHealth = 1 - (this.bodyParts.front * 0.35 + this.bodyParts.rear * 0.35);
            const aeroDownforce = (speedRatio * speedRatio) * (0.22 + performance.aeroLevel * 0.24) * clamp(wingHealth, 0.3, 1);

            // 3. Tyre condition, temperature, and weather grip
            const conditionGrip = this.wetness > 0 ? compound.wetGrip : compound.dryGrip;
            const burstCount = this.tyres.filter((tyre) => tyre.burst).length;
            const tyreFailureGrip = Math.max(0.32, 1 - burstCount * 0.18);
            const wearGripLoss = Math.pow(this.tyreWear / 100, 1.45) * 0.22; // Cliff effect at high wear
            const thermalGrip = this.getThermalGripFactor(this.tyreTemp);
            const weatherGrip = 1 - this.wetness * 0.36;
            const floorDamageGrip = 1 - (this.bodyParts.left + this.bodyParts.right) * 0.12;

            const totalGrip = clamp(
                (conditionGrip * (1 - wearGripLoss) * thermalGrip * tyreFailureGrip * floorDamageGrip * performance.handling) + aeroDownforce,
                0.35,
                1.42
            ) * weatherGrip;

            // 4. Longitudinal Weight Transfer (0 = front-loaded under braking, 1 = rear-loaded on throttle)
            const targetWeight = clamp(0.5 + throttleInput * 0.26 - brakeInput * 0.32, 0.15, 0.85);
            this.weightBalance = lerp(this.weightBalance, targetWeight, clamp(0.18 * step, 0, 1));

            const frontAxleGrip = totalGrip * lerp(1.18, 0.86, this.weightBalance); // Trail-braking bite
            const rearAxleGrip = totalGrip * lerp(0.84, 1.18, this.weightBalance);  // Corner-exit traction

            // 5. ERS Deployment & Regeneration
            this.boostActive = boostRequested && throttleInput > 0 && this.energy > 0 && !this.caution && this.onTrack;
            if (this.boostActive) {
                this.energy = Math.max(0, this.energy - 0.22 * step);
            } else {
                const mguKHarvest = brakeInput > 0 && this.speed > 2 ? 0.20 : 0.04;
                this.energy = Math.min(100, this.energy + mguKHarvest * step);
            }

            // 6. Longitudinal Forces (Throttle, Gear Torque, Braking, Aero Drag)
            const gripCircleUsage = clamp(Math.abs(this.lateralSpeed) / Math.max(1.5, this.speed * 0.42), 0, 1);
            const availableLongitudinalGrip = clamp(1.08 - gripCircleUsage * 0.48, 0.42, 1.0);

            if (throttleInput > 0) {
                const engineHealth = 1 - this.damage * 0.68;
                const gearTorque = this.gear > 0 ? clamp(GEAR_RATIOS[this.gear] / 1.45, 0.72, 1.38) : 1.35;
                const baseAccel = (this.onTrack ? GAME_RULES.acceleration : GAME_RULES.offTrackAcceleration) * performance.acceleration;
                const boostMultiplier = this.boostActive ? 1.44 : 1.0;

                // Wheelspin check if applying full power with low rear grip or heavy steering
                const tractionLimit = rearAxleGrip * availableLongitudinalGrip;
                const effectiveAccel = baseAccel * gearTorque * engineHealth * boostMultiplier * clamp(tractionLimit, 0.45, 1.25);

                this.speed += effectiveAccel * step;
            } else {
                // Engine braking + rolling resistance
                const engineBrake = this.speed > 0.5 ? 0.016 : 0.008;
                this.speed = Math.max(0, this.speed - engineBrake * step);
            }

            // Quadratic aerodynamic drag + damage drag
            const aeroDragCoeff = 0.00028 * (1 + performance.aeroLevel * 0.32);
            const damageDrag = this.damage * 0.014;
            this.speed = Math.max(0, this.speed - (GAME_RULES.drag + this.speed * this.speed * aeroDragCoeff + damageDrag) * step);

            if (brakeInput > 0) {
                // High-speed aero downforce allows harder initial braking without locking up
                const brakeDownforceBonus = 1 + aeroDownforce * 0.55;
                const brakeForce = GAME_RULES.braking * performance.braking * brakeDownforceBonus *
                    clamp(frontAxleGrip * availableLongitudinalGrip, 0.45, 1.35);
                this.speed = Math.max(0, this.speed - brakeForce * step);
            }

            // Speed limits
            const cautionSpeed = this.caution ? 6 : GAME_RULES.maxSpeed;
            const speedLimit = this.inPitLane
                ? Math.min(GAME_RULES.pitSpeedLimit, cautionSpeed)
                : this.onTrack
                    ? Math.min(
                        GAME_RULES.maxSpeed * performance.topSpeed * (1 - this.damage * 0.34) *
                        (this.boostActive ? 1.13 : 1.0),
                        cautionSpeed
                    )
                    : GAME_RULES.offTrackMaxSpeed;
            this.speed = clamp(this.speed, 0, speedLimit);

            // 7. Yaw & Lateral Dynamics (Turn-in, Slip Angle, and Oversteer)
            if (this.speed > 0.15) {
                const surfaceFactor = this.onTrack ? 1.0 : 0.78;
                const lowSpeedTurnFactor = clamp(this.speed / 3.8, 0.18, 1.0);
                const turnAuthority = frontAxleGrip * surfaceFactor * lowSpeedTurnFactor;

                // Counter-steer stabilization when rear steps out
                const counterSteerBonus = (this.steeringAngle * this.lateralSpeed > 0) ? 1.22 : 1.0;
                const targetYawRate = this.steeringAngle * GAME_RULES.turnSpeed * turnAuthority * counterSteerBonus;

                this.angularVelocity = lerp(this.angularVelocity, targetYawRate, clamp(0.32 * step, 0, 1));
                this.angle += this.angularVelocity * step;

                // Induce lateral slip when turning hard relative to rear axle grip
                const corneringLoad = this.angularVelocity * this.speed;
                const slipSusceptibility = clamp(1.15 - rearAxleGrip * 0.55, 0.25, 0.85);
                this.lateralSpeed -= corneringLoad * 0.28 * slipSusceptibility * step;
            } else {
                this.angularVelocity = 0;
            }

            // Lateral tyre bite damps sliding velocity
            const lateralDamping = clamp(
                (this.onTrack ? 0.25 : 0.08) * rearAxleGrip,
                0.03,
                0.34
            );
            this.lateralSpeed *= Math.max(0, 1 - lateralDamping * step);
            this.lateralSpeed = clamp(this.lateralSpeed, -this.speed * 0.48, this.speed * 0.48);

            // 8. Position Integration & Surface Detection
            const forwardX = Math.cos(this.angle);
            const forwardY = Math.sin(this.angle);
            const lateralX = -forwardY;
            const lateralY = forwardX;

            const nextX = this.x + (forwardX * this.speed + lateralX * this.lateralSpeed) * step;
            const nextY = this.y + (forwardY * this.speed + lateralY * this.lateralSpeed) * step;

            const wasOnTrack = this.onTrack;
            this.inPitLane = pitLaneCheck(this.x, this.y) || pitLaneCheck(nextX, nextY);
            if (this.inPitLane) {
                this.speed = Math.min(this.speed, GAME_RULES.pitSpeedLimit);
            }

            this.onTrack = surfaceCheck(nextX, nextY, this.angle) || this.inPitLane;
            if (!this.onTrack) {
                if (wasOnTrack && this.speed > 3 && this.impactCooldown === 0) {
                    this.applyDamage(this.speed * 0.0018, 'front');
                    this.impactPulse = 0.85;
                    this.impactCooldown = 35;
                    this.speed *= 0.80;
                }
                this.applyDamage(this.speed * step * 0.000005, 'front');
                this.speed = Math.min(this.speed * 0.991, GAME_RULES.offTrackMaxSpeed);
                this.lateralSpeed *= 0.84;
            }

            this.x += (forwardX * this.speed + lateralX * this.lateralSpeed) * step;
            this.y += (forwardY * this.speed + lateralY * this.lateralSpeed) * step;

            // 9. Per-Tyre Load, Temperature & Wear Simulation
            const slideIntensity = Math.abs(this.lateralSpeed) / Math.max(1, this.speed);
            const heatGeneration = (this.speed * 0.012 + slideIntensity * 0.14 + brakeInput * 0.035) * (1 - this.wetness * 0.35);
            const ambientTemp = this.wetness > 0 ? 52 : 68;
            const cooling = (this.tyreTemp - ambientTemp) * 0.0032;
            this.tyreTemp = clamp(this.tyreTemp + (heatGeneration - cooling) * step, 45, 135);

            const thermalWearMultiplier = this.tyreTemp > 108 ? 1 + (this.tyreTemp - 108) * 0.025 : 1.0;

            for (const tyre of this.tyres) {
                if (tyre.burst) continue;
                const axleLoad = tyre.axle === 'front'
                    ? lerp(1.25, 0.92, this.weightBalance)
                    : lerp(0.85, 1.22, this.weightBalance);
                const outsideCornerLoad = (this.steeringAngle !== 0 && Math.sign(this.steeringAngle) === -tyre.side)
                    ? 1.22
                    : 0.92;
                const slidingWear = 1 + slideIntensity * 1.4;

                tyre.temp = this.tyreTemp;
                tyre.wear = Math.min(
                    100,
                    tyre.wear + step * 0.018 * compound.wearRate * axleLoad * outsideCornerLoad *
                    slidingWear * thermalWearMultiplier * performance.tyreWear
                );
                if (tyre.wear >= 100) tyre.burst = true;
            }
            this.tyreWear = this.tyres.reduce((total, tyre) => total + tyre.wear, 0) / this.tyres.length;
        }

        if (this.speed < 0.05) this.speed = 0;
        this.updateGearbox(delta);
    }
}