(() => {
  const GameState = Object.freeze({
    START: "START",
    LEVEL1: "LEVEL1",
    LEVEL_TRANSITION: "LEVEL_TRANSITION",
    LEVEL2: "LEVEL2",
    WIN: "WIN",
    LOSE: "LOSE",
  });

  const transitions = new Map([
    [GameState.START, [GameState.LEVEL1]],
    [GameState.LEVEL1, [
      GameState.LEVEL_TRANSITION,
      GameState.LEVEL2,
      GameState.WIN,
      GameState.LOSE,
    ]],
    [GameState.LEVEL_TRANSITION, [GameState.LEVEL2]],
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
      objective: "Move near a gear to rotate",
      controls: "WASD / Arrows",
      title: "LEVEL 1",
      subtitle: "The clock tower awaits",
    },
    [GameState.LEVEL2]: {
      label: "Level 2",
      objective: "Align gears and dodge hazards",
      controls: "WASD / Arrows",
      title: "LEVEL 2",
      subtitle: "Beware the pendulum and steam",
    },
    [GameState.LEVEL_TRANSITION]: {
      label: "Transition",
      objective: "The next mechanism is opening",
      controls: "Preparing Level 2",
      title: "PASSAGE OPEN",
      subtitle: "A new mechanism awaits",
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
  const levelValue = document.getElementById("level-value");
  const scoreValue = document.getElementById("score-value");
  const timerValue = document.getElementById("timer-value");
  const synchronizedStat = document.getElementById("synchronized-stat");
  const synchronizedValue = document.getElementById("synchronized-value");
  const startScreen = document.getElementById("start-screen");
  const startButton = document.getElementById("start-button");
  const outcomeScreen = document.getElementById("outcome-screen");
  const outcomeTitle = document.getElementById("outcome-title");
  const outcomeMessage = document.getElementById("outcome-message");
  const finalScoreValue = document.getElementById("final-score-value");
  const restartButton = document.getElementById("restart-button");
  const integrityDisplay = document.getElementById("integrity-display");
  const integrityMeter = document.getElementById("integrity-meter");
  const integrityValue = document.getElementById("integrity-value");
  const tutorialCallout = document.getElementById("tutorial-callout");
  const tutorialStepLabel = document.getElementById("tutorial-step-label");
  const tutorialMessage = document.getElementById("tutorial-message");
  if (
    !statusValue
    || !objectiveValue
    || !controlsValue
    || !levelValue
    || !scoreValue
    || !timerValue
    || !(synchronizedStat instanceof HTMLElement)
    || !synchronizedValue
    || !(startScreen instanceof HTMLElement)
    || !(startButton instanceof HTMLButtonElement)
    || !(outcomeScreen instanceof HTMLElement)
    || !outcomeTitle
    || !outcomeMessage
    || !finalScoreValue
    || !(restartButton instanceof HTMLButtonElement)
    || !integrityDisplay
    || !(integrityMeter instanceof HTMLProgressElement)
    || !integrityValue
    || !tutorialCallout
    || !tutorialStepLabel
    || !tutorialMessage
  ) {
    throw new Error("One or more start screen, result screen, HUD, or tutorial elements are missing.");
  }

  const maximumIntegrity = 100;
  const hazardIntegrityPenalty = 25;
  const hazardInvulnerabilityDuration = 1.5;
  const pointsPerSynchronizedMechanism = 100;
  const fullTurn = Math.PI * 2;
  const synchronizationTolerance = (4 * Math.PI) / 180;
  let currentState = GameState.START;
  let currentLevel = 1;
  let previousTimestamp = null;
  let stateElapsed = 0;
  let runElapsed = 0;
  let score = 0;
  let viewWidth = 0;
  let viewHeight = 0;
  let doorTriggered = false;
  let doorOpenProgress = 0;
  let integrity = maximumIntegrity;
  let hazardInvulnerabilityRemaining = 0;
  let tutorialStep = -1;
  let tutorialHasRotated = false;
  const doorOpenDuration = 2.8;
  const levelTransitionDuration = 2.4;
  const pendulumBlades = [
    {
      id: "left",
      pivotXRatio: 0.31,
      pivotYRatio: 0.14,
      amplitude: 0.55,
      period: 5.2,
      phase: -Math.PI / 2,
    },
    {
      id: "right",
      pivotXRatio: 0.69,
      pivotYRatio: 0.14,
      amplitude: 0.55,
      period: 5.2,
      phase: Math.PI / 2,
    },
  ];
  const steamVentPeriod = 4.4;
  const steamVentWarningDuration = 0.9;
  const steamVentActiveDuration = 1;
  const steamVents = [
    { id: "left", xRatio: 0.2, phaseOffset: 0 },
    { id: "right", xRatio: 0.8, phaseOffset: steamVentPeriod / 2 },
  ];
  let audioContext = null;
  let audioResumePending = false;
  let audioUnavailableReported = false;
  let nextMechanicalTick = 0;
  const pressedKeys = new Set();
  const levelOnePuzzle = {
    mechanisms: [
      { id: "left", toothCount: 12, rotation: 0, xRatio: 0.19, yRatio: 0.79, sizeRatio: 1 },
      { id: "center", toothCount: 8, rotation: 0, xRatio: 0.5, yRatio: 0.79, sizeRatio: 0.72 },
      { id: "right", toothCount: 10, rotation: 0, xRatio: 0.81, yRatio: 0.79, sizeRatio: 0.78 },
    ],
    gearMeshes: [
      { first: "left", second: "center", type: "external" },
      { first: "center", second: "right", type: "external" },
    ],
  };
  const levelTwoPuzzle = {
    mechanisms: [
      { id: "left", toothCount: 12, rotation: 0, xRatio: 0.13, yRatio: 0.79, sizeRatio: 0.62 },
      {
        id: "inner-left",
        toothCount: 10,
        rotation: 0,
        xRatio: 0.315,
        yRatio: 0.79,
        sizeRatio: 0.68,
      },
      { id: "center", toothCount: 8, rotation: 0, xRatio: 0.5, yRatio: 0.79, sizeRatio: 0.74 },
      {
        id: "inner-right",
        toothCount: 6,
        rotation: 0,
        xRatio: 0.685,
        yRatio: 0.79,
        sizeRatio: 0.68,
      },
      { id: "right", toothCount: 9, rotation: 0, xRatio: 0.87, yRatio: 0.79, sizeRatio: 0.62 },
    ],
    gearMeshes: [
      { first: "left", second: "inner-left", type: "external" },
      { first: "inner-left", second: "center", type: "external" },
      { first: "center", second: "inner-right", type: "external" },
      { first: "inner-right", second: "right", type: "external" },
    ],
  };
  levelOnePuzzle.synchronizationTargets = createSynchronizationTargets(levelOnePuzzle, Math.PI / 2);
  levelTwoPuzzle.synchronizationTargets = createSynchronizationTargets(levelTwoPuzzle, Math.PI / 2);
  const levelPuzzles = {
    [GameState.LEVEL1]: levelOnePuzzle,
    [GameState.LEVEL2]: levelTwoPuzzle,
  };
  let activePuzzle = levelOnePuzzle;
  let mechanisms = activePuzzle.mechanisms;
  let gearMeshes = activePuzzle.gearMeshes;
  let synchronizationTargets = activePuzzle.synchronizationTargets;
  const levelOneTutorial = [
    {
      label: "TUTORIAL · STEP 1 OF 3",
      message: "Move to the glowing left gear with WASD or the arrow keys.",
      highlightedMechanisms: ["left"],
      hints: { left: "MOVE CLOSER" },
    },
    {
      label: "TUTORIAL · STEP 2 OF 3",
      message: "Turn it once with Q/E or click. Watch the other gears move.",
      highlightedMechanisms: ["left", "center", "right"],
      hints: {
        left: "TURN WITH Q / E",
        center: "MESHED GEAR",
        right: "MESHED GEAR",
      },
    },
    {
      label: "TUTORIAL · STEP 3 OF 3",
      message: "Turn any nearby gear until all three brass index markers align.",
      highlightedMechanisms: ["left", "center", "right"],
      hints: {
        left: "ALIGN MARKS",
        center: "ALIGN MARKS",
        right: "ALIGN MARKS",
      },
    },
    {
      label: "TUTORIAL COMPLETE",
      message: "All three gears are aligned. Watch the deadbolts retract and the door open.",
      highlightedMechanisms: [],
      hints: {},
    },
  ];
  const player = {
    x: null,
    y: null,
    facing: 1,
    moving: false,
  };

  function activatePuzzle(level) {
    const puzzle = levelPuzzles[level];
    if (!puzzle) {
      throw new Error(`No clockwork puzzle is configured for ${level}.`);
    }
    activePuzzle = puzzle;
    mechanisms = puzzle.mechanisms;
    gearMeshes = puzzle.gearMeshes;
    synchronizationTargets = puzzle.synchronizationTargets;
  }

  function resetPuzzle(puzzle) {
    for (const mechanism of puzzle.mechanisms) {
      mechanism.rotation = 0;
    }
  }

  function transitionTo(nextState) {
    if (!Object.values(GameState).includes(nextState)) {
      throw new Error(`Unknown game state: ${nextState}`);
    }

    if (!transitions.get(currentState).includes(nextState)) {
      throw new Error(`Invalid game state transition: ${currentState} -> ${nextState}`);
    }

    currentState = nextState;
    stateElapsed = 0;
    pressedKeys.clear();
    if (nextState === GameState.START) {
      activatePuzzle(GameState.LEVEL1);
      resetPuzzle(levelOnePuzzle);
      resetPuzzle(levelTwoPuzzle);
      currentLevel = 1;
      runElapsed = 0;
      score = 0;
      doorTriggered = false;
      doorOpenProgress = 0;
      integrity = maximumIntegrity;
      hazardInvulnerabilityRemaining = 0;
      nextMechanicalTick = 0;
      tutorialStep = -1;
      tutorialHasRotated = false;
      player.x = viewWidth * 0.4;
      player.y = viewHeight * 0.91;
      player.facing = 1;
    }
    if (nextState === GameState.LEVEL2) {
      activatePuzzle(GameState.LEVEL2);
      resetPuzzle(activePuzzle);
      currentLevel = 2;
      doorTriggered = false;
      doorOpenProgress = 0;
      integrity = maximumIntegrity;
      hazardInvulnerabilityRemaining = 0;
      player.x = viewWidth * 0.5;
      player.y = viewHeight * 0.91;
      player.facing = 1;
    }
    if (nextState === GameState.LEVEL1) {
      tutorialStep = 0;
      tutorialHasRotated = false;
    } else if (nextState !== GameState.START) {
      tutorialStep = -1;
      tutorialHasRotated = false;
    }
    if (nextState === GameState.LEVEL1 || nextState === GameState.LEVEL2) {
      nextMechanicalTick = 0;
    }
    if (nextState === GameState.LOSE) {
      playHazardZap();
    }
    updateHud();
    updateTutorial();
    if (nextState === GameState.WIN || nextState === GameState.LOSE) {
      restartButton.focus({ preventScroll: true });
    }
  }

  function updateHud() {
    const statePresentation = presentation[currentState];
    statusValue.textContent = statePresentation.label;
    objectiveValue.textContent = statePresentation.objective;
    controlsValue.textContent = statePresentation.controls;
    startScreen.hidden = currentState !== GameState.START;
    const hasOutcome = currentState === GameState.WIN || currentState === GameState.LOSE;
    outcomeScreen.hidden = !hasOutcome;
    if (hasOutcome) {
      const didWin = currentState === GameState.WIN;
      outcomeScreen.dataset.result = didWin ? "win" : "lose";
      outcomeTitle.textContent = didWin ? "VAULT OPENED" : "INTEGRITY DEPLETED";
      outcomeMessage.textContent = didWin
        ? "The final clockwork door is open. Excellent work."
        : "The engineer is out of integrity. Restart and try the hazards again.";
      finalScoreValue.textContent = score.toLocaleString("en-US");
    }
    updateLiveHud();
    updateIntegrityHud();
  }

  function updateLiveHud() {
    const levelText = `${currentLevel}`;
    const scoreText = score.toLocaleString("en-US");
    const timeText = formatElapsedTime(runElapsed);
    const synchronizedCount = getSynchronizedMechanismCount();
    const synchronizedText = `${synchronizedCount} / ${mechanisms.length}`;
    const nearSync = isOneTurnFromSynchronization(synchronizedCount);
    if (levelValue.textContent !== levelText) {
      levelValue.textContent = levelText;
    }
    if (scoreValue.textContent !== scoreText) {
      scoreValue.textContent = scoreText;
    }
    if (timerValue.textContent !== timeText) {
      timerValue.textContent = timeText;
    }
    if (synchronizedValue.textContent !== synchronizedText) {
      synchronizedValue.textContent = synchronizedText;
    }
    const nearSyncState = `${nearSync}`;
    if (synchronizedStat.dataset.nearSync !== nearSyncState) {
      synchronizedStat.dataset.nearSync = nearSyncState;
    }
  }

  function formatElapsedTime(elapsed) {
    const totalSeconds = Math.floor(elapsed);
    const minutes = `${Math.floor(totalSeconds / 60)}`.padStart(2, "0");
    const seconds = `${totalSeconds % 60}`.padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function updateIntegrityHud() {
    integrityMeter.value = integrity;
    integrityMeter.textContent = `${integrity}%`;
    integrityMeter.setAttribute("aria-valuetext", `${integrity} percent`);
    integrityValue.textContent = `${integrity}%`;
    integrityDisplay.dataset.state = integrity <= 25
      ? "critical"
      : integrity <= 50
        ? "warning"
        : "healthy";
  }

  function isPlaying() {
    return currentState === GameState.LEVEL1 || currentState === GameState.LEVEL2;
  }

  function canInteract() {
    return isPlaying() && !doorTriggered;
  }

  function getCurrentTutorialStep() {
    return currentState === GameState.LEVEL1 && tutorialStep >= 0
      ? levelOneTutorial[tutorialStep]
      : null;
  }

  function updateTutorialPanel() {
    const step = getCurrentTutorialStep();
    const hidden = step === null;
    if (tutorialCallout.hidden !== hidden) {
      tutorialCallout.hidden = hidden;
    }
    if (step) {
      if (tutorialStepLabel.textContent !== step.label) {
        tutorialStepLabel.textContent = step.label;
      }
      if (tutorialMessage.textContent !== step.message) {
        tutorialMessage.textContent = step.message;
      }
    }
  }

  function updateTutorial() {
    if (currentState === GameState.LEVEL1) {
      if (tutorialStep === 0 && getNearbyMechanism()?.id === "left") {
        tutorialStep = 1;
      } else if (tutorialStep === 1 && tutorialHasRotated) {
        tutorialStep = 2;
      } else if (tutorialStep === 2 && isSynchronized()) {
        tutorialStep = 3;
      }
    }
    updateTutorialPanel();
  }

  function getMechanismLayout() {
    const gearRadius = Math.min(Math.min(viewWidth, viewHeight) * 0.095, 64);
    return mechanisms.map((mechanism) => ({
      ...mechanism,
      x: viewWidth * mechanism.xRatio,
      y: viewHeight * mechanism.yRatio,
      radius: gearRadius * mechanism.sizeRatio,
    }));
  }

  function getGearMeshes() {
    return gearMeshes.map((mesh) => {
      const first = mechanisms.find((mechanism) => mechanism.id === mesh.first);
      const second = mechanisms.find((mechanism) => mechanism.id === mesh.second);
      if (!first || !second) {
        throw new Error(`Gear mesh references an unknown mechanism: ${mesh.first}, ${mesh.second}`);
      }

      return {
        ...mesh,
        ratio: (mesh.type === "external" ? -1 : 1) * first.toothCount / second.toothCount,
      };
    });
  }

  function getPendulumLayout() {
    const centerMechanism = mechanisms.find((mechanism) => mechanism.id === "center");
    if (!centerMechanism) {
      throw new Error("The active clockwork puzzle requires a center mechanism.");
    }
    const pendulumPivotY = pendulumBlades[0].pivotYRatio;
    const pivotToCenterX = Math.abs(centerMechanism.xRatio - pendulumBlades[0].pivotXRatio);
    const length = Math.hypot(
      viewHeight * (centerMechanism.yRatio - pendulumPivotY),
      viewWidth * pivotToCenterX,
    );
    const shortSide = Math.min(viewWidth, viewHeight);
    const bladeLength = Math.max(30, shortSide * 0.17);
    const bladeThickness = Math.max(5, shortSide * 0.018);

    return pendulumBlades.map((blade) => {
      const pivot = {
        x: viewWidth * blade.pivotXRatio,
        y: viewHeight * blade.pivotYRatio,
      };
      const edgeClearance = Math.min(pivot.x, viewWidth - pivot.x) - bladeLength / 2;
      const angleLimit = Math.asin(Math.min(0.95, Math.max(0, edgeClearance) / length));
      const amplitude = Math.min(blade.amplitude, angleLimit);
      const angle = Math.sin((stateElapsed / blade.period) * Math.PI * 2 + blade.phase)
        * amplitude;
      const tip = {
        x: pivot.x + Math.sin(angle) * length,
        y: pivot.y + Math.cos(angle) * length,
      };
      const halfBlade = bladeLength / 2;
      const perpendicular = { x: Math.cos(angle), y: -Math.sin(angle) };

      return {
        ...blade,
        angle,
        pivot,
        tip,
        bladeStart: {
          x: tip.x - perpendicular.x * halfBlade,
          y: tip.y - perpendicular.y * halfBlade,
        },
        bladeEnd: {
          x: tip.x + perpendicular.x * halfBlade,
          y: tip.y + perpendicular.y * halfBlade,
        },
        bladeLength,
        bladeThickness,
      };
    });
  }

  function getSteamVentLayout() {
    const shortSide = Math.min(viewWidth, viewHeight);
    const baseY = viewHeight * 0.93;
    const steamHeight = viewHeight * 0.3;
    const ventWidth = Math.max(28, shortSide * 0.09);

    return steamVents.map((vent) => {
      const cycleTime = (stateElapsed + vent.phaseOffset) % steamVentPeriod;
      const status = cycleTime < steamVentWarningDuration
        ? "warning"
        : cycleTime < steamVentWarningDuration + steamVentActiveDuration
          ? "active"
          : "idle";

      return {
        ...vent,
        x: viewWidth * vent.xRatio,
        baseY,
        topY: baseY - steamHeight,
        width: ventWidth,
        status,
        cycleTime,
      };
    });
  }

  function getLevelTwoHazards() {
    return {
      pendulums: getPendulumLayout(),
      steamVents: getSteamVentLayout(),
    };
  }

  function closestPointOnSegment(pointX, pointY, start, end) {
    const segmentX = end.x - start.x;
    const segmentY = end.y - start.y;
    const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;
    const projection = Math.max(
      0,
      Math.min(
        1,
        ((pointX - start.x) * segmentX + (pointY - start.y) * segmentY)
          / segmentLengthSquared,
      ),
    );
    const nearestX = start.x + projection * segmentX;
    const nearestY = start.y + projection * segmentY;
    return {
      x: nearestX,
      y: nearestY,
      distance: Math.hypot(pointX - nearestX, pointY - nearestY),
    };
  }

  function getEngineerHitbox() {
    const { width, height } = getPlayerSize();
    return {
      left: player.x - width * 0.42,
      right: player.x + width * 0.42,
      top: player.y - height * 0.42,
      bottom: player.y + height * 0.45,
    };
  }

  function segmentIntersectsRectangle(start, end, rectangle) {
    let minimumTime = 0;
    let maximumTime = 1;
    const axes = [
      {
        origin: start.x,
        direction: end.x - start.x,
        minimum: rectangle.left,
        maximum: rectangle.right,
      },
      {
        origin: start.y,
        direction: end.y - start.y,
        minimum: rectangle.top,
        maximum: rectangle.bottom,
      },
    ];

    for (const axis of axes) {
      if (Math.abs(axis.direction) < 0.000001) {
        if (axis.origin < axis.minimum || axis.origin > axis.maximum) {
          return false;
        }
        continue;
      }

      let entry = (axis.minimum - axis.origin) / axis.direction;
      let exit = (axis.maximum - axis.origin) / axis.direction;
      if (entry > exit) {
        [entry, exit] = [exit, entry];
      }
      minimumTime = Math.max(minimumTime, entry);
      maximumTime = Math.min(maximumTime, exit);
      if (minimumTime > maximumTime) {
        return false;
      }
    }

    return true;
  }

  function getHazardCollision() {
    const hitbox = getEngineerHitbox();
    const hazards = getLevelTwoHazards();

    for (const pendulum of hazards.pendulums) {
      const bladeReach = pendulum.bladeThickness / 2;
      if (
        segmentIntersectsRectangle(pendulum.bladeStart, pendulum.bladeEnd, {
          left: hitbox.left - bladeReach,
          right: hitbox.right + bladeReach,
          top: hitbox.top - bladeReach,
          bottom: hitbox.bottom + bladeReach,
        })
      ) {
        const closestPoint = closestPointOnSegment(
          player.x,
          player.y,
          pendulum.bladeStart,
          pendulum.bladeEnd,
        );
        return { ...closestPoint, type: "blade", id: pendulum.id };
      }
    }

    for (const vent of hazards.steamVents) {
      if (
        vent.status === "active"
        && hitbox.right >= vent.x - vent.width * 0.42
        && hitbox.left <= vent.x + vent.width * 0.42
        && hitbox.bottom >= vent.topY
        && hitbox.top <= vent.baseY
      ) {
        return { x: vent.x, y: player.y, type: "steam", id: vent.id };
      }
    }

    return null;
  }

  function applyHazardHit(collision) {
    integrity = Math.max(0, integrity - hazardIntegrityPenalty);
    hazardInvulnerabilityRemaining = hazardInvulnerabilityDuration;
    const offsetX = player.x - collision.x;
    const offsetY = player.y - collision.y;
    const distance = Math.hypot(offsetX, offsetY);
    const fallbackDirection = collision.id === "left" ? 1 : -1;
    const directionX = distance > 0.001 ? offsetX / distance : fallbackDirection;
    const directionY = distance > 0.001 ? offsetY / distance : -0.15;
    const knockbackDistance = Math.max(40, Math.min(80, Math.min(viewWidth, viewHeight) * 0.14));

    player.x += directionX * knockbackDistance;
    player.y += directionY * knockbackDistance;
    clampPlayerToArena();
    player.moving = false;
    pressedKeys.clear();
    updateIntegrityHud();

    if (integrity === 0) {
      transitionTo(GameState.LOSE);
    } else {
      playHazardZap();
    }
  }

  function getSynchronizationTargets() {
    return synchronizationTargets.map((target) => ({ ...target }));
  }

  function getSynchronizedMechanismCount() {
    let synchronizedCount = 0;
    for (const target of synchronizationTargets) {
      const mechanism = mechanisms.find((item) => item.id === target.id);
      if (!mechanism) {
        throw new Error(`Sync target references an unknown mechanism: ${target.id}`);
      }

      const difference = shortestAngleDifference(mechanism.rotation, target.rotation);
      if (Math.abs(difference) <= synchronizationTolerance) {
        synchronizedCount += 1;
      }
    }
    return synchronizedCount;
  }

  function isSynchronized() {
    return getSynchronizedMechanismCount() === synchronizationTargets.length;
  }

  function isOneTurnFromSynchronization(synchronizedCount) {
    if (
      currentState !== GameState.LEVEL2
      || mechanisms.length !== 5
      || doorTriggered
      || synchronizedCount === mechanisms.length
    ) {
      return false;
    }

    return mechanisms.some((mechanism) => (
      [-1, 1].some((direction) => wouldSynchronizeAfterTurn(mechanism, direction))
    ));
  }

  function wouldSynchronizeAfterTurn(mechanism, direction) {
    const changes = getGearRotationChanges(mechanism, direction);
    return synchronizationTargets.every((target) => {
      const currentMechanism = mechanisms.find((item) => item.id === target.id);
      if (!currentMechanism) {
        throw new Error(`Sync target references an unknown mechanism: ${target.id}`);
      }

      const nextRotation = normalizeAngle(
        currentMechanism.rotation + (changes.get(target.id) ?? 0),
      );
      const difference = shortestAngleDifference(nextRotation, target.rotation);
      return Math.abs(difference) <= synchronizationTolerance;
    });
  }

  function getNearbyMechanism() {
    const playerReach = getPlayerSize().width * 1.1 + 20;
    let nearest = null;
    let nearestDistance = Infinity;

    for (const mechanism of getMechanismLayout()) {
      const distance = Math.hypot(player.x - mechanism.x, player.y - mechanism.y);
      if (distance <= mechanism.radius + playerReach && distance < nearestDistance) {
        nearest = mechanism;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function updateInteractionHud() {
    if (!isPlaying()) {
      return;
    }
    const nearbyMechanism = getNearbyMechanism();
    const objective = doorTriggered
      ? "Clockwork door opening"
      : isSynchronized()
        ? "Synchronized! Lock pin engaged"
        : currentState === GameState.LEVEL2
          ? nearbyMechanism
            ? "Gear: Q/E or click; dodge hazards"
            : "Dodge blades and steam; reach a gear"
          : nearbyMechanism
            ? "Nearby gear: Q/E or click"
            : "Move near a gear to rotate";
    if (objectiveValue.textContent !== objective) {
      objectiveValue.textContent = objective;
    }
    if (doorTriggered && controlsValue.textContent !== "Opening...") {
      controlsValue.textContent = "Opening...";
    }
  }

  function rotateMechanism(mechanism, direction) {
    const target = mechanisms.find((item) => item.id === mechanism.id);
    if (!target) {
      throw new Error(`Unknown clockwork mechanism: ${mechanism.id}`);
    }

    for (const [mechanismId, delta] of getGearRotationChanges(target, direction)) {
      const item = mechanisms.find((candidate) => candidate.id === mechanismId);
      if (!item) {
        throw new Error(`Gear mesh references an unknown mechanism: ${mechanismId}`);
      }
      item.rotation = normalizeAngle(item.rotation + delta);
    }
    if (currentState === GameState.LEVEL1 && tutorialStep === 1 && target.id === "left") {
      tutorialHasRotated = true;
    }
    playGearClick();
    updateTutorial();
    updateInteractionHud();
  }

  function getGearRotationChanges(target, direction) {
    const targetDelta = (direction * fullTurn) / target.toothCount;
    const changes = new Map([[target.id, targetDelta]]);
    const pending = [{ id: target.id, delta: targetDelta }];
    const visited = new Set([target.id]);

    while (pending.length > 0) {
      const current = pending.shift();
      const currentGear = mechanisms.find((item) => item.id === current.id);
      if (!currentGear) {
        throw new Error(`Gear mesh references an unknown mechanism: ${current.id}`);
      }

      for (const mesh of gearMeshes) {
        const followerId = mesh.first === current.id
          ? mesh.second
          : mesh.second === current.id
            ? mesh.first
            : null;
        if (followerId === null || visited.has(followerId)) {
          continue;
        }

        const follower = mechanisms.find((item) => item.id === followerId);
        if (!follower) {
          throw new Error(`Gear mesh references an unknown mechanism: ${followerId}`);
        }
        const meshDirection = mesh.type === "external" ? -1 : 1;
        const followerDelta = (
          meshDirection * current.delta * currentGear.toothCount
        ) / follower.toothCount;
        changes.set(followerId, followerDelta);
        visited.add(followerId);
        pending.push({ id: followerId, delta: followerDelta });
      }
    }
    return changes;
  }

  function activateAudio() {
    if (typeof window.AudioContext !== "function") {
      if (!audioUnavailableReported) {
        console.warn("Web Audio is unavailable; game sound effects are disabled.");
        audioUnavailableReported = true;
      }
      return;
    }
    if (!audioContext) {
      audioContext = new window.AudioContext();
    }
    if (audioContext.state === "suspended" && !audioResumePending) {
      audioResumePending = true;
      audioContext.resume()
        .then(() => {
          audioResumePending = false;
        })
        .catch((error) => {
          audioResumePending = false;
          console.error("Unable to resume game audio:", error);
        });
    }
  }

  function playTone(type, frequency, endFrequency, duration, volume, delay = 0) {
    if (!audioContext || audioContext.state === "closed") {
      return;
    }

    const startTime = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(audioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
  }

  function playMechanicalTick() {
    playTone("sine", 360, 185, 0.045, 0.035);
    playTone("square", 1650, 920, 0.018, 0.012, 0.002);
  }

  function playGearClick() {
    playTone("triangle", 620, 210, 0.075, 0.055);
    playTone("sine", 1120, 390, 0.045, 0.018, 0.004);
  }

  function playHazardZap() {
    playTone("sawtooth", 980, 75, 0.22, 0.07);
    playTone("square", 180, 640, 0.16, 0.035, 0.025);
  }

  function playBoltUnlock() {
    playTone("triangle", 190, 92, 0.18, 0.075);
    playTone("triangle", 680, 280, 0.14, 0.035, 0.035);
    playTone("triangle", 155, 74, 0.21, 0.07, 0.15);
    playTone("sine", 520, 220, 0.18, 0.028, 0.2);
    playTone("triangle", 120, 55, 0.26, 0.065, 0.31);
  }

  function normalizeAngle(angle) {
    if (!Number.isFinite(angle)) {
      throw new Error("Cannot normalize a non-finite angle.");
    }

    const wrapped = angle % fullTurn;
    if (wrapped === 0) {
      return 0;
    }
    if (wrapped < 0) {
      const positive = wrapped + fullTurn;
      return positive >= fullTurn ? 0 : positive;
    }
    return wrapped >= fullTurn ? 0 : wrapped;
  }

  function shortestAngleDifference(angle, reference) {
    const difference = normalizeAngle(angle - reference);
    return difference >= Math.PI ? difference - fullTurn : difference;
  }

  function createSynchronizationTargets(puzzle, rootAngle) {
    const mechanismById = new Map(
      puzzle.mechanisms.map((mechanism) => [mechanism.id, mechanism]),
    );
    const root = puzzle.mechanisms[0];
    if (!root) {
      throw new Error("A clockwork puzzle must contain at least one mechanism.");
    }

    for (const mesh of puzzle.gearMeshes) {
      if (!mechanismById.has(mesh.first) || !mechanismById.has(mesh.second)) {
        throw new Error(`Gear mesh references an unknown mechanism: ${mesh.first}, ${mesh.second}`);
      }
    }

    const targetAngles = new Map([[root.id, rootAngle]]);
    const pending = [root.id];
    while (pending.length > 0) {
      const currentId = pending.shift();
      const current = mechanismById.get(currentId);
      for (const mesh of puzzle.gearMeshes) {
        const followerId = mesh.first === currentId
          ? mesh.second
          : mesh.second === currentId
            ? mesh.first
            : null;
        if (followerId === null || targetAngles.has(followerId)) {
          continue;
        }

        const follower = mechanismById.get(followerId);
        const ratio = (mesh.type === "external" ? -1 : 1)
          * current.toothCount
          / follower.toothCount;
        targetAngles.set(
          followerId,
          targetAngles.get(currentId) * ratio,
        );
        pending.push(followerId);
      }
    }

    if (targetAngles.size !== puzzle.mechanisms.length) {
      throw new Error("Every mechanism in a clockwork puzzle must be coupled to the train.");
    }

    return puzzle.mechanisms.map((mechanism) => ({
      id: mechanism.id,
      rotation: normalizeAngle(targetAngles.get(mechanism.id)),
    }));
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    viewWidth = bounds.width;
    viewHeight = bounds.height;
    canvas.width = Math.max(1, Math.round(viewWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(viewHeight * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    if (player.x === null || player.y === null) {
      player.x = viewWidth * 0.4;
      player.y = viewHeight * 0.91;
    }
    clampPlayerToArena();
    updateTutorial();
    updateInteractionHud();
  }

  function getPlayerSize() {
    const shortSide = Math.min(viewWidth, viewHeight);
    const width = Math.max(20, Math.min(36, shortSide * 0.055));
    return { width, height: width * 1.38 };
  }

  function getArenaBounds() {
    const shortSide = Math.min(viewWidth, viewHeight);
    const margin = Math.max(10, shortSide * 0.025);
    const frameWidth = Math.max(12, shortSide * 0.032);
    const playerSize = getPlayerSize();
    const insetX = margin + frameWidth + playerSize.width / 2;
    const insetY = margin + frameWidth + playerSize.height / 2;

    return {
      minX: insetX,
      maxX: Math.max(insetX, viewWidth - insetX),
      minY: insetY,
      maxY: Math.max(insetY, viewHeight - insetY),
    };
  }

  function clampPlayerToArena() {
    const bounds = getArenaBounds();
    player.x = Math.max(bounds.minX, Math.min(bounds.maxX, player.x));
    player.y = Math.max(bounds.minY, Math.min(bounds.maxY, player.y));
  }

  function update(deltaTime) {
    stateElapsed += deltaTime;
    if (
      currentState === GameState.LEVEL1
      || currentState === GameState.LEVEL_TRANSITION
      || currentState === GameState.LEVEL2
    ) {
      runElapsed += deltaTime;
    }
    player.moving = false;
    hazardInvulnerabilityRemaining = Math.max(0, hazardInvulnerabilityRemaining - deltaTime);

    if (isPlaying() && !doorTriggered && stateElapsed >= nextMechanicalTick) {
      playMechanicalTick();
      nextMechanicalTick = stateElapsed + 1;
    }

    if (isPlaying() && !doorTriggered && isSynchronized()) {
      doorTriggered = true;
      score += mechanisms.length * pointsPerSynchronizedMechanism;
      pressedKeys.clear();
      playBoltUnlock();
    }

    if (currentState === GameState.LEVEL2 && !doorTriggered && hazardInvulnerabilityRemaining === 0) {
      const collision = getHazardCollision();
      if (collision) {
        applyHazardHit(collision);
      }
    }

    if (doorTriggered && doorOpenProgress < 1) {
      doorOpenProgress = Math.min(1, doorOpenProgress + deltaTime / doorOpenDuration);
      if (doorOpenProgress === 1 && isPlaying()) {
        transitionTo(
          currentState === GameState.LEVEL1
            ? GameState.LEVEL_TRANSITION
            : GameState.WIN,
        );
      }
    }

    switch (currentState) {
      case GameState.START:
        break;
      case GameState.LEVEL1:
      case GameState.LEVEL2:
        if (!doorTriggered) {
          updatePlayer(deltaTime);
        }
        updateTutorial();
        updateInteractionHud();
        break;
      case GameState.LEVEL_TRANSITION:
        if (stateElapsed >= levelTransitionDuration) {
          transitionTo(GameState.LEVEL2);
        }
        break;
      case GameState.WIN:
      case GameState.LOSE:
        break;
      default:
        throw new Error(`Cannot update unknown game state: ${currentState}`);
    }
  }

  function updatePlayer(deltaTime) {
    const horizontal = Number(pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD"))
      - Number(pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA"));
    const vertical = Number(pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS"))
      - Number(pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW"));
    const magnitude = Math.hypot(horizontal, vertical);

    if (magnitude === 0) {
      return;
    }

    const speed = Math.min(viewWidth, viewHeight) * 0.42;
    player.x += (horizontal / magnitude) * speed * deltaTime;
    player.y += (vertical / magnitude) * speed * deltaTime;
    player.moving = true;
    if (horizontal !== 0) {
      player.facing = Math.sign(horizontal);
    }
    clampPlayerToArena();
  }

  function traceBeveledRect(x, y, width, height, bevel) {
    context.beginPath();
    context.moveTo(x + bevel, y);
    context.lineTo(x + width - bevel, y);
    context.lineTo(x + width, y + bevel);
    context.lineTo(x + width, y + height - bevel);
    context.lineTo(x + width - bevel, y + height);
    context.lineTo(x + bevel, y + height);
    context.lineTo(x, y + height - bevel);
    context.lineTo(x, y + bevel);
    context.closePath();
  }

  function drawRivet(x, y, radius) {
    const rivet = context.createRadialGradient(
      x - radius * 0.35,
      y - radius * 0.4,
      radius * 0.08,
      x,
      y,
      radius,
    );
    rivet.addColorStop(0, "#f1d38d");
    rivet.addColorStop(0.42, "#a97838");
    rivet.addColorStop(1, "#38241a");

    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = rivet;
    context.fill();
    context.strokeStyle = "rgb(17 11 8 / 90%)";
    context.lineWidth = Math.max(1, radius * 0.25);
    context.stroke();

    context.beginPath();
    context.moveTo(x - radius * 0.32, y);
    context.lineTo(x + radius * 0.32, y);
    context.strokeStyle = "rgb(39 24 16 / 85%)";
    context.lineWidth = Math.max(1, radius * 0.18);
    context.stroke();
  }

  function drawToothedGear(centerX, centerY, radius, toothCount, rotation, isNearby) {
    const rootRadius = radius * 0.82;
    const toothAngle = (Math.PI * 2) / toothCount;

    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.shadowColor = isNearby ? "rgb(238 179 82 / 90%)" : "rgb(0 0 0 / 75%)";
    context.shadowBlur = radius * (isNearby ? 0.38 : 0.18);
    context.beginPath();

    for (let tooth = 0; tooth < toothCount; tooth += 1) {
      const angle = tooth * toothAngle;
      const points = [
        [-0.5, rootRadius],
        [-0.34, rootRadius],
        [-0.24, radius],
        [0.24, radius],
        [0.34, rootRadius],
        [0.5, rootRadius],
      ];

      for (const [offset, pointRadius] of points) {
        const pointAngle = angle + offset * toothAngle;
        const x = Math.cos(pointAngle) * pointRadius;
        const y = Math.sin(pointAngle) * pointRadius;
        if (tooth === 0 && offset === -0.5) {
          context.moveTo(x, y);
        } else {
          context.lineTo(x, y);
        }
      }
    }

    context.closePath();
    const gearFace = context.createRadialGradient(
      -radius * 0.3,
      -radius * 0.35,
      radius * 0.05,
      0,
      0,
      radius,
    );
    gearFace.addColorStop(0, "#e0bd79");
    gearFace.addColorStop(0.42, "#947043");
    gearFace.addColorStop(0.78, "#4a3825");
    gearFace.addColorStop(1, "#231b14");
    context.fillStyle = gearFace;
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "#e2bd76";
    context.lineWidth = Math.max(1.5, radius * 0.045);
    context.stroke();

    context.beginPath();
    context.arc(0, 0, rootRadius * 0.72, 0, Math.PI * 2);
    context.strokeStyle = "rgb(36 25 17 / 88%)";
    context.lineWidth = Math.max(2, radius * 0.06);
    context.stroke();

    context.strokeStyle = "rgb(55 38 23 / 88%)";
    context.lineWidth = Math.max(2, radius * 0.09);
    context.lineCap = "round";
    for (let spoke = 0; spoke < 6; spoke += 1) {
      const angle = (Math.PI * 2 * spoke) / 6;
      context.beginPath();
      context.moveTo(Math.cos(angle) * radius * 0.18, Math.sin(angle) * radius * 0.18);
      context.lineTo(Math.cos(angle) * rootRadius * 0.67, Math.sin(angle) * rootRadius * 0.67);
      context.stroke();
    }

    const hub = context.createRadialGradient(
      -radius * 0.04,
      -radius * 0.05,
      radius * 0.02,
      0,
      0,
      radius * 0.2,
    );
    hub.addColorStop(0, "#f0d48f");
    hub.addColorStop(0.55, "#a97d43");
    hub.addColorStop(1, "#392719");
    context.beginPath();
    context.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
    context.fillStyle = hub;
    context.fill();
    context.strokeStyle = "#e0bd79";
    context.lineWidth = Math.max(1, radius * 0.035);
    context.stroke();

    context.beginPath();
    context.arc(0, 0, radius * 0.075, 0, Math.PI * 2);
    context.fillStyle = "#201a14";
    context.fill();
    context.strokeStyle = "rgb(241 211 141 / 75%)";
    context.lineWidth = Math.max(1, radius * 0.018);
    context.stroke();
    if (isNearby) {
      context.beginPath();
      context.arc(0, 0, radius * 1.19, 0, Math.PI * 2);
      context.strokeStyle = "#f0d18a";
      context.lineWidth = Math.max(1.5, radius * 0.035);
      context.stroke();
    }
    context.restore();
  }

  function drawMechanismHint(mechanism, label = "Q  /  E  /  CLICK") {
    const width = Math.min(98, mechanism.radius * 1.8);
    const y = mechanism.y - mechanism.radius * 1.35;

    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "700 10px 'Segoe UI', sans-serif";
    context.shadowColor = "rgb(0 0 0 / 80%)";
    context.shadowBlur = 4;
    context.fillStyle = "#f0d18a";
    context.fillText(label, mechanism.x, y, width);
    context.restore();
  }

  function drawPendulumBlade(pendulum) {
    const shortSide = Math.min(viewWidth, viewHeight);

    context.save();
    context.lineCap = "round";
    context.shadowColor = "rgb(222 63 42 / 65%)";
    context.shadowBlur = shortSide * 0.025;
    context.beginPath();
    context.moveTo(pendulum.pivot.x, pendulum.pivot.y);
    context.lineTo(pendulum.tip.x, pendulum.tip.y);
    context.strokeStyle = "#191b19";
    context.lineWidth = Math.max(8, shortSide * 0.025);
    context.stroke();
    context.shadowBlur = 0;
    context.beginPath();
    context.moveTo(pendulum.pivot.x, pendulum.pivot.y);
    context.lineTo(pendulum.tip.x, pendulum.tip.y);
    context.strokeStyle = "#9c8a68";
    context.lineWidth = Math.max(3, shortSide * 0.009);
    context.stroke();

    for (const fraction of [0.18, 0.34, 0.5, 0.66]) {
      const linkX = pendulum.pivot.x
        + (pendulum.tip.x - pendulum.pivot.x) * fraction;
      const linkY = pendulum.pivot.y
        + (pendulum.tip.y - pendulum.pivot.y) * fraction;
      context.beginPath();
      context.arc(linkX, linkY, Math.max(2, shortSide * 0.009), 0, Math.PI * 2);
      context.fillStyle = "#d1b476";
      context.fill();
    }

    context.translate(pendulum.tip.x, pendulum.tip.y);
    context.rotate(-pendulum.angle);
    const bladeWidth = pendulum.bladeLength;
    const bladeDepth = Math.max(9, shortSide * 0.034);
    const blade = context.createLinearGradient(0, -bladeDepth, 0, bladeDepth);
    blade.addColorStop(0, "#f1d8a1");
    blade.addColorStop(0.35, "#9fa9a4");
    blade.addColorStop(1, "#39423f");
    context.beginPath();
    context.moveTo(-bladeWidth * 0.48, -bladeDepth * 0.3);
    context.lineTo(-bladeWidth * 0.64, bladeDepth * 0.4);
    context.lineTo(-bladeWidth * 0.15, bladeDepth * 0.18);
    context.lineTo(0, bladeDepth * 0.72);
    context.lineTo(bladeWidth * 0.15, bladeDepth * 0.18);
    context.lineTo(bladeWidth * 0.64, bladeDepth * 0.4);
    context.lineTo(bladeWidth * 0.48, -bladeDepth * 0.3);
    context.closePath();
    context.fillStyle = blade;
    context.fill();
    context.strokeStyle = "#281f18";
    context.lineWidth = Math.max(1.5, shortSide * 0.006);
    context.stroke();
    context.restore();
  }

  function drawSteamVent(vent) {
    const shortSide = Math.min(viewWidth, viewHeight);
    const ventDepth = Math.max(14, shortSide * 0.045);
    const steamHeight = vent.baseY - vent.topY;

    context.save();
    if (vent.status !== "idle") {
      const isActive = vent.status === "active";
      const pulse = 0.6 + Math.sin(stateElapsed * 11) * 0.2;
      context.shadowColor = isActive ? "#d7f0ec" : "#df9a4d";
      context.shadowBlur = shortSide * (isActive ? 0.035 : 0.025);
      context.globalAlpha = isActive ? 0.72 : pulse;
      const visibleHeight = isActive ? steamHeight : steamHeight * 0.16;
      for (let strand = -1; strand <= 1; strand += 1) {
        const offset = strand * vent.width * 0.2;
        const sway = Math.sin(stateElapsed * 4 + strand * 1.8) * vent.width * 0.12;
        context.beginPath();
        context.moveTo(vent.x + offset, vent.baseY);
        context.bezierCurveTo(
          vent.x + offset - sway,
          vent.baseY - visibleHeight * 0.34,
          vent.x + offset + sway,
          vent.baseY - visibleHeight * 0.68,
          vent.x + offset + sway * 0.3,
          vent.baseY - visibleHeight,
        );
        context.strokeStyle = isActive ? "#e5f1eb" : "#d79752";
        context.lineWidth = Math.max(2, vent.width * (isActive ? 0.12 : 0.07));
        context.stroke();
      }

      if (isActive) {
        context.shadowBlur = 0;
        for (let puff = 0; puff < 4; puff += 1) {
          const fraction = (stateElapsed * 0.9 + puff * 0.25) % 1;
          context.globalAlpha = (1 - fraction) * 0.32;
          context.beginPath();
          context.ellipse(
            vent.x + Math.sin(stateElapsed * 5 + puff) * vent.width * 0.16,
            vent.baseY - fraction * steamHeight,
            vent.width * (0.16 + fraction * 0.12),
            vent.width * 0.09,
            0,
            0,
            Math.PI * 2,
          );
          context.fillStyle = "#e5f1eb";
          context.fill();
        }
      }
    }

    context.globalAlpha = 1;
    context.shadowBlur = 0;
    context.fillStyle = "#29231b";
    context.strokeStyle = vent.status === "active" ? "#d7f0ec" : "#c29a5c";
    context.lineWidth = Math.max(1.5, shortSide * 0.007);
    context.beginPath();
    context.roundRect(
      vent.x - vent.width / 2,
      vent.baseY - ventDepth / 2,
      vent.width,
      ventDepth,
      ventDepth / 3,
    );
    context.fill();
    context.stroke();
    for (let grille = -1; grille <= 1; grille += 1) {
      context.beginPath();
      context.moveTo(
        vent.x + grille * vent.width * 0.22,
        vent.baseY - ventDepth * 0.32,
      );
      context.lineTo(
        vent.x + grille * vent.width * 0.22,
        vent.baseY + ventDepth * 0.32,
      );
      context.stroke();
    }
    context.restore();
  }

  function drawLevelTwoHazards() {
    if (currentState !== GameState.LEVEL2 || doorTriggered) {
      return;
    }

    const hazards = getLevelTwoHazards();
    for (const pendulum of hazards.pendulums) {
      drawPendulumBlade(pendulum);
    }
    for (const vent of hazards.steamVents) {
      drawSteamVent(vent);
    }
  }

  function drawGearMeshIndicator() {
    const shortSide = Math.min(viewWidth, viewHeight);
    const frameInset = Math.max(10, shortSide * 0.025)
      + Math.max(12, shortSide * 0.032)
      + 8;
    const largestGearRadius = Math.max(...getMechanismLayout().map((mechanism) => mechanism.radius));
    const y = Math.min(viewHeight - frameInset, viewHeight * 0.79 + largestGearRadius * 1.35);

    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "700 10px 'Segoe UI', sans-serif";
    context.shadowColor = "rgb(0 0 0 / 80%)";
    context.shadowBlur = 4;
    context.fillStyle = "rgb(238 208 138 / 78%)";
    context.fillText(
      `GEAR TRAIN  ${mechanisms.map((mechanism) => mechanism.toothCount).join(" : ")}`,
      viewWidth / 2,
      y,
    );
    context.restore();
  }

  function drawTargetAlignmentNotch(centerX, centerY, radius, angle) {
    context.save();
    context.translate(centerX, centerY);
    context.rotate(angle);
    context.shadowColor = "rgb(238 179 82 / 85%)";
    context.shadowBlur = radius * 0.1;
    context.beginPath();
    context.moveTo(radius * 0.86, 0);
    context.lineTo(radius * 1.09, -radius * 0.075);
    context.lineTo(radius * 1.17, 0);
    context.lineTo(radius * 1.09, radius * 0.075);
    context.closePath();
    context.fillStyle = "#d4a253";
    context.fill();
    context.strokeStyle = "#f4d28c";
    context.lineWidth = Math.max(1, radius * 0.018);
    context.stroke();

    context.shadowBlur = 0;
    context.beginPath();
    context.moveTo(radius * 0.92, 0);
    context.lineTo(radius * 1.1, 0);
    context.strokeStyle = "#713b2c";
    context.lineWidth = Math.max(1, radius * 0.02);
    context.stroke();
    context.restore();
  }

  function drawClockDial(centerX, centerY, radius, elapsed, synchronized) {
    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    const dialFace = context.createRadialGradient(
      centerX - radius * 0.3,
      centerY - radius * 0.35,
      radius * 0.04,
      centerX,
      centerY,
      radius,
    );
    dialFace.addColorStop(0, "#536052");
    dialFace.addColorStop(0.58, "#27332d");
    dialFace.addColorStop(1, "#121a17");
    context.fillStyle = dialFace;
    context.fill();
    context.strokeStyle = "#d5ad68";
    context.lineWidth = Math.max(1.5, radius * 0.045);
    context.stroke();

    context.beginPath();
    context.arc(centerX, centerY, radius * 0.91, 0, Math.PI * 2);
    context.strokeStyle = "rgb(10 15 13 / 85%)";
    context.lineWidth = Math.max(1, radius * 0.015);
    context.stroke();

    for (let mark = 0; mark < 60; mark += 1) {
      const angle = (Math.PI * 2 * mark) / 60 - Math.PI / 2;
      const isHourMark = mark % 5 === 0;
      const innerRadius = radius * (isHourMark ? 0.78 : 0.86);
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * innerRadius,
        centerY + Math.sin(angle) * innerRadius,
      );
      context.lineTo(
        centerX + Math.cos(angle) * radius * 0.93,
        centerY + Math.sin(angle) * radius * 0.93,
      );
      context.strokeStyle = isHourMark ? "#f0d18a" : "rgb(220 192 137 / 70%)";
      context.lineWidth = Math.max(1, radius * (isHourMark ? 0.025 : 0.012));
      context.stroke();
    }

    const numerals = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    context.font = `700 ${Math.max(9, radius * 0.13)}px Georgia, serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#f1d89e";
    for (let index = 0; index < numerals.length; index += 1) {
      const angle = (Math.PI * 2 * index) / numerals.length - Math.PI / 2;
      context.fillText(
        numerals[index],
        centerX + Math.cos(angle) * radius * 0.66,
        centerY + Math.sin(angle) * radius * 0.66,
      );
    }

    const hands = [
      { angle: elapsed * 0.012 - Math.PI / 2, length: 0.42, width: 0.055, color: "#e7c77f" },
      { angle: elapsed * 0.16 - Math.PI / 2, length: 0.62, width: 0.035, color: "#f0dcae" },
      { angle: elapsed * 0.8 - Math.PI / 2, length: 0.72, width: 0.012, color: "#b65d42" },
    ];

    context.lineCap = "round";
    for (const hand of hands) {
      context.beginPath();
      context.moveTo(centerX, centerY);
      context.lineTo(
        centerX + Math.cos(hand.angle) * radius * hand.length,
        centerY + Math.sin(hand.angle) * radius * hand.length,
      );
      context.strokeStyle = hand.color;
      context.lineWidth = Math.max(1, radius * hand.width);
      context.stroke();
    }

    if (synchronized) {
      const glow = context.createRadialGradient(
        centerX,
        centerY,
        radius * 0.02,
        centerX,
        centerY,
        radius * 0.24,
      );
      glow.addColorStop(0, "rgb(255 235 173 / 90%)");
      glow.addColorStop(0.35, "rgb(246 183 75 / 42%)");
      glow.addColorStop(1, "rgb(246 183 75 / 0%)");
      context.beginPath();
      context.arc(centerX, centerY, radius * 0.24, 0, Math.PI * 2);
      context.fillStyle = glow;
      context.fill();
    }

    const pin = context.createRadialGradient(
      centerX - radius * 0.02,
      centerY - radius * 0.025,
      radius * 0.005,
      centerX,
      centerY,
      radius * 0.075,
    );
    pin.addColorStop(0, synchronized ? "#fffbe1" : "#fff0bc");
    pin.addColorStop(0.55, synchronized ? "#f5c45e" : "#c3934e");
    pin.addColorStop(1, synchronized ? "#8f5924" : "#39261a");
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.075, 0, Math.PI * 2);
    context.fillStyle = pin;
    context.shadowColor = synchronized ? "rgb(255 198 82 / 95%)" : "transparent";
    context.shadowBlur = synchronized ? radius * 0.22 : 0;
    context.fill();
    context.strokeStyle = "#f0d18a";
    context.lineWidth = Math.max(1, radius * 0.014);
    context.stroke();
    context.shadowBlur = 0;

    if (synchronized) {
      context.beginPath();
      context.arc(centerX, centerY, radius * 0.15, 0, Math.PI * 2);
      context.strokeStyle = "rgb(255 224 148 / 92%)";
      context.lineWidth = Math.max(1.5, radius * 0.018);
      context.stroke();
    }

    drawTargetAlignmentNotch(centerX, centerY, radius, -Math.PI / 3);
    drawTargetAlignmentNotch(centerX, centerY, radius, (Math.PI * 2) / 3);
    context.restore();
  }

  function drawEngineer() {
    const { width, height } = getPlayerSize();
    const bob = player.moving ? Math.sin(stateElapsed * 15) * height * 0.025 : 0;
    const x = player.x;
    const y = player.y + bob;
    const unit = width / 30;

    context.save();
    if (
      currentState === GameState.LEVEL2
      && hazardInvulnerabilityRemaining > 0
      && Math.floor(hazardInvulnerabilityRemaining * 10) % 2 === 0
    ) {
      context.globalAlpha = 0.4;
    }
    context.translate(x, y);
    context.scale(player.facing, 1);
    context.shadowColor = "rgb(0 0 0 / 70%)";
    context.shadowBlur = height * 0.16;
    context.shadowOffsetY = height * 0.05;

    context.beginPath();
    context.ellipse(0, height * 0.46, width * 0.39, height * 0.09, 0, 0, Math.PI * 2);
    context.fillStyle = "rgb(0 0 0 / 55%)";
    context.fill();
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;

    const pack = context.createLinearGradient(-width * 0.46, 0, -width * 0.12, 0);
    pack.addColorStop(0, "#34261b");
    pack.addColorStop(0.5, "#a26b37");
    pack.addColorStop(1, "#422b1c");
    context.fillStyle = pack;
    context.strokeStyle = "#d1a85f";
    context.lineWidth = Math.max(1, unit * 1.1);
    context.beginPath();
    context.roundRect(-width * 0.48, -height * 0.02 + bob, width * 0.3, height * 0.39, unit * 3);
    context.fill();
    context.stroke();

    context.fillStyle = "#30231a";
    context.beginPath();
    context.roundRect(-width * 0.28, height * 0.19 + bob, width * 0.22, height * 0.28, unit * 2);
    context.roundRect(width * 0.06, height * 0.19 + bob, width * 0.22, height * 0.28, unit * 2);
    context.fill();
    context.fillStyle = "#b77e45";
    context.beginPath();
    context.roundRect(-width * 0.34, height * 0.39 + bob, width * 0.34, height * 0.11, unit * 2);
    context.roundRect(width * 0.03, height * 0.39 + bob, width * 0.34, height * 0.11, unit * 2);
    context.fill();

    const coat = context.createLinearGradient(-width * 0.36, 0, width * 0.34, 0);
    coat.addColorStop(0, "#54301f");
    coat.addColorStop(0.45, "#9a5930");
    coat.addColorStop(1, "#60351f");
    context.fillStyle = coat;
    context.strokeStyle = "#e0b56d";
    context.lineWidth = Math.max(1, unit * 1.15);
    context.beginPath();
    context.moveTo(-width * 0.29, -height * 0.08 + bob);
    context.lineTo(width * 0.28, -height * 0.08 + bob);
    context.lineTo(width * 0.37, height * 0.24 + bob);
    context.lineTo(width * 0.22, height * 0.29 + bob);
    context.lineTo(-width * 0.28, height * 0.29 + bob);
    context.lineTo(-width * 0.37, height * 0.24 + bob);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = "#e3bd78";
    context.fillRect(-unit, -height * 0.02 + bob, unit * 2, height * 0.25);
    context.fillStyle = "#33251a";
    context.beginPath();
    context.arc(unit * 3, height * 0.05 + bob, unit * 1.6, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(unit * 3, height * 0.16 + bob, unit * 1.6, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#c98f52";
    context.lineWidth = Math.max(2, unit * 4);
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(width * 0.28, -height * 0.01 + bob);
    context.lineTo(width * 0.43, height * 0.18 + bob);
    context.stroke();
    context.fillStyle = "#d3ab67";
    context.beginPath();
    context.arc(width * 0.44, height * 0.19 + bob, unit * 2.5, 0, Math.PI * 2);
    context.fill();

    const helmet = context.createRadialGradient(
      -width * 0.1,
      -height * 0.3 + bob,
      unit,
      0,
      -height * 0.22 + bob,
      width * 0.31,
    );
    helmet.addColorStop(0, "#f2d794");
    helmet.addColorStop(0.38, "#b78646");
    helmet.addColorStop(1, "#50351e");
    context.fillStyle = helmet;
    context.strokeStyle = "#f0d18a";
    context.lineWidth = Math.max(1, unit * 1.2);
    context.beginPath();
    context.arc(0, -height * 0.22 + bob, width * 0.25, Math.PI, 0);
    context.lineTo(width * 0.27, -height * 0.16 + bob);
    context.lineTo(-width * 0.27, -height * 0.16 + bob);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = "#27342e";
    context.strokeStyle = "#dfbd78";
    context.lineWidth = Math.max(1, unit);
    context.beginPath();
    context.roundRect(-width * 0.21, -height * 0.18 + bob, width * 0.42, height * 0.12, unit * 2);
    context.fill();
    context.stroke();
    context.fillStyle = "#f5d894";
    context.beginPath();
    context.arc(width * 0.1, -height * 0.12 + bob, unit * 1.4, 0, Math.PI * 2);
    context.fill();

    context.restore();
  }

  function drawRivetedFrame() {
    const shortSide = Math.min(viewWidth, viewHeight);
    const margin = Math.max(10, shortSide * 0.025);
    const frameWidth = Math.max(12, shortSide * 0.032);
    const bevel = Math.min(24, shortSide * 0.055);
    const x = margin + frameWidth / 2;
    const y = margin + frameWidth / 2;
    const width = viewWidth - margin * 2 - frameWidth;
    const height = viewHeight - margin * 2 - frameWidth;

    context.save();
    traceBeveledRect(x, y, width, height, bevel);
    const frameGradient = context.createLinearGradient(0, y, 0, y + height);
    frameGradient.addColorStop(0, "#a8763c");
    frameGradient.addColorStop(0.08, "#4e3825");
    frameGradient.addColorStop(0.5, "#76512d");
    frameGradient.addColorStop(0.92, "#39271c");
    frameGradient.addColorStop(1, "#b08349");
    context.strokeStyle = frameGradient;
    context.lineWidth = frameWidth;
    context.lineJoin = "bevel";
    context.stroke();

    traceBeveledRect(
      x + frameWidth * 0.62,
      y + frameWidth * 0.62,
      width - frameWidth * 1.24,
      height - frameWidth * 1.24,
      Math.max(4, bevel - frameWidth * 0.62),
    );
    context.strokeStyle = "rgb(24 15 11 / 95%)";
    context.lineWidth = 2;
    context.stroke();

    traceBeveledRect(
      x + frameWidth * 0.78,
      y + frameWidth * 0.78,
      width - frameWidth * 1.56,
      height - frameWidth * 1.56,
      Math.max(3, bevel - frameWidth * 0.78),
    );
    context.strokeStyle = "rgb(238 199 120 / 48%)";
    context.lineWidth = 1;
    context.stroke();

    const rivetRadius = Math.max(2.5, Math.min(5, shortSide * 0.007));
    const horizontalInset = x + frameWidth * 0.5;
    const horizontalLength = width - frameWidth;
    const horizontalCount = Math.max(3, Math.floor(horizontalLength / 115));
    for (let index = 0; index <= horizontalCount; index += 1) {
      const rivetX = horizontalInset + (horizontalLength * index) / horizontalCount;
      drawRivet(rivetX, y, rivetRadius);
      drawRivet(rivetX, y + height, rivetRadius);
    }

    const verticalInset = y + frameWidth * 0.5;
    const verticalLength = height - frameWidth;
    const verticalCount = Math.max(3, Math.floor(verticalLength / 110));
    for (let index = 1; index < verticalCount; index += 1) {
      const rivetY = verticalInset + (verticalLength * index) / verticalCount;
      drawRivet(x, rivetY, rivetRadius);
      drawRivet(x + width, rivetY, rivetRadius);
    }
    context.restore();
  }

  function drawVaultDoor(centerX, centerY, radius) {
    context.save();
    context.shadowColor = "rgb(0 0 0 / 70%)";
    context.shadowBlur = radius * 0.16;
    context.beginPath();
    context.arc(centerX, centerY, radius + radius * 0.11, 0, Math.PI * 2);
    const housing = context.createRadialGradient(
      centerX - radius * 0.4,
      centerY - radius * 0.5,
      radius * 0.12,
      centerX,
      centerY,
      radius + radius * 0.11,
    );
    housing.addColorStop(0, "#b18a52");
    housing.addColorStop(0.48, "#493726");
    housing.addColorStop(0.78, "#171714");
    housing.addColorStop(1, "#090b0b");
    context.fillStyle = housing;
    context.fill();
    context.shadowBlur = 0;

    context.lineWidth = Math.max(2, radius * 0.025);
    context.strokeStyle = "#d2aa68";
    context.stroke();
    context.beginPath();
    context.arc(centerX, centerY, radius + radius * 0.055, 0, Math.PI * 2);
    context.lineWidth = Math.max(1, radius * 0.009);
    context.strokeStyle = "rgb(238 208 138 / 70%)";
    context.stroke();

    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    const doorFace = context.createRadialGradient(
      centerX - radius * 0.34,
      centerY - radius * 0.38,
      radius * 0.05,
      centerX,
      centerY,
      radius,
    );
    doorFace.addColorStop(0, "#657064");
    doorFace.addColorStop(0.38, "#3b4740");
    doorFace.addColorStop(0.78, "#202b29");
    doorFace.addColorStop(1, "#111917");
    context.fillStyle = doorFace;
    context.fill();

    context.beginPath();
    context.arc(centerX, centerY, radius * 0.88, 0, Math.PI * 2);
    context.lineWidth = Math.max(1.5, radius * 0.018);
    context.strokeStyle = "rgb(213 176 112 / 80%)";
    context.stroke();
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.72, 0, Math.PI * 2);
    context.lineWidth = Math.max(1, radius * 0.008);
    context.strokeStyle = "rgb(8 14 13 / 75%)";
    context.stroke();

    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.86, 0, Math.PI * 2);
    context.clip();
    context.strokeStyle = "rgb(221 185 119 / 23%)";
    context.lineWidth = Math.max(1, radius * 0.006);
    for (let index = 0; index < 12; index += 1) {
      const angle = (Math.PI * 2 * index) / 12;
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * radius * 0.32,
        centerY + Math.sin(angle) * radius * 0.32,
      );
      context.lineTo(
        centerX + Math.cos(angle) * radius * 0.82,
        centerY + Math.sin(angle) * radius * 0.82,
      );
      context.stroke();
    }
    context.restore();

    for (let index = 0; index < 60; index += 1) {
      const angle = (Math.PI * 2 * index) / 60 - Math.PI / 2;
      const isHourMark = index % 5 === 0;
      const markStart = isHourMark ? 0.76 : 0.81;
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * radius * markStart,
        centerY + Math.sin(angle) * radius * markStart,
      );
      context.lineTo(
        centerX + Math.cos(angle) * radius * 0.85,
        centerY + Math.sin(angle) * radius * 0.85,
      );
      context.strokeStyle = isHourMark
        ? "rgb(238 208 138 / 88%)"
        : "rgb(218 185 126 / 52%)";
      context.lineWidth = isHourMark
        ? Math.max(1.5, radius * 0.012)
        : Math.max(1, radius * 0.006);
      context.stroke();
    }

    for (let index = 0; index < 12; index += 1) {
      const angle = (Math.PI * 2 * index) / 12;
      drawRivet(
        centerX + Math.cos(angle) * radius * 0.94,
        centerY + Math.sin(angle) * radius * 0.94,
        Math.max(2, radius * 0.026),
      );
    }

    context.restore();
  }

  function drawFinalDoorPanel(centerX, centerY, radius, side, slide, boltRetract) {
    context.save();
    context.translate(side * slide, 0);
    context.beginPath();
    context.moveTo(centerX, centerY - radius);
    context.arc(centerX, centerY, radius, -Math.PI / 2, Math.PI / 2, side < 0);
    context.lineTo(centerX, centerY - radius);
    context.closePath();
    context.clip();

    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    const face = context.createRadialGradient(
      centerX - radius * 0.3,
      centerY - radius * 0.38,
      radius * 0.04,
      centerX,
      centerY,
      radius,
    );
    face.addColorStop(0, "#81704e");
    face.addColorStop(0.35, "#4e5547");
    face.addColorStop(0.72, "#26302a");
    face.addColorStop(1, "#111815");
    context.fillStyle = face;
    context.fill();
    context.strokeStyle = "#e3bd78";
    context.lineWidth = Math.max(2, radius * 0.035);
    context.stroke();

    for (const ring of [0.86, 0.72, 0.46]) {
      context.beginPath();
      context.arc(centerX, centerY, radius * ring, 0, Math.PI * 2);
      context.strokeStyle = ring === 0.86
        ? "rgb(238 208 138 / 82%)"
        : "rgb(16 22 19 / 78%)";
      context.lineWidth = Math.max(1, radius * (ring === 0.86 ? 0.012 : 0.008));
      context.stroke();
    }

    context.strokeStyle = "rgb(218 184 121 / 25%)";
    context.lineWidth = Math.max(1, radius * 0.008);
    for (let index = 0; index < 12; index += 1) {
      const angle = (Math.PI * 2 * index) / 12;
      context.beginPath();
      context.moveTo(
        centerX + Math.cos(angle) * radius * 0.2,
        centerY + Math.sin(angle) * radius * 0.2,
      );
      context.lineTo(
        centerX + Math.cos(angle) * radius * 0.7,
        centerY + Math.sin(angle) * radius * 0.7,
      );
      context.stroke();
    }

    context.beginPath();
    context.moveTo(centerX, centerY - radius * 0.86);
    context.lineTo(centerX, centerY + radius * 0.86);
    context.strokeStyle = "rgb(14 18 16 / 85%)";
    context.lineWidth = Math.max(2, radius * 0.018);
    context.stroke();

    const boltHeight = Math.max(5, radius * 0.075);
    for (const row of [-0.28, 0, 0.28]) {
      const innerX = centerX + side * (radius * 0.025 + boltRetract);
      const outerX = centerX + side * (radius * 0.64 + boltRetract);
      const left = Math.min(innerX, outerX);
      const width = Math.max(1, Math.abs(outerX - innerX));
      const boltY = centerY + radius * row;
      const bolt = context.createLinearGradient(left, boltY - boltHeight / 2, left, boltY + boltHeight / 2);
      bolt.addColorStop(0, "#f1d491");
      bolt.addColorStop(0.35, "#9d7844");
      bolt.addColorStop(1, "#34281b");
      context.beginPath();
      context.roundRect(left, boltY - boltHeight / 2, width, boltHeight, boltHeight / 2);
      context.fillStyle = bolt;
      context.fill();
      context.strokeStyle = "rgb(241 211 141 / 82%)";
      context.lineWidth = Math.max(1, radius * 0.009);
      context.stroke();
      drawRivet(innerX, boltY, boltHeight * 0.4);
    }

    for (let index = 0; index < 12; index += 1) {
      const angle = (Math.PI * 2 * index) / 12;
      drawRivet(
        centerX + Math.cos(angle) * radius * 0.92,
        centerY + Math.sin(angle) * radius * 0.92,
        Math.max(2, radius * 0.022),
      );
    }

    const hub = context.createRadialGradient(
      centerX - radius * 0.04,
      centerY - radius * 0.05,
      radius * 0.01,
      centerX,
      centerY,
      radius * 0.19,
    );
    hub.addColorStop(0, "#e9ce8d");
    hub.addColorStop(0.48, "#80633a");
    hub.addColorStop(1, "#1c211d");
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.19, 0, Math.PI * 2);
    context.fillStyle = hub;
    context.fill();
    context.strokeStyle = "#e7c37a";
    context.lineWidth = Math.max(1.5, radius * 0.018);
    context.stroke();
    context.restore();
  }

  function drawFinalDoor(centerX, centerY, radius) {
    if (doorOpenProgress >= 1) {
      return;
    }

    const panelRadius = radius * 0.72;
    const easedProgress = 1 - (1 - doorOpenProgress) ** 3;
    const slide = panelRadius * 0.88 * easedProgress;
    const boltRetract = panelRadius * 0.42 * easedProgress;
    drawFinalDoorPanel(centerX, centerY, panelRadius, -1, slide, boltRetract);
    drawFinalDoorPanel(centerX, centerY, panelRadius, 1, slide, boltRetract);
  }

  function drawVaultPlaque(centerX, centerY, radius, statePresentation) {
    const plaqueWidth = Math.min(viewWidth * 0.9, radius * 2.15);
    const plaqueHeight = Math.max(58, radius * 0.36);
    const plaqueX = centerX - plaqueWidth / 2;
    const plaqueY = centerY - radius * 0.82;
    const bevel = Math.min(12, plaqueHeight * 0.18);

    context.save();
    traceBeveledRect(plaqueX, plaqueY, plaqueWidth, plaqueHeight, bevel);
    const plaque = context.createLinearGradient(
      plaqueX,
      plaqueY,
      plaqueX,
      plaqueY + plaqueHeight,
    );
    plaque.addColorStop(0, "rgb(62 43 29 / 96%)");
    plaque.addColorStop(0.5, "rgb(25 27 23 / 96%)");
    plaque.addColorStop(1, "rgb(51 32 22 / 96%)");
    context.fillStyle = plaque;
    context.fill();
    context.lineWidth = Math.max(1.5, radius * 0.014);
    context.strokeStyle = "#c69b58";
    context.stroke();

    traceBeveledRect(
      plaqueX + 5,
      plaqueY + 5,
      plaqueWidth - 10,
      plaqueHeight - 10,
      Math.max(3, bevel - 4),
    );
    context.lineWidth = 1;
    context.strokeStyle = "rgb(238 208 138 / 38%)";
    context.stroke();

    const titleSize = Math.max(17, Math.min(viewWidth * 0.035, 34));
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "rgb(0 0 0 / 85%)";
    context.shadowBlur = 8;
    context.fillStyle = "#f0d18a";
    context.font = `700 ${titleSize}px Georgia, serif`;
    context.fillText(
      statePresentation.title,
      centerX,
      plaqueY + plaqueHeight * 0.39,
      plaqueWidth * 0.86,
    );
    context.shadowBlur = 4;
    context.fillStyle = "#eee4d0";
    context.font = "500 13px 'Segoe UI', sans-serif";
    context.fillText(
      statePresentation.subtitle,
      centerX,
      plaqueY + plaqueHeight * 0.73,
      plaqueWidth * 0.88,
    );
    context.restore();
  }

  function drawLevelTransitionBanner() {
    if (currentState !== GameState.LEVEL_TRANSITION) {
      return;
    }

    const progress = Math.min(stateElapsed / levelTransitionDuration, 1);
    const fadeIn = Math.min(progress / 0.18, 1);
    const fadeOut = Math.min((1 - progress) / 0.18, 1);
    const alpha = Math.min(fadeIn, fadeOut);
    const bannerWidth = Math.min(viewWidth * 0.88, 520);
    const bannerHeight = Math.max(92, Math.min(132, viewHeight * 0.22));
    const bannerX = (viewWidth - bannerWidth) / 2;
    const slideOffset = (1 - fadeIn) ** 3 * viewHeight * 0.12;
    const bannerY = (viewHeight - bannerHeight) / 2 + slideOffset;

    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = "rgb(5 8 7 / 42%)";
    context.fillRect(0, 0, viewWidth, viewHeight);
    traceBeveledRect(bannerX, bannerY, bannerWidth, bannerHeight, 14);
    const banner = context.createLinearGradient(
      bannerX,
      bannerY,
      bannerX,
      bannerY + bannerHeight,
    );
    banner.addColorStop(0, "#493722");
    banner.addColorStop(0.5, "#171b18");
    banner.addColorStop(1, "#37271c");
    context.fillStyle = banner;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = "#d5ad68";
    context.stroke();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#d8b878";
    context.font = "700 12px 'Segoe UI', sans-serif";
    context.fillText("THE VAULT HAS OPENED", viewWidth / 2, bannerY + bannerHeight * 0.25);
    context.fillStyle = "#f3d795";
    context.font = `700 ${Math.max(26, Math.min(42, viewWidth * 0.075))}px Georgia, serif`;
    context.fillText("LEVEL 2", viewWidth / 2, bannerY + bannerHeight * 0.53);
    context.fillStyle = "#eee4d0";
    context.font = "500 13px 'Segoe UI', sans-serif";
    context.fillText("A new mechanism awaits", viewWidth / 2, bannerY + bannerHeight * 0.8);
    context.restore();
  }

  function render() {
    context.clearRect(0, 0, viewWidth, viewHeight);

    const statePresentation = presentation[currentState];
    const centerX = viewWidth / 2;
    const centerY = viewHeight / 2;
    const vaultRadius = Math.min(viewWidth * 0.36, viewHeight * 0.38);
    const nearbyMechanism = canInteract() ? getNearbyMechanism() : null;
    const tutorial = getCurrentTutorialStep();

    drawVaultDoor(centerX, centerY, vaultRadius);
    drawClockDial(centerX, centerY, vaultRadius * 0.47, stateElapsed, isSynchronized());
    drawFinalDoor(centerX, centerY, vaultRadius);

    for (const mechanism of getMechanismLayout()) {
      const isNearby = nearbyMechanism?.id === mechanism.id;
      const syncTarget = synchronizationTargets.find((target) => target.id === mechanism.id);
      const tutorialHint = tutorial?.hints[mechanism.id];
      const isHighlighted = isNearby || tutorial?.highlightedMechanisms.includes(mechanism.id);
      drawToothedGear(
        mechanism.x,
        mechanism.y,
        mechanism.radius,
        mechanism.toothCount,
        mechanism.rotation,
        isHighlighted,
      );
      if (syncTarget) {
        drawTargetAlignmentNotch(
          mechanism.x,
          mechanism.y,
          mechanism.radius,
          syncTarget.rotation,
        );
      }
      if (tutorialHint) {
        drawMechanismHint(mechanism, tutorialHint);
      } else if (isNearby) {
        drawMechanismHint(mechanism);
      }
    }
    drawLevelTwoHazards();
    drawGearMeshIndicator();
    drawRivetedFrame();
    drawVaultPlaque(centerX, centerY, vaultRadius, statePresentation);
    drawEngineer();
    drawLevelTransitionBanner();
  }

  function frame(timestamp) {
    const deltaTime = previousTimestamp === null
      ? 0
      : Math.min((timestamp - previousTimestamp) / 1000, 0.1);
    previousTimestamp = timestamp;

    update(deltaTime);
    updateLiveHud();
    render();
    requestAnimationFrame(frame);
  }

  function handleKeyDown(event) {
    activateAudio();
    const isStartKey = event.code === "Enter" || event.code === "Space";
    const isRotationKey = event.code === "KeyQ" || event.code === "KeyE";
    const isMovementKey = [
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
    ].includes(event.code);

    if (isRotationKey && canInteract()) {
      event.preventDefault();
      if (!event.repeat) {
        const nearbyMechanism = getNearbyMechanism();
        if (nearbyMechanism) {
          rotateMechanism(nearbyMechanism, event.code === "KeyQ" ? -1 : 1);
        }
      }
      return;
    }
    if (isMovementKey && canInteract()) {
      event.preventDefault();
      pressedKeys.add(event.code);
      return;
    }
    if (
      (currentState === GameState.WIN || currentState === GameState.LOSE)
      && event.code === "Tab"
    ) {
      event.preventDefault();
      restartButton.focus();
      return;
    }
    if (!isStartKey) {
      return;
    }

    if (currentState === GameState.START) {
      event.preventDefault();
      transitionTo(GameState.LEVEL1);
    } else if (currentState === GameState.WIN || currentState === GameState.LOSE) {
      if (document.activeElement !== restartButton) {
        event.preventDefault();
        transitionTo(GameState.START);
      }
    }
  }

  function handleCanvasClick(event) {
    activateAudio();
    if (!canInteract() || event.button !== 0) {
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    const clickX = event.clientX - bounds.left;
    const clickY = event.clientY - bounds.top;
    const clickedMechanism = getMechanismLayout().find((mechanism) => (
      Math.hypot(clickX - mechanism.x, clickY - mechanism.y) <= mechanism.radius + 12
    ));

    if (clickedMechanism && getNearbyMechanism()?.id === clickedMechanism.id) {
      rotateMechanism(clickedMechanism, 1);
    }
  }

  function handleKeyUp(event) {
    pressedKeys.delete(event.code);
  }

  startButton.addEventListener("click", () => {
    activateAudio();
    if (currentState === GameState.START) {
      transitionTo(GameState.LEVEL1);
    }
  });

  restartButton.addEventListener("click", () => {
    activateAudio();
    if (currentState === GameState.WIN || currentState === GameState.LOSE) {
      transitionTo(GameState.START);
      transitionTo(GameState.LEVEL1);
    }
  });

  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", () => pressedKeys.clear());
  canvas.addEventListener("click", handleCanvasClick);
  window.clockWorkDoors = Object.freeze({
    states: GameState,
    getState: () => currentState,
    getStateElapsed: () => stateElapsed,
    getPlayerPosition: () => ({ x: player.x, y: player.y }),
    getArenaBounds,
    getMechanisms: getMechanismLayout,
    getGearMeshes,
    getSynchronizationTargets,
    getHazards: getLevelTwoHazards,
    getIntegrity: () => integrity,
    getLevel: () => currentLevel,
    getScore: () => score,
    getElapsedTime: () => runElapsed,
    getSynchronizedMechanismCount,
    getHazardInvulnerabilityRemaining: () => hazardInvulnerabilityRemaining,
    isSynchronized,
    getDoorOpenProgress: () => doorOpenProgress,
    getTutorialStep: () => getCurrentTutorialStep()?.label ?? null,
    getAudioState: () => audioContext?.state ?? "not-initialized",
    playHazardZap,
    getNearbyMechanism: () => getNearbyMechanism()?.id ?? null,
    transitionTo,
  });

  resizeCanvas();
  updateHud();
  requestAnimationFrame(frame);
})();
