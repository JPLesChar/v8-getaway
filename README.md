# V8 Getaway
https://jpleschar.github.io/v8-getaway/

An arcade street-chase game driven by a high-octane getaway screenplay—built for crisp, readable play on smartphones and desktop browsers.

## Plot & Screenplay

*V8 Getaway* plays out like a tight, pulpy action reel set across shifting city sectors (`DOWNTOWN GRID` and `HIGHWAY OVERPASS`):

- **The Setup:** Behind the wheel of a tuned V8 muscle coupe, you are on the run through a network of open city loops and single-lane avenues. Rival skull cruisers—**Reaper**, **Viper**, and **Razor**—stagger out from the **Gang Den** to box you in, while **Police Backup** can roll out of the **Precinct** to help pressure rivals when radio beacons (`b`) or high-combo ramming streaks draw heat.
- **The Escalation:** Every street lane holds scattered cash stacks (`.`), **NOS** canisters (`o`), and radio beacons (`b`). As your sweep across the block reaches **15%**, **45%**, and **75%**, a **VIP civilian**—marked by a pulsing green beacon ring—signals for rescue on a 20-second window (alternating with `1UP` cars and cash drops).
- **The Climax & Payoff:** Hitting **NOS** lights up the twin exhaust flames, overdrives your coupe, and flips rival cruisers into vulnerable targets you can smash for escalating combo points. Two top-corner **GAS** stations offer a lifeline (`+1` car once per heat, up to 5) before you clear the sector and escalate into higher **HEAT** levels.

## Key Gameplay & Mobile Features

- **Mobile-Readable Scale:** `13 × 15` grid with `34px` tiles (`442 × 510` canvas) so cars, lanes, pickups, and the waving VIP stay bold and clear on a phone screen.
- **Open Road-Loop Circuits:** Single-lane streets with open loops and no dead ends to keep cornering fluid.
- **Forgiving Touch & Keyboard Controls:** `11.0px` corner-snap window, swipe and D-pad steering, and long-press callout/selection protection (`touch-action: none` and `contextmenu` blocking) so holding a direction button does not trigger browser menus.
- **Synthesized Retro Soundscape:** Real-time Web Audio engine rumble, proximity sirens, tire screeches, and boost/rescue cues with a mute toggle.

## Controls

| Input | Action |
| --- | --- |
| **Touch D-Pad / Swipe** | Steer V8 coupe (`11.0px` corner-snap window) |
| **Arrow Keys / `W A S D`** | Steer V8 coupe |
| **`Space` / Tap Overlay** | Start run or retry after getting busted |
| **`M` / `SOUND` Button** | Toggle Web Audio synthesizer sound |

## Project Structure

- `index.html` — Cabinet layout, HUD counters (`SCORE`, `BEST`, `HEAT`, `CARS`), overlay, and `442 × 510` canvas.
- `style.css` — Retro cabinet styling, `442 / 510` aspect ratio, and mobile touch/callout locks.
- `script.js` — `13 × 15` sector maps, fixed 60 Hz loop (`try/catch` guarded), rival/police AI, VIP & bonus drop logic, and Web Audio synth.
- `sw.js` — Service worker cache management (`CACHE_NAME` bumped per release).

## Running & Updating on Mobile

1. Host or serve the files over HTTP/HTTPS (such as GitHub Pages or a local static server).
2. Increment `CACHE_NAME` in `sw.js` whenever you ship updates to `script.js`, `style.css`, or `index.html`, then reload so mobile browsers pull the fresh build.
