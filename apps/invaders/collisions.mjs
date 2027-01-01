/**
 * What happens when things touch each other.
 */

import { TRAITOR_HEALTH } from "./traitor.mjs";
import { rectsOverlap } from "./utils.mjs";

/** Of aliens reaching the ground. */
const DAMAGE = { ALIEN: 7, BOSS: 40 };

/** @param {Object} game - See `index.mjs` */
export function createCollisions(game) {
  return { check };

  function check() {
    // Player bullets vs enemies & shields
    for (let i = game.state.bullets.length - 1; i >= 0; i--) {
      const bullet = game.state.bullets[i];

      if (game.state.bonusShip && rectsOverlap(bullet, game.state.bonusShip)) {
        bullet.element.remove();
        game.state.bullets.splice(i, 1);
        game.powerups.destroyBonusShip();
        continue;
      }

      const canHit = (target) =>
        !bullet.alreadyHit.has(target) &&
        !game.divers.isRising(target) &&
        rectsOverlap(bullet, target);
      const target =
        game.state.enemies.find(canHit) ?? game.state.divers.find(canHit);
      if (target) {
        bullet.alreadyHit.add(target);
        if (bullet.nbPierces > 0) {
          bullet.nbPierces--;
        } else {
          bullet.element.remove();
          game.state.bullets.splice(i, 1);
          if (bullet.canRicochet) {
            game.shots.ricochet(bullet);
          }
        }
        game.enemies.hitTarget(target, bullet.damage);
        if (bullet.explosive) {
          game.shots.detonate(
            bullet.x + bullet.width / 2,
            bullet.y + bullet.height / 2,
            target,
          );
        }
        game.audio.playSound("hit");
      } else if (bullet.vy < 0 && !bullet.sparesShelters) {
        // (those going down after a ricochet spare the shelters)
        for (let k = game.state.shields.length - 1; k >= 0; k--) {
          const shield = game.state.shields[k];
          if (rectsOverlap(bullet, shield)) {
            bullet.element.remove();
            game.state.bullets.splice(i, 1);
            shield.element.remove();
            game.state.shields.splice(k, 1);
            break;
          }
        }
      }
    }

    // Enemy bullets vs player & shields
    game.state.enemyBullets = game.state.enemyBullets.filter((bullet) => {
      const shieldIndex = game.state.shields.findIndex((shield) =>
        rectsOverlap(bullet, shield),
      );
      if (shieldIndex < 0) {
        return true;
      }
      if (bullet.kind === "BOMB") {
        game.projectiles.explodeBomb(bullet);
        return false;
      }
      game.state.shields[shieldIndex].element.remove();
      game.state.shields.splice(shieldIndex, 1);
      if (bullet.kind === "COMET") {
        return true;
      }
      bullet.element.remove();
      return false;
    });
    const thrownAtTraitor =
      game.state.traitor &&
      game.state.enemyBullets.find((bullet) =>
        rectsOverlap(bullet, game.state.traitor),
      );
    if (thrownAtTraitor) {
      game.traitor.hurt(thrownAtTraitor.kind === "COW" ? 1 : TRAITOR_HEALTH);
      if (thrownAtTraitor.kind !== "COMET") {
        game.state.enemyBullets.splice(
          game.state.enemyBullets.indexOf(thrownAtTraitor),
          1,
        );
        if (thrownAtTraitor.kind === "BOMB") {
          game.projectiles.explodeBomb(thrownAtTraitor);
        } else {
          thrownAtTraitor.element.remove();
        }
      }
    }
    // (copied first, as some are removed)
    for (const bullet of game.state.enemyBullets.slice()) {
      if (game.isOnPlayer(bullet)) {
        bullet.element.remove();
        game.state.enemyBullets.splice(
          game.state.enemyBullets.indexOf(bullet),
          1,
        );
        if (bullet.kind === "BOMB") {
          game.projectiles.explodeBomb(bullet);
        } else if (bullet.kind === "COW" && game.hasPower("COWS")) {
          game.shots.sendCowBack(bullet);
        } else {
          game.player.hurt(bullet.damage);
        }
      }
    }

    // Enemy formation touching player or bottom
    for (const enemy of game.state.enemies.slice()) {
      const hasLanded =
        enemy.y + enemy.height >= game.state.gameHeight - 50 ||
        game.isOnPlayer(enemy);
      if (!hasLanded) {
        continue;
      }
      game.player.hurt(enemy.isBoss ? DAMAGE.BOSS : DAMAGE.ALIEN);
      game.background.hit(enemy.x + enemy.width / 2, enemy.isBoss ? 2.5 : 1);
      if (enemy.isBoss) {
        enemy.y = game.state.gameHeight * 0.1; // it goes back for another round
      } else {
        game.effects.explodeAt(enemy);
        game.effects.flingAway(enemy.element);
        game.state.enemies.splice(game.state.enemies.indexOf(enemy), 1);
      }
    }
  }
}
