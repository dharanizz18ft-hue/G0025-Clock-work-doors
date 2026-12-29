# G0025: Clock Work Doors

A 2D game project built with Godot 4. The Godot project contains the initial
project setup and an empty main scene. The repository also includes a playable
standalone browser version built with an HTML canvas.

## Requirements

- Godot 4.x

## Getting started

1. Open Godot.
2. Select **Import** and choose this repository's `project.godot` file.
3. Open the project and press **F6** to run the main scene, or **F5** to run
   the project.

For the browser game, open `index.html` in a browser. Its start screen summarizes
the objectives and controls; select **Start game** or press **Enter** or
**Space** to begin. After a win or loss, the result screen shows the final
score; choose **Restart game** or press **Enter** or **Space** to start a new run.
During either level, move the clockwork engineer with **WASD** or the **arrow
keys**; movement is bounded by the arena frame. Get close to a gear to rotate
it one tooth with **Q** or **E**, or click the nearby gear.
The live HUD tracks the active level, score, elapsed run time, synchronized
mechanisms, and integrity. The timer spans both levels and freezes on win or
loss; starting a new run resets it and the score. Opening a level's door awards
100 points per synchronized mechanism. In Level 2, the synchronized count
pulses on the final move before the coupled five-gear train aligns.
Level 1 includes a three-step tutorial with highlighted gear targets. Level 2
keeps the same controls without tutorial prompts and adds two sweeping pendulum
blades plus staggered steam vents. Integrity starts at 100 and resets at the
start of Level 2. Pendulums sweep on 5.2-second cycles; vents give a 0.9-second
warning before 1-second bursts. Contact with a blade or an active steam jet
knocks the engineer back and costs 25 integrity. A 1.5-second post-hit
protection window prevents repeated damage from one collision; four hits
exhaust the 100-point integrity meter and cause a loss.
Level 1 uses a three-gear **12:8:10** external train. Level 2 expands the
puzzle to five coupled gears with **12:10:8:6:9** teeth. Turning any gear
drives the rest of its train at the matching inverse ratios; align every
brass index marker in the active level to synchronize it. The HUD confirms the
lock and the central pin glows when alignment is reached.
Aligning Level 1 opens the vault with retracting deadbolts and sliding panels,
then shows a transition banner before Level 2 begins. The gear train resets for
Level 2; synchronize all five gears to open the final door and win.
The browser synthesizes mechanical ticks, gear clicks, and the bolt-unlock cue
with Web Audio after the first key or canvas interaction. Hazard gameplay can
trigger its zap effect through `window.clockWorkDoors.playHazardZap()`; entering
the `LOSE` state also plays the zap cue.
The browser state machine starts at `START`; gameplay code can advance it with
`window.clockWorkDoors.transitionTo("LEVEL2")`, `"WIN"`, or `"LOSE"` as allowed
by the current state. Invalid transitions are rejected.

## Project structure

- `project.godot` - Godot project settings and main-scene entry point.
- `scenes/main.tscn` - Empty 2D root scene for future game development.
- `index.html` - Single-canvas browser game with its start screen and HUD.
- `style.css` - Brass-and-mahogany clock tower arena and HUD styling.
- `game.js` - Browser loop, state machine, and procedural gear/dial vault rendering with alignment targets.
