(() => {
  const GameState = Object.freeze({
    START: "START",
    LEVEL1: "LEVEL1",
    LEVEL2: "LEVEL2",
    WIN: "WIN",
    LOSE: "LOSE",
  });

  const transitions = new Map([
    [GameState.START, [GameState.LEVEL1]],
    [GameState.LEVEL1, [GameState.LEVEL2, GameState.WIN, GameState.LOSE]],
    [GameState.LEVEL2, [GameState.WIN, GameState.LOSE]],
    [GameState.WIN, [GameState.START]],
    [GameState.LOSE, [GameState.START]],
  ]);

  const presentation = {
    [GameState.START]: {
      label: "Ready",
      objective: "Press Enter to start",
      controls: "Enter / Space",
      title: "CLOCK WORK DOORS",
      subtitle: "Press Enter or Space to begin",
    },
    [GameState.LEVEL1]: {
      label: "Level 1",
      objective: "Gameplay setup in progress",
      controls: "Controls TBD",
      title: "LEVEL 1",
      subtitle: "The clock tower awaits",
    },
    [GameState.LEVEL2]: {
      label: "Level 2",
      objective: "Gameplay setup in progress",
      controls: "Controls TBD",
      title: "LEVEL 2",
      subtitle: "The clock tower awaits",
    },
    [GameState.WIN]: {
      label: "Victory",
      objective: "Press Enter to return to start",
      controls: "Enter",
      title: "YOU WIN",
      subtitle: "Press Enter to return to the start",
    },
    [GameState.LOSE]: {
      label: "Defeat",
      objective: "Press Enter to return to start",
      controls: "Enter",
      title: "GAME OVER",
      subtitle: "Press Enter to return to the start",
    },
  };

  const canvas = document.getElementById("game-canvas");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Game canvas #game-canvas was not found.");
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("A 2D canvas rendering context is not available.");
  }

  const statusValue = document.getElementById("status-value");
  const objectiveValue = document.getElementById("objective-value");
  const controlsValue = document.getElementById("controls-value");
  if (!statusValue || !objectiveValue || !controlsValue) {
    throw new Error("One or more HUD value elements are missing.");
  }

  let currentState = GameState.START;
  let previousTimestamp = null;
  let stateElapsed = 0;
  let viewWidth = 0;
  let viewHeight = 0;

  function transitionTo(nextState) {
    if (!Object.values(GameState).includes(nextState)) {
      throw new Error(`Unknown game state: ${nextState}`);
    }

    if (!transitions.get(currentState).includes(nextState)) {
      throw new Error(`Invalid game state transition: ${currentState} -> ${nextState}`);
    }

    currentState = nextState;
    stateElapsed = 0;
    updateHud();
  }

  function updateHud() {
    const statePresentation = presentation[currentState];
    statusValue.textContent = statePresentation.label;
    objectiveValue.textContent = statePresentation.objective;
    controlsValue.textContent = statePresentation.controls;
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    viewWidth = bounds.width;
    viewHeight = bounds.height;
    canvas.width = Math.max(1, Math.round(viewWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(viewHeight * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function update(deltaTime) {
    stateElapsed += deltaTime;

    switch (currentState) {
      case GameState.START:
      case GameState.LEVEL1:
      case GameState.LEVEL2:
      case GameState.WIN:
      case GameState.LOSE:
        break;
      default:
        throw new Error(`Cannot update unknown game state: ${currentState}`);
    }
  }

  function render() {
    context.clearRect(0, 0, viewWidth, viewHeight);

    const statePresentation = presentation[currentState];
    const centerX = viewWidth / 2;
    const centerY = viewHeight / 2;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "rgb(0 0 0 / 75%)";
    context.shadowBlur = 12;
    context.fillStyle = "#eed08a";
    const titleSize = Math.max(22, Math.min(viewWidth * 0.045, 42));
    context.font = `700 ${titleSize}px Georgia, serif`;
    context.fillText(statePresentation.title, centerX, centerY - 14);
    context.shadowBlur = 5;
    context.fillStyle = "#f0e5cf";
    context.font = "500 1rem 'Segoe UI', sans-serif";
    context.fillText(statePresentation.subtitle, centerX, centerY + 28);
    context.shadowBlur = 0;
  }

  function frame(timestamp) {
    const deltaTime = previousTimestamp === null
      ? 0
      : Math.min((timestamp - previousTimestamp) / 1000, 0.1);
    previousTimestamp = timestamp;

    update(deltaTime);
    render();
    requestAnimationFrame(frame);
  }

  function handleKeyDown(event) {
    const isStartKey = event.code === "Enter" || event.code === "Space";
    if (!isStartKey) {
      return;
    }

    if (currentState === GameState.START) {
      event.preventDefault();
      transitionTo(GameState.LEVEL1);
    } else if (currentState === GameState.WIN || currentState === GameState.LOSE) {
      event.preventDefault();
      transitionTo(GameState.START);
    }
  }

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  window.clockWorkDoors = Object.freeze({
    states: GameState,
    getState: () => currentState,
    getStateElapsed: () => stateElapsed,
    transitionTo,
  });

  resizeCanvas();
  updateHud();
  requestAnimationFrame(frame);
})();
