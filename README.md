# Formula Racing

A browser-based, keyboard-controlled Grand Prix game with qualifying, AI rivals, pit stops, tyre wear, and race-control flags.

## Run the game

The game uses JavaScript modules and loads its circuit and team configuration as JSON, so run it from a local web server rather than opening `index.html` directly. It is also hosted as a static site on GitHub Pages.

For local development, from this folder start Python's built-in server:

```powershell
py -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in a browser.

## Multiplayer

- Open the GitHub Pages game on both PCs and make sure both have an internet connection.
- Enter a temporary racer name. One player selects **Create Room** and shares the six-character code; the other enters that code and selects **Join**.
- Choose teams and the same session type and race distance on both PCs. Start at about the same time; the other player's car and name appear in your race and standings.
- Multiplayer signaling uses the PeerJS public cloud service; the driving data is sent directly between the two browsers. A connection can fail on networks that block peer-to-peer WebRTC traffic.

For vulnerability reporting, see [SECURITY.md](./SECURITY.md).

## Play

- Choose a team and select a Grand Prix weekend, qualifying, or race-only session.
- Compare each car's in-game top-speed, acceleration, cornering, braking, and durability ratings in the garage. These are game-balance values, not real-world team specifications; they affect your car and the rival pace.
- Tune the power unit and downforce before a session. More power improves acceleration but increases tyre wear; more downforce improves cornering grip at the cost of top speed.
- In a weekend, set a qualifying time to earn your place on the grid, then start the race.
- Choose a 3-, 5-, or 8-lap race distance. Finish the race to see the chequered flag.
- Accelerate with **W** or **Up Arrow**; brake with **S** or **Down Arrow**.
- Steer with **A/D** or the **Left/Right Arrow** keys.
- Hold **Space** while accelerating to deploy ERS for a short power boost; the battery recharges when you are not using it.
- Choose dry or wet conditions before starting. Wet weather adds rain and reduces tyre grip and braking performance.
- Pick soft, medium, hard, intermediate, or wet tyres. Softer compounds grip more but wear faster; choose a fresh compound from the pit-wall selector before your stop.
- Track limits matter: in qualifying, a breach deletes the lap. In a race, the first three warnings are followed by a five-second penalty, then ten-second penalties for further breaches; penalties count toward race time and standings. An eighth breach brings a black flag and disqualification.
- Follow your car and the rival field on the live circuit map.
- Drive with a rotating top-down 2D track map, a steady forward-facing car, and soft car shadows.
- Hard slides leave temporary tire marks on the racing surface.
- Tire smoke follows a slide or off-track run, and ERS deployment adds a brief exhaust glow.
- Use the garage-side pit lane for your one four-second stop; its speed limit is **80 km/h**. Stop in your marked box and press **P** for fresh tyres and repairs.
- Going off the track at speed or colliding can damage the car, reducing power, grip, and top speed. Damage builds gradually, and a car retires only at 100% damage.
- Monitor individual tyre condition on the top-down car diagram and body damage by section. A tyre at 100% wear bursts and sharply reduces grip; reaching 100% car damage retires the car. Pit repairs take longer in proportion to car damage and add time for burst tyres.
- The full-screen race view shows the live vehicle-condition diagram without the player and rival name panels; use race classification for the field standings.
- Race results include a 3D-styled podium with the winner elevated in the centre, distinct team-colored driver poses, a championship backdrop, champagne sprays, confetti, and a crowd.
- Watch the cockpit dashboard for speed, gear, shift lights, and vehicle damage.
- Yellow flags deploy a safety car. Repeated track-limit violations can bring a red flag or a black-flag disqualification.
- Press **Escape** or select **Pause** to pause or resume.
- Select **Fullscreen** or press **F** to expand the circuit view.
- Steering now has tire-dependent grip and momentum; lift-off drag, braking, and body damage all affect how the car responds.

The track map, starting line, and garage-side pit-lane route/speed limit are configured in `track.json`; selectable cars and team colours are configured in `teams.json`.
