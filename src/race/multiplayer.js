const PEER_PREFIX = "apex-grid-";
const BROADCAST_INTERVAL = 50;

export function createMultiplayer({
  onStatus, onLobby, onStart, onPlayer, onPause,
  peerFactory = async () => (await import("https://esm.sh/peerjs@1.5.4")).default
}) {
  let PeerConstructor;
  let peer = null;
  let connectionPending = false;
  let connection = null;
  let host = false;
  let localName = "Driver";
  let remoteName = "Rival";
  let ready = false;
  let remoteReady = false;
  let roomCode = "";
  let config = null;
  let latestSnapshot = null;
  let lastBroadcast = 0;
  let startAt = 0;
  let started = false;
  let clockOffset = 0;

  function status(message, error = false) {
    onStatus(message, error);
  }

  function setPaused(paused) {
    if (!started) return;
    send({ type: "pause", paused: Boolean(paused) });
  }

  function lobbyUpdate() {
    onLobby({
      host, localName, remoteName, ready, remoteReady, roomCode,
      config, canStart: host && ready && remoteReady && Boolean(connection?.open),
      waiting: !connection?.open
    });
  }

  function send(message) {
    if (connection?.open) connection.send(message);
  }

  function applyConfig(nextConfig) {
    if (!host) config = nextConfig;
    lobbyUpdate();
  }

  function handleMessage(message) {
    if (!message || typeof message !== "object") return;
    if (message.type === "hello") {
      if (!host) return;
      remoteName = sanitizeName(message.name);
      send({ type: "hello-ack", name: localName, clientTime: message.clientTime, hostTime: Date.now() });
      send({ type: "config", config });
      lobbyUpdate();
      status(`${remoteName} connected. Both drivers must confirm.`);
    } else if (message.type === "hello-ack" && !host) {
      remoteName = sanitizeName(message.name);
      if (Number.isFinite(message.clientTime) && Number.isFinite(message.hostTime)) {
        clockOffset = message.hostTime - (message.clientTime + Date.now()) / 2;
      }
      lobbyUpdate();
    } else if (message.type === "config" && !host) {
      const changed = JSON.stringify(config) !== JSON.stringify(message.config);
      applyConfig(message.config);
      if (changed && ready) {
        ready = false;
        send({ type: "ready", ready: false });
        lobbyUpdate();
      }
      status("Room settings received from host.");
    } else if (message.type === "ready") {
      remoteReady = Boolean(message.ready);
      lobbyUpdate();
      status(remoteReady ? `${remoteName} confirmed.` : `${remoteName} withdrew confirmation.`);
    } else if (message.type === "start" && !host) {
      if (!ready || !remoteReady || !Number.isFinite(message.startAt)) return;
      startAt = message.startAt - clockOffset;
      started = true;
      onStart({ startAt, config });
    } else if (message.type === "pause") {
      onPause(Boolean(message.paused));
    } else if (message.type === "snapshot") {
      const player = sanitizePlayer(message.player);
      if (!player) return;
      latestSnapshot = { ...player, receivedAt: performance.now() };
      onPlayer(latestSnapshot, remoteName);
    } else if (message.type === "leave") {
      status(`${remoteName} left the race.`, true);
    }
  }

  function attach(connectionToAttach) {
    connection = connectionToAttach;
    connection.on("open", () => {
      if (!host) connection.send({ type: "hello", name: localName, clientTime: Date.now() });
      status(`Connected to ${remoteName}. Confirm when ready.`);
      lobbyUpdate();
    });
    connection.on("data", handleMessage);
    connection.on("close", () => {
      connection = null;
      ready = false;
      remoteReady = false;
      status("Connection lost. The race has been paused.", true);
      onPause(true);
      lobbyUpdate();
    });
    connection.on("error", error => status(`Connection error: ${error.message}`, true));
  }

  async function loadPeer() {
    if (!PeerConstructor) {
      PeerConstructor = await peerFactory();
    }
    return PeerConstructor;
  }

  async function createRoom(name, raceConfig) {
    if (peer || connectionPending) throw new Error("Close the current room before creating another.");
    connectionPending = true;
    try {
      const Peer = await loadPeer();
      localName = sanitizeName(name);
      config = raceConfig;
      host = true;
      ready = false;
      status("Creating a private room…");
      const id = createRoomId();
      peer = new Peer(id);
      peer.on("open", peerId => {
        roomCode = peerId.slice(PEER_PREFIX.length).toUpperCase();
        status("Room ready. Share the code with one driver.");
        lobbyUpdate();
      });
      peer.on("connection", incoming => {
        if (connection) {
          incoming.on("open", () => incoming.close());
          return;
        }
        attach(incoming);
      });
      peer.on("error", error => status(peerErrorMessage(error), true));
      peer.on("disconnected", () => {
        status("Signaling disconnected. Reconnecting…", true);
        if (peer && !peer.destroyed && peer.disconnected) peer.reconnect();
      });
      lobbyUpdate();
    } finally {
      connectionPending = false;
    }
  }

  async function joinRoom(name, code) {
    if (peer || connectionPending) throw new Error("Close the current room before joining another.");
    localName = sanitizeName(name);
    host = false;
    ready = false;
    roomCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(roomCode)) throw new Error("Enter the six-character room code.");
    status("Joining the host’s room…");
    connectionPending = true;
    try {
      const Peer = await loadPeer();
      peer = new Peer();
      peer.on("open", () => {
        if (connection?.open) return;
        connection?.close();
        attach(peer.connect(`${PEER_PREFIX}${roomCode.toLowerCase()}`, { reliable: true }));
      });
      peer.on("error", error => status(peerErrorMessage(error), true));
      peer.on("disconnected", () => {
        status("Signaling disconnected. Reconnecting…", true);
        if (peer && !peer.destroyed && peer.disconnected) peer.reconnect();
      });
      lobbyUpdate();
    } finally {
      connectionPending = false;
    }
  }

  function updateHostConfig(nextConfig) {
    if (!host || !nextConfig) return;
    if (JSON.stringify(config) !== JSON.stringify(nextConfig)) {
      ready = false;
      remoteReady = false;
      send({ type: "ready", ready: false });
    }
    config = nextConfig;
    send({ type: "config", config });
    lobbyUpdate();
  }

  function setReady(value) {
    ready = Boolean(value);
    send({ type: "ready", ready });
    lobbyUpdate();
    status(ready ? "You are confirmed. Waiting for the other driver." : "Confirmation withdrawn.");
  }

  function start() {
    if (!host || !ready || !remoteReady || !connection?.open) return false;
    startAt = Date.now() + 5000;
    started = true;
    send({ type: "start", startAt });
    onStart({ startAt, config });
    status("Both drivers confirmed. Race starting together.");
    return true;
  }

  function broadcast(player, now = performance.now()) {
    if (!started || !connection?.open || now - lastBroadcast < BROADCAST_INTERVAL) return;
    lastBroadcast = now;
    send({ type: "snapshot", player });
  }

  function leave() {
    if (connection?.open) send({ type: "leave" });
    connection?.close();
    peer?.destroy();
    peer = null;
    connection = null;
    host = ready = remoteReady = started = false;
    remoteName = "Rival";
    roomCode = "";
    config = null;
    latestSnapshot = null;
    clockOffset = 0;
    lobbyUpdate();
    status("Disconnected from multiplayer.");
  }

  return {
    createRoom, joinRoom, updateHostConfig, setReady, start, setPaused, broadcast, leave,
    isHost: () => host,
    isConnected: () => Boolean(connection?.open),
    isRaceStarted: () => started,
    getStartAt: () => startAt,
    getLatestSnapshot: () => latestSnapshot,
    getLobbyState: () => ({ host, ready, remoteReady, roomCode, localName, remoteName, config })
  };
}

function createRoomId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return PEER_PREFIX + Array.from(bytes, byte => alphabet[byte % alphabet.length].toLowerCase()).join("");
}

function sanitizeName(value) {
  const name = String(value || "").trim().replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 16);
  return name || "Driver";
}

function sanitizePlayer(player) {
  if (!player || !Number.isFinite(player.progress)) return null;
  return {
    progress: clamp(player.progress, -1, 100),
    lane: clamp(Number(player.lane) || 0, -11, 11),
    speed: clamp(Number(player.speed) || 0, -15, 110),
    heading: Number.isFinite(player.heading) ? player.heading : 0,
    steer: clamp(Number(player.steer) || 0, -1, 1),
    name: sanitizeName(player.name),
    color: /^#[\da-f]{6}$/i.test(player.color) ? player.color : "#36c9c4"
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function peerErrorMessage(error) {
  if (error.type === "unavailable-id") return "Room code already in use. Create a new room.";
  if (error.type === "peer-unavailable") return "Room not found. Check the code and try again.";
  if (error.type === "network" || error.type === "server-error") return "Could not reach the signaling service. Check your connection.";
  return `Multiplayer error: ${error.message}`;
}
