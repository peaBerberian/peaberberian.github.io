/**
 * Each time the gauge is full, the multiplier goes up and a power-up falls. With a high
 * multiplier, it is a better one. Hits fill the gauge, faster when the player has little
 * health. It drains when nothing is hit for some time, always at the same speed: each
 * time it is empty, the multiplier goes down. Each wave starts from scratch.
 */

import { FRAME_DURATION, MAX_HEALTH } from "./constants.mjs";
import { getGrowth } from "./waves.mjs";

export const MAX_MULTIPLIER = 9;
const MULTIPLIER_FOR_SUPER_POWERUPS = 5;
const GAUGE_PER_KILL = 1;
const GAUGE_PER_WOUND = 0.25; // when what is hit survives
/** For all the health of a boss, which takes many shots but is a single kill. */
const NB_GAUGES_PER_BOSS = 2.5;
/** A share of its size, so it matters at all levels. */
const GAUGE_SHARE_LOST_PER_SEC = 1;
/** How many times faster it fills just before dying. */
const MAX_DANGER_FACTOR = 2;
/** Where the gauge starts after going up, then after going down. */
const GAUGE_SHARE_AFTER_GAIN = 0.3;
const GAUGE_SHARE_AFTER_LOSS = 0.5;
const GAUGE_IDLE_MS = 1500; // time without hitting anything before it drains

// A full gauge also starts a frenzy: for a short time, shots are faster and
// nothing drains the gauge.
const FRENZY_MS = 2500;

/** @param {Object} game - See `index.mjs` */
export function createGauge(game) {
  const { STYLE } = game;

  return {
    reset,
    onKill,
    onWound,
    update,
    isInFrenzy,
    getGlow,
    getShare,
    isNextPowerupSuper,
  };

  function reset() {
    game.state.multiplier = 1;
    game.state.gauge = 0;
    game.state.frenzyUntil = -Infinity;
  }

  /** Each level needs more than the previous one. */
  function getSize() {
    // (there are more and more aliens to fill it)
    return (
      (3 + game.state.multiplier * 5) * Math.sqrt(getGrowth(game.state.level))
    );
  }

  /** From 1 with full health to `MAX_DANGER_FACTOR`, so the player can turn it around. */
  function getDangerFactor() {
    return 1 + getDanger() * (MAX_DANGER_FACTOR - 1);
  }

  /** From 0 with full health to 1 without any. */
  function getDanger() {
    return 1 - Math.max(0, game.state.player.health) / MAX_HEALTH;
  }

  function add(amount, target) {
    game.state.lastHitTs = game.time;
    game.state.gauge +=
      amount * (1 + game.getUpgradeShare("COMBO")) * getDangerFactor();
    if (game.state.gauge < getSize()) {
      return;
    }
    game.state.multiplier = Math.min(MAX_MULTIPLIER, game.state.multiplier + 1);
    game.state.gauge = getSize() * GAUGE_SHARE_AFTER_GAIN;
    game.powerups.spawn(
      target.x + target.width / 2 - game.config.powerupSize / 2,
      target.y,
      game.state.multiplier >= MULTIPLIER_FOR_SUPER_POWERUPS,
    );
    game.state.frenzyUntil = game.time + FRENZY_MS;
    showMultiplier();
    game.audio.playSound("levelup");
  }

  function onKill(target) {
    add(GAUGE_PER_KILL, target);
  }

  /** When what is hit survives. */
  function onWound(enemy, damage) {
    add(
      enemy.isBoss
        ? (damage / enemy.maxHealth) * NB_GAUGES_PER_BOSS * getSize()
        : GAUGE_PER_WOUND,
      enemy,
    );
  }

  function drain() {
    const lost = (getSize() * GAUGE_SHARE_LOST_PER_SEC * FRAME_DURATION) / 1000;
    game.state.gauge = Math.max(0, game.state.gauge - lost);
    if (game.state.gauge === 0 && game.state.multiplier > 1) {
      game.state.multiplier--;
      game.state.gauge = getSize() * GAUGE_SHARE_AFTER_LOSS;
    }
  }

  function update() {
    const isIdle = game.time - game.state.lastHitTs > GAUGE_IDLE_MS;
    const { waveReadyAt, enemies, divers } = game.state;
    const isNobodyThere =
      waveReadyAt > game.time || enemies.length + divers.length === 0;
    if (isNobodyThere) {
      game.state.lastHitTs = game.time;
    } else if (isIdle && !isInFrenzy()) {
      drain();
    }
  }

  function isInFrenzy() {
    return game.state.frenzyUntil > game.time;
  }

  function showMultiplier() {
    const { multiplier, gameWidth, gameHeight } = game.state;
    const maxSize = Math.min(gameWidth * 0.28, gameHeight * 0.48);
    const fontSize = maxSize * (0.5 + (0.5 * multiplier) / MAX_MULTIPLIER);
    game.hud.showMultiplier(multiplier, fontSize, FRENZY_MS);
  }

  /** It beats faster and stronger as health goes down, when the gauge fills faster. */
  function getGlow() {
    const color = STYLE.windowActiveHeaderText;
    if (isInFrenzy()) {
      return `0 0 0.6em 0.1em ${color}`;
    }
    const danger = getDanger();
    if (danger < 0.2 || !game.state.started) {
      return "none";
    }
    const beat = 0.6 + 0.4 * Math.sin(game.time / (260 - 160 * danger));
    return `0 0 ${danger * beat}em ${danger * beat * 0.25}em ${color}`;
  }

  /** How full it is, between 0 and 1. */
  function getShare() {
    return game.state.gauge / getSize();
  }

  /** Once it is full. */
  function isNextPowerupSuper() {
    return game.state.multiplier + 1 >= MULTIPLIER_FOR_SUPER_POWERUPS;
  }
}
