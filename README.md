# G0025: Clock Work Doors

A 2D clockwork puzzle project with a playable browser edition and a minimal
Godot 4 project shell. The browser game runs directly from `index.html`; it
does not require a build step or external packages. The Godot project currently
contains only an empty main scene.

## Requirements

- **Browser game:** a modern browser with HTML Canvas and JavaScript. Web Audio
  is optional; the game remains playable when audio is unavailable.
- **Godot project:** Godot 4.x.

## Run the game

### Browser

Open `index.html` in a browser. Use the start screen to review the objective and
controls, then select **Start game** or press **Enter** or **Space**.

### Godot

1. Open Godot and select **Import**.
2. Choose this repository's `project.godot` file.
3. Open the project and run the main scene with **F6**, or run the project with
   **F5**.

The Godot scene is a placeholder root node; gameplay is currently implemented
in the browser edition.

## Controls

| Action | Control |
| --- | --- |
| Start the game | **Start game**, **Enter**, or **Space** |
| Move the engineer | **WASD** or **Arrow keys** |
| Rotate a nearby gear one tooth | **Q** or **E** |
| Rotate a nearby gear clockwise | Left-click the gear |
| Start a new run after a result | **Restart game**, **Enter**, or **Space** |

Movement is restricted to the arena. Gear rotation requires the engineer to be
within interaction range; clicking a distant gear does not rotate it.

## Levels and objectives

- **Level 1:** Follow the built-in three-step tutorial and align the index
  marks on the three coupled gears. The train uses **12:8:10** teeth. Solving
  it opens the first door and starts the transition to Level 2.
- **Level 2:** Align all five coupled gears (**12:10:8:6:9**) while avoiding
  two sweeping pendulum blades and staggered steam vents. Solving the train
  opens the final door and wins the run.

Turning any gear drives the rest of its train at the corresponding gear-mesh
ratios. The HUD shows the level, score, elapsed run time, synchronized gear
count, and integrity. The Level 2 synchronization counter pulses on the final
move before the five-gear train aligns. Win and lose screens show the final
score.

## Score, timer, and integrity

- Each opened level door awards **100 points per synchronized mechanism**:
  Level 1 awards 300 points and Level 2 awards 500 points, for 800 points on a
  complete run.
- The **MM:SS** timer starts with Level 1, continues through the level
  transition, and stops on a win or loss. Starting a new run resets the timer
  and score.
- Integrity begins at **100** and resets to 100 at the start of Level 2. A
  hazard hit costs **25** integrity; four hits cause a loss. Each hit grants
  **1.5 seconds** of protection from further damage.

## Hazard timing

- Pendulum blades complete a sweep every **5.2 seconds**.
- Steam vents use a **4.4-second** cycle and alternate their timing. Each vent
  gives a **0.9-second warning** before a **1-second active burst**; only an
  active jet can cause damage.

The game generates its mechanical ticks, gear clicks, hazard zaps, and door
unlock sound with Web Audio after the first keyboard, canvas, or button
interaction. Audio is not required for gameplay.

## Browser diagnostics API

After the page loads, `window.clockWorkDoors` exposes game state and layout
information for debugging:

```js
window.clockWorkDoors.getState();
window.clockWorkDoors.getMechanisms();
window.clockWorkDoors.getHazards();
window.clockWorkDoors.getSynchronizedMechanismCount();
```

Additional getters expose current level and score, run and state elapsed time,
integrity and remaining hazard protection, player position, arena bounds,
mechanism layouts and gear meshes, synchronization targets and status, nearby
mechanisms, tutorial step, door progress, hazard state, and audio state.
`playHazardZap()` plays the hazard sound effect. The available state names are
`START`, `LEVEL1`, `LEVEL_TRANSITION`, `LEVEL2`, `WIN`, and `LOSE`.

`transitionTo(state)` is available for testing state transitions. Only
transitions allowed by the current state are accepted; invalid transitions
throw an error.

## Project structure

- `project.godot` - Godot project settings and main-scene entry point.
- `scenes/main.tscn` - Empty Godot 2D root scene.
- `index.html` - Browser canvas, start screen, result screens, and HUD.
- `style.css` - Arena, HUD, overlays, and responsive styling.
- `game.js` - Browser game loop, state machine, puzzles, hazards, audio, and
  procedural rendering.
