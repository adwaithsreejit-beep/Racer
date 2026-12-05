import { clamp, lerp } from './math.js';
import { GAME_RULES } from './rules.js';

export class Camera {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.width = 1;
        this.height = 1;
        this.baseZoom = 1;
        this.zoom = 1;
    }

    setViewport(width, height) {
        this.width = width;
        this.height = height;
        this.baseZoom = clamp(Math.min(width / 1050, height / 720) * 1.3, 0.65, 1.3);
        this.zoom = this.baseZoom;
    }

    snapTo(x, y) {
        this.x = x;
        this.y = y;
    }

    follow(car, delta) {
        const smoothing = 1 - Math.pow(0.74, delta);
        const speedRatio = clamp(car.speed / GAME_RULES.maxSpeed, 0, 1);
        const targetZoom = this.baseZoom * (1.04 - speedRatio * 0.14);
        this.zoom = lerp(this.zoom, targetZoom, 1 - Math.pow(0.9, delta));
        const lookAhead = Math.min(car.speed * 13, 110);
        const targetX = car.x + Math.cos(car.angle) * lookAhead;
        const targetY = car.y + Math.sin(car.angle) * lookAhead;
        const impactShakeX = car.impactPulse ? (Math.random() - 0.5) * car.impactPulse * 8 : 0;
        const impactShakeY = car.impactPulse ? (Math.random() - 0.5) * car.impactPulse * 8 : 0;
        this.x = lerp(this.x, targetX + impactShakeX, smoothing);
        this.y = lerp(this.y, targetY + impactShakeY, smoothing);
    }
}
