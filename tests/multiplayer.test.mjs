import assert from "node:assert/strict";
import { test } from "node:test";
import { webcrypto } from "node:crypto";
import { createMultiplayer } from "../src/race/multiplayer.js";

globalThis.crypto ||= webcrypto;

const peers = new Map();

class EventTarget {
  listeners = new Map();

  on(event, listener) {
    const listeners = this.listeners.get(event) || [];
    listeners.push(listener);
    this.listeners.set(event, listeners);
    return this;
  }

  emit(event, ...args) {
    for (const listener of this.listeners.get(event) || []) listener(...args);
  }
}

class FakeConnection extends EventTarget {
  open = false;
  remote = null;

  send(message) {
    if (this.open) this.remote.emit("data", structuredClone(message));
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.emit("close");
    if (this.remote.open) {
      this.remote.open = false;
      this.remote.emit("close");
    }
  }
}

class FakePeer extends EventTarget {
  constructor(id = `guest-${Math.random()}`) {
    super();
    this.id = id;
    peers.set(id, this);
    queueMicrotask(() => this.emit("open", id));
  }

  connect(id) {
    const host = peers.get(id);
    if (!host) {
      queueMicrotask(() => this.emit("error", { type: "peer-unavailable", message: "Room not found" }));
      return new FakeConnection();
    }
    const local = new FakeConnection();
    const remote = new FakeConnection();
    local.remote = remote;
    remote.remote = local;
    queueMicrotask(() => {
      host.emit("connection", remote);
      local.open = remote.open = true;
      remote.emit("open");
      local.emit("open");
    });
    return local;
  }

  destroy() {
    peers.delete(this.id);
  }
}

function flushMessages() {
  return new Promise(resolve => setImmediate(resolve));
}

test("host controls the shared race, both drivers confirm, and start and car data sync", async () => {
  const hostStarts = [];
  const guestStarts = [];
  const hostPauses = [];
  const guestPauses = [];
  const makeDriver = (name, starts, pauses) => createMultiplayer({
    onStatus() {},
    onLobby() {},
    onStart: start => starts.push(start),
    onPlayer() {},
    onPause: paused => pauses.push(paused),
    peerFactory: async () => FakePeer
  });
  const host = makeDriver("HOST", hostStarts, hostPauses);
  const guest = makeDriver("GUEST", guestStarts, guestPauses);

  try {
    await host.createRoom("Host", { mode: "race", weather: "clear", aiDifficulty: 55 });
    await flushMessages();
    const code = host.getLobbyState().roomCode;
    assert.match(code, /^[A-Z0-9]{6}$/);

    await guest.joinRoom("Guest", code);
    await flushMessages();
    await flushMessages();
    assert.equal(guest.getLobbyState().remoteName, "Host");
    assert.deepEqual(guest.getLobbyState().config, { mode: "race", weather: "clear", aiDifficulty: 55 });
    assert.equal(host.getLobbyState().remoteName, "Guest");

    host.setReady(true);
    assert.equal(host.start(), false, "host cannot start until the guest confirms");
    guest.setReady(true);
    assert.equal(host.getLobbyState().remoteReady, true);

    host.updateHostConfig({ mode: "race-5", weather: "rain", aiDifficulty: 80 });
    assert.equal(host.start(), false, "changing host settings requires fresh confirmations");
    assert.equal(guest.getLobbyState().ready, false);
    host.setReady(true);
    guest.setReady(true);
    assert.equal(host.start(), true);
    assert.equal(hostStarts.length, 1);
    assert.equal(guestStarts.length, 1);
    assert.deepEqual(guestStarts[0].config, { mode: "race-5", weather: "rain", aiDifficulty: 80 });
    assert.ok(Math.abs(hostStarts[0].startAt - guestStarts[0].startAt) < 150);

    host.broadcast({ progress: 1.25, lane: -2, speed: 40, color: "#cc3344" });
    assert.equal(guest.getLatestSnapshot().progress, 1.25);
    assert.equal(guest.getLatestSnapshot().color, "#cc3344");
    guest.setPaused(true);
    assert.deepEqual(hostPauses, [true]);
    host.setPaused(false);
    assert.deepEqual(guestPauses, [false]);
  } finally {
    guest.leave();
    host.leave();
  }
});
