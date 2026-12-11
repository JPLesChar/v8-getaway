# V8 Getaway

A retro-arcade grid getaway game built with pure HTML5 Canvas, JavaScript, and the Web Audio API. Pilot a 1970s widebody muscle coupe through downtown streets and highway overpasses, grab stolen cash stacks, trigger NOS canisters to turn the tables on pursuing patrol units, and clear escalating Heat levels.

**Play Live:** `https://jpleschar.github.io/v8-getaway/`

---

## Features

* **Classic Grid Pursuit Mechanics:** Navigate 28×31 tile street layouts featuring downtown city blocks (odd Heats) and highway overpasses (even Heats), left-to-right highway warp tunnels, and contraband bonus drops.
* **4 Distinct Highway Patrol AIs:**
  * **Interceptor (Red/White):** Aggressive direct pursuit on your current tile.
  * **Ambusher (Blue/Gold):** Targets four tiles ahead of your bumper to cut off intersections.
  * **Flanker (Black/Silver):** Coordinates vectors with the Interceptor to pinch side alleys.
  * **County Sheriff (Green/Yellow):** Tracks from range and peels off to his corner beat when close.
* **NOS Boost & Ram Combos:** Grabbing any of the 4 corner NOS canisters ignites blue-flame exhaust, boosts top speed, and lets you ram vulnerable patrol cruisers for escalating combo bonuses (`200 → 400 → 800 → 1600`).
* **Corner Pre-Turn Buffering:** Queue turns slightly ahead of intersections to snap cleanly onto cross streets with tire skid marks.
* **Synthesized Retro Audio:** Procedural Web Audio API sound effects, subtle low-pass V8 engine rumble, proximity police sirens, and tire screech audio.
* **60 Hz Fixed-Timestep Engine:** Consistent physics speed across 60 Hz desktops and 120 Hz mobile displays, packaged with a Network-First PWA Service Worker.

---

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| **Start / Retry** | `Space` or Click Overlay | Tap Overlay |
| **Steer** | `Arrow Keys` or `W A S D` | On-screen D-Pad or Swipe |
| **Toggle Sound** | `M` | `SOUND` Button |

---

## Project Structure

```text
v8-getaway/
├── index.html          # Arcade HUD, 448x496 canvas, touch controls, and PWA registration
├── style.css           # Dark asphalt cabinet styling and responsive mobile layout
├── script.js           # 60 Hz fixed-timestep loop, dual street maps, patrol AI, and Web Audio synth
├── manifest.json       # Progressive Web App metadata
├── service-worker.js   # Network-First caching with versioned cache cleanup
└── README.md           # Project documentation
