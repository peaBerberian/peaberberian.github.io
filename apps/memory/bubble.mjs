import { applyStyle, getCenter } from "./utils.mjs";

/** Distance in pixels between the speech bubble and the animal's card. */
const DISTANCE_FROM_CARD = 14;
/** Minimum distance in pixels between the speech bubble and the board's sides. */
const SIDE_MARGIN = 10;

/**
 * Create the speech bubble through which animals talk.
 * @param {Object} options
 * @param {HTMLElement} options.container - The whole application.
 * @param {HTMLElement} options.boardContainer - Where the board is. The bubble
 * is added to it.
 * @param {Object} options.STYLE
 */
export function createBubble({ container, boardContainer, STYLE }) {
  const border = "2px solid " + STYLE.primaryColor;

  const bubbleElt = document.createElement("div");
  bubbleElt.setAttribute("aria-live", "polite");
  applyStyle(bubbleElt, {
    position: "absolute",
    top: "0",
    left: "0",
    width: "max-content",
    maxWidth: `min(260px, calc(100% - ${SIDE_MARGIN * 2}px))`,
    padding: "8px 12px",
    backgroundColor: STYLE.bgColor,
    color: STYLE.textColor,
    // Same color than the ring around the card of the animal talking
    border,
    borderRadius: "12px",
    textAlign: "center",
    opacity: "0",
    // Cards behind it should still be clickable
    pointerEvents: "none",
    zIndex: "1",
  });
  const textElt = document.createElement("span");
  const tailElt = document.createElement("div");
  applyStyle(tailElt, {
    position: "absolute",
    width: "12px",
    height: "12px",
    backgroundColor: STYLE.bgColor,
    transform: "translateX(-50%) rotate(45deg)",
  });
  bubbleElt.appendChild(textElt);
  bubbleElt.appendChild(tailElt);
  boardContainer.appendChild(bubbleElt);

  return { show, hide };

  /**
   * Show what the animal on `card` has to say, if possible without hiding
   * `otherCard`.
   */
  function show(card, otherCard, text) {
    textElt.textContent = text;

    // The card may be in the middle of its flip animation: only its center and
    // its layout size can be relied on.
    const center = getCenter(card.elt);
    const halfCard = card.elt.offsetHeight / 2;
    const boardRect = boardContainer.getBoundingClientRect();
    const width = bubbleElt.offsetWidth;
    const height = bubbleElt.offsetHeight;
    const centerX = center.x - boardRect.left;
    const left = Math.max(
      SIDE_MARGIN,
      Math.min(centerX - width / 2, boardRect.width - width - SIDE_MARGIN),
    );

    const topIfAbove = center.y - halfCard - DISTANCE_FROM_CARD - height;
    const topIfBelow = center.y + halfCard + DISTANCE_FROM_CARD;
    const other = getCenter(otherCard.elt);
    const wouldHideOther = (top) =>
      Math.abs(other.x - (boardRect.left + left + width / 2)) <
        halfCard + width / 2 &&
      Math.abs(other.y - (top + height / 2)) < halfCard + height / 2;
    const isAbove = shouldBeAbove(
      topIfAbove,
      topIfBelow,
      height,
      wouldHideOther,
    );

    const top = isAbove ? topIfAbove : topIfBelow;
    applyStyle(bubbleElt, {
      top: `${top - boardRect.top}px`,
      left: `${left}px`,
      opacity: "1",
      // Let the card flip first
      transition: "opacity 0.15s 0.25s",
    });
    applyStyle(tailElt, {
      // Relative to the inside of the bubble's border
      left: `${Math.max(16, Math.min(centerX - left - 2, width - 20))}px`,
      top: isAbove ? "auto" : "-8px",
      bottom: isAbove ? "-8px" : "auto",
      borderTop: isAbove ? "none" : border,
      borderLeft: isAbove ? "none" : border,
      borderBottom: isAbove ? border : "none",
      borderRight: isAbove ? border : "none",
    });
  }

  /** Above the card is preferred, as long as both animals stay visible. */
  function shouldBeAbove(topIfAbove, topIfBelow, height, wouldHideOther) {
    const boardTop = boardContainer.getBoundingClientRect().top;
    const containerRect = container.getBoundingClientRect();
    if (topIfAbove >= Math.max(boardTop, containerRect.top)) {
      const fitsBelow = topIfBelow + height <= containerRect.bottom;
      return !(fitsBelow && wouldHideOther(topIfAbove));
    }
    // Going over the header is better than hiding the other animal
    return topIfAbove >= containerRect.top && wouldHideOther(topIfBelow);
  }

  function hide() {
    textElt.textContent = "";
    applyStyle(bubbleElt, { opacity: "0", transition: "none" });
  }
}
