export const GAME_RULES = {
    maxSpeed: 12.5,
    offTrackMaxSpeed: 5.5,
    acceleration: 0.108,
    offTrackAcceleration: 0.065,
    braking: 0.24,
    drag: 0.012,
    turnSpeed: 0.082,
    pitSpeedLimit: 3.2
};

export const TYRE_COMPOUNDS = {
    soft: { label: 'SOFT', dryGrip: 1.08, wetGrip: 0.63, wearRate: 1.45 },
    medium: { label: 'MEDIUM', dryGrip: 1.03, wetGrip: 0.72, wearRate: 1 },
    hard: { label: 'HARD', dryGrip: 0.98, wetGrip: 0.78, wearRate: 0.72 },
    intermediate: { label: 'INTER', dryGrip: 0.95, wetGrip: 1.03, wearRate: 0.92 },
    wet: { label: 'WET', dryGrip: 0.91, wetGrip: 1.12, wearRate: 1.04 }
};

export class GameState {
    constructor() {
        this.maxLaps = 3;
        this.reset();
    }

    reset() {
        this.status = 'ready';
        this.lap = 1;
        this.completedLaps = 0;
        this.bestLap = 0;
        this.raceStartedAt = 0;
        this.lapStartedAt = 0;
        this.elapsedAtPause = 0;
        this.lapElapsedAtPause = 0;
        this.sessionType = 'race';
        this.flag = 'green';
        this.tyreWear = 100;
        this.pitStops = 0;
        this.pitCompound = null;
        this.trackLimitWarnings = 0;
        this.penaltySeconds = 0;
        this.lapInvalid = false;
        this.offTrackSince = 0;
        this.offTrackPenaltyIssued = false;
        this.pitEndsAt = 0;
        this.pitServiceDuration = 0;
        this.yellowEndsAt = 0;
        this.redEndsAt = 0;
        this.redStartedAt = 0;
        this.yellowTriggered = false;
        this.redFlagTriggered = false;
        this.hasStartedLap = false;
        this.statusBeforePause = null;
        this.countdownRemaining = 0;
    }
}
