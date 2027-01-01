/**
 * What makes the back of a card look like a creature: something on its head,
 * marks on its body and a mouth. Its eyes are handled separately.
 *
 * All of it is random: it must not give any hint on which animal is behind.
 */

import { HEADS, MARKS, MOUTHS, REACTION_MOUTHS } from "./drawings.mjs";
import { createSvg, mixColors, pickRandom } from "./utils.mjs";

/** How much of the theme's main color there can be in the body. */
const BODY_TINTS = [0, 10, 20];

/**
 * @param {Object} STYLE
 * @returns {Object} - Drawing (`elt`) to put in an element having `bodyColor` as
 * its background. `setReaction` changes its mouth to one of `REACTION_MOUTHS`, or
 * back to its usual one with `null`.
 */
export function createCreature(STYLE) {
  const bodyColor = mixColors(
    STYLE.primaryColor,
    pickRandom(BODY_TINTS),
    STYLE.disabledColor,
  );
  const markColor = mixColors(STYLE.textColor, 16, bodyColor);
  const mouthColor = mixColors(STYLE.textColor, 65, bodyColor);
  const { outline, inside = "" } = pickRandom(HEADS);
  const marks = pickRandom(MARKS);
  const usualMouth = pickRandom(MOUTHS);

  const elt = createSvg("0 0 100 100", [
    { d: outline, fill: bodyColor, stroke: STYLE.lineColor },
    { d: inside, fill: markColor },
    { d: marks, fill: markColor },
    { d: usualMouth, fill: "none", stroke: mouthColor, strokeWidth: "2" },
  ]);
  const mouthElt = elt.lastElementChild;

  return {
    elt,
    bodyColor,
    setReaction(reaction) {
      const mouth = reaction === null ? usualMouth : REACTION_MOUTHS[reaction];
      mouthElt.setAttribute("d", mouth);
    },
  };
}
