/**
 * What aliens throw at the player.
 */

import { applyStyle, circleHitsRect } from "./utils.mjs";
import { getMaxCows, getSpecials } from "./waves.mjs";

/**
 * What is thrown at the player.
 *   - `size`: relative to a cow
 *   - `speed`: relative to a cow
 */
export const PROJECTILES = {
  // Falls straight
  COW: { char: "🐄", damage: 11, size: 1, speed: 1 },
  // Charges at the player, through shelters. Its path is shown before.
  COMET: { char: "☄️", damage: 24, size: 1.9, speed: 4 },
  // Falls on the player. Everything around is destroyed when it touches something.
  BOMB: { char: "💣", damage: 28, size: 1.6, speed: 1.1 },
};
const WARNING_MS = 750; // for comets, where bombs fall is always shown
const BLAST_RADIUS = 0.1; // of a bomb, as a share of the width

/** @param {Object} game - See `index.mjs` */
export function createProjectiles(game) {
  const { gameArea, STYLE } = game;

  return {
    getCowSpeed,
    canThrowCow,
    throwProjectile,
    update,
    updateSpecials,
    getCometPaths,
    getBlastZones,
    explodeBomb,
  };

  function getCowSpeed() {
    return (
      0.0035 *
      game.state.gameHeight *
      (1 + (game.state.level - 1) * 0.022) *
      (1 + game.getUpgradeShare("COW_SPEED")) *
      (game.hasPower("SLOWNESS") ? 0.5 : 1)
    );
  }

  function canThrowCow() {
    const nbCows = game.state.enemyBullets.filter(
      ({ kind }) => kind === "COW",
    ).length;
    return nbCows < getMaxCows(game.state.level);
  }

  /**
   * @param {string} kind - A key of `PROJECTILES`
   * @param {Object} thrower
   * @param {number} [vx] - In pixels per frame
   * @param {number} [vy]
   */
  function throwProjectile(
    kind,
    thrower,
    vx = 0,
    vy = getCowSpeed() * PROJECTILES[kind].speed,
  ) {
    const { char, damage, size } = PROJECTILES[kind];
    const width = game.config.bulletSize * size;
    const bullet = {
      kind,
      damage,
      x: thrower.x + thrower.width / 2 - width / 2,
      y: thrower.y + thrower.height,
      vx,
      vy,
      width,
      height: width,
    };
    const bulletElt = document.createElement("div");
    bulletElt.dataset.type = "enemy-bullet";
    bulletElt.textContent = char;
    applyStyle(bulletElt, {
      position: "absolute",
      left: bullet.x + "px",
      top: bullet.y + "px",
      fontSize: width + "px",
      lineHeight: width + "px",
      width: width + "px",
      height: width + "px",
      transformOrigin: "center center",
      userSelect: "none",
    });
    if (kind === "COW") {
      bulletElt.style.animation = "spin 3s infinite linear";
    } else {
      // To be seen whatever the background is
      bulletElt.style.filter = `drop-shadow(0 0 5px ${STYLE.windowActiveHeaderText})`;
    }
    if (kind === "COMET") {
      // Head first, this emoji goes down and to the left
      const angle = Math.atan2(vy, vx) - Math.PI * 0.75;
      bulletElt.style.transform = `rotate(${angle}rad)`;
    }
    gameArea.appendChild(bulletElt);
    bullet.element = bulletElt;
    game.state.enemyBullets.push(bullet);
  }

  function update() {
    game.state.enemyBullets = game.state.enemyBullets.filter((bullet) => {
      bullet.x += bullet.vx;
      bullet.y += bullet.vy;
      if (bullet.kind === "BOMB" && bullet.y + bullet.height >= getGroundY()) {
        explodeBomb(bullet);
        return false;
      }
      if (bullet.y >= game.state.player.y + game.state.player.height) {
        // It can't touch the player anymore
        if (bullet.kind === "COW") {
          game.herd.add(bullet, game.state.gameWidth, game.state.gameHeight);
          game.background.hit(bullet.x + bullet.width / 2);
        } else {
          bullet.element.remove();
          game.effects.explodeAt(bullet);
          game.background.hit(bullet.x + bullet.width / 2, 2.5);
          game.effects.shakeScreen(0.5);
        }
        return false;
      }
      if (
        bullet.x < -bullet.width ||
        bullet.x > game.state.gameWidth + bullet.width
      ) {
        bullet.element.remove();
        return false;
      }
      return true;
    });
  }

  /** The most dangerous projectiles, which the player can see coming. */
  function updateSpecials() {
    const { enemies, enemyBullets, activePowerups, level, gameHeight } =
      game.state;
    if (activePowerups.JAMMER > game.time) {
      game.state.warnings = [];
      return;
    }
    game.state.warnings = game.state.warnings.filter((warning) => {
      if (game.time < warning.readyAt) {
        return true;
      }
      // (it is prevented by shooting who was about to throw it)
      if (enemies.includes(warning.thrower)) {
        throwSpecial(warning);
      }
      return false;
    });

    const { kinds, nbAtOnce, cooldown } = getSpecials(level);
    const nbOnScreen =
      game.state.warnings.length +
      enemyBullets.filter(({ kind }) => kind !== "COW").length;
    if (
      kinds.length === 0 ||
      nbOnScreen > 0 ||
      game.time - game.state.lastSpecialTs < cooldown
    ) {
      return;
    }
    // From high enough, so there is time to react
    const throwers = enemies.filter(
      ({ x, y, width }) =>
        x > 0 &&
        x + width < game.state.gameWidth &&
        y > 0 &&
        y < gameHeight * 0.5,
    );
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    for (let i = 0; i < nbAtOnce && throwers.length > 0; i++) {
      const index = Math.floor(Math.random() * throwers.length);
      const [thrower] = throwers.splice(index, 1);
      // The first one goes at the player, the next ones where he could flee
      const side = i % 2 === 1 ? 1 : -1;
      const lead = i === 0 ? 0 : side * game.state.gameWidth * 0.14;
      game.state.warnings.push({
        kind,
        thrower,
        targetX: game.state.player.x + game.state.player.width / 2 + lead,
        readyAt: game.time + i * 250 + (kind === "COMET" ? WARNING_MS : 0),
      });
      game.state.lastSpecialTs = game.time;
    }
  }

  function throwSpecial({ kind, thrower, targetX }) {
    const dx = targetX - (thrower.x + thrower.width / 2);
    const dy = game.state.player.y - (thrower.y + thrower.height);
    const speed = getCowSpeed() * PROJECTILES[kind].speed;
    const distance = Math.hypot(dx, dy);
    throwProjectile(
      kind,
      thrower,
      (dx / distance) * speed,
      (dy / distance) * speed,
    );
  }

  /** Where comets go and are about to go, to show it in advance. */
  function getCometPaths() {
    const toY = getGroundY();
    const width = game.config.bulletSize * PROJECTILES.COMET.size;
    const createPath = (fromX, fromY, dx, dy, strength) => ({
      fromX,
      fromY,
      toX: fromX + (dx / dy) * (toY - fromY),
      toY,
      width,
      strength,
    });
    const { warnings, enemyBullets, enemies, player } = game.state;
    return [
      ...warnings
        .filter((w) => w.kind === "COMET" && enemies.includes(w.thrower))
        .map(({ thrower, targetX, readyAt }) => {
          const fromX = thrower.x + thrower.width / 2;
          const fromY = thrower.y + thrower.height;
          const progress = 1 - (readyAt - game.time) / WARNING_MS;
          return createPath(
            fromX,
            fromY,
            targetX - fromX,
            player.y - fromY,
            Math.max(0, progress),
          );
        }),
      ...enemyBullets
        .filter((bullet) => bullet.kind === "COMET" && bullet.y < player.y)
        .map(({ x, y, vx, vy, width: size }) =>
          createPath(x + size / 2, y + size / 2, vx, vy, 1),
        ),
    ];
  }

  /** Where bombs are going to explode, to show it on the ground. */
  function getBlastZones() {
    const groundY = getGroundY();
    return game.state.enemyBullets
      .filter(({ kind }) => kind === "BOMB")
      .map(({ x, y, vx, vy, width, height }) => ({
        x: x + width / 2 + (vx / vy) * (groundY - height - y),
        y: groundY,
        radius: BLAST_RADIUS * game.state.gameWidth,
      }));
  }

  /** Where bombs explode: as low as the player. */
  function getGroundY() {
    return game.state.player.y + game.state.player.height;
  }

  /** It destroys shelters, and hurts the player if he is too close. */
  function explodeBomb(bomb) {
    const centerX = bomb.x + bomb.width / 2;
    const centerY = bomb.y + bomb.height / 2;
    const radius = BLAST_RADIUS * game.state.gameWidth;
    bomb.element.remove();
    game.state.shields = game.state.shields.filter((shield) => {
      if (!circleHitsRect(centerX, centerY, radius, shield)) {
        return true;
      }
      shield.element.remove();
      return false;
    });

    game.effects.drawBlast(centerX, centerY, radius, 0.9);
    game.effects.explodeAt(bomb);
    game.background.hit(centerX, 4);
    game.effects.shakeScreen(1);
    game.audio.playSound("blast");
    if (circleHitsRect(centerX, centerY, radius, game.state.player)) {
      game.player.hurt(bomb.damage);
    }
  }
}
