# APEX GRID — World Circuit Racing

An original browser-based 3D formula-racing prototype with seven selectable world circuits, procedural trackside scenery, detailed formula cars, tyre strategy, AI rivals, and changing weather. It runs as a static site on GitHub Pages; no game server or account system is required.

## World circuits, AI, and weather

Choose Monaco, Silverstone, Monza, Suzuka, Marina Bay, Spa-Francorchamps, or the Nürburgring Nordschleife. Every circuit has smooth, multi-scale rolling terrain; Spa and the original, game-scale Nürburgring layout also have stronger sustained elevation changes. Trees and buildings are grounded to the rendered terrain surface, placed beyond guardrails, and kept clear of both the racing surface and pit lane. The car follows road grade with 3D pitch, slope-adjusted movement and gravity, plus hill hold at a standstill. Red-and-white kerbs lead into a textured gravel runoff and then a visible guardrail; driving onto the gravel reduces grip and speed, and barriers are omitted where they would intrude onto another track section. The pit lane has an open merge rather than a guardrail separating it from the track, and its team garages sit behind the outer wall. The Nürburgring adds dense Eifel forest, a lake, an underpass, and motorway bridges; it is not a laser scan or exact replica. Monaco and Marina Bay have harbors, boats, and enclosed, roofed tunnels. Every circuit has a separate pit road immediately to the left of the racing surface along the pit straight, with a yellow pit-lane sign, highlighted road edges, and garages; the pit-lane speed is limited to 80 km/h. Trackside corner-name boards have been removed.

Select **Local forecast** for weather that changes during a race, or choose sunrise, clear, overcast, light rain, heavy rain, or thunderstorm conditions. Wet grip, track appearance, spray, and tyre wear react to precipitation. Soft, medium, and hard slicks suit dry weather; intermediates gain grip in damp conditions, while full wets are intended for heavy rain. Change compounds during a pit stop.

AI rivals now run independently, accelerate and change lanes at bounded rates rather than snapping to race speed, calculate corner speeds from track curvature and tyre grip, brake ahead of tighter turns, show steering and brake lights, adapt tyre choice to rain, and look for a clear lane when attacking traffic. They also move around a stationary player, keep detecting traffic across lap boundaries, and request a pit stop as tyre wear builds. Use the **AI Competitiveness** slider (0–110) to set their pace. In multiplayer, the host selects the shared AI difficulty. They are still lightweight game AI rather than a full race-engineer or professional-driver simulation.

## Pit stops, incidents, and assists

The pit road now blends gradually into and out of the racing surface. Enter the marked lane, slow below 83 km/h, and press **I** before the pit box; the car approaches the box under a speed limit before its timed service begins. AI drivers also pit for worn tyres, and completed stops replace their compound and reset wear. Car-to-car and barrier impacts accumulate damage but do not cause DNFs. Only a major high-speed collision deploys a pacing safety car, and the HUD names the incident that brought it out. Choose **Off**, **Corners**, or **Full lap** for the optional racing-line assist, or press **L** to cycle modes. The finish podium includes a small animated crowd of spectators.

## Two-player online racing

1. Open the published HTTPS GitHub Pages site on both computers.
2. The host chooses the circuit, session, and weather, enters a temporary driver name, and selects **CREATE ROOM**.
3. Share the six-character room code with one other driver. Both drivers choose their own team, paint colour, and starting tyre.
4. Both drivers select **CONFIRM DRIVER**. Only after both have confirmed does the host get an enabled **START BOTH** button.
5. The host starts the race; both clients receive the same race settings and a clock-adjusted five-second start countdown.

The host controls the circuit, session format, weather, and AI difficulty. Each driver controls their own car identity, paint, and tyres. Race positions and speed are exchanged peer-to-peer, and the other car is interpolated on the track. Press **P** to pause or resume for both drivers.

This static site uses PeerJS Cloud for connection signalling and WebRTC for direct game-data exchange; the site itself stores neither room data nor player accounts. A room code and temporary username are not authentication, so do not use a personal or sensitive name. Peer-to-peer connections can fail on restrictive school/work networks or strict NATs; this implementation does not include a TURN relay or guarantee internet connectivity. If the PeerJS signalling service is unavailable, online rooms will not work until it is reachable again. These are service/network limits of a static GitHub Pages deployment, not settings you can fix in the Pages dashboard.

GitHub Pages serves the game files but does not execute server-side multiplayer code. You do not need to download car models or game assets: the cars are original, locally generated Three.js geometry.

## Run

Serve this folder over HTTP (the Three.js module is loaded from jsDelivr):

```powershell
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

Run the dependency-free multiplayer protocol tests with `npm test` (Node.js required).

## Controls

- **W / Up Arrow:** accelerate
- **S / Down Arrow:** brake; keep holding from a standstill to reverse
- **Space:** brake without engaging reverse
- **A / Left Arrow, D / Right Arrow:** steer
- **C:** toggle chase/cockpit camera; the cockpit includes a live rear-view mirror
- **I:** request a pit stop from the pit lane below 83 km/h
- **M:** hold to deploy Overtake Mode after a detection-line unlock
- **E:** cycle ERS deployment modes
- **L:** cycle the racing-line assist (off, corners, full lap)
- **P:** pause or resume
- Choose a world circuit, **Grand Prix**, **Sprint qualifying (SQ1/SQ2/SQ3)**, or **Time trial**, a weather preset or local forecast, and a Soft/Medium/Hard/Intermediate/Wet starting tyre before starting.
- Steering uses a speed-sensitive bicycle model with stronger turn-in, tyre-limited yaw, and aerodynamic grip for easier cornering. Keyboard throttle ramps up and releases progressively. AI drivers plan braking for upcoming curvature and show brake lamps; track projection stays on its predicted lap branch instead of snapping to a distant segment. Barrier and pit-garage placement checks nearby road clearance, and light recovery assistance begins only after the car leaves the road edge. Car clearcoat and harbor/lake surfaces use a generated reflection environment; the rear-view mirror refreshes at 10 Hz in cockpit mode to keep its rendering cost bounded.

Rain reduces grip, darkens the road surface, and adds rain/spray effects. Local forecasts shift through circuit-specific conditions during a race. Straight-line aero automatically switches to low-drag mode in mapped zones while full-throttle is held; lifting or braking returns the wings to cornering mode. Detection lines unlock Overtake Mode for the following lap; ERS charge responds to braking and the selected deployment mode. Fuel load burns off; tyre wear, temperatures, and track grip evolve over a session. The **PIT FIT** selector chooses a replacement compound at the next stop. Hold **S / Down Arrow** at a standstill to reverse; reverse speed is limited. Tracks use original generated scenery, lakes or harbors, motorway bridges, and roofed underpasses where configured. A procedural pit crew animates during service, and a CSS-built podium celebration plays at the finish.

## Project layout

- `src/main.js` — rendering, race loop, controls, and HUD wiring
- `src/tracks/circuits.js` — seven procedural circuit layouts, textured gravel runoff, pit lanes, track rules, and forecasts
- `src/tracks/scenery.js` — circuit-specific buildings, forests, hills, barriers, and roofed tunnels
- `src/trackside/circuitLandmarks.js` — reflected harbor/lake surfaces and motorway bridges
- `src/vehicles/formulaCar.js` — procedural formula car model
- `src/vehicles/cockpit.js` — cockpit camera dashboard, halo, and steering wheel
- `src/race/collisions.js` — barrier and car-contact response
- `src/race/pitStops.js` — pit entry validation, box approach, and timed tyre service
- `src/race/pitCrew.js` — animated procedural service crew
- `src/race/podium.js` — procedural finish celebration
- `src/race/incidents.js` — AI contacts, collision damage, and major-incident detection
- `src/race/safetyCar.js` — safety-car lifecycle, pacing, and visuals
- `src/race/weather.js` — weather presets, grip multipliers, and rain particles
- `src/race/ai.js` — independent AI pace, pit strategy, wet-weather tyres, and traffic passing
- `src/race/vehiclePhysics.js` — throttle, braking, gravel slowdown, speed-sensitive steering, tyre grip/wear, and world-space movement
- `src/race/raceSystems.js` — straight-line aero, battery/ERS, Overtake unlocks, fuel, tyre temperatures, and track evolution
- `src/race/multiplayer.js` — two-driver room code, host settings, ready check, synchronized start, pause, and WebRTC telemetry
- `tests/multiplayer.test.mjs` — room, shared-settings, two-driver confirmation, start synchronization, pause, and car-snapshot tests
- `tests/raceSystems.test.mjs` — active aero, track-specific detection, fuel, tyres, and ERS tests
- `tests/ai.test.mjs` — wet-weather AI, traffic passing, pit strategy, and multi-lap stationary-player avoidance tests
- `tests/incidents.test.mjs` — collision damage and safety-car severity tests
- `tests/pitStops.test.mjs` — pit request, box approach, and timed service tests
- `tests/safetyCar.test.mjs` — safety-car pacing and release lifecycle tests
- `tests/scenery.test.mjs` — roadside-object clearance against the circuit and pit lane
- `tests/circuits.test.mjs` — circuit layout, forecast, and runoff-boundary tests
- `tests/vehiclePhysics.test.mjs` — wet intermediate grip, gravel slowdown, smooth pit-road joins, steering, barrier recovery, and pit-speed tests

The car is controlled by player inputs and a lightweight, speed-sensitive bicycle-model simulation; it is not automatically moved around the track. Grip and cornering limits vary with speed, aero mode, tyres, wear, and weather. Track projection searches near the car's previous progress to avoid snapping to a nearby branch at circuit crossings. The circuit spline is used for lap timing, minimap position, and barrier projection.
