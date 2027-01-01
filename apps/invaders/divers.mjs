/**
 * Aliens which left the others to throw themselves at the player, and ghosts.
 */

import { applyStyle, pickWeightedFrom } from "./utils.mjs";

const DAMAGE = 15;
/** With the `COWS` power. */
const GHOST_CHAR = "👻";
/** Before that, it can't be hit: it would be by the shots following the one which killed it. */
const GHOST_RISE_MS = 700;

/** @param {Object} game - See `index.mjs` */
export function createDivers(game) {
  const { gameArea, STYLE } = game;

  return { trySpawnDiver, dive, addGhost, isRising, update, kill };

  function trySpawnDiver() {
    if (game.state.enemies.length === 0) return;
    // Scale chance with level
    const chance =
      (0.00012 + (game.state.level - 1) * 0.00006) * game.state.enemies.length;
    if (Math.random() > chance) return;

    const candidates = game.state.enemies.filter((enemy) => !enemy.isBoss);
    if (candidates.length === 0) {
      return;
    }
    dive(pickWeightedFrom(candidates, "diveWeight"));
  }

  /** Make an enemy leave the others to throw itself at the player. */
  function dive(source) {
    const idx = game.state.enemies.indexOf(source);
    game.state.enemies.splice(idx, 1);

    const diver = {
      x: source.x,
      y: source.y,
      width: source.width,
      height: source.height,
      element: source.element,
      speed: game.config.diveSpeed,
    };
    diver.element.style.animation = "diveEnemy 0.4s infinite";
    game.state.divers.push(diver);
  }

  /** An alien which was destroyed comes back, to throw itself at the player. */
  function addGhost({ x, y, width, height }) {
    const element = document.createElement("div");
    element.textContent = GHOST_CHAR;
    element.dataset.type = "ghost";
    applyStyle(element, {
      position: "absolute",
      left: x + "px",
      top: y + "px",
      width: width + "px",
      height: height + "px",
      fontSize: width + "px",
      lineHeight: height + "px",
      textAlign: "center",
      userSelect: "none",
      animation: "swing 0.5s ease-in-out infinite alternate",
    });
    element.animate([{ opacity: 0 }, { opacity: 0.5 }], GHOST_RISE_MS);
    gameArea.appendChild(element);
    game.state.divers.push({
      risesUntil: game.time + GHOST_RISE_MS,
      x,
      y,
      width,
      height,
      element,
      speed: game.config.diveSpeed * 0.7,
    });
  }

  function isRising({ risesUntil = -Infinity }) {
    return risesUntil > game.time;
  }

  function update() {
    game.state.divers = game.state.divers.filter((diver) => {
      if (isRising(diver)) {
        return true;
      }
      // Steer toward player X
      const px = game.state.player.x + game.state.player.width / 2;
      const dx = px - (diver.x + diver.width / 2);
      const dist = Math.abs(dx);
      const steer =
        Math.min(dist, game.config.playerSpeed * 0.5) * Math.sign(dx);
      diver.x += steer;
      diver.y += diver.speed;

      diver.element.style.left = diver.x + "px";
      diver.element.style.top = diver.y + "px";

      // Off screen
      if (diver.y > game.state.gameHeight + diver.height) {
        diver.element.remove();
        return false;
      }

      // Hit player
      if (game.isOnPlayer(diver)) {
        game.player.hurt(DAMAGE);
        game.effects.spawnParticles(
          diver.x + diver.width / 2,
          diver.y + diver.height / 2,
          STYLE.windowActiveHeaderText,
        );
        diver.element.remove();
        return false;
      }
      return true;
    });
  }

  function kill(diver) {
    game.effects.explodeAt(diver);
    game.state.divers.splice(game.state.divers.indexOf(diver), 1);
    game.enemies.onKill(diver);
  }
}
