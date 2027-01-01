import { LOOKALIKES, pickAnimals } from "./animals.mjs";
import { createBubble } from "./bubble.mjs";
import { createCard } from "./card.mjs";
import { maybeCheat } from "./cheating.mjs";
import { createGiant } from "./giant.mjs";
import { createSpectators } from "./spectators.mjs";
import { startStampede } from "./stampede.mjs";
import { createToolbar } from "./toolbar.mjs";
import { applyStyle, getCenter, prefersReducedMotion } from "./utils.mjs";

const DEFAULT_GRID_SIZE = { cols: 4, rows: 3 };
/**
 * Selectable board sizes. They should all have an even number of cards, and not
 * need more pairs than there are animals.
 */
const GRID_SIZES = [
  { cols: 3, rows: 2 },
  { cols: 4, rows: 2 },
  DEFAULT_GRID_SIZE,
  { cols: 4, rows: 4 },
  { cols: 5, rows: 4 },
  { cols: 6, rows: 5 },
  { cols: 8, rows: 6 },
  { cols: 8, rows: 8 },
];

/** Distance between two cards, in pixels. */
const GRID_GAP = 15;
/** Space kept around all cards, in pixels: both sides added. */
const GRID_MARGINS = 80;
const MIN_CARD_SIZE = 50;
const MAX_CARD_SIZE = 120;

/** Time during which all cards are revealed when the game starts. */
const PREVIEW_TIME_MS = 2000;
/** Time during which two different cards stay revealed. */
const MISTAKE_TIME_MS = 1000;
/** Same, when lookalikes were confused: leave some time to read the line. */
const LOOKALIKES_MISTAKE_TIME_MS = 3000;
/** Time during which two cards which were just matched are emphasized. */
const CELEBRATION_TIME_MS = 300;

/** Columns and rows travelled by the selection for each key. */
const SELECTION_MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

export function create(_args, env) {
  const { STYLE } = env;

  /**
   * Everything specific to the current game. It is replaced as a whole by
   * `startNewGame`, so nothing can be left from the previous one.
   */
  let game = null;
  let resizeObserver = null;

  const container = document.createElement("div");
  applyStyle(container, {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    width: "100%",
    backgroundColor: STYLE.bgColor,
    color: STYLE.textColor,
    overflow: "auto",
    boxSizing: "border-box",
  });

  const boardContainer = document.createElement("div");
  applyStyle(boardContainer, {
    flex: "1 0 auto",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "10px",
    position: "relative",
  });

  const gameGrid = document.createElement("div");
  applyStyle(gameGrid, {
    display: "grid",
    gap: `${GRID_GAP}px`,
    padding: "15px",
    maxWidth: "100%",
    overflow: "auto",
  });

  boardContainer.appendChild(gameGrid);

  const bubble = createBubble({ container, boardContainer, STYLE });
  const giant = createGiant({ container, boardContainer, STYLE });
  const spectators = createSpectators({ getCards: () => game.cards, giant });

  const toolbar = createToolbar({
    STYLE,
    sizes: GRID_SIZES,
    onNewGame: () => startNewGame(game.size),
    onSizeChange: startNewGame,
    onPreviewToggle() {
      if (!game.isStarted) {
        startNewGame(game.size);
      }
    },
  });

  const messageElt = document.createElement("div");
  applyStyle(messageElt, {
    flexShrink: "0",
    minHeight: "3em",
    padding: "0 10px 10px",
    textAlign: "center",
    fontSize: "1.1em",
  });
  // Separate, as only results should be announced by screen readers
  const movesElt = document.createElement("span");
  const resultsElt = document.createElement("span");
  resultsElt.setAttribute("aria-live", "polite");
  messageElt.append(movesElt, resultsElt);

  // Everything under the toolbar, with the giant creature behind it
  const playAreaElt = document.createElement("div");
  applyStyle(playAreaElt, {
    flex: "1 0 auto",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    isolation: "isolate",
  });
  playAreaElt.append(giant.bodyElt, boardContainer, messageElt);

  container.appendChild(toolbar.elt);
  container.appendChild(playAreaElt);

  gameGrid.addEventListener("scroll", bubble.hide);
  boardContainer.addEventListener("pointermove", (e) => {
    spectators.watch(e.clientX, e.clientY);
  });
  boardContainer.addEventListener("pointerleave", spectators.stopWatching);

  startNewGame(DEFAULT_GRID_SIZE);

  return {
    element: container,

    onActivate() {
      document.addEventListener("keydown", handleKeyDown);
      resizeObserver?.disconnect();
      resizeObserver = new ResizeObserver(updateLayout);
      resizeObserver.observe(container);
      spectators.startBlinking();
    },

    onDeactivate() {
      document.removeEventListener("keydown", handleKeyDown);
      resizeObserver?.disconnect();
      resizeObserver = null;
      spectators.stopBlinking();
      spectators.stopWatching();
    },
  };

  // Game

  /** @param {{ cols: number, rows: number }} size - One of `GRID_SIZES`. */
  function startNewGame(size) {
    clearTimeout(game?.previewTimeoutId);
    clearTimeout(game?.mistakeTimeoutId);
    giant.reset();

    const cards = pickAnimals((size.cols * size.rows) / 2).map((emoji, index) =>
      createCard(emoji, index, STYLE),
    );
    game = {
      size,
      cards,
      /** The card keyboard controls apply to. */
      selectedCard: cards[0],
      /** Cards revealed in the current turn: two at most. */
      revealedCards: [],
      matchedPairs: 0,
      moves: 0,
      /** Number of times each group in `LOOKALIKES` was confused. */
      confusions: LOOKALIKES.map(() => 0),
      isStarted: false,
      isComplete: false,
      previewTimeoutId: null,
      /** Set while two different cards are revealed. */
      mistakeTimeoutId: null,
    };

    for (const card of cards) {
      card.elt.addEventListener("click", () => {
        selectCard(card);
        revealCard(card);
      });
      card.elt.addEventListener("mouseenter", () => {
        card.update({ isHovered: true });
      });
      card.elt.addEventListener("mouseleave", () => {
        card.update({ isHovered: false });
      });
    }
    selectCard(cards[0]);
    if (toolbar.isPreviewEnabled()) {
      previewCards();
    }

    movesElt.textContent = formatMoves(0);
    resultsElt.textContent = "";
    toolbar.setSize(size);
    gameGrid.replaceChildren(...cards.map((card) => card.elt));
    gameGrid.style.overflow = "auto";
    updateLayout();
  }

  function previewCards() {
    const { cards } = game;
    cards.forEach((card) => card.update({ isFlipped: true }));
    game.previewTimeoutId = setTimeout(() => {
      cards.forEach((card) => card.update({ isFlipped: false }));
    }, PREVIEW_TIME_MS);
  }

  function selectCard(card) {
    if (game.isComplete) {
      return;
    }
    game.selectedCard.update({ isSelected: false });
    game.selectedCard = card;
    card.update({ isSelected: true });
  }

  function revealCard(card) {
    if (card.isFlipped) {
      return;
    }
    if (game.revealedCards.length === 2) {
      hideMistakenCards();
    }

    game.isStarted = true;
    card.update({ isFlipped: true });
    game.revealedCards.push(card);
    if (game.revealedCards.length < 2) {
      return;
    }

    game.moves++;
    movesElt.textContent = formatMoves(game.moves);
    const [first, second] = game.revealedCards;
    if (first.emoji === second.emoji) {
      onMatch(first, second);
    } else {
      onMistake(first, second);
    }
  }

  function onMatch(first, second) {
    game.revealedCards = [];
    for (const card of [first, second]) {
      card.update({ isFound: true, isCelebrating: true });
      setTimeout(
        () => card.update({ isCelebrating: false }),
        CELEBRATION_TIME_MS,
      );
    }

    game.matchedPairs++;
    if (game.matchedPairs === game.cards.length / 2) {
      onWin();
    }
  }

  function onMistake(first, second) {
    const lookalikesIndex = LOOKALIKES.findIndex(
      ({ emojis }) =>
        emojis.includes(first.emoji) && emojis.includes(second.emoji),
    );
    const areLookalikes = lookalikesIndex >= 0;
    if (areLookalikes) {
      game.confusions[lookalikesIndex]++;
      const { line } = LOOKALIKES[lookalikesIndex];
      if (line !== undefined) {
        bubble.show(second, first, line);
      }
    }
    game.mistakeTimeoutId = setTimeout(
      hideMistakenCards,
      areLookalikes ? LOOKALIKES_MISTAKE_TIME_MS : MISTAKE_TIME_MS,
    );
  }

  /**
   * Hide back two different cards, which then judge the player for a while.
   *
   * That's only an animation over the regular eyes: it never prevents from
   * continuing to play, including with those cards.
   */
  function hideMistakenCards() {
    clearTimeout(game.mistakeTimeoutId);
    bubble.hide();
    const [first, second] = game.revealedCards;
    game.revealedCards = [];
    first.update({ isFlipped: false });
    second.update({ isFlipped: false });
    if (!prefersReducedMotion()) {
      const firstPosition = getCenter(first.elt);
      const secondPosition = getCenter(second.elt);
      first.judge(secondPosition);
      second.judge(firstPosition);
      const currentGame = game;
      maybeCheat({
        cards: game.cards,
        mistakenCards: [first, second],
        cols: game.size.cols,
        viewports: [container, gameGrid],
        isForbidden: () => game !== currentGame || !toolbar.isCheatingEnabled(),
      });
    }
  }

  function onWin() {
    const { moves, matchedPairs, confusions, selectedCard } = game;
    game.isComplete = true;
    selectedCard.update({ isSelected: false });

    const results = [formatMoves(moves), `${moves - matchedPairs} missed`];
    LOOKALIKES.forEach(({ emojis }, index) => {
      if (confusions[index] > 0) {
        results.push(`${emojis.join("/")} confused ×${confusions[index]}`);
      }
    });
    movesElt.textContent = "";
    resultsElt.textContent = results.join(", ");

    if (!prefersReducedMotion()) {
      playEnding();
    }
  }

  async function playEnding() {
    if (gameGrid.scrollWidth <= gameGrid.clientWidth) {
      // Let animals run out of the grid
      gameGrid.style.overflow = "visible";
    }
    const endedGame = game;
    try {
      await startStampede(endedGame.cards, container);
    } catch (_) {
      return; // Animation cancelled: nothing to show
    }
    // A new game may have started since
    if (game === endedGame) {
      giant.reveal();
    }
  }

  // Layout

  /** Adapt everything to the current size of the application. */
  function updateLayout() {
    const cardSize = computeCardSize(game.size);
    applyStyle(gameGrid, {
      gridTemplateColumns: `repeat(${game.size.cols}, ${cardSize}px)`,
      gridTemplateRows: `repeat(${game.size.rows}, ${cardSize}px)`,
    });
    game.cards.forEach((card) => card.resize(cardSize));

    bubble.hide();
    giant.updatePosition();
  }

  /**
   * Returns the size in pixels with which cards fill the available space.
   *
   * This purposely does not measure the board: as it grows with its cards, the
   * result would depend on the ones currently there.
   */
  function computeCardSize({ cols, rows }) {
    const { width, height } = container.getBoundingClientRect();
    const boardHeight =
      height -
      toolbar.elt.getBoundingClientRect().height -
      messageElt.getBoundingClientRect().height;
    const getFittingSize = (available, nbCards) =>
      Math.floor(
        (available - GRID_MARGINS - (nbCards - 1) * GRID_GAP) / nbCards,
      );
    const fittingSize = Math.min(
      getFittingSize(width, cols),
      getFittingSize(boardHeight, rows),
    );
    return Math.max(MIN_CARD_SIZE, Math.min(fittingSize, MAX_CARD_SIZE));
  }

  // Controls

  function handleKeyDown(e) {
    if (e.key === "n" || e.key === "N") {
      e.preventDefault();
      startNewGame(game.size);
      return;
    }
    if (game.isComplete) {
      return;
    }
    if (e.key === " " && e.target.type === "checkbox") {
      return; // Let it toggle that checkbox
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      revealCard(game.selectedCard);
    } else if (Object.hasOwn(SELECTION_MOVES, e.key)) {
      e.preventDefault();
      moveSelection(...SELECTION_MOVES[e.key]);
    }
  }

  /** Select a neighbor of the selected card. Does nothing if there is none. */
  function moveSelection(colOffset, rowOffset) {
    const { size, cards, selectedCard } = game;
    const col = (selectedCard.index % size.cols) + colOffset;
    const row = Math.floor(selectedCard.index / size.cols) + rowOffset;
    if (col < 0 || col >= size.cols || row < 0 || row >= size.rows) {
      return;
    }
    const card = cards.find(({ index }) => index === row * size.cols + col);
    selectCard(card);
    const center = getCenter(card.elt);
    spectators.watch(center.x, center.y);
  }
}

function formatMoves(moves) {
  return moves === 1 ? "1 move" : `${moves} moves`;
}
