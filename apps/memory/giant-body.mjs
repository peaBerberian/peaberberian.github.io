/**
 * The creature on which cards are. It looks like the ones on the cards, but is so
 * close that only its skin is seen, until the ending (see `giant.mjs`).
 */

import { GIANT_SIDE_MARKS, HEADS } from "./drawings.mjs";
import { applyStyle, createSvg, mixColors, pickRandom } from "./utils.mjs";

/** Minimum zoom on the creature while only its skin should be seen. */
const SKIN_ZOOM = 1.6;
/** Radius of the top corners of its body, in pixels. */
const CORNER_RADIUS = 28;

/**
 * @param {Object} options
 * @param {HTMLElement} options.container - The whole application.
 * @param {Object} options.STYLE
 * @returns {Object} - `elt` fills its parent, behind its content. `bodyColor`
 * never changes.
 */
export function createGiantBody({ container, STYLE }) {
  // Only light variations of the background: cards should stay what's seen first
  const bodyColor = mixColors(STYLE.primaryColor, 9, STYLE.bgColor);
  const markColor = mixColors(STYLE.primaryColor, 12, bodyColor);

  const elt = document.createElement("div");
  applyStyle(elt, {
    position: "absolute",
    inset: "0",
    zIndex: "-1",
    overflow: "hidden",
    pointerEvents: "none",
  });

  /** Current creature: its elements and whether its head should be seen. */
  let creature = null;
  redraw();

  return {
    elt,
    bodyColor,
    redraw,
    updatePosition,

    /** Move back from the creature so that its head can be seen. */
    revealHead(durationMs) {
      creature.isHeadVisible = true;
      creature.creatureElt.style.transition = `transform ${durationMs}ms ease-in-out`;
      updatePosition();
    },

    /**
     * Same as `Element.animate`, until the next `redraw`. Its `transform` is
     * already used: move it through `translate`.
     */
    animate(keyframes, options) {
      creature.creatureElt.animate(keyframes, options);
    },
  };

  /**
   * Adapt to the current size of the application. Has to be called each time it
   * may have changed.
   */
  function updatePosition() {
    const { creatureElt, headElt, isHeadVisible } = creature;
    if (isHeadVisible) {
      // The board may have been scrolled: go where the player is looking
      const hiddenHeight =
        container.getBoundingClientRect().top - elt.getBoundingClientRect().top;
      creatureElt.style.transform = `translateY(${Math.max(hiddenHeight, 0)}px) scale(1)`;
      return;
    }
    // Put all its edges out of sight. `offset*` ignore the current zoom.
    const zoom = Math.max(
      SKIN_ZOOM,
      (elt.offsetWidth + CORNER_RADIUS) / Math.max(creatureElt.offsetWidth, 1),
    );
    const topToHide =
      creatureElt.offsetTop + (headElt.offsetHeight + CORNER_RADIUS) * zoom;
    creatureElt.style.transform = `translateY(${-topToHide}px) scale(${zoom})`;
  }

  /** Replace it by another random creature, with only its skin visible. */
  function redraw() {
    const creatureElt = document.createElement("div");
    applyStyle(creatureElt, {
      position: "absolute",
      inset: "8px 0 -100% 0", // Lower than needed, as it may be moved up
      margin: "0 auto",
      width: "94%",
      maxWidth: "1000px",
      display: "flex",
      flexDirection: "column",
      transformOrigin: "50% 0",
    });

    const { outline, inside = "" } = pickRandom(HEADS);
    const headSvg = createSvg("0 -12 100 12", [
      {
        d: outline,
        fill: bodyColor,
        stroke: STYLE.lineColor,
        strokeWidth: "2",
        vectorEffect: "non-scaling-stroke",
      },
      { d: inside, fill: markColor },
    ]);
    headSvg.style.overflow = "hidden";
    const headElt = document.createElement("div");
    headElt.appendChild(headSvg);
    applyStyle(headElt, {
      position: "relative",
      // Hides the border of the body where they meet, without going further
      zIndex: "1",
      marginBottom: "-2px",
      aspectRatio: "100 / 12",
      flexShrink: "0",
    });

    const bodyElt = document.createElement("div");
    applyStyle(bodyElt, {
      position: "relative",
      isolation: "isolate",
      flex: "1",
      overflow: "hidden",
      backgroundColor: bodyColor,
      border: `2px solid ${STYLE.lineColor}`,
      borderBottom: "none",
      borderRadius: `${CORNER_RADIUS}px ${CORNER_RADIUS}px 0 0`,
    });
    const sideMarks = pickRandom(GIANT_SIDE_MARKS);
    for (const isRight of [false, true]) {
      const sideElt = createSvg("0 0 100 100", [
        { d: sideMarks, fill: markColor },
      ]);
      applyStyle(sideElt, {
        inset: isRight ? "0 0 auto auto" : "0 auto auto 0",
        width: "32%",
        height: "auto",
        aspectRatio: "1",
        transform: isRight ? "scaleX(-1)" : "none",
      });
      bodyElt.appendChild(sideElt);
    }

    creatureElt.append(headElt, bodyElt);
    elt.replaceChildren(creatureElt);
    creature = { creatureElt, headElt, isHeadVisible: false };
    updatePosition();
  }
}
