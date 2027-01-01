/** All eyes behind which there is somebody: they watch the pointer and blink. */

import { blink, lookAhead, prepareLookAt } from "./eyes.mjs";
import { getCenter, pickRandom, prefersReducedMotion } from "./utils.mjs";

/** Cards only look at things closer than this, in number of card sizes. */
const SIGHT_DISTANCE = 1.75;
/** Minimum and maximum delay before some eyes blink. */
const BLINK_MIN_DELAY_MS = 1200;
const BLINK_MAX_DELAY_MS = 3500;

/**
 * @param {Object} options
 * @param {function(): Array.<Object>} options.getCards - Current cards.
 * @param {Object} options.giant - See `giant.mjs`.
 */
export function createSpectators({ getCards, giant }) {
  let lookFrameId = null;
  let blinkTimeoutId = null;

  return {
    watch,

    stopWatching() {
      cancelAnimationFrame(lookFrameId);
      getCards().forEach(({ eyes }) => lookAhead(eyes));
      giant.getIdleEyes().forEach(lookAhead);
    },

    /** Regularly make one random pair of eyes blink. */
    startBlinking() {
      clearTimeout(blinkTimeoutId);
      scheduleBlink();
    },

    stopBlinking() {
      clearTimeout(blinkTimeoutId);
    },
  };

  /**
   * Make the cards near the given viewport position look at it. The others look
   * straight ahead.
   *
   * This should only ever depend on positions: eyes must not give any hint on
   * which animal is behind.
   */
  function watch(clientX, clientY) {
    cancelAnimationFrame(lookFrameId);
    lookFrameId = requestAnimationFrame(() => {
      const updates = getCards().map(({ elt, eyes }) => {
        const center = getCenter(elt);
        const distance = Math.hypot(clientX - center.x, clientY - center.y);
        return distance > elt.offsetWidth * SIGHT_DISTANCE
          ? () => lookAhead(eyes)
          : prepareLookAt(eyes, clientX, clientY);
      });
      // Those ones see everything
      for (const eyes of giant.getIdleEyes()) {
        updates.push(prepareLookAt(eyes, clientX, clientY));
      }
      updates.forEach((update) => update());
    });
  }

  function scheduleBlink() {
    const delay =
      BLINK_MIN_DELAY_MS +
      Math.random() * (BLINK_MAX_DELAY_MS - BLINK_MIN_DELAY_MS);
    blinkTimeoutId = setTimeout(() => {
      const hiddenCards = getCards().filter((card) => !card.isFlipped);
      const candidates = [
        ...hiddenCards.map((card) => card.eyes),
        ...giant.getIdleEyes(),
      ];
      if (candidates.length > 0 && !prefersReducedMotion()) {
        blink(pickRandom(candidates));
      }
      scheduleBlink();
    }, delay);
  }
}
