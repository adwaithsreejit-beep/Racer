import { InputHandler } from './input.js';
import { CarPhysics } from './physics.js';
import { Renderer } from './render.js';
import { Camera } from './camera.js';
import { RaceEngineer, createRivals, resolveCollisions, updateRivals } from './ai.js';
import { GAME_RULES, GameState, TYRE_COMPOUNDS } from './rules.js';
import { clamp, formatLapTime } from './math.js';

const canvas = document.getElementById('gameCanvas');
const context = canvas.getContext('2d');
const input = new InputHandler();
const physics = new CarPhysics();
const renderer = new Renderer(context, canvas);
const camera = new Camera();
const engineer = new RaceEngineer();
const state = new GameState();
const ui = Object.fromEntries([
    'trackName', 'loadingMessage', 'introOverlay', 'pauseOverlay', 'finishOverlay',
    'countdownOverlay', 'teamList', 'teamCount', 'startButton', 'resumeButton',
    'teamComparison', 'powerTune', 'powerTuneValue', 'aeroTune', 'aeroTuneValue',
    'restartButton', 'againButton', 'pauseButton', 'soundButton', 'soundLabel',
    'lapNumber', 'lapTotal', 'currentTime', 'bestTime', 'speedValue', 'gearValue',
    'sessionTime', 'lapProgressBar', 'progressLabel', 'engineerStatus',
    'engineerMessage', 'trackStatus', 'teamSwatch', 'selectedTeamName',
    'finishBestTime', 'finishMetricLabel', 'finishPenaltyRow', 'finishPenalty',
    'racePodium', 'podiumPlaces', 'componentIndicators', 'vehicleHealth', 'vehicleHealthBar',
    'sessionType', 'raceDistance', 'raceControlBanner',
    'tyreStatus', 'tyreCompound', 'startingTyre', 'pitTyre',
    'pitButton', 'pitMessage', 'standingsList', 'raceLapLabel',
    'startRaceButton', 'finishEyebrow', 'finishTitle', 'miniMap', 'trackFrame',
    'dashSpeed', 'dashGear', 'dashDamage', 'damageBar', 'shiftLights', 'ersStatus',
    'ersValue', 'ersBar', 'weatherType', 'weatherLabel',
    'broadcastWeather', 'broadcastGrip',
    'steeringWheel', 'fullscreenButton', 'fullscreenLabel', 'app',
    'temporaryUsername', 'roomCodeInput', 'createRoomButton', 'joinRoomButton',
    'leaveRoomButton', 'multiplayerStatus'
].map((id) => [id, document.getElementById(id)]));

let track;
let teams = [];
let selectedTeam;
let carImages = new Map();
let safetyCarImage;
const bestTimes = new Map();
let previousFrame = 0;
let countdownEndsAt = 0;
let lastEngineerUpdate = 0;
let lastStartLineX = 0;
let soundEnabled = true;
let soundContext;
let engineOscillator;
let engineFilter;
let engineGain;
let rivals = [];
let weekendMode = false;
let currentSession = 'qualifying';
let qualifiedBest = 0;
let lastStandingsUpdate = 0;
let reportedBurstTyres = new Set();
let multiplayerPeer = null;
let multiplayerConnection = null;
let multiplayerRoom = null;
let remotePlayer = null;
let multiplayerConnectTimeout = 0;
let multiplayerReconnectTimeout = 0;
let multiplayerClosing = false;

const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const REMOTE_PLAYER_STATUSES = new Set([
    'ready', 'countdown', 'racing', 'paused', 'finished', 'dnf', 'disqualified'
]);

function showOverlay(name) {
    for (const id of ['introOverlay', 'pauseOverlay', 'finishOverlay']) {
        ui[id].classList.toggle('hidden', id !== name);
    }
}

function reportLoadError(error) {
    console.error('Unable to prepare the racing session:', error);
    ui.loadingMessage.innerHTML = '<strong>THE CIRCUIT COULD NOT LOAD</strong><span>Serve this folder over HTTP and check the browser console.</span>';
    ui.loadingMessage.classList.remove('hidden');
}

async function loadJson(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) {
        throw new Error(`Could not load ${path} (${response.status}).`);
    }
    return response.json();
}

function loadImage(path) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Could not load image: ${path}`));
        image.src = path;
    });
}

function setMultiplayerStatus(message, isError = false) {
    ui.multiplayerStatus.textContent = message;
    ui.multiplayerStatus.classList.toggle('error', isError);
}

function updateMultiplayerControls() {
    const inRoom = Boolean(multiplayerRoom);
    ui.createRoomButton.disabled = inRoom;
    ui.joinRoomButton.disabled = inRoom;
    ui.temporaryUsername.disabled = inRoom;
    ui.roomCodeInput.readOnly = inRoom;
    ui.leaveRoomButton.classList.toggle('hidden', !inRoom);
    if (selectedTeam) {
        ui.startButton.disabled = inRoom && !multiplayerConnection?.open;
    }
    ui.startRaceButton.disabled = inRoom && !multiplayerConnection?.open;
}

function getTemporaryUsername() {
    const username = ui.temporaryUsername.value.trim().slice(0, 16);
    if (!username) {
        setMultiplayerStatus('Enter a temporary racer name first.', true);
        ui.temporaryUsername.focus();
        return null;
    }
    ui.temporaryUsername.value = username;
    return username;
}

function makeRoomCode() {
    const randomBytes = new Uint8Array(6);
    window.crypto.getRandomValues(randomBytes);
    return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

function waitForPeerOpen(peer) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const timeout = window.setTimeout(() => {
            if (settled) return;
            settled = true;
            const error = new Error('Timed out while connecting to the multiplayer service.');
            error.type = 'network';
            reject(error);
        }, 15000);
        peer.on('open', (id) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            resolve(id);
        });
        peer.on('error', (error) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timeout);
            reject(error);
        });
    });
}

function multiplayerErrorMessage(error) {
    const messages = {
        'unavailable-id': 'That room code is already in use. Create a new room.',
        'peer-unavailable': 'Room not found. Check the code and try again.',
        'network': 'Could not reach the multiplayer signaling service. Check your internet connection.',
        'server-error': 'The multiplayer signaling service is unavailable. Try again shortly.',
        'socket-error': 'Could not connect to the multiplayer signaling service.',
        'socket-closed': 'The multiplayer signaling connection closed. Try again.',
        'webrtc': 'Your network could not establish a direct player connection.',
        'browser-incompatible': 'This browser does not support multiplayer connections.'
    };
    return messages[error?.type] || error?.message || 'Could not connect to multiplayer.';
}

function updatePlayerProgress(now) {
    if (!['racing', 'paused'].includes(state.status)) return state.completedLaps;
    const lapElapsed = state.status === 'paused'
        ? state.lapElapsedAtPause
        : now - (state.lapStartedAt || state.raceStartedAt);
    return clamp(
        state.completedLaps + Math.min(0.99, lapElapsed / 16000) - state.penaltySeconds / 16,
        0,
        state.maxLaps
    );
}

function sendMultiplayerState() {
    if (!multiplayerConnection?.open || !multiplayerRoom || !selectedTeam) return;
    const now = performance.now();
    multiplayerConnection.send({
        type: 'state',
        username: multiplayerRoom.username,
        teamId: selectedTeam.id,
        x: renderer.worldWidth ? physics.x / renderer.worldWidth : 0,
        y: renderer.worldHeight ? physics.y / renderer.worldHeight : 0,
        angle: physics.angle,
        progress: updatePlayerProgress(now),
        bestLap: Number.isFinite(state.bestLap) ? state.bestLap : 0,
        status: state.status
    });
}

function rejectMultiplayerConnection(connection, message) {
    if (connection === multiplayerConnection) {
        multiplayerConnection = null;
        remotePlayer = null;
        updateMultiplayerControls();
    }
    connection.close();
    setMultiplayerStatus(message, true);
}

function receiveMultiplayerState(message, connection) {
    if (!message || typeof message !== 'object' || message.type !== 'state') return;
    if (
        typeof message.username !== 'string' ||
        typeof message.teamId !== 'string' ||
        !REMOTE_PLAYER_STATUSES.has(message.status) ||
        ![message.x, message.y, message.angle, message.progress, message.bestLap].every(Number.isFinite) ||
        message.x < 0 || message.x > 1 || message.y < 0 || message.y > 1 ||
        message.progress < 0 || message.progress > 1000 ||
        message.bestLap < 0 || message.bestLap > 86400000
    ) {
        rejectMultiplayerConnection(connection, 'Received an invalid player update. The connection was closed.');
        return;
    }
    const team = teams.find((candidate) => candidate.id === message.teamId);
    if (!team) {
        rejectMultiplayerConnection(connection, 'Your friend is using a different game version. Reload both games.');
        return;
    }
    remotePlayer = {
        username: message.username.trim().slice(0, 16) || 'RACER',
        team,
        state: {
            x: message.x,
            y: message.y,
            angle: message.angle,
            progress: message.progress,
            bestLap: message.bestLap,
            status: message.status
        }
    };
}

function attachMultiplayerConnection(connection) {
    if (multiplayerConnection && multiplayerConnection !== connection) {
        connection.close();
        return;
    }
    multiplayerConnection = connection;
    connection.on('open', () => {
        window.clearTimeout(multiplayerConnectTimeout);
        multiplayerConnectTimeout = 0;
        remotePlayer = { username: 'FRIEND', team: null, state: null };
        sendMultiplayerState();
        setMultiplayerStatus(`Connected to ${multiplayerRoom.code}. Choose the same race settings as your friend.`);
        updateMultiplayerControls();
    });
    connection.on('data', (message) => receiveMultiplayerState(message, connection));
    connection.on('close', () => {
        if (connection !== multiplayerConnection) return;
        multiplayerConnection = null;
        remotePlayer = null;
        updateMultiplayerControls();
        if (multiplayerRoom && !multiplayerClosing) {
            setMultiplayerStatus('Friend disconnected. Waiting for them to reconnect.');
            if (!multiplayerRoom.host) {
                window.clearTimeout(multiplayerReconnectTimeout);
                multiplayerReconnectTimeout = window.setTimeout(connectToHost, 2000);
            }
        }
    });
    connection.on('error', (error) => {
        if (error?.type === 'peer-unavailable' && multiplayerRoom && !multiplayerRoom.host) {
            multiplayerConnection = null;
            remotePlayer = null;
            updateMultiplayerControls();
            connection.close();
        }
        setMultiplayerStatus(multiplayerErrorMessage(error), true);
    });
}

function connectToHost() {
    if (!multiplayerRoom || multiplayerRoom.host || !multiplayerPeer || multiplayerClosing) return;
    const connection = multiplayerPeer.connect(`f1room${multiplayerRoom.code}`, { reliable: true });
    attachMultiplayerConnection(connection);
    window.clearTimeout(multiplayerConnectTimeout);
    multiplayerConnectTimeout = window.setTimeout(() => {
        if (connection.open || connection !== multiplayerConnection) return;
        connection.close();
        setMultiplayerStatus('Could not reach that room. Check the code and try joining again.', true);
    }, 15000);
}

async function createMultiplayerRoom() {
    const username = getTemporaryUsername();
    if (!username) return;
    if (!window.Peer) {
        setMultiplayerStatus('Multiplayer could not load. Refresh the page and check that the PeerJS CDN is reachable.', true);
        return;
    }
    ui.createRoomButton.disabled = true;
    ui.joinRoomButton.disabled = true;
    setMultiplayerStatus('Connecting to the room service…');
    let peer;
    try {
        for (let attempt = 0; attempt < 3; attempt += 1) {
            const code = makeRoomCode();
            peer = new window.Peer(`f1room${code}`);
            multiplayerPeer = peer;
            multiplayerClosing = false;
            try {
                await waitForPeerOpen(peer);
            } catch (error) {
                peer.destroy();
                multiplayerPeer = null;
                if (error.type === 'unavailable-id' && attempt < 2) continue;
                throw error;
            }
            multiplayerRoom = { code, username, host: true };
            ui.roomCodeInput.value = code;
            peer.on('connection', attachMultiplayerConnection);
            peer.on('error', (error) => setMultiplayerStatus(multiplayerErrorMessage(error), true));
            setMultiplayerStatus(`Room ${code} is ready. Share the code with your friend.`);
            updateMultiplayerControls();
            return;
        }
    } catch (error) {
        peer?.destroy();
        multiplayerPeer = null;
        setMultiplayerStatus(multiplayerErrorMessage(error), true);
    } finally {
        updateMultiplayerControls();
    }
}

async function joinMultiplayerRoom() {
    const username = getTemporaryUsername();
    if (!username) return;
    const code = ui.roomCodeInput.value.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(code)) {
        setMultiplayerStatus('Enter the six-character room code from your friend.', true);
        ui.roomCodeInput.focus();
        return;
    }
    if (!window.Peer) {
        setMultiplayerStatus('Multiplayer could not load. Refresh the page and check that the PeerJS CDN is reachable.', true);
        return;
    }
    ui.createRoomButton.disabled = true;
    ui.joinRoomButton.disabled = true;
    setMultiplayerStatus(`Looking for room ${code}…`);
    multiplayerClosing = false;
    try {
        const peer = new window.Peer();
        multiplayerPeer = peer;
        await waitForPeerOpen(peer);
        multiplayerRoom = { code, username, host: false };
        ui.roomCodeInput.value = code;
        peer.on('error', (error) => {
            if (error?.type === 'peer-unavailable' && multiplayerRoom && !multiplayerRoom.host) {
                multiplayerConnection?.close();
                multiplayerConnection = null;
                remotePlayer = null;
                updateMultiplayerControls();
            }
            setMultiplayerStatus(multiplayerErrorMessage(error), true);
        });
        updateMultiplayerControls();
        connectToHost();
    } catch (error) {
        multiplayerPeer?.destroy();
        multiplayerPeer = null;
        multiplayerRoom = null;
        setMultiplayerStatus(multiplayerErrorMessage(error), true);
    } finally {
        updateMultiplayerControls();
    }
}

function leaveMultiplayerRoom() {
    multiplayerClosing = true;
    window.clearTimeout(multiplayerConnectTimeout);
    window.clearTimeout(multiplayerReconnectTimeout);
    multiplayerConnection?.close();
    multiplayerPeer?.destroy();
    multiplayerConnection = null;
    multiplayerPeer = null;
    multiplayerRoom = null;
    remotePlayer = null;
    ui.roomCodeInput.value = '';
    setMultiplayerStatus('You left the room. You can create or join another one.');
    updateMultiplayerControls();
}

function getRemoteRival() {
    if (!remotePlayer?.state || !remotePlayer.team) return null;
    const playerState = remotePlayer.state;
    return {
        name: remotePlayer.username,
        team: remotePlayer.team,
        x: playerState.x,
        y: playerState.y,
        angle: playerState.angle,
        progress: playerState.progress,
        bestLap: playerState.bestLap,
        dnf: playerState.status === 'dnf' || playerState.status === 'disqualified',
        finished: playerState.status === 'finished',
        remotePlayer: true
    };
}

function setEngineerMessage(status, message) {
    ui.engineerStatus.textContent = status;
    ui.engineerMessage.textContent = message;
}

function addTeamCards() {
    ui.teamList.replaceChildren();
    ui.teamCount.textContent = `${String(teams.length).padStart(2, '0')} TEAMS`;
    renderTeamComparison();
    for (const team of teams) {
        const button = document.createElement('button');
        button.className = 'team-choice';
        button.type = 'button';
        button.style.setProperty('--team-color', team.color);
        button.setAttribute('aria-label', `Choose ${team.name}`);
        button.setAttribute('aria-pressed', 'false');

        const image = document.createElement('img');
        image.src = team.car;
        image.alt = '';
        const name = document.createElement('span');
        name.textContent = team.shortName;
        button.append(image, name);

        button.addEventListener('click', () => selectTeam(team, button));
        ui.teamList.append(button);
    }
}

function renderTeamComparison() {
    const statLabels = ['topSpeed', 'acceleration', 'handling', 'braking', 'durability'];
    ui.teamComparison.replaceChildren();
    for (const team of teams) {
        const row = document.createElement('div');
        row.className = 'comparison-row';
        row.setAttribute('role', 'row');
        row.dataset.teamId = team.id;
        row.style.setProperty('--team-color', team.color);

        const name = document.createElement('span');
        name.className = 'comparison-car';
        name.setAttribute('role', 'cell');
        name.textContent = team.shortName;
        row.append(name);

        for (const stat of statLabels) {
            const score = team.specs[stat];
            const cell = document.createElement('span');
            cell.className = 'comparison-stat';
            cell.setAttribute('role', 'cell');
            cell.setAttribute('aria-label', `${stat}: ${score} out of 100`);
            cell.title = `${stat}: ${score}/100`;
            const value = document.createElement('b');
            value.textContent = String(score);
            const meter = document.createElement('i');
            meter.style.width = `${score}%`;
            cell.append(value, meter);
            row.append(cell);
        }
        ui.teamComparison.append(row);
    }
}

function applyCarSetup() {
    if (!selectedTeam) return;
    ui.powerTuneValue.value = `${ui.powerTune.value}%`;
    ui.powerTuneValue.textContent = `${ui.powerTune.value}%`;
    ui.aeroTuneValue.value = `${ui.aeroTune.value}%`;
    ui.aeroTuneValue.textContent = `${ui.aeroTune.value}%`;
    physics.setCarSetup(selectedTeam.specs, {
        power: Number(ui.powerTune.value),
        downforce: Number(ui.aeroTune.value)
    });
}

function selectTeam(team, button) {
    selectedTeam = team;
    state.bestLap = bestTimes.get(team.id) || 0;
    for (const card of ui.teamList.children) {
        card.setAttribute('aria-pressed', String(card === button));
    }
    ui.startButton.disabled = Boolean(multiplayerRoom && !multiplayerConnection?.open);
    ui.selectedTeamName.textContent = team.name.toUpperCase();
    ui.teamSwatch.style.backgroundColor = team.color;
    for (const row of ui.teamComparison.children) {
        row.classList.toggle('selected', row.dataset.teamId === team.id);
    }
    applyCarSetup();
    setEngineerMessage('ON THE RADIO', `${team.driver} is strapped in. Ready when you are.`);
}

function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    renderer.resize(bounds.width, bounds.height, pixelRatio);
    camera.setViewport(bounds.width, bounds.height);
}

function initializeSound() {
    if (!window.AudioContext) {
        ui.soundButton.hidden = true;
        return;
    }
    soundContext = new AudioContext();
    engineOscillator = soundContext.createOscillator();
    engineFilter = soundContext.createBiquadFilter();
    engineGain = soundContext.createGain();
    engineOscillator.type = 'sawtooth';
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 230;
    engineGain.gain.value = 0;
    engineOscillator.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(soundContext.destination);
    engineOscillator.start();
}

function updateSound() {
    if (!soundContext) return;
    const now = soundContext.currentTime;
    const racing = state.status === 'racing' || state.status === 'countdown';
    const frequency = 46 + physics.speed * 13 + (input.isDown('ArrowUp') || input.isDown('KeyW') ? 14 : 0);
    engineOscillator.frequency.setTargetAtTime(frequency, now, 0.06);
    engineFilter.frequency.setTargetAtTime(175 + physics.speed * 28, now, 0.08);
    engineGain.gain.setTargetAtTime(soundEnabled && racing ? 0.018 : 0, now, 0.12);
}

function updateHud(now) {
    const timerHasNotStarted = state.status === 'ready' ||
        state.status === 'countdown' ||
        (state.status === 'paused' && state.statusBeforePause === 'countdown');
    const timerStopped = state.status === 'paused' || state.flag === 'red' ||
        ['finished', 'disqualified', 'dnf'].includes(state.status);
    const elapsed = timerHasNotStarted
        ? 0
        : timerStopped
            ? state.elapsedAtPause
            : now - state.raceStartedAt;
    const lapElapsed = timerHasNotStarted
        ? 0
        : timerStopped
            ? state.lapElapsedAtPause
            : now - (state.lapStartedAt || state.raceStartedAt);
    ui.sessionTime.textContent = formatLapTime(Math.max(0, elapsed));
    ui.currentTime.textContent = formatLapTime(Math.max(0, lapElapsed));
    ui.bestTime.textContent = state.bestLap ? formatLapTime(state.bestLap) : '--:--.---';
    ui.speedValue.textContent = String(Math.round(physics.speed * 25)).padStart(3, '0');
    ui.gearValue.textContent = physics.gear ? String(physics.gear) : 'N';
    ui.dashSpeed.textContent = String(Math.round(physics.speed * 25)).padStart(3, '0');
    ui.dashGear.textContent = physics.gear ? String(physics.gear) : 'N';
    const damagePercent = Math.round(physics.damage * 100);
    ui.dashDamage.textContent = `${damagePercent}%`;
    ui.damageBar.style.width = `${damagePercent}%`;
    ui.damageBar.style.backgroundColor = damagePercent > 60 ? '#ff5265' : damagePercent > 30 ? '#ffd447' : '#65cf8d';
    ui.dashDamage.style.color = damagePercent > 60 ? '#ff6978' : damagePercent > 30 ? '#ffd447' : '#74d69a';
    const healthPercent = 100 - damagePercent;
    const healthColor = healthPercent <= 30 ? '#ff5265' : healthPercent <= 60 ? '#ffd447' : '#65cf8d';
    ui.vehicleHealth.textContent = `${healthPercent}%`;
    ui.vehicleHealth.style.color = healthColor;
    ui.vehicleHealthBar.style.width = `${healthPercent}%`;
    ui.vehicleHealthBar.style.backgroundColor = healthColor;
    updateComponentIndicators();
    const energyPercent = Math.round(physics.energy);
    ui.ersValue.textContent = `${energyPercent}%`;
    ui.ersBar.style.width = `${energyPercent}%`;
    ui.ersStatus.textContent = physics.boostActive
        ? 'DEPLOY'
        : energyPercent < 1 ? 'EMPTY' : energyPercent < 25 ? 'CHARGING' : 'READY';
    ui.ersStatus.style.color = physics.boostActive
        ? '#ffd447'
        : energyPercent < 1 ? '#ff6978' : '#67d694';
    const steerLeft = input.isDown('ArrowLeft') || input.isDown('KeyA');
    const steerRight = input.isDown('ArrowRight') || input.isDown('KeyD');
    ui.steeringWheel.style.transform = `rotate(${Math.round(physics.steeringAngle * 68)}deg)`;
    const shiftLightCount = physics.gear === 0
        ? 0
        : Math.min(8, Math.floor(physics.rpm * 8.5));
    for (const [index, light] of Array.from(ui.shiftLights.children).entries()) {
        light.classList.toggle('active', index < shiftLightCount);
    }
    ui.lapNumber.textContent = String(Math.min(state.lap, state.maxLaps)).padStart(2, '0');
    ui.lapTotal.textContent = String(state.maxLaps).padStart(2, '0');
    const progress = ['finished', 'disqualified'].includes(state.status)
        ? 100
        : clamp(((state.completedLaps + Math.min(lapElapsed / 16000, 0.99)) / state.maxLaps) * 100, 0, 100);
    ui.lapProgressBar.style.width = `${progress}%`;
    ui.progressLabel.textContent = state.status === 'ready'
        ? 'READY'
        : state.status === 'dnf'
            ? 'DNF'
            : ['finished', 'disqualified'].includes(state.status)
                ? 'FINISHED'
                : `LAP ${Math.min(state.lap, state.maxLaps)} OF ${state.maxLaps}`;
    ui.trackStatus.textContent = state.flag === 'red'
        ? 'RED FLAG'
        : state.flag === 'black' && state.status === 'dnf'
            ? 'RETIRED · DNF'
            : state.flag === 'yellow'
                ? 'SAFETY CAR'
                : physics.onTrack ? 'TRACK CLEAR' : 'OFF TRACK';
    ui.trackStatus.style.color = state.flag === 'red' || state.status === 'dnf'
        ? '#ff5265'
        : state.flag === 'yellow'
            ? '#ffd229'
            : physics.onTrack ? '' : '#ff5265';
    ui.tyreStatus.textContent = `${Math.ceil(state.tyreWear)}%`;
    ui.tyreStatus.style.color = state.tyreWear < 25 ? '#ff5265' : '';
    ui.broadcastWeather.textContent = ui.weatherType.value === 'wet' ? 'WET' : 'DRY';
    const tyre = TYRE_COMPOUNDS[physics.tyreCompound];
    const grip = (physics.wetness ? tyre.wetGrip : tyre.dryGrip) *
        (1 - physics.tyreWear * 0.0012) * (1 - physics.wetness * 0.38);
    ui.broadcastGrip.textContent = !physics.onTrack || grip < 0.72 ? 'LOW' : grip < 0.94 ? 'MED' : 'HIGH';
    ui.pauseButton.disabled = !['racing', 'countdown', 'paused'].includes(state.status);
    const inPitBox = renderer.isPitBox(physics.x, physics.y);
    ui.pitButton.disabled = state.status !== 'racing' || physics.speed > 0.08 ||
        state.pitStops > 0 || !inPitBox;
    ui.pitMessage.textContent = state.pitEndsAt > now
        ? `Crew at work — ${((state.pitEndsAt - now) / 1000).toFixed(1)} seconds`
        : state.pitStops
            ? 'Stop complete. Fresh tyres fitted and damage repaired.'
            : !physics.inPitLane
                ? 'Enter the garage-side pit lane. 80 km/h speed limit.'
                : !inPitBox
                    ? 'Follow the pit lane to your marked garage box.'
                    : physics.speed > 0.08
                        ? 'Stop in your box to call the pit crew.'
                        : `Press P for fresh tyres and repairs; service takes ${(
                            (state.pitServiceDuration || getPitServiceDuration()) / 1000
                        ).toFixed(1)} seconds.`;
    ui.pitButton.querySelector('span').textContent =
        `${((state.pitServiceDuration || getPitServiceDuration()) / 1000).toFixed(1)}s`;
    ui.raceLapLabel.textContent = `${Math.min(state.lap, state.maxLaps)}/${state.maxLaps}`;
    updateStandings(now);
}

function updateComponentIndicators() {
    for (const tyre of physics.tyres) {
        const indicator = ui.componentIndicators.querySelector(`[data-component="tyre-${tyre.id}"]`);
        const wear = Math.round(tyre.wear);
        const remaining = Math.max(0, 100 - wear);
        const color = tyre.burst || remaining <= 30
            ? '#ff5265'
            : remaining <= 60 ? '#ffd447' : '#65cf8d';
        const value = indicator.querySelector('[data-value]');
        const ring = indicator.querySelector('.damage-callout-ring');
        value.textContent = tyre.burst ? 'FLAT' : `${remaining}%`;
        indicator.style.setProperty('--condition-color', color);
        ring.style.strokeDashoffset = String(119.4 * (1 - remaining / 100));
        indicator.classList.toggle('critical', tyre.burst || remaining <= 30);
        indicator.setAttribute(
            'aria-label',
            `${tyre.label} tyre ${tyre.burst ? 'burst' : `${remaining}% condition`}`
        );
        indicator.setAttribute('title',
            tyre.burst ? `${tyre.label} tyre punctured` : `${tyre.label} tyre condition: ${remaining}%`);
    }
    for (const [part, damage] of Object.entries(physics.bodyParts)) {
        const damagePercent = Math.round(damage * 100);
        const color = damagePercent >= 75
            ? '#ff5265'
            : damagePercent >= 35 ? '#ffd447' : '#65cf8d';
        for (const indicator of ui.componentIndicators.querySelectorAll(
            `[data-component="body-${part}"]`
        )) {
            indicator.style.setProperty('--condition-color', color);
            indicator.classList.toggle('critical', damagePercent >= 75);
            const value = indicator.querySelector('[data-value]');
            if (value) value.textContent = `${damagePercent}%`;
            if (indicator.matches('path')) continue;
            indicator.setAttribute('aria-label', `${part} body damage: ${damagePercent}%`);
            indicator.setAttribute('title', `${part} body damage: ${damagePercent}%`);
        }
    }
}

function getPitServiceDuration() {
    const burstTyres = physics.tyres.filter((tyre) => tyre.burst).length;
    return 4000 + Math.ceil(physics.damage * 8000) + burstTyres * 1000;
}

function setRaceFlag(flag, message) {
    state.flag = flag;
    ui.raceControlBanner.textContent = message;
    ui.raceControlBanner.className = `race-control-banner ${flag}`;
    ui.raceControlBanner.classList.remove('hidden');
}

function getClassification(now) {
    const frozenProgress = ['paused', 'finished', 'disqualified', 'dnf'].includes(state.status);
    const lapElapsed = frozenProgress
        ? state.lapElapsedAtPause
        : now - (state.lapStartedAt || state.raceStartedAt);
    const playerProgress = Math.min(
        state.maxLaps,
        state.completedLaps + Math.min(0.99, lapElapsed / 16000) - state.penaltySeconds / 16
    );
    const entries = [
        {
            name: multiplayerRoom?.username || selectedTeam.driver,
            team: selectedTeam,
            progress: Math.max(0, playerProgress),
            player: true,
            dnf: state.status === 'dnf',
            finished: state.status === 'finished',
            time: state.bestLap || Number.POSITIVE_INFINITY
        },
        ...rivals.map((rival) => ({
            name: rival.name,
            team: rival.team,
            progress: rival.progress,
            dnf: rival.dnf,
            finished: rival.finished,
            player: false,
            time: rival.bestLap || (10000 / rival.pace)
        }))
    ];
    const remoteRival = getRemoteRival();
    if (remoteRival) {
        entries.push({
            name: remoteRival.name,
            team: remoteRival.team,
            progress: remoteRival.progress,
            dnf: remoteRival.dnf,
            finished: remoteRival.finished,
            player: false,
            remotePlayer: true,
            time: remoteRival.bestLap || Number.POSITIVE_INFINITY
        });
    }
    if (currentSession === 'qualifying') {
        entries.sort((a, b) => a.time - b.time);
    } else {
        entries.sort((a, b) => {
            if (Boolean(a.dnf) !== Boolean(b.dnf)) return a.dnf ? 1 : -1;
            return b.progress - a.progress || Number(b.finished) - Number(a.finished);
        });
    }
    return entries;
}

function updateStandings(now) {
    if (!selectedTeam) return;
    if (now - lastStandingsUpdate < 400) return;
    lastStandingsUpdate = now;
    const entries = getClassification(now);
    const leaderProgress = entries[0]?.progress || 0;
    ui.standingsList.replaceChildren();
    for (const [index, entry] of entries.slice(0, 10).entries()) {
        const row = document.createElement('li');
        row.className = entry.player ? 'player' : '';
        row.style.setProperty('--team-color', entry.team.color);
        const position = document.createElement('span');
        position.className = 'standing-position';
        position.textContent = String(index + 1).padStart(2, '0');
        const name = document.createElement('span');
        name.className = 'standing-team';
        name.textContent = entry.player
            ? `YOU · ${entry.team.shortName}`
            : `${entry.name}${entry.remotePlayer ? ' · FRIEND' : ''} · ${entry.team.shortName}`;
        const gap = document.createElement('span');
        gap.className = 'standing-gap';
        gap.textContent = entry.dnf
            ? 'DNF'
            : currentSession === 'qualifying'
                ? (Number.isFinite(entry.time) ? formatLapTime(entry.time) : '--:--.---')
                : index === 0 ? 'LEADER' : `+${((leaderProgress - entry.progress) * 16).toFixed(1)}s`;
        row.append(position, name, gap);
        ui.standingsList.append(row);
    }
}

function addSvgElement(parent, name, attributes) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [attribute, value] of Object.entries(attributes)) {
        element.setAttribute(attribute, value);
    }
    parent.append(element);
    return element;
}

function createPodiumDriver(index, teamColor, driverName) {
    const figure = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    figure.setAttribute('class', 'podium-figure');
    figure.setAttribute('viewBox', '0 -28 120 228');
    figure.setAttribute('role', 'img');
    figure.setAttribute('aria-label', `${driverName} celebrating on the podium`);

    const definitions = addSvgElement(figure, 'defs', {});
    const gradient = addSvgElement(definitions, 'linearGradient', {
        id: `suit-shading-${index}`,
        x1: '0',
        x2: '1',
        y1: '0',
        y2: '0'
    });
    addSvgElement(gradient, 'stop', { offset: '0', 'stop-color': '#080d13', 'stop-opacity': '.62' });
    addSvgElement(gradient, 'stop', { offset: '.18', 'stop-color': teamColor, 'stop-opacity': '.78' });
    addSvgElement(gradient, 'stop', { offset: '.48', 'stop-color': teamColor });
    addSvgElement(gradient, 'stop', { offset: '.78', 'stop-color': teamColor, 'stop-opacity': '.72' });
    addSvgElement(gradient, 'stop', { offset: '1', 'stop-color': '#080d13', 'stop-opacity': '.75' });

    const faceGradient = addSvgElement(definitions, 'linearGradient', {
        id: `face-shading-${index}`,
        x1: '0',
        x2: '1',
        y1: '0',
        y2: '1'
    });
    const skin = ['#d59b72', '#efc39e', '#9c6245'][index];
    addSvgElement(faceGradient, 'stop', { offset: '0', 'stop-color': '#563a2d' });
    addSvgElement(faceGradient, 'stop', { offset: '.43', 'stop-color': skin });
    addSvgElement(faceGradient, 'stop', { offset: '1', 'stop-color': '#f3d4b8', 'stop-opacity': '.9' });
    addSvgElement(figure, 'ellipse', { cx: '60', cy: '188', rx: '27', ry: '6', fill: '#020509', opacity: '.55' });

    const poses = [
        [
            'M42 78 L27 61 L23 35 L31 33 L40 54 L51 67',
            'M76 78 L91 58 L91 37 L99 35 L103 62 L87 83'
        ],
        [
            'M42 78 L31 84 L27 103 L35 106 L43 91 L53 83',
            'M76 78 L88 66 L94 49 L87 43 L80 57 L68 73'
        ],
        [
            'M42 78 L28 66 L21 48 L28 43 L39 58 L53 70',
            'M76 78 L90 70 L101 67 L105 73 L94 81 L86 84'
        ]
    ];
    const pose = poses[index] || poses[0];
    addSvgElement(figure, 'path', {
        d: 'M49 117 L45 166 L42 184 L55 184 L62 143 L67 184 L81 184 L77 163 L74 117 Z',
        fill: 'url(#suit-shading-' + index + ')',
        stroke: '#111820',
        'stroke-width': '2',
        'stroke-linejoin': 'round'
    });
    addSvgElement(figure, 'path', { d: 'M42 180 L57 180 L57 189 L38 189 Q35 186 42 180 M68 180 L82 180 Q89 184 86 189 L66 189 Z', fill: '#171c23', stroke: '#66717d', 'stroke-width': '1.4' });
    addSvgElement(figure, 'path', {
        d: 'M42 77 Q60 66 78 77 L83 119 Q61 130 39 119 Z',
        fill: `url(#suit-shading-${index})`,
        stroke: '#111820',
        'stroke-width': '2'
    });
    addSvgElement(figure, 'path', { d: 'M55 75 L60 81 L65 75 L69 120 L60 127 L51 120 Z', fill: '#e7e9e9', opacity: '.92' });
    addSvgElement(figure, 'path', { d: 'M60 83 L60 119', fill: 'none', stroke: '#aeb7bd', 'stroke-width': '1.5' });
    addSvgElement(figure, 'path', { d: 'M45 95 L51 99 M75 95 L69 99 M47 119 L45 159 M73 119 L77 159', fill: 'none', stroke: '#ffffff', 'stroke-opacity': '.24', 'stroke-width': '2' });
    addSvgElement(figure, 'path', { d: pose[0], fill: 'none', stroke: teamColor, 'stroke-width': '13', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    addSvgElement(figure, 'path', { d: pose[0], fill: 'none', stroke: '#ffffff', 'stroke-opacity': '.2', 'stroke-width': '3', 'stroke-linecap': 'round' });
    addSvgElement(figure, 'path', { d: 'M26 42 L29 58 M96 45 L96 57', fill: 'none', stroke: '#10151b', 'stroke-opacity': '.42', 'stroke-width': '1.6', 'stroke-linecap': 'round' });
    addSvgElement(figure, 'path', { d: pose[1], fill: 'none', stroke: teamColor, 'stroke-width': '13', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    addSvgElement(figure, 'path', { d: pose[1], fill: 'none', stroke: '#ffffff', 'stroke-opacity': '.2', 'stroke-width': '3', 'stroke-linecap': 'round' });

    const handPositions = [
        'M20 39 Q18 31 23 28 Q27 25 31 30 L33 36 Q31 43 26 45 Q22 44 20 39 M94 40 Q92 32 97 29 Q102 27 105 33 L106 39 Q104 45 99 46 Q95 45 94 40',
        'M30 50 Q27 44 31 41 Q35 39 38 44 L39 49 Q37 55 33 55 Q30 54 30 50 M83 46 Q81 41 85 39 Q89 38 92 42 L93 47 Q91 52 87 52 Q84 51 83 46',
        'M20 51 Q18 45 22 42 Q26 40 29 45 L31 50 Q29 56 25 56 Q21 55 20 51 M98 70 Q97 65 101 63 Q105 62 108 66 L109 71 Q107 76 103 76 Q99 75 98 70'
    ];
    addSvgElement(figure, 'path', { d: handPositions[index] || handPositions[0], fill: skin, stroke: '#634537', 'stroke-width': '1.3' });

    const bottle = addSvgElement(figure, 'g', {
        class: 'podium-bottle',
        transform: index === 1 ? 'translate(-11 9) rotate(-24 100 40)' : index === 2 ? 'translate(0 28)' : ''
    });
    addSvgElement(bottle, 'path', { d: 'M91 41 L94 28 L97 24 L97 19 L99 16 L102 18 L102 24 L101 28 L104 40 Z', fill: '#124c3a', stroke: '#092d23', 'stroke-width': '1.7', 'stroke-linejoin': 'round' });
    addSvgElement(bottle, 'path', { d: 'M97 19 L97 15 L102 16 L102 20 Z M96 24 L99 27 L99 38', fill: 'none', stroke: '#dfc46d', 'stroke-width': '2.1', 'stroke-linejoin': 'round' });
    addSvgElement(bottle, 'path', { d: 'M94 30 L102 32 L100 36 L93 34 Z', fill: '#dfc46d', stroke: '#74612e', 'stroke-width': '.8' });
    addSvgElement(bottle, 'path', { d: 'M100 15 Q91 10 82 -8 M100 15 Q108 10 116 -12 M99 15 Q97 8 99 -21 M98 16 Q89 18 72 3 M101 16 Q109 19 119 6 M99 15 Q96 8 84 1 M101 16 Q107 12 108 -2', class: 'podium-spray', fill: 'none', stroke: '#f4e7a5', 'stroke-width': '2', 'stroke-linecap': 'round', opacity: '.92' });
    addSvgElement(bottle, 'path', { d: 'M100 15 Q92 10 82 -8 M100 15 Q109 10 116 -12 M98 16 Q89 18 72 3 M101 16 Q109 19 119 6', fill: 'none', stroke: '#fff9d7', 'stroke-width': '.7', 'stroke-linecap': 'round', opacity: '.8' });
    for (const [x, y, radius] of [[82, -8, 2.4], [116, -12, 1.8], [99, -21, 2], [72, 3, 1.7], [119, 6, 1.5], [108, -2, 1.3], [88, -15, 1.2], [91, -3, 1.5], [112, -17, 1.3], [76, -5, 1.2], [108, 5, 1.4], [95, -13, 1], [121, -2, 1.1]]) {
        addSvgElement(bottle, 'circle', {
            cx: String(x),
            cy: String(y),
            r: String(radius),
            class: 'podium-spray-drop',
            fill: '#fff3ba',
            opacity: '.95'
        });
    }

    addSvgElement(figure, 'path', { d: 'M51 47 Q50 39 54 34 Q61 27 69 34 Q73 40 70 49 L66 57 L55 55 Z', fill: `url(#face-shading-${index})`, stroke: '#704a38', 'stroke-width': '1.5' });
    addSvgElement(figure, 'path', { d: 'M51 42 Q49 30 60 27 Q71 27 73 38 L69 35 Q62 39 53 36 Z', fill: teamColor, stroke: '#201b18', 'stroke-width': '1.2' });
    addSvgElement(figure, 'path', { d: 'M52 37 Q61 33 71 37 M52 40 Q60 37 69 40 M58 29 L62 28 L62 32 L58 33 Z', fill: 'none', stroke: '#ffffff', 'stroke-opacity': '.68', 'stroke-width': '1.2' });
    addSvgElement(figure, 'path', { d: 'M51 39 Q61 36 73 39 L72 42 Q62 39 52 43 Z', fill: '#111820', stroke: '#d8dfe3', 'stroke-width': '.8' });
    addSvgElement(figure, 'path', { d: 'M53 43 L57 43 M65 42 L69 42 M54 41 L57 41 M65 40 L68 40 M60 43 L58 48 L61 49 M58 52 Q62 55 66 51', fill: 'none', stroke: '#603e31', 'stroke-width': '1.2', 'stroke-linecap': 'round' });
    addSvgElement(figure, 'path', { d: 'M55 52 Q61 57 67 52', fill: 'none', stroke: '#fff0de', 'stroke-width': '1.6', 'stroke-linecap': 'round' });
    addSvgElement(figure, 'path', { d: 'M50 54 L59 59 L69 53 L73 68 L61 76 L47 67 Z', fill: '#e7e9e9', stroke: '#828b91', 'stroke-width': '1.1' });
    addSvgElement(figure, 'path', { d: 'M54 91 L66 91 L68 100 L53 100 Z', fill: '#12171d', opacity: '.85' });
    addSvgElement(figure, 'path', { d: 'M51 106 L57 106 L57 112 L51 112 Z M64 106 L70 106 L70 112 L64 112 Z', fill: '#f5f3e9', opacity: '.9' });
    addSvgElement(figure, 'path', { d: 'M47 132 L56 132 M66 132 L76 132 M44 155 L53 155 M68 155 L78 155', fill: 'none', stroke: '#dce1e4', 'stroke-opacity': '.5', 'stroke-width': '1.2' });
    addSvgElement(figure, 'path', { d: 'M45 186 L54 186 M70 186 L81 186', fill: 'none', stroke: '#c9aa63', 'stroke-width': '1.5' });
    addSvgElement(figure, 'path', { d: 'M53 84 L57 88 L60 84 L63 88 L67 84 M49 118 L56 121 L60 119 L64 121 L72 118 M50 140 L57 143 M63 143 L73 140', fill: 'none', stroke: '#ffffff', 'stroke-opacity': '.45', 'stroke-width': '1.1', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    addSvgElement(figure, 'path', { d: 'M55 60 L60 65 L66 60', fill: 'none', stroke: '#8e969c', 'stroke-width': '1.2' });

    return figure;
}

function updatePodium(now) {
    ui.podiumPlaces.replaceChildren();
    ui.racePodium.classList.toggle('hidden', currentSession !== 'race');
    if (currentSession !== 'race') return;

    const ordinals = ['1ST', '2ND', '3RD'];
    const podiumFinishers = getClassification(now).filter((entry) => !entry.dnf).slice(0, 3);
    for (const [index, entry] of podiumFinishers.entries()) {
        const place = document.createElement('article');
        place.className = `podium-place podium-place-${index + 1}`;
        place.style.setProperty('--team-color', entry.team.color);

        const rank = document.createElement('span');
        rank.className = 'podium-rank';
        rank.textContent = ordinals[index];
        const driverName = entry.player ? 'YOU' : entry.name.toUpperCase();
        const person = createPodiumDriver(index, entry.team.color, driverName);
        const driver = document.createElement('strong');
        driver.className = 'podium-driver';
        driver.textContent = driverName;
        const team = document.createElement('span');
        team.className = 'podium-team';
        team.textContent = entry.team.shortName;
        const status = document.createElement('span');
        status.className = 'podium-status';
        status.textContent = entry.dnf ? 'DNF' : entry.finished ? 'FINISHED' : 'CLASSIFIED';
        place.append(rank, person, driver, team, status);
        ui.podiumPlaces.append(place);
    }
}

function restartRace(session = currentSession) {
    const startX = track.start.x * renderer.worldWidth;
    const startY = track.start.y * renderer.worldHeight;
    const heading = track.start.heading || 0;
    physics.reset(startX, startY, heading);
    applyCarSetup();
    const isWet = ui.weatherType.value === 'wet';
    physics.wetness = isWet ? 1 : 0;
    physics.tyreCompound = ui.startingTyre.value;
    ui.tyreCompound.textContent = TYRE_COMPOUNDS[physics.tyreCompound].label;
    renderer.setWeather(isWet ? 'wet' : 'dry');
    ui.weatherLabel.textContent = isWet ? 'WET · RAIN' : 'DRY';
    ui.trackFrame.classList.add('race-active');
    physics.tyreWear = 0;
    reportedBurstTyres = new Set();
    physics.caution = false;
    camera.snapTo(startX, startY);
    state.reset();
    currentSession = session;
    state.sessionType = session;
    state.maxLaps = session === 'qualifying' ? 2 : Number(ui.raceDistance.value);
    state.bestLap = session === 'race' ? 0 : (bestTimes.get(selectedTeam.id) || 0);
    if (session === 'qualifying') state.bestLap = 0;
    state.tyreWear = 100;
    rivals = createRivals(teams, selectedTeam)
        .filter((rival) => rival.team.id !== remotePlayer?.team?.id);
    if (session === 'race') {
        const grid = [
            { player: true, time: qualifiedBest || 10000 / 0.94 },
            ...rivals.map((rival) => ({ rival, time: 10000 / rival.pace }))
        ].sort((a, b) => a.time - b.time);
        const playerGridPosition = grid.findIndex((entry) => entry.player);
        grid.forEach((entry, index) => {
            if (entry.rival) entry.rival.progress = (playerGridPosition - index) * 0.006;
        });
    } else {
        qualifiedBest = 0;
    }
    ui.raceControlBanner.classList.add('hidden');
    ui.racePodium.classList.add('hidden');
    ui.podiumPlaces.replaceChildren();
    state.status = 'countdown';
    state.hasStartedLap = false;
    countdownEndsAt = performance.now() + 4000;
    lastStartLineX = startX;
    lastEngineerUpdate = 0;
    ui.countdownOverlay.textContent = '5';
    ui.countdownOverlay.classList.remove('hidden', 'go');
    ui.startRaceButton.classList.add('hidden');
    ui.againButton.classList.remove('hidden');
    showOverlay(null);
    if (soundContext?.state === 'suspended') soundContext.resume();
    setEngineerMessage(
        session === 'qualifying' ? 'QUALIFYING' : 'FORMATION LAP',
        session === 'qualifying' ? 'Two laps to set your best time and claim pole.' : 'Lights are coming on. Get ready to launch.'
    );
}

function completeLap(now) {
    const lapTime = now - state.lapStartedAt;
    state.completedLaps += 1;
    if (state.lapInvalid) {
        setEngineerMessage('LAP TIME DELETED', 'Track limits invalidated that lap. Keep it within the white lines.');
    } else if (!state.bestLap || lapTime < state.bestLap) {
        state.bestLap = lapTime;
        bestTimes.set(selectedTeam.id, lapTime);
        setEngineerMessage('NEW PERSONAL BEST', `That is your quickest lap: ${formatLapTime(lapTime)}.`);
    } else {
        setEngineerMessage('LAP COMPLETE', `Lap ${state.completedLaps} in ${formatLapTime(lapTime)}. Keep pushing.`);
    }

    if (state.completedLaps >= state.maxLaps) {
        state.status = 'finished';
        state.elapsedAtPause = now - state.raceStartedAt;
        state.lapElapsedAtPause = lapTime;
        ui.finishMetricLabel.textContent = currentSession === 'race' ? 'RACE TIME' : 'BEST LAP';
        ui.finishBestTime.textContent = currentSession === 'race'
            ? formatLapTime(state.elapsedAtPause + state.penaltySeconds * 1000)
            : state.bestLap ? formatLapTime(state.bestLap) : 'NO VALID LAP';
        ui.finishPenaltyRow.classList.toggle(
            'hidden',
            state.penaltySeconds === 0 && state.trackLimitWarnings === 0
        );
        ui.finishPenalty.textContent = state.penaltySeconds
            ? `+${state.penaltySeconds}s · ${state.trackLimitWarnings} warnings`
            : `${state.trackLimitWarnings} warning${state.trackLimitWarnings === 1 ? '' : 's'}`;
        ui.finishEyebrow.textContent = currentSession === 'qualifying' ? 'QUALIFYING COMPLETE' : 'CHEQUERED FLAG';
        ui.finishTitle.innerHTML = currentSession === 'qualifying' ? 'GRID<br><em>LOCKED IN.</em>' : 'RACE<br><em>COMPLETE.</em>';
        updatePodium(now);
        if (currentSession === 'qualifying' && weekendMode) {
            qualifiedBest = state.bestLap;
            ui.startRaceButton.classList.remove('hidden');
            ui.againButton.querySelector('span').textContent = 'BACK TO GARAGE';
        } else {
            ui.startRaceButton.classList.add('hidden');
            ui.againButton.querySelector('span').textContent = currentSession === 'qualifying' ? 'BACK TO GARAGE' : 'RACE AGAIN';
        }
        state.lapInvalid = false;
        showOverlay('finishOverlay');
        setEngineerMessage(
            currentSession === 'qualifying' ? 'QUALIFYING COMPLETE' : 'CHEQUERED FLAG',
            currentSession === 'qualifying' ? 'Your grid is set. Ready to start the Grand Prix?' : 'That is the race. Your result is on the board.'
        );
        return;
    }
    state.lapInvalid = false;
    state.lap = state.completedLaps + 1;
    state.lapStartedAt = now;
}

function retirePlayer(now) {
    if (state.status !== 'racing') return;
    state.status = 'dnf';
    state.elapsedAtPause = now - state.raceStartedAt;
    state.lapElapsedAtPause = now - (state.lapStartedAt || state.raceStartedAt);
    physics.speed = 0;
    setRaceFlag('black', 'CAR RETIRED · DNF');
    ui.finishEyebrow.textContent = 'CAR RETIRED · DNF';
    ui.finishTitle.innerHTML = 'RACE<br><em>RETIRED.</em>';
    ui.finishMetricLabel.textContent = 'STATUS';
    ui.finishBestTime.textContent = '100% DAMAGE';
    ui.finishPenaltyRow.classList.add('hidden');
    ui.startRaceButton.classList.add('hidden');
    ui.againButton.querySelector('span').textContent = 'RACE AGAIN';
    updatePodium(now);
    lastStandingsUpdate = 0;
    updateStandings(now);
    showOverlay('finishOverlay');
    setEngineerMessage('CAR RETIRED', 'The car reached 100% damage. Your race is over.');
}

function disqualify() {
    state.status = 'disqualified';
    state.elapsedAtPause = performance.now() - state.raceStartedAt;
    state.lapElapsedAtPause = performance.now() - state.lapStartedAt;
    setRaceFlag('black', 'BLACK FLAG · DISQUALIFIED');
    ui.finishEyebrow.textContent = 'BLACK FLAG';
    ui.finishTitle.innerHTML = 'RACE<br><em>DISQUALIFIED.</em>';
    ui.finishMetricLabel.textContent = 'STATUS';
    ui.finishBestTime.textContent = `${state.trackLimitWarnings} LIMIT BREACHES`;
    ui.finishPenaltyRow.classList.add('hidden');
    ui.startRaceButton.classList.add('hidden');
    ui.racePodium.classList.add('hidden');
    ui.againButton.querySelector('span').textContent = 'BACK TO GARAGE';
    showOverlay('finishOverlay');
    setEngineerMessage('BLACK FLAG', 'Repeated track-limit breaches. You are disqualified from this race.');
}

function updateRace(now, delta) {
    if (state.status === 'countdown') {
        const remaining = countdownEndsAt - now;
        if (remaining <= 0) {
            state.status = 'racing';
            state.raceStartedAt = now;
            state.lapStartedAt = now;
            ui.countdownOverlay.classList.add('go');
            ui.countdownOverlay.textContent = 'GO!';
            setEngineerMessage('GREEN, GREEN, GREEN', 'Full throttle. Bring the tyres up to temperature.');
            window.setTimeout(() => ui.countdownOverlay.classList.add('hidden'), 650);
        } else {
            const light = Math.max(1, Math.ceil(remaining / 800));
            ui.countdownOverlay.textContent = light > 3 ? '3' : String(light);
        }
    } else if (state.status === 'racing') {
        if (state.flag === 'red') {
            if (now >= state.redEndsAt) {
                const stoppage = now - state.redStartedAt;
                state.raceStartedAt += stoppage;
                state.lapStartedAt += stoppage;
                state.flag = 'green';
                ui.raceControlBanner.classList.add('hidden');
                setEngineerMessage('GREEN FLAG', 'The race is back on. Get up to speed safely.');
            } else {
                updateRivals(rivals, 0, state.maxLaps, true, track.pitLane, currentSession === 'race');
                return;
            }
        }
        if (currentSession === 'race' && !state.yellowTriggered && now - state.raceStartedAt > 12000) {
            state.yellowTriggered = true;
            state.yellowEndsAt = now + 8000;
            state.flag = 'yellow';
            setRaceFlag('yellow', 'YELLOW FLAG · SAFETY CAR');
            setEngineerMessage('SAFETY CAR DEPLOYED', 'Incident ahead. Slow down and keep your position.');
        } else if (state.flag === 'yellow' && now >= state.yellowEndsAt) {
            state.flag = 'green';
            ui.raceControlBanner.classList.add('hidden');
            setEngineerMessage('GREEN FLAG', 'Safety car is in. You are clear to race.');
        }

        if (
            input.consumePressed('KeyP') &&
            state.pitStops === 0 &&
            physics.speed <= 0.08 &&
            renderer.isPitBox(physics.x, physics.y)
        ) {
            state.pitStops = 1;
            state.pitServiceDuration = getPitServiceDuration();
            state.pitEndsAt = now + state.pitServiceDuration;
            state.pitCompound = ui.pitTyre.value;
            physics.speed = 0;
            setEngineerMessage(
                'BOX, BOX',
                `${(state.pitServiceDuration / 1000).toFixed(1)} seconds. ${TYRE_COMPOUNDS[state.pitCompound].label} tyres and repairs going on now.`
            );
        }

        if (state.pitEndsAt && now >= state.pitEndsAt) {
            state.pitEndsAt = 0;
            state.tyreWear = 100;
            physics.tyreWear = 0;
            physics.tyres.forEach((tyre) => {
                tyre.wear = 0;
                tyre.burst = false;
            });
            physics.tyreCompound = state.pitCompound;
            ui.tyreCompound.textContent = TYRE_COMPOUNDS[physics.tyreCompound].label;
            physics.damage = 0;
            Object.keys(physics.bodyParts).forEach((part) => {
                physics.bodyParts[part] = 0;
            });
            physics.energy = 100;
            state.pitServiceDuration = 0;
            reportedBurstTyres.clear();
            setEngineerMessage('PIT STOP COMPLETE', `${TYRE_COMPOUNDS[physics.tyreCompound].label} tyres fitted. Push on to the flag.`);
        }

        if (state.pitEndsAt > now) {
            physics.speed = 0;
        } else {
            physics.caution = state.flag === 'yellow';
            physics.update(
                input,
                delta,
                (x, y, angle) => renderer.isOnTrack(x, y, angle),
                (x, y) => renderer.isPitLane(x, y)
            );
            state.tyreWear = 100 - physics.tyreWear;
            const burstTyre = physics.tyres.find((tyre) => tyre.burst && !reportedBurstTyres.has(tyre.id));
            if (burstTyre) {
                reportedBurstTyres.add(burstTyre.id);
                setEngineerMessage(
                    'TYRE FAILURE',
                    `${burstTyre.label} tyre has burst. Pit for a new set or manage the reduced grip.`
                );
            }
            if (physics.damage >= 1) {
                retirePlayer(now);
                return;
            }

            if (!physics.onTrack) {
                if (!state.offTrackSince) state.offTrackSince = now;
                if (now - state.offTrackSince > 1500 && !state.offTrackPenaltyIssued) {
                    state.trackLimitWarnings += 1;
                    state.offTrackPenaltyIssued = true;
                    if (currentSession === 'qualifying') {
                        state.lapInvalid = true;
                        setEngineerMessage(
                            'TRACK LIMITS',
                            `Lap deleted. Warning ${state.trackLimitWarnings}/3; keep all four wheels within the white lines.`
                        );
                    } else if (state.trackLimitWarnings <= 3) {
                        setEngineerMessage(
                            'TRACK LIMITS',
                            `Warning ${state.trackLimitWarnings}/3. Repeated breaches bring time penalties.`
                        );
                    } else if (state.trackLimitWarnings === 4) {
                        state.penaltySeconds += 5;
                        setEngineerMessage('5-SECOND PENALTY', 'Fourth track-limits warning. Five seconds added to your race time.');
                    } else if (state.trackLimitWarnings === 5) {
                        state.penaltySeconds += 10;
                        setEngineerMessage('10-SECOND PENALTY', 'Repeated track-limits breach. Ten seconds added to your race time.');
                    } else if (state.trackLimitWarnings < 8) {
                        state.penaltySeconds += 10;
                        setEngineerMessage('10-SECOND PENALTY', 'Another track-limits breach. Ten more seconds added to your race time.');
                    } else {
                        disqualify();
                        return;
                    }
                }
                if (now - state.offTrackSince > 8000 && currentSession === 'race' && !state.redFlagTriggered) {
                    state.redStartedAt = now;
                    state.redEndsAt = now + 5000;
                    state.redFlagTriggered = true;
                    state.elapsedAtPause = now - state.raceStartedAt;
                    state.lapElapsedAtPause = now - state.lapStartedAt;
                    setRaceFlag('red', 'RED FLAG · RACE SUSPENDED');
                    setEngineerMessage('RED FLAG', 'Race suspended after an incident. Stay where you are.');
                }
            } else {
                state.offTrackSince = 0;
                state.offTrackPenaltyIssued = false;
            }

            const lineX = track.startLine.x * renderer.worldWidth;
            const lineY = track.startLine.y * renderer.worldHeight;
            const lineTolerance = track.startLine.tolerance * renderer.worldHeight;
            if (
                lastStartLineX < lineX &&
                physics.x >= lineX &&
                Math.abs(physics.y - lineY) <= lineTolerance
            ) {
                if (state.hasStartedLap) {
                    completeLap(now);
                } else {
                    state.hasStartedLap = true;
                    state.lapStartedAt = now;
                    setEngineerMessage('LAP ONE STARTED', 'Nice launch. Now build a clean first lap.');
                }
            }
            lastStartLineX = physics.x;
        }

        updateRivals(
            rivals,
            delta,
            state.maxLaps,
            state.flag === 'yellow' || state.flag === 'red',
            track.pitLane,
            currentSession === 'race'
        );
        if (state.status === 'racing') {
            resolveCollisions(rivals, physics, renderer.worldWidth, renderer.worldHeight);
            if (physics.damage >= 1) {
                retirePlayer(now);
                return;
            }
        }
        if (now - lastEngineerUpdate > 3200) {
            setEngineerMessage('ON THE RADIO', engineer.message({
                onTrack: physics.onTrack,
                speed: physics.speed,
                steering: input.isDown('ArrowLeft') || input.isDown('KeyA') || input.isDown('ArrowRight') || input.isDown('KeyD'),
                braking: input.isDown('ArrowDown') || input.isDown('KeyS'),
                flag: state.flag,
                tyres: state.tyreWear
            }));
            lastEngineerUpdate = now;
        }
    }
}

function handlePause() {
    if (!input.consumePressed('Escape')) return;
    if (state.status === 'racing' || state.status === 'countdown') {
        const now = performance.now();
        state.statusBeforePause = state.status;
        state.countdownRemaining = Math.max(0, countdownEndsAt - now);
        state.elapsedAtPause = now - state.raceStartedAt;
        state.lapElapsedAtPause = now - (state.lapStartedAt || state.raceStartedAt);
        state.status = 'paused';
        ui.countdownOverlay.classList.add('hidden');
        showOverlay('pauseOverlay');
        setEngineerMessage('SESSION PAUSED', 'Take a moment. We will be here when you are ready.');
    } else if (state.status === 'paused') {
        const now = performance.now();
        if (state.statusBeforePause === 'countdown') {
            countdownEndsAt = now + state.countdownRemaining;
            state.status = 'countdown';
            ui.countdownOverlay.classList.remove('hidden', 'go');
        } else {
            state.raceStartedAt = now - state.elapsedAtPause;
            state.lapStartedAt = now - state.lapElapsedAtPause;
            state.status = 'racing';
        }
        showOverlay(null);
        setEngineerMessage('BACK ON TRACK', 'The clock is running. Find your rhythm.');
    }
}

function frame(now) {
    const delta = previousFrame ? Math.min((now - previousFrame) / 16.667, 2.5) : 1;
    previousFrame = now;
    handlePause();
    updateRace(now, delta);
    camera.follow(physics, delta);
    const safetyCar = state.flag === 'yellow'
        ? {
            car: {
                x: physics.x + Math.cos(physics.angle) * 260,
                y: physics.y + Math.sin(physics.angle) * 260,
                angle: physics.angle
            },
            image: safetyCarImage
        }
        : null;
    const remoteRival = getRemoteRival();
    const visibleRivals = remoteRival ? [...rivals, remoteRival] : rivals;
    renderer.draw(
        physics,
        carImages.get(selectedTeam?.id),
        camera,
        visibleRivals,
        carImages,
        safetyCar,
        physics.damage,
        now,
        input.isDown('ArrowDown') || input.isDown('KeyS')
    );
    renderer.drawMiniMap(ui.miniMap, {
        x: physics.x,
        y: physics.y
    }, visibleRivals);
    updateHud(now);
    updateSound();
    requestAnimationFrame(frame);
}

async function initialize() {
    try {
        const [trackData, teamData] = await Promise.all([
            loadJson('./track.json'),
            loadJson('./teams.json')
        ]);
        if (!Array.isArray(teamData.teams) || teamData.teams.length === 0) {
            throw new Error('teams.json must contain at least one team.');
        }
        const specKeys = ['topSpeed', 'acceleration', 'handling', 'braking', 'durability'];
        for (const team of teamData.teams) {
            if (!team.specs || specKeys.some((key) =>
                !Number.isFinite(team.specs[key]) || team.specs[key] < 0 || team.specs[key] > 100
            )) {
                throw new Error(`Team ${team.id} must define valid car ratings from 0 to 100.`);
            }
        }
        if (!trackData.image || !trackData.start || !trackData.startLine) {
            throw new Error('track.json is missing the circuit image or start line.');
        }

        teams = teamData.teams;
        track = trackData;
        if (track.pitLane?.speedLimit) GAME_RULES.pitSpeedLimit = track.pitLane.speedLimit;
        ui.trackName.textContent = track.shortName.toUpperCase();
        await renderer.loadTrack(track.image);
        renderer.setPitLane(track.pitLane);
        const gridX = track.start.x * renderer.worldWidth;
        const gridY = track.start.y * renderer.worldHeight;
        physics.reset(gridX, gridY, track.start.heading || 0);
        camera.snapTo(gridX, gridY);
        const [images, safetyCar] = await Promise.all([
            Promise.all(teams.map(async (team) => [team.id, await loadImage(team.car)])),
            loadImage('./safety_car.png')
        ]);
        carImages = new Map(images);
        safetyCarImage = safetyCar;
        addTeamCards();
        resizeCanvas();
        initializeSound();
        ui.loadingMessage.classList.add('hidden');
        setEngineerMessage('ON THE RADIO', 'Choose your team. We will see you on the starting grid.');
        state.status = 'ready';
        requestAnimationFrame(frame);
    } catch (error) {
        reportLoadError(error);
    }
}

ui.createRoomButton.addEventListener('click', createMultiplayerRoom);
ui.joinRoomButton.addEventListener('click', joinMultiplayerRoom);
ui.leaveRoomButton.addEventListener('click', leaveMultiplayerRoom);
ui.roomCodeInput.addEventListener('input', () => {
    ui.roomCodeInput.value = ui.roomCodeInput.value.toUpperCase().replace(/[^23456789ABCDEFGHJKLMNPQRSTUVWXYZ]/g, '').slice(0, 6);
});
window.setInterval(sendMultiplayerState, 100);
window.addEventListener('beforeunload', () => {
    multiplayerConnection?.close();
    multiplayerPeer?.destroy();
});

ui.startButton.addEventListener('click', () => {
    weekendMode = ui.sessionType.value === 'weekend';
    if (!weekendMode) qualifiedBest = 0;
    restartRace(ui.sessionType.value === 'race' ? 'race' : 'qualifying');
});
ui.sessionType.addEventListener('change', () => {
    const labels = {
        weekend: 'START WEEKEND',
        qualifying: 'START QUALIFYING',
        race: 'START RACE'
    };
    ui.startButton.querySelector('span').textContent = labels[ui.sessionType.value];
});
ui.weatherType.addEventListener('change', () => {
    ui.weatherLabel.textContent = ui.weatherType.value === 'wet' ? 'WET · RAIN' : 'DRY';
});
ui.powerTune.addEventListener('input', applyCarSetup);
ui.aeroTune.addEventListener('input', applyCarSetup);
ui.startingTyre.addEventListener('change', () => {
    ui.tyreCompound.textContent = TYRE_COMPOUNDS[ui.startingTyre.value].label;
    ui.pitTyre.value = ui.startingTyre.value;
});
ui.startRaceButton.addEventListener('click', () => restartRace('race'));
ui.resumeButton.addEventListener('click', () => input.press('Escape'));
ui.pauseButton.addEventListener('click', () => input.press('Escape'));
ui.restartButton.addEventListener('click', restartRace);
ui.pitButton.addEventListener('click', () => input.press('KeyP'));
ui.againButton.addEventListener('click', () => {
    if (currentSession === 'qualifying' || state.status === 'disqualified') {
        state.status = 'ready';
        ui.raceControlBanner.classList.add('hidden');
        ui.trackFrame.classList.remove('race-active');
        showOverlay('introOverlay');
    } else {
        restartRace('race');
    }
});
ui.soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    ui.soundLabel.textContent = soundEnabled ? 'SOUND ON' : 'SOUND OFF';
    ui.soundButton.setAttribute('aria-label', soundEnabled ? 'Mute sound' : 'Enable sound');
    if (soundEnabled && soundContext?.state === 'suspended') soundContext.resume();
});
async function toggleFullscreen() {
    try {
        if (document.fullscreenElement) {
            await document.exitFullscreen();
        } else {
            await ui.app.requestFullscreen();
        }
    } catch (error) {
        console.error('Unable to change fullscreen mode:', error);
        setEngineerMessage('DISPLAY UNAVAILABLE', 'Fullscreen is not available in this browser or window.');
    }
}

function updateFullscreenButton() {
    const fullscreen = document.fullscreenElement === ui.app;
    ui.fullscreenLabel.textContent = fullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
    ui.fullscreenButton.setAttribute('aria-label', fullscreen ? 'Exit fullscreen' : 'Enter fullscreen');
    ui.fullscreenButton.title = fullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)';
    window.setTimeout(resizeCanvas, 0);
}

ui.fullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFullscreenButton);
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.code === 'KeyF' && !event.repeat && !event.target.matches('input, select, textarea, button')) {
        toggleFullscreen();
    }
});

initialize();
