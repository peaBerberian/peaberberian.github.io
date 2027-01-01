/** The face of the giant creature. What it does with it is in `giant.mjs`. */

import { MOUTHS } from "./drawings.mjs";
import { createEyes } from "./eyes.mjs";
import { applyStyle, createSvg, mixColors, pickRandom } from "./utils.mjs";

/**
 * Create a face with opened eyes and no visible mouth. Its eyes are the ones from
 * `eyes.mjs` with eyelids.
 * @param {Object} options
 * @param {string} options.bodyColor - What is around the face.
 * @param {Object} options.STYLE
 * @param {function(number)} options.onPoke - Called with the index of the eye.
 */
export function createGiantFace({ bodyColor, STYLE, onPoke }) {
  const elt = document.createElement("div");
  applyStyle(elt, {
    position: "absolute",
    left: "50%",
    transform: "translate(-50%, -50%)",
    width: "min(300px, 70%)",
    display: "flex",
    justifyContent: "center",
    gap: "8%",
    // Only the eyes themselves can be poked
    pointerEvents: "none",
  });

  const eyes = createEyes(elt).map((eye, index) => {
    applyStyle(eye.elt, {
      width: "40%",
      border: "4px solid black",
      position: "relative",
      overflow: "hidden",
      pointerEvents: "auto",
      cursor: "pointer",
    });
    eye.elt.addEventListener("pointerdown", () => onPoke(index));
    return {
      ...eye,
      upperEyelid: addEyelid(eye.elt, "borderBottom"),
      lowerEyelid: addEyelid(eye.elt, "borderTop"),
    };
  });
  setEyelids(eyes, 0, 0, 0);

  const mouthElt = createSvg("36 58 28 14", [
    {
      d: pickRandom(MOUTHS),
      fill: "none",
      stroke: mixColors(STYLE.textColor, 65, bodyColor),
      strokeWidth: "1.2",
    },
  ]);
  applyStyle(mouthElt, {
    inset: "145% auto auto 25%",
    width: "50%",
    height: "auto",
    opacity: "0",
    transition: "opacity 0.6s",
  });
  elt.appendChild(mouthElt);

  /** Only there when sleeping. */
  let sleepElt = null;

  return {
    elt,
    eyes,

    showMouth() {
      mouthElt.style.opacity = "1";
    },

    /** Show or hide that it is sleeping. Does not close its eyes. */
    setSleeping(isSleeping) {
      sleepElt?.remove();
      sleepElt = null;
      if (isSleeping) {
        sleepElt = addSleepElt(elt);
      }
    },

    /** @param {number} seconds - Time taken to look elsewhere. */
    setPupilsSpeed(seconds) {
      for (const { pupil } of eyes) {
        pupil.style.transition = `transform ${seconds}s ease-out`;
      }
    },
  };

  /**
   * @param {HTMLElement} eyeElt
   * @param {string} edge - Name of the style for the edge of that eyelid.
   */
  function addEyelid(eyeElt, edge) {
    const eyelid = document.createElement("div");
    applyStyle(eyelid, {
      position: "absolute",
      top: "0",
      left: "0",
      width: "100%",
      height: "100%",
      backgroundColor: bodyColor,
      [edge]: "4px solid black",
    });
    eyeElt.appendChild(eyelid);
    return eyelid;
  }
}

function addSleepElt(faceElt) {
  const elt = document.createElement("div");
  elt.textContent = "💤";
  applyStyle(elt, {
    position: "absolute",
    right: "0",
    bottom: "100%",
    fontSize: `${Math.max(faceElt.offsetHeight * 0.3, 16)}px`,
  });
  faceElt.appendChild(elt);
  elt.animate(
    [
      { transform: "translate(-30%, 40%) scale(0.5)", opacity: 0 },
      { opacity: 1, offset: 0.4 },
      { transform: "translate(30%, -40%) scale(1.1)", opacity: 0 },
    ],
    { duration: 2800, iterations: Infinity },
  );
  return elt;
}

/**
 * @param {Array.<Object>} eyes - Those of a giant face, or only one of them.
 * @param {number} upper - Percentage of eyes hidden by upper eyelids.
 * @param {number} lower - Percentage of eyes hidden by lower eyelids.
 * @param {number} seconds - Time taken by the movement.
 */
export function setEyelids(eyes, upper, lower, seconds) {
  const transition = `transform ${seconds}s ease-in-out`;
  for (const { upperEyelid, lowerEyelid } of eyes) {
    applyStyle(upperEyelid, {
      transition,
      transform: `translateY(${upper - 100}%)`,
    });
    applyStyle(lowerEyelid, {
      transition,
      transform: `translateY(${100 - lower}%)`,
    });
  }
}

/** Half-close eyes, for the same parameters than `setEyelids`. */
export function glare(eyes, seconds) {
  setEyelids(eyes, 38, 15, seconds);
}
