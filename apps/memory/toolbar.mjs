import { applyStyle } from "./utils.mjs";

/**
 * Create what is above the board: settings and new game button.
 *
 * It only displays what it's told to and never changes by itself, except for
 * its checkboxes.
 * @param {Object} options
 * @param {Object} options.STYLE
 * @param {Array.<Object>} options.sizes - Board sizes which can be chosen.
 * @param {function()} options.onNewGame
 * @param {function(Object)} options.onSizeChange - Called with one of `sizes`.
 * @param {function()} options.onPreviewToggle
 */
export function createToolbar({
  STYLE,
  sizes,
  onNewGame,
  onSizeChange,
  onPreviewToggle,
}) {
  const toolbarElt = document.createElement("div");
  applyStyle(toolbarElt, {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px 15px",
    backgroundColor: STYLE.barBg,
    borderBottom: "1px solid " + STYLE.lineColor,
    padding: "10px",
    flexShrink: "0",
  });

  const sizesElt = document.createElement("div");
  applyStyle(sizesElt, {
    display: "flex",
    gap: "5px",
    alignItems: "center",
    flexWrap: "wrap",
  });

  const sizesLabel = document.createElement("span");
  sizesLabel.textContent = "Size:";
  applyStyle(sizesLabel, {
    fontSize: "clamp(12px, 3vw, 14px)",
    color: STYLE.textColor,
    whiteSpace: "nowrap",
    marginRight: "5px",
  });
  sizesElt.appendChild(sizesLabel);

  const sizeButtons = sizes.map((size) => {
    const sizeBtn = document.createElement("button");
    sizeBtn.className = "btn";
    sizeBtn.textContent = `${size.cols}x${size.rows}`;
    applyStyle(sizeBtn, {
      padding: "3px 6px",
      boxShadow: "none",
      fontSize: "clamp(10px, 2.5vw, 12px)",
      whiteSpace: "nowrap",
      minWidth: "32px",
    });
    sizesElt.appendChild(sizeBtn);
    sizeBtn.addEventListener("click", () => onSizeChange(size));
    return { size, elt: sizeBtn };
  });

  const preview = createCheckbox("Preview cards", false, STYLE);
  preview.inputElt.addEventListener("change", onPreviewToggle);

  // Cards exchanging their places. Mysterious on purpose: players should be
  // curious about it at first, yet know what to disable once they have seen it.
  const cheating = createCheckbox("Shenanigans", true, STYLE);

  const newGameBtn = document.createElement("button");
  newGameBtn.textContent = "New Game";
  newGameBtn.className = "btn";
  applyStyle(newGameBtn, {
    padding: "6px 12px",
    fontSize: "clamp(12px, 3vw, 14px)",
    whiteSpace: "nowrap",
    flexShrink: "0",
    marginLeft: "auto", // On the right
  });
  newGameBtn.addEventListener("click", onNewGame);

  toolbarElt.append(sizesElt, preview.elt, cheating.elt, newGameBtn);

  return {
    elt: toolbarElt,

    isPreviewEnabled: () => preview.inputElt.checked,

    isCheatingEnabled: () => cheating.inputElt.checked,

    /** @param {Object} selectedSize - One of `sizes`. */
    setSize(selectedSize) {
      for (const { size, elt } of sizeButtons) {
        const isSelected = size === selectedSize;
        applyStyle(elt, {
          backgroundColor: isSelected
            ? STYLE.barSelectedBg
            : STYLE.disabledColor,
          color: isSelected ? STYLE.barSelectedText : STYLE.textColor,
          fontWeight: isSelected ? "bold" : "normal",
        });
      }
    },
  };
}

/** Create a checkbox (`inputElt`) with its label (`elt`). */
function createCheckbox(text, isChecked, STYLE) {
  const elt = document.createElement("label");
  applyStyle(elt, {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "clamp(12px, 3vw, 14px)",
    color: STYLE.textColor,
    cursor: "pointer",
    flexShrink: "0",
  });

  const inputElt = document.createElement("input");
  inputElt.type = "checkbox";
  inputElt.checked = isChecked;
  inputElt.style.cursor = "pointer";
  inputElt.addEventListener("change", () => {
    // Once clicked with a pointer, give the keyboard back to the board
    if (!inputElt.matches(":focus-visible")) {
      inputElt.blur();
    }
  });

  const textElt = document.createElement("span");
  textElt.textContent = text;
  textElt.style.whiteSpace = "nowrap";

  elt.append(inputElt, textElt);
  return { elt, inputElt };
}
