/**
 * Each wave has a "pattern": how its aliens move and how they attack.
 *
 * Patterns other than `GRID` are made of:
 *   - `getNbEnemies(growth)`: see `getGrowth`
 *   - `groups`: if they don't all come at once, `{ size, timeBetween }`, in milliseconds
 *   - `hasHelmets`: `false` if its aliens never wear one
 *   - `getChar(slot, nbEnemies)`: the look of an alien. A "slot" is the index of an alien
 *     in the wave, which never changes even when others are killed.
 *   - `place(slot, progress, field)`: the position of an alien. `progress` is
 *     a distance in pixels that only goes up, faster as aliens get killed.
 *   - `cooldown`: time between two attacks, in milliseconds
 *   - `attack(context)`: see `getAttackContext` in `enemies.mjs`
 *
 * `field` is `{ width, height, enemySize, nbEnemies, growth }`, in pixels.
 */

/** Number of aliens, each wave has a little more than the previous one. */
const GROWTH_PER_LEVEL = 0.17;
/** Above that, neither browsers nor players could follow. */
const MAX_GROWTH = 4;

/** The historical one: a grid going sideways then down, shooting at random. */
export const GRID = {};

/** One long line going through the whole screen, bombing what is below it. */
const CONGA_LINE = {
  getNbEnemies: (growth) => Math.round(14 * growth),
  getChar: (slot) => (slot === 0 ? "🛸" : "👽"),
  place(slot, progress, { width, height, enemySize }) {
    const top = height * 0.1;
    const distance = progress * 1.3 - slot * enemySize * 1.3;
    if (distance < 0) {
      return { x: distance - enemySize, y: top };
    }
    const laneWidth = width - enemySize;
    // Aliens are large in wide windows, yet there must be enough lanes
    const laneHeight = Math.max(
      enemySize,
      Math.min(enemySize * 1.7, height * 0.085),
    );
    const lane = Math.floor(distance / (laneWidth + laneHeight));
    const inLane = distance % (laneWidth + laneHeight);
    const across = Math.min(inLane, laneWidth);
    return {
      x: lane % 2 === 0 ? across : laneWidth - across,
      y: top + lane * laneHeight + Math.max(0, inLane - laneWidth),
    };
  },
  cooldown: 480,
  attack({ enemies, player, throwCow, cowSpeed }) {
    const above = enemies.filter(
      (enemy) => Math.abs(getCenterX(enemy) - getCenterX(player)) < enemy.width,
    );
    if (above.length === 0) {
      return false;
    }
    throwCow(pickRandom(above), 0, cowSpeed * 1.15);
    return true;
  },
};

const OUTER_RING_SHARE = 0.6;

/** Two rings turning in opposite directions, flinging cows sideways. */
const MERRY_GO_ROUND = {
  getNbEnemies: (growth) => Math.round(14 * growth),
  getChar: (slot, nbEnemies) => (isInOuterRing(slot, nbEnemies) ? "🛸" : "👾"),
  place(slot, progress, field) {
    const { width, height, enemySize, nbEnemies } = field;
    const isOuter = isInOuterRing(slot, nbEnemies);
    const nbOuter = Math.round(nbEnemies * OUTER_RING_SHARE);
    const outerRadius = Math.min(width * 0.2, height * 0.22);
    const radius = isOuter ? outerRadius : outerRadius * 0.55;
    const turned = (progress / outerRadius) * 0.8;
    const angle = isOuter
      ? (slot / nbOuter) * Math.PI * 2 + turned
      : ((slot - nbOuter) / (nbEnemies - nbOuter)) * Math.PI * 2 - turned;
    const centerX =
      width / 2 + Math.sin(progress / (width * 0.25)) * width * 0.2;
    const top = height * 0.1;
    const centerY =
      top + outerRadius + descend(progress, field, top + outerRadius * 2);
    return {
      x: centerX + Math.cos(angle) * radius - enemySize / 2,
      y: centerY + Math.sin(angle) * radius,
    };
  },
  cooldown: 480,
  attack({ enemies, field, throwCow, cowSpeed }) {
    const thrower = pickRandom(enemies);
    // The bottom of the outer ring goes to the left, the inner one to the right
    const direction = isInOuterRing(thrower.slot, field.nbEnemies) ? -1 : 1;
    throwCow(
      thrower,
      direction * cowSpeed * (0.3 + Math.random() * 0.4),
      cowSpeed,
    );
    return true;
  },
};

/** Cows falling on the whole width, except in two gaps. */
const COW_RAIN = {
  // Cows are what matters here: there is not much to clean up, but aliens come
  // progressively, or the wave would be over before the first cows
  getNbEnemies: (growth) => 2 * Math.round(3 * Math.sqrt(growth)),
  groups: { size: 2, timeBetween: 2700 },
  hasHelmets: false,
  getChar: (slot) => (slot % 2 === 0 ? "👾" : "🛸"),
  // Each group has one on both sides, as there is a gap on both sides
  place(slot, progress, field) {
    const { width, height, enemySize, nbEnemies } = field;
    const top = height * 0.12;
    const spacing = (width * 0.85 - enemySize) / (nbEnemies - 1);
    const col = Math.floor(slot / 2) + (slot % 2) * (nbEnemies / 2);
    const sway = Math.sin(progress / (width * 0.12)) * width * 0.07;
    return {
      x: width * 0.075 + col * spacing + sway,
      y: top + descend(progress, field, top),
    };
  },
  cooldown: 2600,
  attack(context) {
    rain(context);
    return true;
  },
};

/** A cloud of aliens throwing themselves at the player. */
const KAMIKAZE = {
  getNbEnemies: (growth) => Math.round(14 * growth),
  getChar: () => "👾",
  place(slot, progress, { width, height, enemySize }) {
    const phase = progress / (width * 0.3);
    return {
      x:
        width / 2 + Math.sin(phase + slot * 2.4) * width * 0.42 - enemySize / 2,
      y: height * (0.22 + Math.sin(phase * 1.7 + slot * 1.3) * 0.12),
    };
  },
  cooldown: 1500,
  attack({ enemies, dive, field }) {
    const nbDivers = Math.round(Math.sqrt(field.growth));
    const remaining = enemies.slice();
    for (let i = 0; i < nbDivers && remaining.length > 0; i++) {
      const diver = pickRandom(remaining);
      remaining.splice(remaining.indexOf(diver), 1);
      dive(diver);
    }
    return true;
  },
};

/**
 * Two groups closing in from both sides, each aiming at the player. Few of them can be
 * hit at once, so some also dive, or the wave would last for long.
 */
const PINCER = {
  getNbEnemies: (growth) => Math.round(9 * growth),
  getChar: (slot, nbEnemies) => (slot < nbEnemies / 2 ? "👽" : "👾"),
  place(slot, progress, field) {
    const { width, height, enemySize, nbEnemies, growth } = field;
    const top = height * 0.1;
    const nbInGroup = Math.ceil(nbEnemies / 2);
    const isLeft = slot < nbInGroup;
    const nbCols = Math.round(2 * Math.sqrt(growth));
    const nbRows = Math.ceil(nbInGroup / nbCols);
    const col = (slot % nbInGroup) % nbCols;
    const row = Math.floor((slot % nbInGroup) / nbCols);
    const spacing = enemySize * 1.5;
    const rowHeight = Math.min(
      spacing,
      (height * 0.55 - enemySize) / (nbRows - 1),
    );
    const reach = (width / 2 - spacing * nbCols) * 0.5;
    const closed = (1 - Math.cos(progress / (width * 0.16))) / 2;
    const fromEdge = col * spacing + closed * reach;
    return {
      x: isLeft ? fromEdge : width - enemySize - fromEdge,
      y:
        top +
        row * rowHeight +
        descend(progress, field, top + (nbRows - 1) * rowHeight),
    };
  },
  cooldown: 1900,
  attack({ enemies, aimCow, dive, field }) {
    const half = Math.ceil(field.nbEnemies / 2);
    const isLeft = pickRandom(enemies).slot < half;
    const group = enemies.filter((enemy) => enemy.slot < half === isLeft);
    for (const angle of [0, Math.random() < 0.5 ? -0.15 : 0.15]) {
      aimCow(pickRandom(group), angle);
    }
    if (Math.random() < 0.4) {
      dive(pickRandom(group));
    }
    return true;
  },
};

/** Patterns of the waves without a boss, in order, then again from the start */
const PATTERNS = [GRID, CONGA_LINE, MERRY_GO_ROUND, COW_RAIN, KAMIKAZE, PINCER];

/** What bosses do in turn. `cooldownFactor` is relative to other bosses. */
const BOSS_ATTACKS = [
  {
    cooldownFactor: 1,
    attack({ boss, throwCow, cowSpeed }) {
      for (const angle of [-0.58, -0.2, 0.2, 0.58]) {
        throwCow(boss, Math.sin(angle) * cowSpeed, Math.cos(angle) * cowSpeed);
      }
    },
  },
  { cooldownFactor: 2.4, attack: rain },
  {
    cooldownFactor: 0.9,
    attack({ boss, aimCow }) {
      for (const angle of [-0.25, 0, 0.25]) {
        aimCow(boss, angle);
      }
    },
  },
];

export function isBossLevel(level) {
  return level % 3 === 0;
}

/** Bosses come with a small grid. */
export function getPattern(level) {
  if (isBossLevel(level)) {
    return GRID;
  }
  const nbBossesBefore = Math.floor(level / 3);
  return PATTERNS[(level - 1 - nbBossesBefore) % PATTERNS.length];
}

export function getBossAttack(level) {
  return BOSS_ATTACKS[(level / 3 - 1) % BOSS_ATTACKS.length];
}

/** A tier is the waves up to a boss. Starts at 0. */
export function getTier(level) {
  return Math.floor((level - 1) / 3);
}

/**
 * How many times more aliens than in the first wave. They get smaller so they
 * all take the same space.
 */
export function getGrowth(level) {
  return Math.min(MAX_GROWTH, 1 + (level - 1) * GROWTH_PER_LEVEL);
}

/**
 * As waves go on there are less and less cows, so what is thrown can be followed and
 * dodged. Dangerous projectiles replace them.
 * @returns {number} - How many cows can be on screen at once, without those of bosses
 *   and of `COW_RAIN`
 */
export function getMaxCows(level) {
  return Math.max(3, 6 - Math.floor(level / 6));
}

/**
 * What aliens throw besides cows.
 *   - `kinds`: keys of `PROJECTILES` in `projectiles.mjs`
 *   - `nbAtOnce`: how many are thrown together, and can be on screen
 *   - `cooldown`: time before the next ones, in milliseconds
 */
export function getSpecials(level) {
  return {
    kinds: level < 4 ? [] : level < 8 ? ["COMET"] : ["COMET", "BOMB"],
    nbAtOnce: level < 13 ? 1 : level < 20 ? 2 : 3,
    cooldown: Math.max(1400, 2800 - level * 75),
  };
}

/** Number of hits needed by aliens wearing a helmet. */
export function getHelmetHealth(level) {
  return 2 + Math.floor(getTier(level) / 2);
}

export function getBossHealth(level) {
  return 7 + 4 * getTier(level);
}

/**
 * Rows and columns of a `GRID`, without the boss.
 */
export function getGridLayout(level) {
  const factor = Math.sqrt(getGrowth(level));
  const rows = isBossLevel(level) ? 2 : level === 1 ? 2 : 3;
  const cols = isBossLevel(level) ? 5 : 7;
  return { rows: Math.round(rows * factor), cols: Math.round(cols * factor) };
}

/** Number of enemies at the start of a wave, with the boss. */
export function countEnemies(level) {
  const pattern = getPattern(level);
  if (pattern !== GRID) {
    return pattern.getNbEnemies(getGrowth(level));
  }
  const { rows, cols } = getGridLayout(level);
  return rows * cols + (isBossLevel(level) ? 1 : 0);
}

function isInOuterRing(slot, nbEnemies) {
  return slot < Math.round(nbEnemies * OUTER_RING_SHARE);
}

/**
 * How much a group went down. It reaches the bottom in about a minute at the
 * speed of the first waves, whatever the size of the window.
 * @param {number} progress
 * @param {Object} field
 * @param {number} lowestY - Initial position of the lowest alien of the group.
 */
function descend(progress, { width, height, enemySize }, lowestY) {
  const room = height - 50 - enemySize - lowestY;
  return (progress / (width * 8)) * room;
}

/** With a gap in each half of the screen, so there is always one not too far. */
function rain({ player, field, cowSize, dropCow }) {
  const gapWidth = player.width * 4;
  const halfWidth = field.width / 2;
  const gapStarts = [0, halfWidth].map(
    (start) => start + Math.random() * Math.max(0, halfWidth - gapWidth),
  );
  const spacing = cowSize * 3;
  for (let x = 0; x < field.width; x += spacing) {
    const isInGap = gapStarts.some(
      (start) => x + cowSize >= start && x <= start + gapWidth,
    );
    if (!isInGap) {
      dropCow(x);
    }
  }
}

function getCenterX(rect) {
  return rect.x + rect.width / 2;
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}
