/** How animals leave once all pairs have been found. */

import { applyStyle, getCenter, pickRandom } from "./utils.mjs";

/** Slow animals which may cross the board once all others have left. */
const STRAGGLERS = ["🐢", "🐌"];

/**
 * One animal bolts, all others follow until the table is empty. They go left
 * because that's where most animal emojis are facing.
 * @param {Array.<Object>} cards - All cards, with their animal already released.
 * @param {HTMLElement} container - What animals have to get out of.
 * @returns {Promise} - Resolves once all animals are gone.
 */
export function startStampede(cards, container) {
  const leader = Math.floor(Math.random() * cards.length);
  const exitX = container.getBoundingClientRect().left;
  return Promise.all(
    cards.map((card, index) => {
      const size = card.elt.offsetWidth;
      const distance = getCenter(card.elt).x - exitX + size;
      // In card sizes per second
      const speed = 7 + Math.random() * 4;
      const duration = 300 + (distance / (size * speed)) * 1000;
      const delay = index === leader ? 700 : 1500 + Math.random() * 600;
      return escape(card, { size, distance, duration, delay });
    }),
  );
}

async function escape(card, { size, distance, duration, delay }) {
  // Step back first, then run
  const run = card.elt.animate(
    [
      { translate: "0px 0px", easing: "ease-out" },
      {
        translate: `${size * 0.15}px 0px`,
        offset: 200 / duration,
        easing: "ease-in",
      },
      { translate: `${-distance}px 0px` },
    ],
    { duration, delay, fill: "forwards" },
  );
  // `composite` so that it applies on top of the animal's own position
  card.animalElt.animate(
    [
      { transform: "translateY(0%) rotate(-9deg)" },
      { transform: "translateY(-22%) rotate(9deg)" },
    ],
    {
      duration: 110 + Math.random() * 50,
      delay: delay + 200,
      iterations: Math.ceil(duration / 110),
      direction: "alternate",
      easing: "ease-in-out",
      composite: "add",
    },
  );
  await run.finished;
  // So it does not come back if the window is then resized
  card.elt.style.visibility = "hidden";
}

/**
 * One last animal slowly crosses the given element, stopping midway.
 * @param {Object} options
 * @param {HTMLElement} options.parentElt - The animal leaves early if it is
 * emptied.
 * @param {number} options.top - Position in that element, in pixels.
 * @param {number} options.size - In pixels.
 * @param {function(number, number)} options.onMove - Called with the animal's
 * position in the viewport each time it may have moved.
 * @returns {Promise} - Resolves once it is gone.
 */
export async function sendStraggler({ parentElt, top, size, onMove }) {
  const elt = document.createElement("div");
  elt.textContent = pickRandom(STRAGGLERS);
  applyStyle(elt, {
    position: "absolute",
    left: "0",
    top: `${top}px`,
    fontSize: `${size}px`,
    lineHeight: "1.2",
    userSelect: "none",
  });
  parentElt.appendChild(elt);

  const { width } = parentElt.getBoundingClientRect();
  const middle = (width - size) / 2;
  const crossing = elt.animate(
    [
      { translate: `${width}px 0px`, offset: 0 },
      { translate: `${middle}px 0px`, offset: 0.4 },
      { translate: `${middle}px 0px`, offset: 0.58 },
      { translate: `${-size * 1.5}px 0px`, offset: 1 },
    ],
    { duration: 6500, fill: "forwards" },
  );
  while (elt.isConnected && crossing.playState !== "finished") {
    const center = getCenter(elt);
    onMove(center.x, center.y);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  elt.remove();
}
