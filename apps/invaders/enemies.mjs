/**
 * The aliens of a wave, while they follow its pattern (see `waves.mjs`).
 */

import { applyStyle, pickWeightedFrom } from "./utils.mjs";
import {
  GRID,
  countEnemies,
  getBossAttack,
  getBossHealth,
  getGridLayout,
  getGrowth,
  getHelmetHealth,
  getPattern,
  getTier,
  isBossLevel,
} from "./waves.mjs";

const ALIEN_CHARS = ["👾", "🛸", "👽"];
const BOSS_CHAR = "🛸";
const HELMET_CHAR = "🪖";
/** Share of destroyed aliens which come back with the `COWS` power. */
const GHOST_SHARE = 0.2;
/** When that few are left in a wave, they all throw themselves at the player. */
const LAST_STAND_SHARE = 0.15;
/** Bosses call others when that few are left, so there is always something to hit. */
const MAX_BEFORE_REINFORCEMENTS = 3;
const NB_REINFORCEMENTS = 5;
const TIME_BETWEEN_REINFORCEMENTS_MS = 3000;

/** @param {Object} game - See `index.mjs` */
export function createEnemies(game) {
  const { gameArea, STYLE } = game;

  return {
    setup,
    areAllDead,
    updatePattern,
    updateGrid,
    updateReinforcements,
    updateLastStand,
    hitTarget,
    onKill,
  };

  function setup() {
    game.clearAll("enemies", "divers");
    game.state.waveProgress = 0;
    game.state.nbToCome = 0;
    const pattern = getPattern(game.state.level);
    if (pattern === GRID) {
      setupGrid();
      return;
    }
    game.state.nbToCome = countEnemies(game.state.level);
    addGroup();
  }

  /** Those of a pattern which come next: all of them, unless it has `groups`. */
  function addGroup() {
    const { nbToCome, waveProgress, level } = game.state;
    const pattern = getPattern(level);
    const field = getField();
    const firstSlot = field.nbEnemies - nbToCome;
    const size = Math.min(nbToCome, pattern.groups?.size ?? nbToCome);
    for (let slot = firstSlot; slot < firstSlot + size; slot++) {
      const enemy = addEnemy(
        {
          slot,
          isUfo: false,
          canHaveHelmet: pattern.hasHelmets !== false,
          ...pattern.place(slot, waveProgress, field),
        },
        pattern.getChar(slot, field.nbEnemies),
        "swing 1s ease-in-out infinite alternate",
      );
      if (firstSlot > 0) {
        appear(enemy);
      }
    }
    game.state.nbToCome -= size;
    game.state.nextGroupTs = game.time + (pattern.groups?.timeBetween ?? 0);
  }

  function appear(enemy) {
    enemy.element.animate([{ scale: 0 }, { scale: 1 }], 250);
  }

  /** Including those who didn't come yet. */
  function areAllDead() {
    const { enemies, divers, nbToCome } = game.state;
    return enemies.length + divers.length + nbToCome === 0;
  }

  function addEnemy(properties, char, animation) {
    const { enemySize } = getField();
    const enemy = {
      isBoss: false,
      canHaveHelmet: true,
      health: 1,
      maxHealth: 1,
      shotWeight: 1,
      diveWeight: 1,
      helmetElements: [],
      width: enemySize,
      height: enemySize,
      ...properties,
    };
    const enemyElt = document.createElement("div");
    enemyElt.dataset.type = "enemy";
    enemyElt.textContent = char;
    applyStyle(enemyElt, {
      position: "absolute",
      left: enemy.x + "px",
      top: enemy.y + "px",
      fontSize: enemySize + "px",
      width: enemySize + "px",
      height: enemySize + "px",
      lineHeight: enemySize + "px",
      textAlign: "center",
      userSelect: "none",
      animation,
    });
    if (enemy.canHaveHelmet && Math.random() < getArmoredShare()) {
      const nbHelmets = game.hasPower("SLOWNESS") ? 2 : 1;
      enemy.hitsPerHelmet = getHelmetHealth(game.state.level) - 1;
      enemy.health = enemy.maxHealth = 1 + nbHelmets * enemy.hitsPerHelmet;
      for (let i = 0; i < nbHelmets; i++) {
        const helmetElt = document.createElement("div");
        helmetElt.textContent = HELMET_CHAR;
        applyStyle(helmetElt, {
          position: "absolute",
          top: `${-0.45 * (i + 1)}em`,
          left: "0",
          right: "0",
          fontSize: "0.65em",
          lineHeight: "1",
        });
        enemyElt.appendChild(helmetElt);
        enemy.helmetElements.push(helmetElt);
      }
    }
    gameArea.appendChild(enemyElt);
    enemy.element = enemyElt;
    game.state.enemies.push(enemy);
    return enemy;
  }

  function setupGrid() {
    const { level } = game.state;
    const { rows, cols } = getGridLayout(level);
    const baseSpeed = getBaseEnemySpeed();
    const { enemySize } = getField();
    const bossSize =
      game.config.enemySize * Math.min(4, 2 + 0.3 * getTier(level));
    const bossFormationOffset = isBossLevel(level) ? bossSize * 1.65 : 0;
    const spacing = enemySize * 1.4;
    const totalWidth = cols * spacing;
    const startX = (game.state.gameWidth - totalWidth) / 2;
    const startY = game.state.gameHeight * 0.1;

    if (isBossLevel(level)) {
      const bossHealth = getBossHealth(level);
      const boss = {
        isUfo: true,
        isBoss: true,
        health: bossHealth,
        maxHealth: bossHealth,
        shotWeight: 3,
        diveWeight: 0,
        helmetElements: [],
        lastShotTs: -Infinity,
        speed: baseSpeed * 1.1,
        x: (game.state.gameWidth - bossSize) / 2,
        y: startY,
        width: bossSize,
        height: bossSize,
      };
      const bossElt = document.createElement("div");
      bossElt.dataset.type = "enemy";
      applyStyle(bossElt, {
        position: "absolute",
        left: boss.x + "px",
        top: boss.y + "px",
        fontSize: bossSize + "px",
        width: bossSize + "px",
        height: bossSize * 1.35 + "px",
        lineHeight: bossSize + "px",
        textAlign: "center",
        userSelect: "none",
        color: STYLE.windowActiveHeaderText,
      });
      const bossIcon = document.createElement("div");
      bossIcon.textContent = BOSS_CHAR;
      const bossHealthElt = document.createElement("div");
      bossHealthElt.dataset.type = "boss-health";
      applyStyle(bossHealthElt, {
        fontSize: Math.max(8, bossSize * 0.17) + "px",
        lineHeight: "1",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textAlign: "center",
      });
      bossElt.appendChild(bossIcon);
      bossElt.appendChild(bossHealthElt);
      bossElt.style.animation = "circle 4s infinite linear";
      gameArea.appendChild(bossElt);
      boss.element = bossElt;
      boss.healthElement = bossHealthElt;
      updateBossHealth(boss);
      game.state.enemies.push(boss);
    }

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const isUfo = row === rows - 1;
        let animation = "upDown 2s infinite alternate";
        if (row === 2) {
          animation = "swing 2s ease-in-out infinite alternate";
        } else if (row === 3) {
          animation = "circle 3s infinite linear";
        }
        addEnemy(
          {
            isUfo,
            shotWeight: row === 0 || isUfo ? 2 : 1,
            diveWeight: row === rows - 2 ? 3 : 1,
            speed: baseSpeed * (isUfo ? 2 : row === 0 ? 1.2 : 1),
            x: startX + col * spacing,
            y: startY + row * spacing + bossFormationOffset,
          },
          isUfo ? ALIEN_CHARS[1] : ALIEN_CHARS[row % ALIEN_CHARS.length],
          animation,
        );
      }
    }
  }

  function updateBossHealth(boss) {
    if (!boss.healthElement) {
      return;
    }
    const maxPips = Math.min(boss.maxHealth, 12);
    const pips = Math.ceil((boss.health / boss.maxHealth) * maxPips);
    boss.healthElement.textContent = "♥".repeat(pips);
  }

  function getField() {
    const growth = getGrowth(game.state.level);
    return {
      width: game.state.gameWidth,
      height: game.state.gameHeight,
      enemySize: game.config.enemySize / Math.sqrt(Math.max(1, growth / 1.4)),
      nbEnemies: countEnemies(game.state.level),
      growth,
    };
  }

  /** Part of the aliens wearing a helmet, which have to be hit several times. */
  function getArmoredShare() {
    return Math.min(0.9, getTier(game.state.level) * 0.16);
  }

  /** Speed of the slowest enemies of a wave, before `getEnemySpeedBonus`. */
  function getBaseEnemySpeed() {
    // Wave 2 is already harder, so only speed up from wave 3.
    const nbSpeedUps = Math.max(0, game.state.level - 2);
    return 0.002 * game.state.gameWidth * (1 + Math.min(1, nbSpeedUps * 0.03));
  }

  /**
   * The fewer enemies left in the formation, the faster they go.
   */
  function getEnemySpeedBonus() {
    const nbAtStart = countEnemies(game.state.level);
    const nbLeft = game.state.enemies.length + game.state.nbToCome;
    const missingShare = 1 - nbLeft / nbAtStart;
    // There are few aliens around a boss for long, and it has to stay within reach
    const maxBonus = isBossLevel(game.state.level) ? 0.0016 : 0.0036;
    return maxBonus * game.state.gameWidth * missingShare;
  }

  /**
   * Aliens slow down when they get close to the ground, or there would be no time
   * to react.
   * @returns {number} - Multiplies their speed: from 1 to 0.45
   */
  function getSpeedNearGround() {
    const { enemies, gameHeight } = game.state;
    const bottom = Math.max(...enemies.map(({ y, height }) => y + height));
    const progress = (bottom / gameHeight - 0.45) / 0.45;
    return 1 - 0.55 * Math.max(0, Math.min(1, progress));
  }

  function updatePattern() {
    const pattern = getPattern(game.state.level);
    if (game.state.nbToCome > 0 && game.time >= game.state.nextGroupTs) {
      addGroup();
    }
    game.state.waveProgress +=
      (getBaseEnemySpeed() + getEnemySpeedBonus()) * getSpeedNearGround();
    const field = getField();
    for (const enemy of game.state.enemies) {
      Object.assign(
        enemy,
        pattern.place(enemy.slot, game.state.waveProgress, field),
      );
    }

    const cooldown = pattern.cooldown / (1 + game.state.level * 0.05);
    if (
      game.state.activePowerups.JAMMER > game.time ||
      game.time - game.state.lastEnemyShotTs < cooldown
    ) {
      return;
    }
    const context = getAttackContext();
    const canAttack = context.enemies.length > 0 || game.state.nbToCome > 0;
    if (canAttack && pattern.attack(context)) {
      game.state.lastEnemyShotTs = game.time;
    }
  }

  /** When a boss has few aliens left, others appear in a line below it. */
  function updateReinforcements() {
    const { enemies, gameWidth, gameHeight, lastReinforcementsTs } = game.state;
    const boss = enemies.find((enemy) => enemy.isBoss);
    if (
      !boss ||
      enemies.length - 1 > MAX_BEFORE_REINFORCEMENTS ||
      game.time - lastReinforcementsTs < TIME_BETWEEN_REINFORCEMENTS_MS
    ) {
      return;
    }
    game.state.lastReinforcementsTs = game.time;
    const { enemySize } = getField();
    const spacing = enemySize * 1.8;
    const lineWidth = spacing * (NB_REINFORCEMENTS - 1) + enemySize;
    const centerX = boss.x + boss.width / 2;
    const startX = Math.max(
      enemySize,
      Math.min(gameWidth - lineWidth - enemySize, centerX - lineWidth / 2),
    );
    const y = Math.min(gameHeight * 0.5, boss.y + boss.height * 1.4);
    for (let i = 0; i < NB_REINFORCEMENTS; i++) {
      const enemy = addEnemy(
        {
          isUfo: false,
          canHaveHelmet: false,
          speed: getBaseEnemySpeed(),
          x: startX + i * spacing,
          y,
        },
        ALIEN_CHARS[0],
        "upDown 2s infinite alternate",
      );
      appear(enemy);
    }
  }

  function updateGrid() {
    const now = game.time;
    const speedBonus = getEnemySpeedBonus();
    const slowDown = getSpeedNearGround();
    let shouldDropAlien = false;
    let shouldDropUfo = false;

    for (let enemy of game.state.enemies) {
      const dir = enemy.isUfo
        ? game.state.ufoDirection
        : game.state.alienDirection;
      if (
        (enemy.x <= 0 && dir === -1) ||
        (enemy.x >= game.state.gameWidth - enemy.width && dir === 1)
      ) {
        if (enemy.isUfo) {
          shouldDropUfo = true;
        } else {
          shouldDropAlien = true;
        }
      }
    }

    if (shouldDropAlien) {
      game.state.alienDirection *= -1;
      game.state.enemies.forEach((enemy) => {
        if (!enemy.isUfo) {
          enemy.y += game.config.enemyDropDistance;
        }
      });
    } else {
      game.state.enemies.forEach((enemy) => {
        if (!enemy.isUfo) {
          enemy.x +=
            (enemy.speed + speedBonus) * slowDown * game.state.alienDirection;
        }
      });
    }

    if (shouldDropUfo) {
      game.state.ufoDirection *= -1;
      game.state.enemies.forEach((enemy) => {
        if (enemy.isUfo) {
          enemy.y += game.config.enemyDropDistance;
        }
      });
    } else {
      game.state.enemies.forEach((enemy) => {
        if (enemy.isUfo) {
          enemy.x +=
            (enemy.speed + speedBonus) * slowDown * game.state.ufoDirection;
        }
      });
    }

    // Enemy shooting — rate scales with level
    const canShoot = game.state.activePowerups.JAMMER <= now;
    const shootChance = Math.min(
      0.105,
      (0.0009 + Math.max(game.state.level - 2, 0) * 0.00085) *
        game.state.enemies.reduce((sum, enemy) => sum + enemy.shotWeight, 0),
    );
    if (
      canShoot &&
      game.state.enemies.length > 0 &&
      Math.random() < shootChance
    ) {
      const shooter = pickWeightedFrom(game.state.enemies, "shotWeight");
      if (shooter.isBoss) {
        const bossNumber = Math.floor(game.state.level / 3);
        const { cooldownFactor, attack } = getBossAttack(game.state.level);
        const bossCooldown =
          Math.max(1100, 1300 - bossNumber * 50) * cooldownFactor;
        if (now - shooter.lastShotTs > bossCooldown) {
          const context = getAttackContext();
          attack({
            ...context,
            boss: shooter,
            cowSpeed: context.cowSpeed * (0.95 + game.state.level * 0.02),
          });
          shooter.lastShotTs = now;
        }
      } else {
        const regularCooldown = Math.max(280, 700 - game.state.level * 50);
        if (
          now - game.state.lastEnemyShotTs > regularCooldown &&
          game.projectiles.canThrowCow()
        ) {
          game.projectiles.throwProjectile("COW", shooter);
          game.state.lastEnemyShotTs = now;
        }
      }
    }

    // Dive bomb attempt
    if (canShoot) {
      game.divers.trySpawnDiver();
    }
  }

  /** What attacks of `waves.mjs` can use. Speeds are in pixels per frame. */
  function getAttackContext() {
    const { player, level, gameWidth } = game.state;
    const cowSpeed = game.projectiles.getCowSpeed();
    return {
      // Only those on screen
      enemies: game.state.enemies.filter(
        (enemy) => enemy.x + enemy.width > 0 && enemy.x < gameWidth,
      ),
      player,
      level,
      field: getField(),
      cowSize: game.config.bulletSize,
      cowSpeed,
      dive: game.divers.dive,
      throwCow,
      /** Throw a cow toward the player, `angle` is added in radians. */
      aimCow(thrower, angle) {
        const dx =
          player.x + player.width / 2 - (thrower.x + thrower.width / 2);
        const dy = Math.max(
          player.y - (thrower.y + thrower.height),
          Math.abs(dx) * 0.5, // not too horizontal
        );
        const direction = Math.atan2(dx, dy) + angle;
        const speed = cowSpeed * 1.1;
        throwCow(
          thrower,
          Math.sin(direction) * speed,
          Math.cos(direction) * speed,
        );
      },
      /** Drop a cow from the top of the screen. */
      dropCow(x) {
        const { bulletSize } = game.config;
        game.projectiles.throwProjectile("COW", {
          x,
          y: -bulletSize * 2,
          width: bulletSize,
          height: bulletSize,
        });
      },
    };
  }

  function throwCow(thrower, vx, vy) {
    if (thrower.isBoss || game.projectiles.canThrowCow()) {
      game.projectiles.throwProjectile("COW", thrower, vx, vy);
    }
  }

  /** Nobody likes to hunt the last aliens of a wave: they come by themselves. */
  function updateLastStand() {
    const { enemies, nbToCome, level, lastStandTs, activePowerups } =
      game.state;
    const nbMax = Math.max(2, countEnemies(level) * LAST_STAND_SHARE);
    const candidates = enemies.filter((enemy) => !enemy.isBoss);
    const hasBoss = candidates.length !== enemies.length;
    if (
      hasBoss ||
      nbToCome > 0 ||
      candidates.length === 0 ||
      candidates.length > nbMax ||
      game.time - lastStandTs < 350 ||
      activePowerups.JAMMER > game.time
    ) {
      return;
    }
    game.state.lastStandTs = game.time;
    game.divers.dive(candidates[Math.floor(Math.random() * candidates.length)]);
  }

  function hitTarget(target, damage = 1) {
    if (game.state.divers.includes(target)) {
      game.divers.kill(target);
    } else {
      hitEnemy(target, damage);
    }
  }

  function hitEnemy(enemy, damage) {
    game.effects.explodeAt(enemy);
    enemy.health -= damage;
    if (enemy.health > 0) {
      updateBossHealth(enemy);
      while (
        enemy.helmetElements.length >
        Math.ceil((enemy.health - 1) / enemy.hitsPerHelmet)
      ) {
        game.effects.flingAway(enemy.helmetElements.pop());
      }
      if (enemy.isBoss) {
        enemy.element.style.opacity = String(
          0.55 + 0.45 * (enemy.health / enemy.maxHealth),
        );
      }
      enemy.element.animate(
        [
          { translate: "0 -14px", scale: 0.9 },
          { translate: "0 0", scale: 1 },
        ],
        { duration: 160, easing: "ease-out" },
      );
      game.gauge.onWound(enemy, damage);
      return;
    }
    game.state.enemies.splice(game.state.enemies.indexOf(enemy), 1);
    if (game.hasPower("COWS") && !enemy.isBoss && Math.random() < GHOST_SHARE) {
      game.divers.addGhost(enemy);
    }
    onKill(enemy);
    if (enemy.isBoss) {
      game.effects.freeze(14);
      game.effects.shakeScreen(1.5);
      game.audio.playSound("bosskill");
    }
  }

  function onKill(target) {
    game.effects.flingAway(target.element);
    game.gauge.onKill(target);
    if (areAllDead()) {
      game.effects.freeze(8);
    }
  }
}
