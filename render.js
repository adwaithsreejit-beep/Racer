export class Renderer {
    constructor(context, canvas) {
        this.ctx = context;
        this.canvas = canvas;
        this.trackImage = null;
        this.trackPixels = null;
        this.pitLane = null;
        this.worldWidth = 0;
        this.worldHeight = 0;
        this.width = 0;
        this.height = 0;
        this.pixelRatio = 1;
        this.weather = 'dry';
        this.skidMarks = [];
        this.lastSkidTime = 0;
        this.driveParticles = [];
        this.lastParticleTime = 0;
        this.rainDrops = Array.from({ length: 110 }, (_, index) => ({
            x: ((index * 127.1) % 997) / 997,
            y: ((index * 311.7) % 991) / 991,
            length: 8 + (index % 9) * 1.7,
            speed: 0.28 + (index % 7) * 0.045
        }));
    }

    resize(width, height, pixelRatio) {
        this.width = width;
        this.height = height;
        this.pixelRatio = pixelRatio;
        this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    setWeather(weather) {
        this.weather = weather;
    }

    setPitLane(pitLane) {
        this.pitLane = pitLane;
    }

    distanceToPitLane(x, y) {
        const points = this.pitLane?.points;
        if (!points || points.length < 2) return Number.POSITIVE_INFINITY;
        let closestDistance = Number.POSITIVE_INFINITY;
        for (let index = 0; index < points.length - 1; index += 1) {
            const [startX, startY] = points[index];
            const [endX, endY] = points[index + 1];
            const segmentX = (endX - startX) * this.worldWidth;
            const segmentY = (endY - startY) * this.worldHeight;
            const relativeX = x - startX * this.worldWidth;
            const relativeY = y - startY * this.worldHeight;
            const lengthSquared = segmentX * segmentX + segmentY * segmentY;
            const amount = lengthSquared
                ? Math.max(0, Math.min(1, (relativeX * segmentX + relativeY * segmentY) / lengthSquared))
                : 0;
            const distance = Math.hypot(
                relativeX - segmentX * amount,
                relativeY - segmentY * amount
            );
            closestDistance = Math.min(closestDistance, distance);
        }
        return closestDistance;
    }

    isPitLane(x, y) {
        return this.distanceToPitLane(x, y) <= 23;
    }

    isPitBox(x, y) {
        const box = this.pitLane?.box;
        if (!box) return false;
        return Math.hypot(x - box[0] * this.worldWidth, y - box[1] * this.worldHeight) <= 20;
    }

    drawPitBox() {
        const box = this.pitLane?.box;
        if (!box) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 212, 71, 0.9)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(box[0] * this.worldWidth - 30, box[1] * this.worldHeight - 18, 60, 36);
        ctx.restore();
    }

    async loadTrack(path) {
        this.trackImage = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error(`Could not load track map: ${path}`));
            image.src = path;
        });
        this.worldWidth = this.trackImage.naturalWidth;
        this.worldHeight = this.trackImage.naturalHeight;

        const pixelCanvas = document.createElement('canvas');
        pixelCanvas.width = this.worldWidth;
        pixelCanvas.height = this.worldHeight;
        const pixelContext = pixelCanvas.getContext('2d', { willReadFrequently: true });
        pixelContext.drawImage(this.trackImage, 0, 0);
        this.trackPixels = pixelContext.getImageData(0, 0, this.worldWidth, this.worldHeight);
    }

    isOnTrack(x, y, angle) {
        if (this.isPitLane(x, y)) return true;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);
        const points = [
            [x, y],
            [x - sine * 18, y + cosine * 18],
            [x + sine * 18, y - cosine * 18],
            [x - sine * 32, y + cosine * 32],
            [x + sine * 32, y - cosine * 32],
            [x + cosine * 22, y + sine * 22],
            [x - cosine * 22, y - sine * 22]
        ];
        let roadSamples = 0;
        for (const [sampleX, sampleY] of points) {
            const pixelX = Math.floor(sampleX);
            const pixelY = Math.floor(sampleY);
            if (pixelX < 0 || pixelY < 0 || pixelX >= this.worldWidth || pixelY >= this.worldHeight) continue;
            const offset = (pixelY * this.worldWidth + pixelX) * 4;
            const red = this.trackPixels.data[offset];
            const green = this.trackPixels.data[offset + 1];
            const blue = this.trackPixels.data[offset + 2];
            if (Math.max(red, green, blue) < 105 && Math.max(red, green, blue) - Math.min(red, green, blue) < 55) {
                roadSamples += 1;
            }
        }
        return roadSamples >= 2;
    }

    drawCar(car, image, damage = 0, timestamp = 0, braking = false, boost = false) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle + Math.PI);
        ctx.scale(0.68, 0.68);
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = '#020407';
        ctx.shadowColor = '#020407';
        ctx.shadowBlur = 13;
        ctx.beginPath();
        ctx.ellipse(7, 9, 29, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.62;
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.ellipse(2, 2, 21, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (boost) {
            const exhaust = ctx.createRadialGradient(24, 0, 1, 24, 0, 14);
            exhaust.addColorStop(0, 'rgba(255,255,255,0.95)');
            exhaust.addColorStop(0.25, 'rgba(102,231,255,0.82)');
            exhaust.addColorStop(1, 'rgba(102,231,255,0)');
            ctx.globalAlpha = 0.75 + Math.sin(timestamp * 0.035) * 0.2;
            ctx.fillStyle = exhaust;
            ctx.beginPath();
            ctx.ellipse(25, 0, 14, 5, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (image?.complete && image.naturalWidth > 0) {
            ctx.drawImage(image, -24, -11, 48, 22);
        } else {
            ctx.fillStyle = '#e5233d';
            ctx.fillRect(-22, -7, 44, 14);
            ctx.fillStyle = '#101317';
            ctx.fillRect(-5, -4, 12, 8);
        }

        const bodyLight = ctx.createLinearGradient(-18, -10, 18, 10);
        bodyLight.addColorStop(0, 'rgba(255,255,255,0.28)');
        bodyLight.addColorStop(0.42, 'rgba(255,255,255,0)');
        bodyLight.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = bodyLight;
        ctx.fillRect(-24, -11, 48, 22);
        ctx.globalCompositeOperation = 'source-over';

        if (damage > 0.08) {
            ctx.globalAlpha = Math.min(0.75, damage);
            ctx.strokeStyle = '#17191b';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-17, -7);
            ctx.lineTo(-11, -2);
            ctx.lineTo(-14, 2);
            ctx.moveTo(15, -5);
            ctx.lineTo(9, 0);
            ctx.lineTo(14, 5);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        if (damage > 0.52 && Math.sin(timestamp / 100) > 0.25) {
            ctx.globalAlpha = Math.min(0.3, damage * 0.25);
            ctx.fillStyle = '#b7bdc2';
            ctx.beginPath();
            ctx.ellipse(31, 0, 6 + damage * 3, 4 + damage * 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        ctx.fillStyle = braking ? '#ff2839' : '#73131c';
        ctx.shadowColor = braking ? '#ff2839' : 'transparent';
        ctx.shadowBlur = braking ? 8 : 0;
        ctx.fillRect(15, -6, 3, 3);
        ctx.fillRect(15, 3, 3, 3);
        ctx.shadowBlur = 0;
        ctx.restore();
    }

    drawSkidMarks(car, timestamp) {
        const sliding = car.onTrack && car.speed > 4.5 && Math.abs(car.lateralSpeed) > 1.15;
        if (sliding && timestamp - this.lastSkidTime >= 45) {
            const forwardX = Math.cos(car.angle);
            const forwardY = Math.sin(car.angle);
            const sideX = -forwardY * 5;
            const sideY = forwardX * 5;
            const rearX = car.x - forwardX * 14;
            const rearY = car.y - forwardY * 14;
            this.skidMarks.push({
                leftX: rearX + sideX,
                leftY: rearY + sideY,
                rightX: rearX - sideX,
                rightY: rearY - sideY,
                time: timestamp
            });
            this.lastSkidTime = timestamp;
        } else if (!sliding) {
            this.lastSkidTime = timestamp;
        }

        const lifetime = 14000;
        while (this.skidMarks.length && timestamp - this.skidMarks[0].time > lifetime) {
            this.skidMarks.shift();
        }

        const ctx = this.ctx;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        for (let i = 1; i < this.skidMarks.length; i += 1) {
            const previous = this.skidMarks[i - 1];
            const current = this.skidMarks[i];
            const age = timestamp - current.time;
            if (current.time - previous.time > 100 || age > lifetime) continue;
            ctx.globalAlpha = 0.19 * (1 - age / lifetime);
            ctx.strokeStyle = '#171719';
            ctx.beginPath();
            ctx.moveTo(previous.leftX, previous.leftY);
            ctx.lineTo(current.leftX, current.leftY);
            ctx.moveTo(previous.rightX, previous.rightY);
            ctx.lineTo(current.rightX, current.rightY);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    updateDriveEffects(car, timestamp) {
        const sliding = car.speed > 3 && Math.abs(car.lateralSpeed) > 1.15;
        const emitting = car.speed > 2 && (!car.onTrack || sliding);
        if (emitting && timestamp - this.lastParticleTime >= 45) {
            const forwardX = Math.cos(car.angle);
            const forwardY = Math.sin(car.angle);
            const sideX = -forwardY * 5;
            const sideY = forwardX * 5;
            const rearX = car.x - forwardX * 14;
            const rearY = car.y - forwardY * 14;
            for (const side of [-1, 1]) {
                this.driveParticles.push({
                    x: rearX + sideX * side,
                    y: rearY + sideY * side,
                    driftX: -forwardX * (0.004 + car.speed * 0.0007) + (Math.random() - 0.5) * 0.008,
                    driftY: -forwardY * (0.004 + car.speed * 0.0007) + (Math.random() - 0.5) * 0.008,
                    born: timestamp,
                    lifetime: car.onTrack ? 520 : 820,
                    size: car.onTrack ? 3 + Math.random() * 2 : 5 + Math.random() * 4,
                    dust: !car.onTrack
                });
            }
            this.lastParticleTime = timestamp;
        } else if (!emitting) {
            this.lastParticleTime = timestamp;
        }

        this.driveParticles = this.driveParticles.filter(
            (particle) => timestamp - particle.born < particle.lifetime
        ).slice(-120);
    }

    drawDriveEffects(timestamp) {
        const ctx = this.ctx;
        for (const particle of this.driveParticles) {
            const age = timestamp - particle.born;
            const progress = age / particle.lifetime;
            const radius = particle.size * (0.7 + progress * 2.2);
            const x = particle.x + particle.driftX * age;
            const y = particle.y + particle.driftY * age;
            ctx.globalAlpha = (particle.dust ? 0.25 : 0.22) * (1 - progress);
            ctx.fillStyle = particle.dust ? '#c1ad79' : '#d6dbe0';
            ctx.beginPath();
            ctx.ellipse(x, y, radius, radius * 0.72, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    drawMiniMap(canvas, car, rivals = []) {
        if (!this.trackImage || !canvas) return;
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(bounds.width * pixelRatio);
        const height = Math.round(bounds.height * pixelRatio);
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }

        const ctx = canvas.getContext('2d');
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        ctx.clearRect(0, 0, bounds.width, bounds.height);
        ctx.fillStyle = '#0c1115';
        ctx.fillRect(0, 0, bounds.width, bounds.height);
        const scale = Math.min(bounds.width / this.worldWidth, bounds.height / this.worldHeight);
        const drawWidth = this.worldWidth * scale;
        const drawHeight = this.worldHeight * scale;
        const offsetX = (bounds.width - drawWidth) / 2;
        const offsetY = (bounds.height - drawHeight) / 2;
        ctx.drawImage(this.trackImage, offsetX, offsetY, drawWidth, drawHeight);

        if (this.pitLane?.box) {
            const boxX = offsetX + this.pitLane.box[0] * this.worldWidth * scale;
            const boxY = offsetY + this.pitLane.box[1] * this.worldHeight * scale;
            ctx.strokeStyle = '#ffd447';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(boxX - 3.5, boxY - 2.5, 7, 5);
        }

        for (const rival of rivals) {
            if (rival.x === undefined || rival.y === undefined) continue;
            ctx.beginPath();
            ctx.arc(offsetX + rival.x * this.worldWidth * scale, offsetY + rival.y * this.worldHeight * scale, 2.5, 0, Math.PI * 2);
            ctx.fillStyle = rival.dnf ? '#737b84' : rival.team.color;
            ctx.fill();
        }

        const playerX = offsetX + car.x * scale;
        const playerY = offsetY + car.y * scale;
        ctx.beginPath();
        ctx.arc(playerX, playerY, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#ef233c';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    drawPerspectiveRoad(car) {
        const ctx = this.ctx;
        const width = this.width;
        const height = this.height;
        const horizon = height * 0.27;
        const roadHeight = height - horizon;
        const near = 135;
        const source = this.perspectiveCanvas;
        const sourceContext = this.perspectiveContext;
        const sourceX = source.width / 2;
        const sourceY = source.height * 0.88;

        const sky = ctx.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, '#111d2a');
        sky.addColorStop(1, '#a9b5b4');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, horizon);
        ctx.fillStyle = '#52723e';
        ctx.fillRect(0, horizon, width, roadHeight);

        sourceContext.fillStyle = '#537344';
        sourceContext.fillRect(0, 0, source.width, source.height);
        sourceContext.save();
        sourceContext.translate(sourceX, sourceY);
        sourceContext.rotate(-car.angle - Math.PI / 2);
        sourceContext.translate(-car.x, -car.y);
        sourceContext.drawImage(this.trackImage, 0, 0);
        sourceContext.restore();

        const projectY = (distance) =>
            horizon + roadHeight * near / (near + distance);
        const maxDistance = Math.min(1750, sourceY - 4);
        let distance = 0;
        while (distance < maxDistance) {
            const nextDistance = Math.min(
                maxDistance,
                distance + Math.max(4, (distance + near) * 0.025)
            );
            const sourceTop = Math.max(0, sourceY - nextDistance);
            const sourceBottom = Math.min(source.height, sourceY - distance);
            if (sourceBottom > sourceTop) {
                const depthScale = near / (near + (distance + nextDistance) * 0.5);
                const drawWidth = width * 2.4 * depthScale;
                const top = projectY(nextDistance);
                const bottom = projectY(distance);
                ctx.drawImage(
                    source,
                    0, sourceTop, source.width, sourceBottom - sourceTop,
                    (width - drawWidth) / 2, top, drawWidth, Math.max(1, bottom - top + 1)
                );
            }
            distance = nextDistance;
        }

        const haze = ctx.createLinearGradient(0, horizon - 8, 0, horizon + height * 0.12);
        haze.addColorStop(0, 'rgba(190, 207, 204, 0.3)');
        haze.addColorStop(1, 'rgba(190, 207, 204, 0)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizon - 8, width, height * 0.12);
        return { horizon, roadHeight, near };
    }

    drawPerspectiveRival(rival, image, player, view) {
        if (rival.x === undefined || rival.y === undefined) return;
        const worldX = rival.x * this.worldWidth;
        const worldY = rival.y * this.worldHeight;
        const dx = worldX - player.x;
        const dy = worldY - player.y;
        const cosine = Math.cos(player.angle);
        const sine = Math.sin(player.angle);
        const forward = dx * cosine + dy * sine;
        if (forward < 20 || forward > 1900) return;

        const lateral = -dx * sine + dy * cosine;
        const scale = view.near / (view.near + forward);
        const perspectiveScale = this.width * 2.4 / this.perspectiveCanvas.width * scale;
        const x = this.width / 2 + lateral * perspectiveScale;
        const y = view.horizon + view.roadHeight * scale;
        const carWidth = 48 * perspectiveScale;
        const carHeight = 24 * perspectiveScale;
        if (x + carWidth < 0 || x - carWidth > this.width || y < view.horizon) return;

        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = Math.min(0.58, 0.24 + scale * 0.48);
        ctx.fillStyle = '#05090c';
        ctx.shadowColor = '#05090c';
        ctx.shadowBlur = 12 * scale;
        ctx.beginPath();
        ctx.ellipse(x + 2 * scale, y + 3 * scale, carWidth * 0.58, carHeight * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        ctx.translate(x, y);
        ctx.rotate(rival.angle - player.angle + Math.PI / 2);
        if (image?.complete && image.naturalWidth > 0) {
            ctx.drawImage(image, -carWidth / 2, -carHeight / 2, carWidth, carHeight);
        } else {
            ctx.fillStyle = rival.team.color;
            ctx.fillRect(-carWidth / 2, -carHeight / 2, carWidth, carHeight);
        }
        ctx.restore();
    }

    drawPerspectivePlayer(image, damage, braking, color) {
        const ctx = this.ctx;
        const x = this.width / 2;
        const y = this.height * 0.62;
        ctx.save();
        ctx.translate(x, y);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.ellipse(4, 17, 47, 74, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#101317';
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * 28, -27, 8, 20, side * -0.08, 0, Math.PI * 2);
            ctx.ellipse(side * 29, 27, 9, 22, side * -0.06, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.fillStyle = color || '#e5233d';
        ctx.beginPath();
        ctx.moveTo(0, -70);
        ctx.lineTo(9, -53);
        ctx.lineTo(14, -30);
        ctx.lineTo(21, -12);
        ctx.lineTo(22, 31);
        ctx.lineTo(39, 39);
        ctx.lineTo(39, 47);
        ctx.lineTo(-39, 47);
        ctx.lineTo(-39, 39);
        ctx.lineTo(-22, 31);
        ctx.lineTo(-21, -12);
        ctx.lineTo(-14, -30);
        ctx.lineTo(-9, -53);
        ctx.closePath();
        ctx.fill();

        if (image?.complete && image.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, -66);
            ctx.lineTo(9, -51);
            ctx.lineTo(13, -29);
            ctx.lineTo(18, -10);
            ctx.lineTo(18, 30);
            ctx.lineTo(-18, 30);
            ctx.lineTo(-18, -10);
            ctx.lineTo(-13, -29);
            ctx.lineTo(-9, -51);
            ctx.closePath();
            ctx.clip();
            ctx.globalAlpha = 0.42;
            ctx.drawImage(image, -17, -48, 34, 79);
            ctx.restore();
        }

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -61);
        ctx.lineTo(0, -13);
        ctx.stroke();
        ctx.fillStyle = '#090d12';
        ctx.beginPath();
        ctx.ellipse(0, -14, 14, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#687681';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -18, 23, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();

        ctx.fillStyle = braking ? '#ff3948' : '#7b1923';
        ctx.shadowColor = braking ? '#ff2338' : 'transparent';
        ctx.shadowBlur = braking ? 12 : 0;
        ctx.fillRect(-31, 39, 8, 4);
        ctx.fillRect(23, 39, 8, 4);
        ctx.shadowBlur = 0;
        if (damage > 0.2) {
            ctx.strokeStyle = `rgba(18, 19, 20, ${Math.min(0.8, damage)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-14, -5);
            ctx.lineTo(-5, 3);
            ctx.lineTo(-11, 12);
            ctx.moveTo(14, 8);
            ctx.lineTo(7, 16);
            ctx.stroke();
        }
        ctx.restore();
    }

    draw(car, image, camera, rivals = [], rivalImages = new Map(), safetyCar = null, damage = 0, timestamp = 0, braking = false) {
        if (!this.trackImage || !this.width || !this.height) return;
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        ctx.fillStyle = '#1c2520';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.save();
        ctx.translate(this.width / 2, this.height / 2);
        ctx.scale(camera.zoom, camera.zoom);
        ctx.rotate(-car.angle - Math.PI / 2);
        ctx.translate(-car.x, -car.y);
        ctx.drawImage(this.trackImage, 0, 0);
        if (this.weather === 'wet') {
            ctx.fillStyle = 'rgba(80, 113, 145, 0.07)';
            ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);
        }
        this.drawPitBox();
        this.drawSkidMarks(car, timestamp);
        this.updateDriveEffects(car, timestamp);
        this.drawDriveEffects(timestamp);
        if (safetyCar) this.drawCar(safetyCar.car, safetyCar.image, 0, timestamp);
        for (const rival of rivals) {
            if (rival.x === undefined || rival.y === undefined) continue;
            this.drawCar({
                x: rival.x * this.worldWidth,
                y: rival.y * this.worldHeight,
                angle: rival.angle
            }, rivalImages.get(rival.team.id), rival.damage || 0, timestamp);
        }
        this.drawCar(car, image, damage, timestamp, braking, car.boostActive);
        ctx.restore();

        const centerX = this.width / 2;
        const centerY = this.height / 2;
        const radius = Math.max(this.width, this.height) * 0.72;
        const night = (1 - Math.cos(timestamp / 90000 * Math.PI * 2)) / 2;
        if (night > 0.01) {
            ctx.fillStyle = `rgba(5, 10, 20, ${night * 0.2})`;
            ctx.fillRect(0, 0, this.width, this.height);

            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.rotate(-Math.PI / 2);
            ctx.globalAlpha = night * 0.18;
            const headlight = ctx.createLinearGradient(0, 0, 220, 0);
            headlight.addColorStop(0, 'rgba(255,239,197,0.65)');
            headlight.addColorStop(0.55, 'rgba(255,239,197,0.2)');
            headlight.addColorStop(1, 'rgba(255,239,197,0)');
            ctx.fillStyle = headlight;
            ctx.beginPath();
            ctx.moveTo(0, -6);
            ctx.lineTo(220, -76);
            ctx.lineTo(220, 76);
            ctx.lineTo(0, 6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        const lighting = ctx.createRadialGradient(centerX, centerY, Math.min(this.width, this.height) * 0.08, centerX, centerY, radius);
        lighting.addColorStop(0, 'rgba(255,239,205,0.035)');
        lighting.addColorStop(0.5, 'rgba(7,12,19,0.06)');
        lighting.addColorStop(1, `rgba(3,7,13,${0.25 + night * 0.2})`);
        ctx.fillStyle = lighting;
        ctx.fillRect(0, 0, this.width, this.height);

        const lowerShade = ctx.createLinearGradient(0, this.height * 0.68, 0, this.height);
        lowerShade.addColorStop(0, 'rgba(3,7,12,0)');
        lowerShade.addColorStop(1, 'rgba(3,7,12,0.18)');
        ctx.fillStyle = lowerShade;
        ctx.fillRect(0, 0, this.width, this.height);

        if (this.weather === 'wet') {
            ctx.save();
            ctx.strokeStyle = 'rgba(213, 230, 245, 0.42)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (const drop of this.rainDrops) {
                const x = ((drop.x * this.width + timestamp * drop.speed * 0.16) % this.width);
                const y = ((drop.y * this.height + timestamp * drop.speed) % this.height);
                ctx.moveTo(x, y);
                ctx.lineTo(x - 3, y + drop.length);
            }
            ctx.stroke();
            const mist = ctx.createLinearGradient(0, 0, 0, this.height);
            mist.addColorStop(0, 'rgba(135, 165, 190, 0.04)');
            mist.addColorStop(1, 'rgba(105, 136, 164, 0.12)');
            ctx.fillStyle = mist;
            ctx.fillRect(0, 0, this.width, this.height);
            ctx.restore();
        }
    }
}
