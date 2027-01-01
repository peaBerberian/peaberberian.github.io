/**
 * The ending, once all animals have escaped: what cards were on was alive.
 *
 * What the giant creature does is split in "scenes" (see `beginScene`), only one
 * being played at a time:
 *
 *   appear -> watchPlayer -> fallAsleep -> wakeUp -> watchPlayer -> ...
 *
 * At any point, `poke` may interrupt them. It then goes back to `watchPlayer`,
 * until poked too many times: then it's `leave`.
 */

import { blink, lookAhead, lookAt, setGaze } from "./eyes.mjs";
import { createGiantBody } from "./giant-body.mjs";
import { createGiantFace, glare, setEyelids } from "./giant-face.mjs";
import { sendStraggler } from "./stampede.mjs";
import { applyStyle } from "./utils.mjs";

/** Time taken to move back from the creature, showing its head. */
const HEAD_REVEAL_MS = 2600;
/** Then, time before its eyes begin to open. */
const CLOSED_EYES_MS = 400;
/** Inactivity after which it begins to fall asleep. */
const BOREDOM_MS = 6000;
/** Number of times it can be poked before it leaves. */
const MAX_POKES = 4;
/** Time taken to run out of the window. */
const LEAVING_MS = 1100;

/**
 * @param {Object} options
 * @param {HTMLElement} options.container - The whole application.
 * @param {HTMLElement} options.boardContainer - Where its face appears.
 * @param {Object} options.STYLE
 */
export function createGiant({ container, boardContainer, STYLE }) {
  const body = createGiantBody({ container, STYLE });

  // Hides what goes past the board, without making it scrollable
  const stragglerLayerElt = document.createElement("div");
  applyStyle(stragglerLayerElt, {
    position: "absolute",
    top: "0",
    left: "0",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    pointerEvents: "none",
    zIndex: "1", // Animals pass in front of its face
  });
  boardContainer.appendChild(stragglerLayerElt);

  /** Everything about the revealed creature, `null` when it is not. */
  let state = null;

  container.addEventListener("pointermove", () => {
    if (state === null) {
      return;
    }
    state.lastActivityTs = performance.now();
    if (state.scene.isSleepy) {
      wakeUp();
    }
  });

  return {
    /** To put behind the board. */
    bodyElt: body.elt,

    /** Go back to another creature, not revealed yet. */
    reset() {
      removeFace();
      body.redraw();
    },

    /** Begin the ending. */
    reveal() {
      const face = createGiantFace({
        bodyColor: body.bodyColor,
        STYLE,
        onPoke: poke,
      });
      state = {
        face,
        scene: null,
        pokes: 0,
        lastActivityTs: performance.now(),
      };
      boardContainer.appendChild(face.elt);
      updateFacePosition();
      appear();
    },

    /** Has to be called when the size of the application may have changed. */
    updatePosition() {
      body.updatePosition();
      updateFacePosition();
    },

    /**
     * Pairs of eyes which currently only follow the pointer: none if they are
     * not revealed or busy with something else.
     * @returns {Array.<Array.<Object>>}
     */
    getIdleEyes: () => (state?.scene.followsPointer ? [state.face.eyes] : []),
  };

  function removeFace() {
    state?.face.elt.remove();
    state = null;
    stragglerLayerElt.replaceChildren();
  }

  /** Center the face on the part of the board that is currently visible. */
  function updateFacePosition() {
    if (state === null) {
      return;
    }
    const boardRect = boardContainer.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const top = Math.max(boardRect.top, containerRect.top);
    const bottom = Math.min(boardRect.bottom, containerRect.bottom);
    state.face.elt.style.top = `${(top + bottom) / 2 - boardRect.top}px`;
  }

  /** Show the mouth, unless an animal is currently passing in front of it. */
  function showMouthIfFree() {
    if (state !== null && stragglerLayerElt.childElementCount === 0) {
      state.face.showMouth();
    }
  }

  /**
   * Begin a new scene, interrupting the previous one.
   *
   * A scene should only wait through its own `wait` function. Once the scene is
   * interrupted (by another one or because the face was removed), the
   * returned promise NEVER settles: the rest of that scene is just forgotten.
   * So a scene should not rely on code running at its end, e.g. to clean-up.
   * @param {Object} [options]
   * @param {boolean} [options.followsPointer] - Look at the pointer meanwhile.
   * @param {boolean} [options.isSleepy] - Any pointer move wakes it up.
   * @param {number} [options.pupilsSpeed] - Seconds taken to look elsewhere.
   * @returns {Object}
   */
  function beginScene({
    followsPointer = false,
    isSleepy = false,
    pupilsSpeed = 0.15,
  } = {}) {
    const scene = {
      followsPointer,
      isSleepy,
      isCurrent: () => state?.scene === scene,
      wait: (ms) =>
        new Promise((resolve) => {
          setTimeout(() => {
            if (scene.isCurrent()) {
              resolve();
            }
          }, ms);
        }),
    };
    state.scene = scene;
    state.face.setSleeping(false);
    state.face.setPupilsSpeed(pupilsSpeed);
    return scene;
  }

  /** Once its head is visible, open up and wonder where everybody went. */
  async function appear() {
    const scene = beginScene();
    const { eyes, setPupilsSpeed } = state.face;
    body.revealHead(HEAD_REVEAL_MS);

    const openingDelay = HEAD_REVEAL_MS + CLOSED_EYES_MS;
    for (const { elt } of eyes) {
      elt.animate(
        [
          { transform: "scaleY(0)", offset: 0 },
          { transform: "scaleY(0.25)", offset: 0.12 },
          { transform: "scaleY(0.25)", offset: 0.25 },
          { transform: "scaleY(1)", offset: 0.3 },
          { transform: "scaleY(1)", offset: 1 },
        ],
        { duration: 3400, delay: openingDelay, fill: "backwards" },
      );
    }
    // Until they are fully opened
    await scene.wait(openingDelay + 1224);
    for (const x of [-1, 1, 0]) {
      setGaze(eyes, [x, 0]);
      await scene.wait(700);
    }

    await crossFace((x, y) => {
      if (scene.isCurrent()) {
        lookAt(eyes, x, y);
      }
    });
    await scene.wait(700);

    // Slowly turn to the only one left: the player
    setPupilsSpeed(1);
    lookAhead(eyes);
    await scene.wait(1700);
    blink(eyes);
    await scene.wait(600);
    watchPlayer();
  }

  /**
   * Let a last animal pass in front of the face, just under its eyes.
   * @param {function(number, number)} onMove - See `sendStraggler`.
   */
  async function crossFace(onMove) {
    const layerRect = stragglerLayerElt.getBoundingClientRect();
    const eyesRect = state.face.elt.getBoundingClientRect();
    const size = Math.max(eyesRect.height * 0.45, 24);
    const visibleBottom = Math.min(
      layerRect.bottom,
      container.getBoundingClientRect().bottom,
    );
    const top = Math.min(
      eyesRect.bottom + size * 0.4,
      visibleBottom - size * 1.3,
    );
    await sendStraggler({
      parentElt: stragglerLayerElt,
      top: top - layerRect.top,
      size,
      onMove,
    });
    showMouthIfFree();
  }

  /** Follow the pointer, until bored. */
  async function watchPlayer() {
    const scene = beginScene({ followsPointer: true });
    state.lastActivityTs = performance.now();
    // A little less opened after each poke
    setEyelids(state.face.eyes, state.pokes * 10, 0, 0.3);

    let remaining = BOREDOM_MS;
    while (remaining > 0) {
      await scene.wait(remaining);
      remaining = BOREDOM_MS - (performance.now() - state.lastActivityTs);
    }
    fallAsleep();
  }

  async function fallAsleep() {
    const scene = beginScene({ isSleepy: true, pupilsSpeed: 1 });
    const { face } = state;
    setGaze(face.eyes, [0, 0.6]);
    // Fight it, then give up
    for (const [upper, lower, seconds] of [
      [50, 0, 2],
      [30, 0, 0.3],
      [70, 30, 2.5],
    ]) {
      setEyelids(face.eyes, upper, lower, seconds);
      await scene.wait(seconds * 1000 + 400);
    }

    face.setSleeping(true);
  }

  /** Wake up with a start. */
  async function wakeUp() {
    const scene = beginScene();
    const { eyes } = state.face;
    setEyelids(eyes, 0, 0, 0.06);
    lookAhead(eyes);
    for (const { elt } of eyes) {
      elt.animate(
        [
          { transform: "translateY(0) scale(1)" },
          { transform: "translateY(-18%) scale(1.15)", offset: 0.25 },
          { transform: "translateY(0) scale(1)", offset: 0.5 },
          { transform: "translateY(0) scale(1)" },
        ],
        { duration: 500, easing: "ease-out" },
      );
    }
    await scene.wait(700);
    blink(eyes);
    await scene.wait(400);
    watchPlayer();
  }

  /** Close the poked eye, while the other one glares at the player. */
  async function poke(pokedIndex) {
    const scene = beginScene();
    state.pokes++;
    showMouthIfFree();
    const { eyes } = state.face;
    lookAhead(eyes);
    eyes.forEach((eye, index) => {
      // They may still have been opening
      eye.elt.getAnimations().forEach((animation) => animation.cancel());
      if (index === pokedIndex) {
        setEyelids([eye], 52, 48, 0.06);
        eye.elt.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.08, 0.75)", offset: 0.3 },
            { transform: "scale(1)" },
          ],
          { duration: 250 },
        );
      } else {
        glare([eye], 0.15);
      }
    });
    await scene.wait(1300);
    if (state.pokes < MAX_POKES) {
      watchPlayer();
    } else {
      leave();
    }
  }

  /** That's enough: leave like the others did. */
  async function leave() {
    const scene = beginScene();
    const { elt, eyes } = state.face;
    eyes.forEach((eye) => {
      eye.elt.style.pointerEvents = "none";
    });
    glare(eyes, 0.2);
    await scene.wait(900);
    setGaze(eyes, [-1, 0]);
    await scene.wait(500);
    // Step back first, then run
    const keyframes = [
      { translate: "0px 0px", easing: "ease-out" },
      { translate: "20px 0px", offset: 0.25, easing: "ease-in" },
      { translate: "-100vw 0px" },
    ];
    const options = { duration: LEAVING_MS, fill: "forwards" };
    elt.animate(keyframes, options);
    body.animate(keyframes, options);
    await scene.wait(LEAVING_MS);
    removeFace();
  }
}
