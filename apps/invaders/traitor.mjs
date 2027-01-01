/**
 * With the `TRAITOR` power: an alien which shoots the others.
 */

import { applyStyle } from "./utils.mjs";

const TRAITOR_CHAR = "🤝";
const TIME_BETWEEN_TRAITOR_SHOTS_MS = 300;
/** How many cows kill it. Comets and bombs do it at once. */
export const TRAITOR_HEALTH = 4;

/** @param {Object} game - See `index.mjs` */
export function createTraitor(game) {
  return { recruit, update, hurt, clear };

  /** At the beginning of a wave, if the previous one died. */
  function recruit() {
    const candidates = game.state.enemies.filter((enemy) => !enemy.isBoss);
    if (
      !game.hasPower("TRAITOR") ||
      game.state.traitor !== null ||
      candidates.length < 2
    ) {
      return;
    }
    const traitor = candidates[Math.floor(Math.random() * candidates.length)];
    game.state.enemies.splice(game.state.enemies.indexOf(traitor), 1);
    traitor.helmetElements.forEach((helmetElt) => helmetElt.remove());
    const badgeElt = document.createElement("div");
    badgeElt.textContent = TRAITOR_CHAR;
    applyStyle(badgeElt, {
      position: "absolute",
      top: "-0.7em",
      left: "-1em",
      right: "-1em",
      fontSize: "0.7em",
      lineHeight: "1",
    });
    traitor.element.appendChild(badgeElt);
    traitor.element.dataset.type = "traitor";
    game.state.traitor = {
      x: traitor.x,
      y: traitor.y,
      width: traitor.width,
      height: traitor.height,
      element: traitor.element,
      health: TRAITOR_HEALTH,
      target: null,
      lastShotTs: game.time,
    };
  }

  /** It stays above shelters, under an alien, and shoots it. */
  function update() {
    const { traitor, enemies, waveReadyAt, gameWidth, gameHeight } = game.state;
    if (traitor === null) {
      return;
    }
    const hasArrived = Math.abs(gameHeight * 0.66 - traitor.y) < 2;
    traitor.y += (gameHeight * 0.66 - traitor.y) * 0.06;
    if (!enemies.includes(traitor.target)) {
      traitor.target = enemies[Math.floor(Math.random() * enemies.length)];
    }
    if (traitor.target) {
      const maxMove = game.config.playerSpeed * 0.6;
      const dx =
        traitor.target.x +
        traitor.target.width / 2 -
        (traitor.x + traitor.width / 2);
      traitor.x += Math.max(-maxMove, Math.min(maxMove, dx));
      traitor.x = Math.max(0, Math.min(gameWidth - traitor.width, traitor.x));
    }
    traitor.element.style.left = traitor.x + "px";
    traitor.element.style.top = traitor.y + "px";
    if (
      hasArrived &&
      enemies.length > 0 &&
      waveReadyAt <= game.time &&
      game.time - traitor.lastShotTs > TIME_BETWEEN_TRAITOR_SHOTS_MS
    ) {
      traitor.lastShotTs = game.time;
      game.shots.addBullet({
        centerX: traitor.x + traitor.width / 2,
        y: traitor.y,
        vx: 0,
        vy: -game.config.bulletSpeed,
        explosive: false,
        damage: 1,
        nbPierces: 0,
        canRicochet: false,
      });
    }
  }

  function hurt(damage) {
    const { traitor } = game.state;
    game.effects.explodeAt(traitor);
    game.audio.playSound("hit");
    traitor.health -= damage;
    if (traitor.health <= 0) {
      game.effects.flingAway(traitor.element);
      game.state.traitor = null;
      return;
    }
    traitor.element.animate(
      [
        { translate: "0 8px", opacity: 0.3 },
        { translate: "0 0", opacity: 1 },
      ],
      { duration: 200, easing: "ease-out" },
    );
  }

  function clear() {
    if (game.state.traitor) {
      game.state.traitor.element.remove();
      game.state.traitor = null;
    }
  }
}
