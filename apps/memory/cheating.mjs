/** Sometimes, two cards exchange their places in front of the player. */

import { blink, glance } from "./eyes.mjs";
import { getCenter, pickRandom } from "./utils.mjs";

/** Probability that cards cheat after a mistake. */
const CHEATING_CHANCE = 0.25;
/** Time between the end of a mistake and the beginning of the cheating. */
const DELAY_MS = 500;
/** Time taken by cheaters to look at each other before moving. */
const GLANCE_MS = 1000;
const SWAP_MS = 1100;
/** How far from each other cheaters can be, in number of cards. */
const MAX_DISTANCE = 3;

/**
 * To call after a mistake: sometimes let two cards exchange their places. This
 * never prevents from continuing to play, including with those cards.
 * @param {Object} options
 * @param {Array.<Object>} options.cards - All cards.
 * @param {Array.<Object>} options.mistakenCards - The cards of that mistake. They
 * are busy judging the player, so they won't do it.
 * @param {number} options.cols - Number of columns in the board.
 * @param {Array.<HTMLElement>} options.viewports - Elements out of which cards are
 * not visible.
 * @param {function(): boolean} options.isForbidden - Checked until they move.
 */
export async function maybeCheat({
  cards,
  mistakenCards,
  cols,
  viewports,
  isForbidden,
}) {
  if (isForbidden() || Math.random() >= CHEATING_CHANCE) {
    return;
  }
  await wait(DELAY_MS);
  if (isForbidden()) {
    return;
  }
  const candidates = cards.filter(
    (card) =>
      !card.isFlipped &&
      !card.isCheating &&
      !mistakenCards.includes(card) &&
      viewports.every((viewport) => isInside(card.elt, viewport)),
  );
  const cheaters = pickCheaters(candidates, cols);
  if (cheaters !== null) {
    await cheat(cheaters, isForbidden);
  }
}

/** `false` if the player has to scroll to completely see that card. */
function isInside(cardElt, viewport) {
  const center = getCenter(cardElt);
  const halfSize = cardElt.offsetWidth / 2;
  const { left, right, top, bottom } = viewport.getBoundingClientRect();
  return (
    center.x - halfSize >= left &&
    center.x + halfSize <= right &&
    center.y - halfSize >= top &&
    center.y + halfSize <= bottom
  );
}

/**
 * Pick two cards whose exchange would trick the player.
 * @returns {Array.<Object>|null} - `null` if there are no such cards.
 */
function pickCheaters(candidates, cols) {
  const pairs = [];
  // If none of them was seen, there is nothing to remember
  for (const first of candidates.filter((card) => card.wasSeen)) {
    for (const second of candidates) {
      // Exchanging the same animals would change nothing
      if (
        first.emoji !== second.emoji &&
        getDistance(first, second, cols) <= MAX_DISTANCE
      ) {
        pairs.push([first, second]);
      }
    }
  }
  return pairs.length > 0 ? pickRandom(pairs) : null;
}

function getDistance(first, second, cols) {
  const colDistance = (first.index % cols) - (second.index % cols);
  const rowDistance =
    Math.floor(first.index / cols) - Math.floor(second.index / cols);
  return Math.hypot(colDistance, rowDistance);
}

/**
 * Make two cards look at each other, then exchange their places. They give up if
 * one is revealed before they begin to move.
 */
async function cheat([first, second], isForbidden) {
  const firstPosition = getCenter(first.elt);
  const secondPosition = getCenter(second.elt);
  first.update({ isCheating: true });
  second.update({ isCheating: true });
  glance(first.eyes, firstPosition, secondPosition, GLANCE_MS);
  glance(second.eyes, secondPosition, firstPosition, GLANCE_MS);
  await wait(GLANCE_MS);

  if (!isForbidden() && !first.isFlipped && !second.isFlipped) {
    swap(first, second);
    await wait(SWAP_MS);
    // Nothing happened
    blink(first.eyes);
    blink(second.eyes);
  }
  first.update({ isCheating: false });
  second.update({ isCheating: false });
}

/**
 * Cards immediately are at their new place, only the animation makes them come
 * from the previous one.
 */
function swap(first, second) {
  const firstIndex = first.index;
  first.update({ index: second.index });
  second.update({ index: firstIndex });

  // Layout positions: they ignore all animations
  const dx = second.elt.offsetLeft - first.elt.offsetLeft;
  const dy = second.elt.offsetTop - first.elt.offsetTop;
  // One goes over the other
  animateMove(first.elt, dx, dy, { scale: 1.12, zIndex: 2 });
  animateMove(second.elt, -dx, -dy, { scale: 0.88, zIndex: 1 });
}

function animateMove(elt, fromX, fromY, { scale, zIndex }) {
  elt.animate(
    [
      { translate: `${fromX}px ${fromY}px`, scale: 1, zIndex },
      { scale, offset: 0.5 },
      { translate: "0px 0px", scale: 1, zIndex },
    ],
    { duration: SWAP_MS, easing: "ease-in-out" },
  );
  // On tiptoe
  elt.animate(
    [0, -5, 5, -5, 5, -5, 0].map((angle) => ({ rotate: `${angle}deg` })),
    { duration: SWAP_MS },
  );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
