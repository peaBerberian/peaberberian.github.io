/**
 * Cards, each being an object with the following properties, which are its parts
 * and never change:
 *   - `elt` (`HTMLElement`): the whole card
 *   - `animalElt` (`HTMLElement`): the animal on one side
 *   - `eyes` (`Array.<Object>`): the eyes on the other side, see `eyes.mjs`
 *   - `emoji` (`string`): which animal this is
 *
 * And those ones, which are its state. They should only be changed by giving the
 * new values to its `update` method:
 *   - `index`: position on the board, row by row.
 *   - `isFlipped`: the animal is visible.
 *   - `isFound`: the pair was found. Only the animal remains, without its card.
 *   - `isSelected`: this is the one keyboard controls apply to.
 *   - `isHovered`: the pointer is over it.
 *   - `isCelebrating`: it should be emphasized.
 *   - `isJudging`: its creature judges the player. Set by its `judge` method.
 *   - `isCheating`: its creature is doing something it should not.
 *   - `wasSeen`: the animal was visible at least once. Automatically set.
 */

import { createCreature } from "./creature.mjs";
import { createEyes, JUDGING_TIME_MS, judgePlayer } from "./eyes.mjs";
import { applyStyle, getCenter, mixColors } from "./utils.mjs";

/** Create a card, without a size: its `resize` method has to be called. */
export function createCard(emoji, index, STYLE) {
  const elt = document.createElement("div");
  applyStyle(elt, {
    borderRadius: "8px",
    // Not "all": going progressively through each `order` would move other cards
    transitionProperty: "transform, box-shadow, width, height",
    transitionDuration: "0.3s",
    transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
    userSelect: "none",
    position: "relative",
    transformStyle: "preserve-3d",
  });

  const sideStyle = {
    position: "absolute",
    width: "100%",
    height: "100%",
    backfaceVisibility: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid " + STYLE.lineColor,
    borderRadius: "8px",
  };

  const creature = createCreature(STYLE);
  const creatureSideElt = document.createElement("div");
  applyStyle(creatureSideElt, {
    ...sideStyle,
    // Looks useless, but without its own transform Firefox ignores
    // `backfaceVisibility` here: eyes are then visible behind found animals.
    transform: "rotateY(0deg)",
    // Eyes a little higher than the center, so that the card looks like a face
    paddingBottom: "24%",
    gap: "8%",
    backgroundColor: creature.bodyColor,
  });
  creatureSideElt.appendChild(creature.elt);
  const eyes = createEyes(creatureSideElt);

  const animalSideElt = document.createElement("div");
  applyStyle(animalSideElt, {
    ...sideStyle,
    transform: "rotateY(180deg)",
    transition: "background-color 0.4s, border-color 0.4s",
  });
  const sceneryElt = document.createElement("div");
  const skyColor = mixColors(STYLE.primaryColor, 10, STYLE.bgColor);
  const groundColor = mixColors(STYLE.primaryColor, 28, STYLE.bgColor);
  applyStyle(sceneryElt, {
    position: "absolute",
    inset: "0",
    zIndex: "-1",
    borderRadius: "7px",
    background: `radial-gradient(ellipse 90% 45% at 50% 105%, ${groundColor} 99%, transparent) ${skyColor}`,
    transition: "opacity 0.4s",
  });
  animalSideElt.appendChild(sceneryElt);
  const animalElt = document.createElement("span");
  animalElt.textContent = emoji;
  applyStyle(animalElt, {
    display: "inline-block",
    transition: "transform 0.4s",
  });
  animalSideElt.appendChild(animalElt);
  const foundAnimalTransform = getFoundAnimalTransform();

  elt.appendChild(creatureSideElt);
  elt.appendChild(animalSideElt);

  let judgingTimeoutId = null;
  const card = {
    elt,
    animalElt,
    eyes,
    emoji,
    index,
    isFlipped: false,
    isFound: false,
    isSelected: false,
    isHovered: false,
    isCelebrating: false,
    isJudging: false,
    isCheating: false,
    wasSeen: false,
    update(changes) {
      Object.assign(card, changes);
      card.wasSeen ||= card.isFlipped;
      render();
    },

    /** Judge the player for a while, with the card at the given position. */
    judge(accomplicePosition) {
      judgePlayer(eyes, getCenter(elt), accomplicePosition);
      card.update({ isJudging: true });
      clearTimeout(judgingTimeoutId);
      judgingTimeoutId = setTimeout(() => {
        card.update({ isJudging: false });
      }, JUDGING_TIME_MS);
    },

    resize(cardSize) {
      applyStyle(elt, { width: `${cardSize}px`, height: `${cardSize}px` });
      animalSideElt.style.fontSize = `${Math.max(cardSize * 0.45, 12)}px`;
    },
  };
  render();
  return card;

  /** The only place deciding what a card looks like from its state. */
  function render() {
    const { isFlipped, isFound, isSelected, isHovered, isCelebrating } = card;
    let scale = 1;
    if (isCelebrating) {
      scale = 1.1;
    } else if (isSelected || (isHovered && !isFlipped)) {
      scale = 1.05;
    }
    applyStyle(elt, {
      transform: `rotateY(${isFlipped ? 180 : 0}deg) scale(${scale})`,
      boxShadow: isSelected ? `0 0 0 3px ${STYLE.primaryColor}` : "none",
      cursor: isFound ? "default" : "pointer",
      order: card.index,
    });
    creature.setReaction(getReaction(card));
    applyStyle(animalSideElt, {
      backgroundColor: isFound ? "transparent" : STYLE.bgColor,
      borderColor: isFound ? "transparent" : STYLE.lineColor,
    });
    sceneryElt.style.opacity = isFound ? "0" : "1";
    animalElt.style.transform = isFound ? foundAnimalTransform : "none";
  }
}

function getReaction({ isJudging, isCheating, isHovered }) {
  if (isJudging) {
    return "judging";
  }
  if (isCheating) {
    return "cheating";
  }
  return isHovered ? "surprised" : null;
}

/** Found animals are loose on the table, each in its own way. */
function getFoundAnimalTransform() {
  const x = Math.random() * 16 - 8;
  const y = Math.random() * 16 - 8;
  const angle = Math.random() * 24 - 12;
  return `translate(${x}%, ${y}%) rotate(${angle}deg) scale(1.2)`;
}
