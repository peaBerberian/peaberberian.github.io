/**
 * Keyboard, mouse and touch. What was used last moves the rocket.
 */

const LEFT_KEYS = ["a", "arrowleft"];
const RIGHT_KEYS = ["d", "arrowright"];
const FIRE_KEYS = [" ", "w", "arrowup"];
const RESTART_KEY = "r";

/**
 * @param {Object} options
 * @param {HTMLElement} options.element - Where the mouse and fingers are listened to
 * @param {HTMLElement} options.gameArea - What positions are relative to
 * @param {Function} options.isPlaying - Pointers don't move the rocket otherwise
 * @param {Function} options.onInteraction - Called first, for anything pressed
 * @param {Function} options.onFire - Called once for each press
 * @param {Function} options.onClick - Not for what was pressed while playing, e.g. when
 *   the player dies while shooting
 * @param {Function} options.onRestart
 * @returns {Object}
 */
export function createInput({
  element,
  gameArea,
  isPlaying,
  onInteraction,
  onFire,
  onClick,
  onRestart,
}) {
  let pressedKeys = {};
  let isPointerPressed = false;
  let pointerShare = null;
  let wasPlayingWhenPressed = false;

  // (what is released may be anywhere, even outside of the window)
  const listeners = [
    [document, "keydown", onKeyDown],
    [document, "keyup", onKeyUp],
    [document, "mouseup", releasePointer],
    [window, "blur", release],
    [element, "mousemove", onMouseMove],
    [element, "mousedown", onMouseDown],
    [element, "click", onElementClick],
    [element, "touchstart", onTouchStart],
    [element, "touchmove", onTouchMove],
    [element, "touchend", releasePointer],
    [element, "touchcancel", releasePointer],
  ];

  return {
    listen() {
      for (const [target, name, listener] of listeners) {
        target.addEventListener(name, listener, { passive: false });
      }
    },

    stop() {
      for (const [target, name, listener] of listeners) {
        target.removeEventListener(name, listener);
      }
      release();
    },

    releasePointer,

    isFiring: () => isPointerPressed || isPressed(FIRE_KEYS),

    /** -1 to the left, 1 to the right, 0 if keys don't move the rocket. */
    getDirection: () => isPressed(RIGHT_KEYS) - isPressed(LEFT_KEYS),

    /**
     * Where the mouse or finger is, between 0 and 1 from left to right. `null` if it
     * isn't what moves the rocket.
     */
    getPointerShare: () => pointerShare,
  };

  function isPressed(keys) {
    return keys.some((key) => pressedKeys[key]);
  }

  function release() {
    pressedKeys = {};
    releasePointer();
  }

  function releasePointer() {
    isPointerPressed = false;
  }

  function onKeyDown(e) {
    const key = e.key.toLowerCase();
    pressedKeys[key] = true;
    onInteraction();
    if (LEFT_KEYS.includes(key) || RIGHT_KEYS.includes(key)) {
      pointerShare = null;
    }
    if (FIRE_KEYS.includes(key)) {
      e.preventDefault();
      if (!e.repeat) {
        onFire();
      }
    }
    if (key === RESTART_KEY) {
      onRestart();
    }
  }

  function onKeyUp(e) {
    pressedKeys[e.key.toLowerCase()] = false;
  }

  function onMouseMove(e) {
    movePointer(e.clientX);
  }

  function onMouseDown(e) {
    e.preventDefault();
    if (e.button === 0) {
      pressPointer();
    }
  }

  function onElementClick() {
    onInteraction();
    if (!wasPlayingWhenPressed) {
      onClick();
    }
  }

  function onTouchStart(e) {
    if (e.touches.length === 1) {
      movePointer(e.touches[0].clientX);
      pressPointer();
    }
  }

  function onTouchMove(e) {
    e.preventDefault(); // nothing should scroll
    if (e.touches.length === 1) {
      movePointer(e.touches[0].clientX);
    }
  }

  function pressPointer() {
    onInteraction();
    wasPlayingWhenPressed = isPlaying();
    if (wasPlayingWhenPressed) {
      isPointerPressed = true;
      onFire();
    }
  }

  function movePointer(clientX) {
    if (isPlaying()) {
      const { left, width } = gameArea.getBoundingClientRect();
      pointerShare = Math.max(0, Math.min(1, (clientX - left) / width));
    }
  }
}
