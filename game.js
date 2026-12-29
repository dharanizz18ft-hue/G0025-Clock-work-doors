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

  function drawToothedGear(centerX, centerY, radius, toothCount, rotation) {
    const rootRadius = radius * 0.82;
    const toothAngle = (Math.PI * 2) / toothCount;

    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.shadowColor = "rgb(0 0 0 / 75%)";
    context.shadowBlur = radius * 0.18;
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

  function drawClockDial(centerX, centerY, radius, elapsed) {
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

    const pin = context.createRadialGradient(
      centerX - radius * 0.02,
      centerY - radius * 0.025,
      radius * 0.005,
      centerX,
      centerY,
      radius * 0.075,
    );
    pin.addColorStop(0, "#fff0bc");
    pin.addColorStop(0.55, "#c3934e");
    pin.addColorStop(1, "#39261a");
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.075, 0, Math.PI * 2);
    context.fillStyle = pin;
    context.fill();
    context.strokeStyle = "#f0d18a";
    context.lineWidth = Math.max(1, radius * 0.014);
    context.stroke();

    drawTargetAlignmentNotch(centerX, centerY, radius, -Math.PI / 3);
    drawTargetAlignmentNotch(centerX, centerY, radius, (Math.PI * 2) / 3);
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

  function render() {
    context.clearRect(0, 0, viewWidth, viewHeight);

    const statePresentation = presentation[currentState];
    const centerX = viewWidth / 2;
    const centerY = viewHeight / 2;
    const vaultRadius = Math.min(viewWidth * 0.36, viewHeight * 0.38);
    const gearRadius = Math.min(Math.min(viewWidth, viewHeight) * 0.095, 64);

    drawToothedGear(
      viewWidth * 0.19,
      viewHeight * 0.79,
      gearRadius,
      12,
      stateElapsed * 0.12,
    );
    drawToothedGear(
      viewWidth * 0.81,
      viewHeight * 0.79,
      gearRadius * 0.78,
      10,
      -stateElapsed * 0.15,
    );
    drawVaultDoor(centerX, centerY, vaultRadius);
    drawClockDial(centerX, centerY, vaultRadius * 0.47, stateElapsed);
    drawRivetedFrame();
    drawVaultPlaque(centerX, centerY, vaultRadius, statePresentation);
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
