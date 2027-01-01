/**
 * What is shot at aliens, by the player and others.
 */

import { PROJECTILES } from "./projectiles.mjs";
import { applyStyle, circleHitsRect } from "./utils.mjs";

/** Without moving for that long, the player is steady. */
const STEADY_MS = 150;
const SENT_BACK_COW_DAMAGE = 3;

/** @param {Object} game - See `index.mjs` */
export function createShots(game) {
  const { gameArea, STYLE } = game;

  return { shoot, addBullet, update, ricochet, sendCowBack, detonate };

  function shoot() {
    if (
      !game.state.started ||
      game.state.gameOverAt !== null ||
      game.shop.isOpen()
    ) {
      return;
    }
    const now = game.time;
    const effectiveFireRate = getTimeBetweenShots();

    if (now - game.state.lastShot > effectiveFireRate) {
      const spread = game.state.activePowerups.SPREAD > now;
      const explosive = game.state.activePowerups.EXPLOSIVE > now;
      const angles = spread ? [-18, 0, 18] : [0];
      const { player } = game.state;
      for (const angleDeg of angles) {
        const angleRad = (angleDeg * Math.PI) / 180;
        addBullet({
          centerX: player.x + player.width / 2,
          y: player.y,
          vx: Math.sin(angleRad) * game.config.bulletSpeed,
          vy: -Math.cos(angleRad) * game.config.bulletSpeed,
          explosive:
            explosive || Math.random() < game.getUpgradeShare("EXPLOSION"),
          damage: pickDamage(),
          nbPierces: Math.random() < game.getUpgradeShare("PIERCE") ? 1 : 0,
          canRicochet: Math.random() < game.getUpgradeShare("BOUNCE"),
        });
      }
      game.audio.playSound("shoot");
      game.state.lastShot = now;
    }
  }

  /** In milliseconds. The better the player does, the faster it gets. */
  function getTimeBetweenShots() {
    let time = game.config.fireRate * (1 - (game.state.multiplier - 1) * 0.04);
    const isSteady = game.time - game.state.player.lastMoveTs > STEADY_MS;
    time /=
      1 +
      game.getUpgradeShare("FIRE_RATE") +
      (isSteady ? game.getUpgradeShare("STEADY") : 0);
    if (game.gauge.isInFrenzy()) {
      time *= 0.75;
    }
    if (game.state.activePowerups.RAPIDFIRE > game.time) {
      time *= 0.5;
    }
    return Math.max(45, time) / (game.hasPower("NO_SHELTER") ? 3 : 1);
  }

  /**
   * Most aliens only need a few shots, 30% more damage would change nothing for them.
   * So it is a whole number: 30% of the shots hurt twice as much.
   */
  function pickDamage() {
    return Math.floor(1 + game.getUpgradeShare("DAMAGE") + Math.random());
  }

  /**
   * @param {Object} properties
   * @param {number} properties.damage
   * @param {number} properties.nbPierces - How many more targets it can go
   * through
   * @param {boolean} properties.canRicochet - Whether it bounces, once
   * @param {Set} [properties.alreadyHit] - Targets it can't hit anymore
   * @param {boolean} [properties.isCow] - Sent back to aliens
   * @param {boolean} [properties.sparesShelters]
   */
  function addBullet({ centerX, alreadyHit = new Set(), ...properties }) {
    const { isCow = false } = properties;
    const shotSize =
      game.config.playerBulletSize *
      (1 + game.getUpgradeShare("SHOT_SIZE")) *
      Math.min(3, Math.sqrt(properties.damage));
    const size = isCow ? game.config.bulletSize * 1.3 : shotSize;
    const bullet = {
      x: centerX - size / 2,
      width: size,
      height: size,
      alreadyHit,
      ...properties,
    };
    const bulletElt = document.createElement("div");
    bulletElt.dataset.type = "bullet";
    applyStyle(bulletElt, {
      position: "absolute",
      left: bullet.x + "px",
      top: bullet.y + "px",
      width: size + "px",
      height: size + "px",
      borderRadius: size + "px",
      backgroundColor: STYLE.windowActiveHeaderText,
      boxShadow: bullet.explosive
        ? `0 0 ${size}px ${STYLE.windowActiveHeaderText}`
        : "none",
      userSelect: "none",
    });
    if (isCow) {
      bulletElt.textContent = PROJECTILES.COW.char;
      applyStyle(bulletElt, {
        backgroundColor: "transparent",
        fontSize: size + "px",
        lineHeight: size + "px",
        animation: "spin 0.5s infinite linear",
      });
    }
    gameArea.appendChild(bulletElt);
    bullet.element = bulletElt;
    game.state.bullets.push(bullet);
  }

  function update() {
    game.state.bullets = game.state.bullets.filter((bullet) => {
      bullet.x += bullet.vx;
      bullet.y += bullet.vy;
      if (
        bullet.y <= -bullet.height ||
        bullet.y > game.state.gameHeight ||
        bullet.x < -bullet.width ||
        bullet.x > game.state.gameWidth + bullet.width
      ) {
        bullet.element.remove();
        return false;
      }
      return true;
    });
  }

  /**
   * Closest alien which isn't in `alreadyHit`, `null` if none.
   * @returns {Object|null} - Its `distance`, as well as `dx` and `dy` to go to it
   */
  function findClosestTarget(x, y, maxDistance, alreadyHit = new Set()) {
    let closest = null;
    let minDistance = maxDistance;
    for (const list of [game.state.enemies, game.state.divers]) {
      for (const target of list) {
        const dx = target.x + target.width / 2 - x;
        const dy = target.y + target.height / 2 - y;
        const distance = Math.hypot(dx, dy);
        if (
          distance < minDistance &&
          !alreadyHit.has(target) &&
          !game.divers.isRising(target)
        ) {
          closest = { dx, dy, distance };
          minDistance = distance;
        }
      }
    }
    return closest;
  }

  function ricochet(bullet) {
    const centerX = bullet.x + bullet.width / 2;
    const target = findClosestTarget(
      centerX,
      bullet.y + bullet.height / 2,
      game.state.gameWidth * 0.25,
      bullet.alreadyHit,
    );
    if (target === null || target.distance === 0) {
      return;
    }
    addBullet({
      centerX,
      y: bullet.y,
      vx: (target.dx / target.distance) * game.config.bulletSpeed,
      vy: (target.dy / target.distance) * game.config.bulletSpeed,
      explosive: bullet.explosive,
      damage: bullet.damage,
      nbPierces: 0,
      canRicochet: false,
      alreadyHit: new Set(bullet.alreadyHit),
    });
  }

  /** Toward the closest alien, and through the first ones. */
  function sendCowBack(cow) {
    const centerX = cow.x + cow.width / 2;
    const target = findClosestTarget(centerX, cow.y + cow.height / 2, Infinity);
    const isAimed = target !== null && target.distance > 0;
    const speed = game.config.bulletSpeed * 0.8;
    addBullet({
      centerX,
      y: cow.y,
      vx: isAimed ? (target.dx / target.distance) * speed : 0,
      vy: isAimed ? (target.dy / target.distance) * speed : -speed,
      explosive: false,
      damage: SENT_BACK_COW_DAMAGE,
      nbPierces: 2,
      canRicochet: false,
      isCow: true,
      sparesShelters: true,
    });
    game.audio.playSound("hit");
  }

  function detonate(cx, cy, ignoredTarget) {
    const isHuge = game.hasPower("VOLCANO");
    const radius = game.config.enemySize * (isHuge ? 5.5 : 2.25);
    game.effects.spawnParticles(cx, cy, STYLE.windowActiveHeaderText);
    if (isHuge) {
      // (faint, as there are many of them)
      game.effects.drawBlast(cx, cy, radius, 0.25);
    }

    const targets = [...game.state.enemies, ...game.state.divers].filter(
      (target) =>
        target !== ignoredTarget &&
        !game.divers.isRising(target) &&
        circleHitsRect(cx, cy, radius, target),
    );
    targets.forEach((target) => game.enemies.hitTarget(target));
    // Explosions can be very frequent, don't make the game stutter
    if (
      targets.length >= 3 &&
      !game.hasPower("EXPLOSION") &&
      game.time - game.state.lastFreezeTs > 600
    ) {
      game.effects.freeze(4);
    }
  }
}
