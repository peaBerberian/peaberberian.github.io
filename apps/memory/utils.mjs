/**
 * Apply multiple style attributes on a given element.
 * @param {HTMLElement} element - The `HTMLElement` on which the style should be
 * aplied.
 * @param {Object} style - The dictionnary where keys are style names (JSified,
 * e.g. `backgroundColor` not `background-color`) and values are the
 * corresponding syle values.
 */
export function applyStyle(element, style) {
  for (const key of Object.keys(style)) {
    element.style[key] = style[key];
  }
}

/**
 * Get the position in the viewport of the center of the given element.
 *
 * This stays reliable when that element is in the middle of a flip or scale
 * animation, unlike its edges.
 * @param {HTMLElement} element
 * @returns {{ x: number, y: number }}
 */
export function getCenter(element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}

export function shuffleArray(array) {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Returns a CSS color made of `percentage`% of `color`, over `baseColor`. */
export function mixColors(color, percentage, baseColor) {
  return `color-mix(in srgb, ${color} ${percentage}%, ${baseColor})`;
}

/**
 * Create a drawing covering its parent by default, behind the parent's content.
 * It can exceed from it.
 * @param {string} viewBox
 * @param {Array.<Object>} paths - For each, its `d` attribute and its style.
 * @returns {SVGElement}
 */
export function createSvg(viewBox, paths) {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  applyStyle(svg, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    zIndex: "-1",
    overflow: "visible",
    pointerEvents: "none",
  });
  for (const { d, ...style } of paths) {
    const path = document.createElementNS(namespace, "path");
    path.setAttribute("d", d);
    applyStyle(path, {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ...style,
    });
    svg.appendChild(path);
  }
  return svg;
}
