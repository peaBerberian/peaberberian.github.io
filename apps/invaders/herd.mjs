const HOP_MS = 450;
const GRAZE_MS = 3000;
const WALK_PX_PER_SEC = 45;

const style = document.createElement("style");
style.textContent = `
@keyframes graze {
  0%, 20%   { rotate: 0deg; }
  32%, 50%  { rotate: var(--graze-angle); }
  57%       { rotate: calc(var(--graze-angle) * 0.6); }
  65%, 85%  { rotate: var(--graze-angle); }
  100%      { rotate: 0deg; }
}
@keyframes cowWalk {
  0%, 100% { rotate: -5deg; }
  50%      { rotate: 5deg; }
}
@media (prefers-reduced-motion: reduce) {
  [data-type="landed-cow"] { animation: none !important; }
}
`;
document.head.appendChild(style);

/**
 * The cows that missed the player: they land at the bottom, graze a little, then
 * leave by the closest edge.
 * They are only visual, nothing collides with them.
 */
export function createHerd() {
  const cows = new Set();

  return {
    /**
     * Turn a falling cow into a landed one. The herd then owns its element.
     * @param {Object} fallingCow
     * @param {number} gameWidth
     * @param {number} gameHeight
     */
    add({ element, x, y, width, height }, gameWidth, gameHeight) {
      const fallAngle = getCurrentAngle(element);
      // Cow emojis look to the left
      const isMirrored = x + width / 2 > gameWidth / 2;
      const left = Math.max(0, Math.min(x, gameWidth - width));
      const top = gameHeight - height - Math.random() * 4;
      const grazeMs = GRAZE_MS * (0.7 + Math.random() * 0.6);
      Object.assign(element.style, {
        left: left + "px",
        top: top + "px",
        lineHeight: height + "px",
        // Behind the player
        zIndex: "5",
        transformOrigin: "50% 90%",
        scale: isMirrored ? "-1 1" : "1 1",
        animation: `graze ${grazeMs}ms ${HOP_MS}ms, cowWalk 0.4s ${HOP_MS + grazeMs}ms infinite`,
      });
      element.style.setProperty(
        "--graze-angle",
        isMirrored ? "18deg" : "-18deg",
      );
      element.dataset.type = "landed-cow";
      element.animate(
        [
          {
            translate: `0 ${y - top}px`,
            rotate: `${fallAngle}deg`,
            easing: "ease-out",
          },
          { translate: `0 ${-height * 0.8}px`, offset: 0.5, easing: "ease-in" },
          { translate: "0 0", rotate: "0deg" },
        ],
        HOP_MS,
      );
      const exit = isMirrored ? gameWidth : -width;
      const walk = element.animate([{}, { left: exit + "px" }], {
        delay: HOP_MS + grazeMs,
        duration: (Math.abs(exit - left) / WALK_PX_PER_SEC) * 1000,
      });
      walk.onfinish = () => {
        element.remove();
        cows.delete(element);
      };
      cows.add(element);
    },

    clear() {
      cows.forEach((cow) => cow.remove());
      cows.clear();
    },
  };
}

/** Angle in degrees, between -180 and 180, of an element being rotated. */
function getCurrentAngle(element) {
  const { transform } = getComputedStyle(element);
  if (transform === "none") {
    return 0;
  }
  const { a, b } = new DOMMatrix(transform);
  return (Math.atan2(b, a) * 180) / Math.PI;
}
