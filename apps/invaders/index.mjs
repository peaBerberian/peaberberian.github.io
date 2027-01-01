import { createAudioEngine } from "./audio.mjs";
import { createBackground } from "./background.mjs";
import { createCollisions } from "./collisions.mjs";
import { FRAME_DURATION, LOW_HEALTH, MAX_HEALTH } from "./constants.mjs";
import { createDivers } from "./divers.mjs";
import { createEffects } from "./effects.mjs";
import { createEnemies } from "./enemies.mjs";
import { createGauge, MAX_MULTIPLIER } from "./gauge.mjs";
import { createHerd } from "./herd.mjs";
import { createHud } from "./hud.mjs";
import { createInput } from "./input.mjs";
import { createPlayer } from "./player.mjs";
import { createPowerups } from "./powerups.mjs";
import { createProjectiles } from "./projectiles.mjs";
import { createShelters } from "./shelters.mjs";
import {
  createShop,
  getUpgradeAmount,
  POWERS,
  RISKY_POWERS,
  UPGRADES,
} from "./shop.mjs";
import { createShots } from "./shots.mjs";
import { createTraitor } from "./traitor.mjs";
import { applyStyle, rectsOverlap } from "./utils.mjs";
import { countEnemies, getPattern, GRID, isBossLevel } from "./waves.mjs";
import "./keyframes.mjs";

// TODO: rewritten as canvas for better perfs?

/**
 * On slow machines and screens, the game advances several times for what is displayed
 * once. Above that it slows down: too much would happen without being seen.
 */
const MAX_STEPS_PER_FRAME = 3;
/** Screens are not that regular. Without it, some frames would display nothing new. */
const FRAME_TOLERANCE_MS = 4;
/** When clicking too early, it probably wasn't to play again. */
const MIN_GAME_OVER_MS = 300;

export function create(_args, env, abortSignal) {
  const gameWrapper = document.createElement("div");
  applyStyle(gameWrapper, {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
    backgroundColor: env.STYLE.windowActiveHeader,
    position: "relative",
    overflow: "hidden",
    fontFamily: "monospace",
    cursor: "crosshair",
  });
  const gameArea = document.createElement("div");
  applyStyle(gameArea, {
    position: "relative",
    flexShrink: "0", // see `fitToWindow`
    overflow: "hidden",
  });
  gameWrapper.appendChild(gameArea);
  const background = createBackground(
    gameWrapper,
    env.STYLE.windowActiveHeaderText,
  );

  let lastFrameTime;
  let animationId;
  let bestWave = 0;
  const audio = createAudioEngine();

  /**
   * What the files of this directory share. Each part only changes what it is about,
   * and calls the others for the rest.
   */
  const game = {
    gameArea,
    STYLE: env.STYLE,
    audio,
    background,
    herd: createHerd(),
    /** Everything about the current game, see `resetGameState`. */
    state: null,
    /** Sizes and speeds, they depend on the size of the window. */
    config: {},
    /** In milliseconds. It stops in the shop, and when the window is hidden. */
    time: 0,
    clearAll,
    hasPower,
    getUpgradeShare,
    isOnPlayer,
    endGame,
  };
  game.effects = createEffects(game);
  game.gauge = createGauge(game);
  game.powerups = createPowerups(game);
  game.shelters = createShelters(game);
  game.enemies = createEnemies(game);
  game.divers = createDivers(game);
  game.traitor = createTraitor(game);
  game.projectiles = createProjectiles(game);
  game.shots = createShots(game);
  game.collisions = createCollisions(game);

  const shop = createShop({
    parent: gameArea,
    STYLE: env.STYLE,
    onHeal: (amount) => game.player.heal(amount),
    onUpgrade,
    onPower,
    onWait: () => audio.playSound("powerup"),
    onLeave: startNextWave,
  });
  game.shop = shop;
  const hud = createHud({ parent: gameArea, STYLE: env.STYLE });
  game.hud = hud;
  game.player = createPlayer(game);
  const input = createInput({
    element: gameWrapper,
    gameArea,
    isPlaying,
    onInteraction: audio.ensureAudio,
    onFire,
    onClick,
    onRestart: resetGameState,
  });
  resetGameState();

  const now = performance.now();
  lastFrameTime = now;
  tick(now);
  abortSignal?.addEventListener("abort", onDeactivate, { once: true });
  return {
    element: gameWrapper,
    onActivate,
    onDeactivate,
  };

  function resetGameState() {
    if (game.state) {
      clearAll(
        "enemies",
        "shields",
        "bullets",
        "enemyBullets",
        "powerups",
        "particles",
        "divers",
      );
      game.powerups.clearBonusShip();
      game.traitor.clear();
    }
    game.herd.clear();
    shop.reset();
    game.state = {
      player: {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        health: MAX_HEALTH,
        lastFullHitTs: -Infinity,
        lastSmokeTs: -Infinity,
        lastMoveTs: -Infinity,
        healingLeft: 0, // see `HEALING_PER_WAVE`
      },
      bullets: [],
      enemies: [],
      enemyBullets: [],
      // Projectiles about to be thrown: `{ kind, thrower, readyAt, targetX }`
      warnings: [],
      lastSpecialTs: -Infinity,
      shields: [],
      powerups: [],
      particles: [],
      divers: [], // enemies that broke formation
      bonusShip: null,
      traitor: null, // alien on the side of the player, if any
      started: false,
      gameOverAt: null, // `null` while the game is not over
      lastShot: 0,
      alienDirection: 1,
      ufoDirection: 1,
      gameWidth: 0,
      gameHeight: 0,
      level: 1,
      waveProgress: 0, // see `waves.mjs`
      nbToCome: 0, // aliens of the wave which aren't there yet
      nextGroupTs: 0,
      shopOpensAt: null, // `null` if it isn't about to open
      nbShopVisits: 0,
      upgrades: {}, // number owned by id, see `shop.mjs`
      powers: [], // ids, see `shop.mjs`
      freezeFrames: 0,
      lastFreezeTs: -Infinity,
      // When they end, and how long they last in total
      powerupDurations: {},
      activePowerups: {
        SPREAD: 0,
        RAPIDFIRE: 0,
        SHIELD: 0,
        JAMMER: 0,
        EXPLOSIVE: 0,
        REBUILDSHIELDS: 0,
      },
      multiplier: 1,
      gauge: 0, // between 0 and its size, see `gauge.mjs`
      lastHitTs: -Infinity,
      frenzyUntil: -Infinity,
      lastBeatTs: -Infinity,
      lastStandTs: -Infinity,
      lastReinforcementsTs: -Infinity,
      waveReadyAt: 0,
      lastEnemyShotTs: -Infinity,
      nextBonusShipTs: game.time + 10000 + Math.random() * 8000,
    };
    if (gameWrapper.offsetWidth > 0 && gameWrapper.offsetHeight > 0) {
      recheckGameStartupSize();
    }
  }

  function recheckGameStartupSize() {
    game.state.gameWidth = gameWrapper.offsetWidth;
    game.state.gameHeight = gameWrapper.offsetHeight;
    gameArea.style.height = gameWrapper.offsetHeight + "px";
    gameArea.style.width = gameWrapper.offsetWidth + "px";
    game.config = {
      playerSpeed: 0.008 * game.state.gameWidth,
      bulletSpeed: 0.015 * game.state.gameHeight,
      enemyDropDistance: 0.05 * game.state.gameHeight,
      fireRate: 170,
      playerSize: Math.max(20, 0.04 * game.state.gameWidth),
      enemySize: Math.max(16, 0.035 * game.state.gameWidth),
      bulletSize: Math.max(18, 0.018 * game.state.gameWidth),
      playerBulletSize: Math.max(7, 0.008 * game.state.gameWidth),
      // (limited by the height so its texts stay above aliens)
      hudSize: Math.max(
        12,
        Math.min(0.025 * game.state.gameWidth, 0.033 * game.state.gameHeight),
      ),
      shieldSize: Math.max(50, 0.06 * game.state.gameWidth),
      powerupSize: Math.max(24, 0.04 * game.state.gameWidth),
      powerupSpeed: 0.0085 * game.state.gameHeight,
      bonusShipSpeed: 0.0045 * game.state.gameWidth,
      diveSpeed: 0.0065 * game.state.gameHeight,
    };
    game.player.resize();
    game.state.player.width = game.config.playerSize;
    game.state.player.height = game.config.playerSize;
    game.state.player.x = (game.state.gameWidth - game.state.player.width) / 2;
    game.state.player.y = game.state.gameHeight - game.state.player.height - 20;
    game.enemies.setup();
    game.shelters.setup();
  }

  /** @param {...string} names - Lists in `game.state` */
  function clearAll(...names) {
    for (const name of names) {
      game.state[name].forEach(({ element }) => element.remove());
      game.state[name] = [];
    }
  }

  function getNbUpgrades(id) {
    return game.state.upgrades[id] ?? 0;
  }

  /** What was added by the shop, as a share of the initial value. */
  function getUpgradeShare(id) {
    return hasPower(id) ? 1 : UPGRADES[id].share * getNbUpgrades(id);
  }

  function hasPower(id) {
    return game.state.powers.includes(id);
  }

  function onUpgrade(id, nb) {
    game.state.upgrades[id] = getNbUpgrades(id) + nb;
    audio.playSound("buy");
  }

  function onPower(id) {
    game.state.powers.push(id);
    if (id === "NO_SHELTER") {
      clearAll("shields");
    } else if (id === "VOLCANO" && !hasPower("EXPLOSION")) {
      game.state.powers.push("EXPLOSION"); // the same one, but larger
    }
    audio.playSound("levelup");
  }

  function updatePlayer() {
    const { player, gameWidth } = game.state;
    const maxSpeed = game.config.playerSpeed;
    const pointerShare = input.getPointerShare();
    let speed; // in pixels per frame, negative to the left
    if (pointerShare === null) {
      speed = input.getDirection() * maxSpeed;
    } else {
      const diff = pointerShare * gameWidth - player.width / 2 - player.x;
      speed = Math.sign(diff) * Math.min(Math.abs(diff), maxSpeed * 2);
    }
    const initialX = player.x;
    player.x += speed;
    // (the center of the rocket follows the pointer up to the edges)
    const margin = pointerShare === null ? 0 : player.width / 2;
    const maxX = gameWidth - player.width + margin;
    player.x = Math.max(-margin, Math.min(maxX, player.x));
    // (a hand on a mouse is never perfectly still)
    if (Math.abs(player.x - initialX) > maxSpeed * 0.2) {
      player.lastMoveTs = game.time;
    }
    if (input.isFiring()) {
      game.shots.shoot();
    }
  }

  function isOnPlayer(rect) {
    return rectsOverlap(rect, game.state.player);
  }

  function isPlaying() {
    return game.state.started && game.state.gameOverAt === null;
  }

  function updateEnemies() {
    if (game.state.shopOpensAt !== null) {
      if (game.time >= game.state.shopOpensAt) {
        game.state.shopOpensAt = null;
        openShop();
      }
      return;
    }
    if (game.enemies.areAllDead()) {
      clearAll("enemyBullets");
      // The shop is always just before a boss
      if (isBossLevel(game.state.level + 1)) {
        game.state.shopOpensAt = game.time + 800; // enjoy the explosion first
      } else {
        startNextWave();
      }
      return;
    }

    if (game.state.waveReadyAt > game.time) {
      return;
    }

    game.enemies.updateLastStand();
    if (getPattern(game.state.level) === GRID) {
      game.enemies.updateReinforcements();
      game.enemies.updateGrid();
    } else {
      game.enemies.updatePattern();
    }
    game.projectiles.updateSpecials();
  }

  /** A beat which gets faster as aliens die and as the multiplier goes up. */
  function updateBeat() {
    const aliveShare =
      (game.state.enemies.length + game.state.nbToCome) /
      countEnemies(game.state.level);
    const excitement =
      (1 - aliveShare) * 0.5 +
      (game.state.multiplier / MAX_MULTIPLIER) * 0.5 +
      (game.state.player.health <= LOW_HEALTH ? 0.3 : 0);
    const timeBetweenBeats = 850 - 450 * Math.min(1, excitement);
    if (game.time - game.state.lastBeatTs > timeBetweenBeats) {
      game.state.lastBeatTs = game.time;
      audio.playSound("beat");
    }
  }

  function openShop() {
    clearAll("bullets");
    shop.open({
      isFirst: game.state.nbShopVisits === 0,
      getNbOwned: getNbUpgrades,
      hasPower,
      width: game.state.gameWidth,
      height: game.state.gameHeight,
      fontSize: Math.max(11, game.config.hudSize * 0.65),
      shotSize: game.config.playerBulletSize,
    });
    game.state.nbShopVisits++;
  }

  function startNextWave() {
    if (isBossLevel(game.state.level)) {
      game.shelters.rebuild();
    }
    game.state.level++;
    game.player.onWaveStart();
    game.gauge.reset();
    clearAll("bullets");
    game.enemies.setup();
    game.traitor.recruit();
    game.state.waveReadyAt = game.time + 900;
    audio.playSound(isBossLevel(game.state.level) ? "boss" : "wave");
    game.state.lastEnemyShotTs = -Infinity;
    game.state.warnings = [];
    game.state.lastReinforcementsTs = -Infinity;
    game.state.lastSpecialTs = game.state.waveReadyAt; // not at once
  }

  function endGame() {
    if (game.state.gameOverAt !== null) {
      return;
    }
    game.state.gameOverAt = game.time;
    game.state.warnings = []; // nobody will throw them
    input.releasePointer();
    bestWave = Math.max(bestWave, game.state.level);
    audio.playSound("gameover");
    background.hit(game.state.player.x + game.state.player.width / 2, 2.5);
  }

  /** e.g. "🐢 🧨100% 🔨+30%" */
  function describeUpgrades() {
    const { powers, upgrades } = game.state;
    return [
      ...powers.map((id) =>
        UPGRADES[id]
          ? `${UPGRADES[id].emoji}100%`
          : (POWERS[id] ?? RISKY_POWERS[id]).emoji,
      ),
      ...Object.keys(upgrades)
        .filter((id) => !hasPower(id))
        .map(
          (id) => `${UPGRADES[id].emoji}${getUpgradeAmount(id, upgrades[id])}`,
        ),
    ].join(" ");
  }

  function render() {
    game.state.enemies.forEach((enemy) => {
      applyStyle(enemy.element, {
        left: enemy.x + "px",
        top: enemy.y + "px",
      });
    });
    game.state.shields.forEach((shield) => {
      applyStyle(shield.element, {
        left: shield.x + "px",
        top: shield.y + "px",
      });
    });
    game.state.bullets.forEach((bullet) => {
      applyStyle(bullet.element, {
        left: bullet.x + "px",
        top: bullet.y + "px",
      });
    });
    game.state.enemyBullets.forEach((bullet) => {
      applyStyle(bullet.element, {
        left: bullet.x + "px",
        top: bullet.y + "px",
      });
    });

    game.player.render();
    updateHud();
  }

  function updateHud() {
    const { gameWidth, gameHeight, started, gameOverAt, level } = game.state;
    const isReady = gameWidth > 0 && gameHeight > 0;
    hud.setVisible(isReady);
    hud.toggleStartScreen(isReady && !started, game.config.hudSize);
    hud.toggleGameOverScreen(
      gameOverAt !== null,
      game.config.hudSize,
      level,
      bestWave,
    );
    if (!isReady) {
      return;
    }
    hud.update({
      fontSize: game.config.hudSize,
      level,
      multiplier: game.state.multiplier,
      gaugeShare: game.gauge.getShare(),
      gaugeGlow: game.gauge.getGlow(),
      isNextPowerupSuper: game.gauge.isNextPowerupSuper(),
      upgrades: describeUpgrades(),
      // (they don't expire while shopping, and would be behind what is said)
      timers: shop.isOpen() ? [] : game.powerups.getTimers(),
    });
  }

  function tick(currentTime) {
    const late = currentTime - lastFrameTime;
    const nbSteps = Math.max(
      0,
      Math.floor((late + FRAME_TOLERANCE_MS) / FRAME_DURATION),
    );
    lastFrameTime += nbSteps * FRAME_DURATION;
    let elapsed = 0;
    for (let i = 0; i < Math.min(nbSteps, MAX_STEPS_PER_FRAME); i++) {
      if (game.state.freezeFrames > 0) {
        game.state.freezeFrames--;
      } else {
        update();
        elapsed += FRAME_DURATION;
      }
    }
    if (elapsed > 0) {
      draw(elapsed);
    }
    animationId = window.requestAnimationFrame(tick);
  }

  /**
   * The world keeps its size during a game: it is shown larger or smaller when the
   * window changes. What may remain on two sides isn't part of it, its limits are then
   * shown.
   */
  function fitToWindow() {
    const { gameWidth, gameHeight } = game.state;
    const { offsetWidth, offsetHeight } = gameWrapper;
    // (the window has no size when it is hidden)
    if (gameWidth * gameHeight === 0 || offsetWidth * offsetHeight === 0) {
      return;
    }
    const scale = Math.min(offsetWidth / gameWidth, offsetHeight / gameHeight);
    const x = (offsetWidth - gameWidth * scale) / 2;
    const y = (offsetHeight - gameHeight * scale) / 2;
    gameArea.style.scale = String(scale);
    gameArea.style.outline =
      x > 1 || y > 1
        ? `1px dashed ${env.STYLE.windowActiveHeaderText}`
        : "none";
    background.setField({ x, y, scale });
  }

  /** Advance by `FRAME_DURATION`. */
  function update() {
    // Nothing expires while shopping
    if (!shop.isOpen()) {
      game.time += FRAME_DURATION;
    }
    if (!game.state.started) {
      if (
        game.state.gameWidth !== gameWrapper.offsetWidth ||
        game.state.gameHeight !== gameWrapper.offsetHeight
      ) {
        recheckGameStartupSize();
      }
    } else if (game.state.gameOverAt !== null) {
      // Nothing moves anymore
      clearAll("bullets", "enemyBullets");
    } else if (shop.isOpen()) {
      updatePlayer();
      game.powerups.update();
      game.powerups.updateBonusShip();
      game.effects.updateParticles();
      shop.update(FRAME_DURATION, game.state.player, input.isFiring());
    } else {
      updatePlayer();
      game.gauge.update();
      updateBeat();
      game.player.updateHealth();
      game.effects.updateSmoke();
      game.shots.update();
      game.projectiles.update();
      updateEnemies();
      game.divers.update();
      game.powerups.updateBonusShip();
      game.traitor.update();
      game.powerups.update();
      game.effects.updateParticles();
      game.collisions.check();
    }
  }

  /** @param {number} elapsed - Since the last time, in milliseconds */
  function draw(elapsed) {
    fitToWindow();
    background.update(elapsed, getBackgroundEnergy(), shop.isOpen());
    background.drawBlastZones(game.projectiles.getBlastZones());
    background.drawPaths(game.projectiles.getCometPaths());
    render();
  }

  /** It follows the multiplier, and is calm when there is nothing to do. */
  function getBackgroundEnergy() {
    if (!isPlaying() || shop.isOpen()) {
      return 0;
    }
    return (game.state.multiplier - 1) / (MAX_MULTIPLIER - 1);
  }

  function onActivate() {
    input.listen();
    cancelAnimationFrame(animationId);
    const now = performance.now();
    lastFrameTime = now;
    tick(now);
  }

  function onDeactivate() {
    input.stop();
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  function onFire() {
    if (!game.state.started) {
      game.state.started = true;
    } else {
      game.shots.shoot();
      shop.requestShot();
    }
  }

  function onClick() {
    const { gameOverAt } = game.state;
    if (gameOverAt !== null) {
      if (game.time - gameOverAt < MIN_GAME_OVER_MS) {
        return;
      }
      resetGameState();
    }
    game.state.started = true;
  }
}
