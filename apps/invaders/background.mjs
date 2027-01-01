import { createScenes } from "./scenes.mjs";
import { createSky } from "./sky.mjs";

/**
 * The ground on which the game takes place: a grid going to the horizon.
 * It is soft: what falls on it makes waves. Far away, aliens are at work. Above are
 * stars.
 *
 * Only has the color of texts, very transparent, so it never hides the action.
 */

const HORIZON = 0.62; // from the top, as a share of the height
const NB_ROWS = 16;
const NB_COLS = 12; // on each side
/** Width of a column where the ground is the closest, as a share of the width. */
const COL_WIDTH = 0.16;
/** Lines would all touch each other at the horizon, this is where they stop. */
const MIN_CLOSENESS = 1 / NB_ROWS;
/** How fast it follows the energy it is given, in milliseconds. */
const INERTIA_MS = 700;
const TIME_BETWEEN_COLOR_CHECKS_MS = 500;

const MAX_RIPPLES = 8; // the oldest ones are replaced
const RIPPLE_MS = 1100;
const RIPPLE_SPEED = 7; // in columns per second
const RIPPLE_WIDTH = 0.7; // in columns
const RIPPLE_HEIGHT = 0.06; // as a share of the height

/**
 * @param {HTMLElement} parent
 * @param {string} color
 */
export function createBackground(parent, color) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    color,
  });
  parent.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const scenes = createScenes(ctx);
  const sky = createSky(ctx);

  // `color` is a CSS variable, which a canvas can't read. It can also change at any
  // time, as it depends on the theme.
  let actualColor = null;
  let timeBeforeColorCheck = 0;
  let width = 0;
  let height = 0;
  let energy = 0;
  let gridOffset = 0; // between 0 and 1: from a row to the next one
  let ripples = [];
  let field = { x: 0, y: 0, scale: 1 }; // see `setField`

  return {
    /**
     * Something fell on the ground.
     * @param {number} x - In pixels
     * @param {number} [strength]
     */
    hit(x, strength = 1) {
      if (width > 0) {
        const ownX = field.x + x * field.scale;
        const col = (ownX - width / 2) / (width * COL_WIDTH);
        ripples.push({ col, strength, age: 0 });
        ripples = ripples.slice(-MAX_RIPPLES);
      }
    },

    /**
     * To call at each frame, before the other functions drawing something.
     * @param {number} elapsed - In milliseconds
     * @param {number} targetEnergy - Between 0 and 1
     * @param {boolean} isSkyPlain - When there is something to read above it
     */
    update(elapsed, targetEnergy, isSkyPlain) {
      energy += (targetEnergy - energy) * Math.min(1, elapsed / INERTIA_MS);
      gridOffset = (gridOffset + (elapsed / 1000) * (0.3 + energy * 1.7)) % 1;
      ripples.forEach((ripple) => (ripple.age += elapsed));
      ripples = ripples.filter(({ age }) => age < RIPPLE_MS);
      scenes.update(elapsed, energy);
      sky.update(elapsed, isSkyPlain);
      timeBeforeColorCheck -= elapsed;
      if (timeBeforeColorCheck <= 0) {
        timeBeforeColorCheck = TIME_BETWEEN_COLOR_CHECKS_MS;
        actualColor = getComputedStyle(canvas).color;
      }
      draw();
    },

    /**
     * Where something is about to go through.
     * @param {Array.<Object>} paths - `{ fromX, fromY, toX, toY, width, strength }`, in
     *   pixels. `strength` is between 0 and 1.
     */
    drawPaths(paths) {
      ctx.save();
      enterField();
      for (const { fromX, fromY, toX, toY, width, strength } of paths) {
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.globalAlpha = 0.1 + 0.12 * strength;
        ctx.lineWidth = width * (0.3 + 0.7 * strength);
        ctx.stroke();
        ctx.globalAlpha = 0.3 + 0.5 * strength;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    },

    /**
     * Places to leave quickly.
     * @param {Array.<Object>} zones - `{ x, y, radius }`, in pixels
     */
    drawBlastZones(zones) {
      ctx.save();
      enterField();
      for (const { x, y, radius } of zones) {
        ctx.beginPath();
        ctx.ellipse(x, y, radius, radius * 0.22, 0, 0, Math.PI * 2);
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    },

    /**
     * The background fills the window, but the game may not. Coordinates given to other
     * methods are those of the game.
     * @param {Object} newField
     * @param {number} newField.x - Where the game is, in the background
     * @param {number} newField.y
     * @param {number} newField.scale
     */
    setField(newField) {
      field = newField;
    },
  };

  function enterField() {
    ctx.translate(field.x, field.y);
    ctx.scale(field.scale, field.scale);
  }

  function draw() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (
      width !== parent.offsetWidth ||
      height !== parent.offsetHeight ||
      canvas.width !== Math.round(width * ratio)
    ) {
      width = parent.offsetWidth;
      height = parent.offsetHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = actualColor;
    ctx.fillStyle = actualColor;
    ctx.lineWidth = 1;
    sky.draw(width, height);
    drawGrid();
    scenes.draw(
      width,
      height * (HORIZON + (1 - HORIZON) * MIN_CLOSENESS),
      0.32,
    );
  }

  function drawGrid() {
    const alpha = 0.1 + energy * 0.12;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let col = -NB_COLS; col <= NB_COLS; col++) {
      // (until below the window, or waves would show where lines end)
      for (let row = NB_ROWS; row >= 0.5; row -= row > 4 ? 1 : 0.25) {
        addPoint(col, row, row === NB_ROWS);
      }
    }
    ctx.stroke();

    for (let i = 2; i <= NB_ROWS; i++) {
      const row = i - gridOffset;
      // Those far away appear progressively
      ctx.globalAlpha = alpha * Math.min(1, (1 / row - MIN_CLOSENESS) * 6);
      ctx.beginPath();
      // (the further it is, the more columns there are between both edges)
      const lastCol = (0.5 / COL_WIDTH) * row;
      const nbPoints = ripples.length > 0 ? 48 : 1;
      for (let point = 0; point <= nbPoints; point++) {
        addPoint(lastCol * ((2 * point) / nbPoints - 1), row, point === 0);
      }
      ctx.stroke();
    }
  }

  /**
   * @param {number} col - From the center
   * @param {number} row - From 1, the closest, to the horizon
   * @param {boolean} isFirst
   */
  function addPoint(col, row, isFirst) {
    const horizonY = height * HORIZON;
    const closeness = 1 / row;
    const x = width / 2 + col * width * COL_WIDTH * closeness;
    const y =
      horizonY + (height - horizonY - getElevation(col, row)) * closeness;
    if (isFirst) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  function getElevation(col, row) {
    let elevation = 0;
    for (const ripple of ripples) {
      const radius = (ripple.age / 1000) * RIPPLE_SPEED;
      const distance = Math.hypot(col - ripple.col, row - 1);
      const fromCrest = (distance - radius) / RIPPLE_WIDTH;
      if (Math.abs(fromCrest) < 3) {
        elevation +=
          ripple.strength *
          (1 - ripple.age / RIPPLE_MS) *
          Math.exp(-fromCrest * fromCrest);
      }
    }
    return Math.min(2.5, elevation) * RIPPLE_HEIGHT * height;
  }
}
