/**
 * What falls when the gauge is full, and the satellite which also gives one.
 */

import { MAX_SHIELD_BLOCKS } from "./shelters.mjs";
import { applyStyle } from "./utils.mjs";

const POWERUP_TYPES = {
  SPREAD: { emoji: "🌟", label: "triple shot", duration: 8000 },
  RAPIDFIRE: { emoji: "⚡", label: "rapid fire", duration: 6000 },
  SHIELD: { emoji: "🛡️", label: "shield", duration: 6000 },
  JAMMER: { emoji: "📡", label: "aliens can't shoot", duration: 5000 },
  EXPLOSIVE: { emoji: "💥", label: "explosive shots", duration: 6000 },
  // Immediate, this is only how long it is displayed
  REBUILDSHIELDS: { emoji: "🧱", label: "shelters rebuilt", duration: 2000 },
};
const BONUS_SHIP_CHAR = "🛰️";

/** @param {Object} game - See `index.mjs` */
export function createPowerups(game) {
  const { gameArea, STYLE } = game;

  return {
    spawn,
    update,
    getTimers,
    updateBonusShip,
    destroyBonusShip,
    clearBonusShip,
  };

  function spawn(x, y, isSuper) {
    if (game.hasPower("VOLCANO")) {
      return;
    }
    const keys = Object.keys(POWERUP_TYPES).filter(
      (type) =>
        type !== "REBUILDSHIELDS" ||
        (!game.hasPower("NO_SHELTER") &&
          (isSuper || game.state.shields.length < MAX_SHIELD_BLOCKS)),
    );
    const type = keys[Math.floor(Math.random() * keys.length)];
    const size = game.config.powerupSize;
    const powerup = {
      x,
      y,
      width: size,
      height: size,
      type,
      isSuper,
    };
    const elt = document.createElement("div");
    applyStyle(elt, {
      position: "absolute",
      left: x + "px",
      top: y + "px",
      width: size + "px",
      height: size + "px",
      fontSize: size * 0.7 + "px",
      lineHeight: size + "px",
      textAlign: "center",
      borderRadius: "50%",
      border: isSuper
        ? "3px solid #ffd700"
        : `2px solid ${STYLE.windowActiveHeaderText}`,
      color: STYLE.windowActiveHeaderText,
      backgroundColor: STYLE.windowActiveHeader,
      userSelect: "none",
      zIndex: "50",
      animation: isSuper
        ? "powerupFloat 1.5s infinite ease-in-out, superPowerupGlow 1.2s infinite linear"
        : "powerupFloat 1.5s infinite ease-in-out",
      cursor: "default",
    });
    elt.textContent = POWERUP_TYPES[type].emoji;
    gameArea.appendChild(elt);
    powerup.element = elt;
    game.state.powerups.push(powerup);
  }

  function update() {
    game.state.powerups = game.state.powerups.filter((p) => {
      p.y += game.config.powerupSpeed;
      if (p.y > game.state.gameHeight + p.height) {
        p.element.remove();
        return false;
      }
      p.element.style.left = p.x + "px";
      p.element.style.top = p.y + "px";

      // Collect
      if (game.isOnPlayer(p)) {
        activate(p.type, p.isSuper);
        p.element.remove();
        return false;
      }
      return true;
    });
  }

  function activate(type, isSuper) {
    const { duration } = POWERUP_TYPES[type];
    game.audio.playSound("powerup");

    if (type === "REBUILDSHIELDS") {
      game.shelters.rebuild();
      extend(type, duration);
      if (isSuper) {
        extend("SHIELD", POWERUP_TYPES.SHIELD.duration);
      }
    } else {
      extend(type, duration * (isSuper ? 2 : 1));
      if (type === "JAMMER") {
        game.clearAll("enemyBullets");
      }
    }
  }

  /** Does nothing if it already lasts longer. */
  function extend(type, duration) {
    const { activePowerups, powerupDurations } = game.state;
    if (game.time + duration > activePowerups[type]) {
      activePowerups[type] = game.time + duration;
      powerupDurations[type] = duration;
    }
  }

  function getTimers() {
    return Object.entries(game.state.activePowerups)
      .filter(([, expiry]) => expiry > game.time)
      .map(([type, expiry]) => {
        const { emoji, label } = POWERUP_TYPES[type];
        const duration = game.state.powerupDurations[type];
        const remaining = expiry - game.time;
        return {
          type,
          emoji,
          label,
          elapsed: duration - remaining,
          share: type === "REBUILDSHIELDS" ? null : remaining / duration,
        };
      });
  }

  function scheduleNextBonusShip() {
    game.state.nextBonusShipTs = game.time + 12000 + Math.random() * 10000;
  }

  function trySpawnBonusShip() {
    const now = game.time;
    if (
      game.hasPower("VOLCANO") ||
      game.state.bonusShip ||
      game.state.waveReadyAt > now ||
      now < game.state.nextBonusShipTs
    ) {
      return;
    }

    const size = game.config.enemySize * 1.35;
    const direction = Math.random() < 0.5 ? 1 : -1;
    const bonusShip = {
      x: direction === 1 ? -size : game.state.gameWidth + size,
      y: Math.max(game.config.hudSize * 2, game.state.gameHeight * 0.08),
      vx: direction * game.config.bonusShipSpeed,
      width: size,
      height: size,
      element: document.createElement("div"),
    };
    bonusShip.element.dataset.type = "bonus-ship";
    bonusShip.element.textContent = BONUS_SHIP_CHAR;
    applyStyle(bonusShip.element, {
      position: "absolute",
      left: bonusShip.x + "px",
      top: bonusShip.y + "px",
      width: size + "px",
      height: size + "px",
      lineHeight: size + "px",
      fontSize: size + "px",
      textAlign: "center",
      userSelect: "none",
      zIndex: "6",
    });
    gameArea.appendChild(bonusShip.element);
    game.state.bonusShip = bonusShip;
  }

  function updateBonusShip() {
    trySpawnBonusShip();
    const ship = game.state.bonusShip;
    if (!ship) {
      return;
    }
    ship.x += ship.vx;
    if (
      ship.x < -ship.width * 2 ||
      ship.x > game.state.gameWidth + ship.width * 2
    ) {
      clearBonusShip();
      scheduleNextBonusShip();
      return;
    }
    ship.element.style.left = ship.x + "px";
    ship.element.style.top = ship.y + "px";
  }

  function destroyBonusShip() {
    const { bonusShip } = game.state;
    game.effects.explodeAt(bonusShip);
    clearBonusShip();
    scheduleNextBonusShip();
    spawn(
      bonusShip.x + bonusShip.width / 2 - game.config.powerupSize / 2,
      bonusShip.y,
      true,
    );
    game.audio.playSound("powerup");
  }

  function clearBonusShip() {
    if (!game.state.bonusShip) {
      return;
    }
    game.state.bonusShip.element.remove();
    game.state.bonusShip = null;
  }
}
