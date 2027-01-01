/**
 * All texts shown during the game, and the screens before and after it. They are in a
 * band at the top, so none of them covers the action:
 *
 *   wave
 *   multiplier, gauge, upgrades     active power-ups
 */

/** How long the name of a power-up is shown, once taken. */
const LABEL_MS = 1800;

/**
 * @param {Object} options
 * @param {HTMLElement} options.parent
 * @param {Object} options.STYLE - Style of the environment
 * @returns {Object}
 */
export function createHud({ parent, STYLE }) {
  const TEXT_COLOR = STYLE.windowActiveHeaderText;
  const SUPER_COLOR = `color-mix(in srgb, ${TEXT_COLOR} 35%, #ffb700)`;

  const band = createElement("div", {
    position: "absolute",
    top: "10px",
    left: "10px",
    right: "10px",
    color: TEXT_COLOR,
    fontWeight: "bold",
    zIndex: "1000",
    pointerEvents: "none",
  });
  const waveElement = createElement("div", {});
  const bonusRow = createElement("div", {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginTop: "6px",
  });
  band.append(waveElement, bonusRow);

  const comboElement = createElement("div", {
    display: "flex",
    alignItems: "center",
    gap: "0.5em",
  });
  const multiplierElement = createElement("span", {});
  const gauge = createGauge("7em", "0.6em");
  const upgradesElement = createElement("span", {});
  comboElement.append(multiplierElement, gauge.element, upgradesElement);

  const timersElement = createElement("div", {
    position: "relative",
    display: "flex",
    gap: "0.5em",
  });
  // Name of the last power-up, only when it is taken
  const timerLabel = createElement("div", {
    position: "absolute",
    top: "100%",
    right: "0",
    marginTop: "3px",
    fontSize: "0.8em",
    whiteSpace: "nowrap",
  });
  timersElement.appendChild(timerLabel);
  const timers = {}; // by type of power-up, created when first needed
  bonusRow.append(comboElement, timersElement);

  // Shown when the multiplier goes up: huge but faint, and behind everything else
  const hugeMultiplier = createElement("div", {
    position: "absolute",
    inset: "0",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: TEXT_COLOR,
    fontWeight: "bold",
    lineHeight: "1",
    opacity: "0",
    pointerEvents: "none",
    userSelect: "none",
  });

  const startScreen = createScreen();
  const gameOverScreen = createScreen();

  parent.prepend(hugeMultiplier);
  parent.append(band, startScreen, gameOverScreen);

  return {
    /**
     * To call at each frame.
     * @param {Object} state
     * @param {number} state.fontSize - In pixels
     * @param {number} state.level
     * @param {number} state.multiplier
     * @param {number} state.gaugeShare - How full it is, between 0 and 1
     * @param {string} state.gaugeGlow - A `box-shadow`
     * @param {boolean} state.isNextPowerupSuper - Once the gauge is full
     * @param {string} state.upgrades
     * @param {Array.<Object>} state.timers - Active power-ups:
     *   `{ type, emoji, label, elapsed, share }`. `elapsed` is the time since it was
     *   taken, in milliseconds. `share` is what remains, between 0 and 1, or `null` if
     *   that isn't relevant.
     */
    update(state) {
      const { fontSize } = state;
      waveElement.style.fontSize = fontSize + "px";
      waveElement.textContent = `WAVE: ${state.level}`;
      comboElement.style.fontSize = fontSize * 0.9 + "px";
      multiplierElement.textContent = `×${state.multiplier}`;
      gauge.element.style.boxShadow = state.gaugeGlow;
      gauge.fill.style.width = state.gaugeShare * 100 + "%";
      const gaugeColor = state.isNextPowerupSuper ? SUPER_COLOR : TEXT_COLOR;
      gauge.element.style.borderColor = gaugeColor;
      gauge.fill.style.backgroundColor = gaugeColor;
      upgradesElement.textContent = state.upgrades;
      updateTimers(state.timers, fontSize);
    },

    /** @param {boolean} isVisible */
    setVisible(isVisible) {
      band.style.display = isVisible ? "block" : "none";
    },

    /**
     * @param {boolean} isVisible
     * @param {number} fontSize
     */
    toggleStartScreen(isVisible, fontSize) {
      updateScreen(startScreen, isVisible, fontSize, "Invaders!", [
        "Move: A/D or arrows",
        "Fire: Space, Up, or hold click",
      ]);
    },

    /**
     * @param {boolean} isVisible
     * @param {number} fontSize
     * @param {number} level
     * @param {number} bestLevel
     */
    toggleGameOverScreen(isVisible, fontSize, level, bestLevel) {
      updateScreen(gameOverScreen, isVisible, fontSize, "GAME OVER", [
        `Wave ${level} (best: ${bestLevel})`,
        "Press R or click",
      ]);
    },

    /**
     * @param {number} multiplier
     * @param {number} fontSize - In pixels
     * @param {number} duration - In milliseconds
     */
    showMultiplier(multiplier, fontSize, duration) {
      hugeMultiplier.textContent = `×${multiplier}`;
      hugeMultiplier.style.fontSize = fontSize + "px";
      hugeMultiplier.getAnimations().forEach((animation) => animation.cancel());
      hugeMultiplier.animate(
        [
          { opacity: 0.2, scale: 1.1, easing: "ease" },
          { opacity: 0.14, scale: 1, offset: 0.15, easing: "ease" },
          { opacity: 0, scale: 1 },
        ],
        duration,
      );
    },
  };

  function updateTimers(activeTimers, fontSize) {
    timersElement.style.fontSize = fontSize * 0.9 + "px";
    for (const { type, emoji, share } of activeTimers) {
      if (!timers[type]) {
        timers[type] = createTimer(emoji, share !== null);
        timersElement.appendChild(timers[type].element);
      }
    }
    for (const [type, { element, fill }] of Object.entries(timers)) {
      const active = activeTimers.find((timer) => timer.type === type);
      element.style.display = active ? "block" : "none";
      if (active) {
        fill.style.width = active.share * 100 + "%";
      }
    }
    const [last] = activeTimers.slice().sort((a, b) => a.elapsed - b.elapsed);
    timerLabel.textContent = last?.elapsed < LABEL_MS ? last.label : "";
  }

  /** An emoji, above a line which gets shorter. */
  function createTimer(emoji, hasLine) {
    const element = createElement("div", {
      textAlign: "center",
      lineHeight: "1.2",
    });
    element.textContent = emoji;
    const line = createGauge("1.6em", "0.3em");
    if (hasLine) {
      element.appendChild(line.element);
    }
    return { element, fill: line.fill };
  }

  function createGauge(width, height) {
    const element = createElement("div", {
      boxSizing: "border-box",
      width,
      height,
      border: `1px solid ${TEXT_COLOR}`,
      borderRadius: "1em",
      overflow: "hidden",
    });
    const fill = createElement("div", {
      height: "100%",
      backgroundColor: TEXT_COLOR,
    });
    element.appendChild(fill);
    return { element, fill };
  }

  function createScreen() {
    const element = createElement("div", {
      position: "absolute",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      backgroundColor: STYLE.windowActiveHeader,
      color: TEXT_COLOR,
      border: `1px solid ${TEXT_COLOR}`,
      textAlign: "center",
      display: "none",
      zIndex: "1001",
      padding: "20px",
      borderRadius: "10px",
    });
    element.append(createElement("div", {}), createElement("div", {}));
    element.lastChild.style.whiteSpace = "pre-line";
    return element;
  }

  function updateScreen(element, isVisible, fontSize, title, lines) {
    element.style.display = isVisible ? "block" : "none";
    if (!isVisible) {
      return;
    }
    const [titleElement, linesElement] = element.children;
    titleElement.style.fontSize = fontSize * 1.5 + "px";
    titleElement.textContent = title;
    linesElement.style.fontSize = fontSize + "px";
    linesElement.textContent = lines.join("\n");
  }
}

function createElement(tagName, style) {
  const element = document.createElement(tagName);
  Object.assign(element.style, style);
  return element;
}
