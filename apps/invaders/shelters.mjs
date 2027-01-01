/**
 * What protects the player. It also stops most of the shots of the player.
 */

import { applyStyle } from "./utils.mjs";

/** When all shelters are intact. */
export const MAX_SHIELD_BLOCKS = 64;

const NB_SHELTERS = 4;
/** From the start of one to the start of the next, as a share of the width. */
const SHELTER_SPACING = 0.24;

/** @param {Object} game - See `index.mjs` */
export function createShelters(game) {
  const { gameArea, STYLE } = game;

  return { setup, rebuild };

  function setup() {
    game.clearAll("shields");
    rebuild();
  }

  function rebuild() {
    if (game.hasPower("NO_SHELTER")) {
      return;
    }
    const shieldY = game.state.gameHeight * 0.75;
    const pattern = [
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 0, 1, 1],
      [1, 0, 0, 0, 1],
    ];
    const blockSize = game.config.shieldSize / 6;
    const spacing = game.state.gameWidth * SHELTER_SPACING;
    const totalWidth =
      spacing * (NB_SHELTERS - 1) + blockSize * pattern[0].length;
    const startX = (game.state.gameWidth - totalWidth) / 2;
    const existing = new Set(
      game.state.shields.map((shield) => {
        const shieldIndex = shield.shieldIndex ?? 0;
        return `${shieldIndex}:${shield.row}:${shield.col}`;
      }),
    );

    for (let i = 0; i < NB_SHELTERS; i++) {
      const baseX = startX + i * spacing;
      for (let row = 0; row < pattern.length; row++) {
        for (let col = 0; col < pattern[row].length; col++) {
          const key = `${i}:${row}:${col}`;
          if (pattern[row][col] === 1 && !existing.has(key)) {
            addShieldBlock(i, row, col, baseX, shieldY, blockSize);
          }
        }
      }
    }
  }

  function addShieldBlock(shieldIndex, row, col, baseX, shieldY, blockSize) {
    // (on whole pixels, or there may be gaps between blocks)
    const x = Math.round(baseX + col * blockSize);
    const y = Math.round(shieldY + row * blockSize);
    const shield = {
      shieldIndex,
      row,
      col,
      x,
      y,
      width: Math.round(baseX + (col + 1) * blockSize) - x,
      height: Math.round(shieldY + (row + 1) * blockSize) - y,
    };
    const shieldElt = document.createElement("div");
    shieldElt.dataset.type = "shield";
    applyStyle(shieldElt, {
      position: "absolute",
      left: shield.x + "px",
      top: shield.y + "px",
      height: shield.height + "px",
      width: shield.width + "px",
      // (opaque, or the background would be seen through)
      background: `color-mix(in srgb, ${STYLE.windowActiveHeaderText} 70%, ${STYLE.windowActiveHeader})`,
      userSelect: "none",
    });
    gameArea.appendChild(shieldElt);
    shield.element = shieldElt;
    game.state.shields.push(shield);
  }
}
