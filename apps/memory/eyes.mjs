/**
 * Eyes, whether they are on cards or the giant ones of the ending.
 *
 * They are always handled by pair, as an array of two objects:
 *   - `elt` (`HTMLElement`): the whole eye
 *   - `pupil` (`HTMLElement`): the moving part inside of it
 *
 * A "gaze" is where an eye is looking, as an array of two numbers: horizontally
 * from `-1` (left) to `1` (right), then vertically from `-1` (top) to `1`
 * (bottom).
 */

import { applyStyle, getCenter } from "./utils.mjs";

/** How far pupils move, in percentage of their own size. */
const MAX_PUPIL_OFFSET = 45;
/** Probability that a blink is a double one. */
const DOUBLE_BLINK_CHANCE = 0.25;
/** Duration of the animation where eyes judge the player. */
export const JUDGING_TIME_MS = 2400;
/** How far up judging eyes can look, so that eyelids don't hide the pupils. */
const JUDGING_MAX_UP = 0.3;

const AHEAD = [0, 0];

/**
 * Create a pair of eyes and add them to the given element.
 * @param {HTMLElement} parentElt
 * @returns {Array.<Object>}
 */
export function createEyes(parentElt) {
  const eyes = [createEye(), createEye()];
  eyes.forEach((eye) => parentElt.appendChild(eye.elt));
  return eyes;
}

function createEye() {
  // Not theme colors on purpose: like emojis, eyes are a drawing
  const elt = document.createElement("div");
  applyStyle(elt, {
    width: "20%",
    aspectRatio: "1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "white",
    border: "1px solid rgba(0, 0, 0, 0.25)",
    borderRadius: "50%",
  });
  const pupil = document.createElement("div");
  applyStyle(pupil, {
    width: "45%",
    height: "45%",
    backgroundColor: "black",
    borderRadius: "50%",
    transition: "transform 0.15s ease-out",
  });
  elt.appendChild(pupil);
  return { elt, pupil };
}

/** Make both eyes look in the same direction. */
export function setGaze(eyes, gaze) {
  eyes.forEach(({ pupil }) => {
    pupil.style.transform = getPupilTransform(gaze);
  });
}

export function lookAhead(eyes) {
  setGaze(eyes, AHEAD);
}

/** Make eyes look at the given position in the viewport. */
export function lookAt(eyes, clientX, clientY) {
  prepareLookAt(eyes, clientX, clientY)();
}

/**
 * Same as `lookAt`, but only measures what it needs. The returned function then
 * actually moves the eyes.
 *
 * This is for when there are many eyes to move at once: alternating between
 * measures and updates would force the browser to redo its layout each time.
 * @returns {Function}
 */
export function prepareLookAt(eyes, clientX, clientY) {
  // Each eye aims on its own: they cross when the position is between them
  const gazes = eyes.map(({ elt }) => {
    const center = getCenter(elt);
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    const divider = Math.max(Math.hypot(dx, dy), elt.offsetWidth / 2, 1);
    return [dx / divider, dy / divider];
  });
  return () => {
    eyes.forEach(({ pupil }, index) => {
      pupil.style.transform = getPupilTransform(gazes[index]);
    });
  };
}

function getPupilTransform([x, y]) {
  return `translate(${x * MAX_PUPIL_OFFSET}%, ${y * MAX_PUPIL_OFFSET}%)`;
}

export function blink(eyes) {
  const iterations = Math.random() < DOUBLE_BLINK_CHANCE ? 2 : 1;
  for (const { elt } of eyes) {
    elt.animate(
      [
        { transform: "scaleY(1)" },
        { transform: "scaleY(0.1)" },
        { transform: "scaleY(1)" },
      ],
      { duration: 180, iterations },
    );
  }
}

/**
 * Look at an accomplice for a moment.
 *
 * This is only an animation over what the eyes are otherwise doing.
 * @param {Array.<Object>} eyes
 * @param {{ x: number, y: number }} position - Where those eyes are.
 * @param {{ x: number, y: number }} accomplicePosition
 * @param {number} duration - In milliseconds.
 */
export function glance(eyes, position, accomplicePosition, duration) {
  const transform = getPupilTransform(
    getDirection(position, accomplicePosition),
  );
  for (const { pupil } of eyes) {
    pupil.animate(
      [
        { transform, offset: 0.15 },
        { transform, offset: 0.85 },
      ],
      { duration },
    );
  }
}

/** Returns the gaze of eyes looking from a position to another one. */
function getDirection(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.max(Math.hypot(dx, dy), 1);
  return [dx / distance, dy / distance];
}

/**
 * Glance at an accomplice, then stare at the player and slowly blink.
 *
 * This is only an animation over what the eyes are otherwise doing.
 * @param {Array.<Object>} eyes
 * @param {{ x: number, y: number }} position - Where those eyes are.
 * @param {{ x: number, y: number }} accomplicePosition
 */
export function judgePlayer(eyes, position, accomplicePosition) {
  const [x, y] = getDirection(position, accomplicePosition);
  const sideways = getPupilTransform([x, Math.max(y, -JUDGING_MAX_UP)]);
  const stare = getPupilTransform(AHEAD);
  const open = "inset(0 0 0 0)";
  const halfClosed = "inset(35% 0 0 0)";
  const closed = "inset(50% 0 42% 0)";

  for (const { elt, pupil } of eyes) {
    elt.animate(
      [
        { clipPath: open, offset: 0 },
        { clipPath: halfClosed, offset: 0.12 },
        { clipPath: halfClosed, offset: 0.66 },
        { clipPath: closed, offset: 0.72 },
        { clipPath: closed, offset: 0.76 },
        { clipPath: halfClosed, offset: 0.82 },
        { clipPath: halfClosed, offset: 0.93 },
        { clipPath: open, offset: 1 },
      ],
      { duration: JUDGING_TIME_MS },
    );
    // No keyframe at 0 and 1: start from, and go back to, wherever the pupils
    // look without this animation.
    pupil.animate(
      [
        { transform: sideways, offset: 0.16 },
        { transform: sideways, offset: 0.4 },
        { transform: stare, offset: 0.46 },
        { transform: stare, offset: 0.93 },
      ],
      { duration: JUDGING_TIME_MS },
    );
  }
}
