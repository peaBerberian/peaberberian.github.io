/**
 * The shop is an alien parking his saucer above the player, with a deal: some health
 * and an improvement until the end of the game.
 *
 *   - TAKE: the player gets it now
 *   - WAIT: he gets nothing, but the next deal is much better. He doesn't know what it
 *     will be, and has to still be alive by then.
 *
 * After waiting twice, there is nothing to wait for anymore. Both are powers which can't
 * be obtained otherwise:
 *   - TAKE: a powerful one
 *   - DARE: an even more powerful one, with a catch
 *
 * Once the player has them all, a lot of damage replaces what is missing.
 *
 * The player takes an offer by shooting it, and the alien leaves. There is no way to
 * refuse.
 */

const ARRIVAL_MS = 900;
const DEPARTURE_MS = 450;
/** Once an offer is taken, time to read what is said before it leaves. */
const TIME_BEFORE_LEAVING_MS = 1300;
/** After that, the bubble is hidden until there is something else to say. */
const MESSAGE_MS = 5000;
const TIME_BETWEEN_COMPLAINTS_MS = 16000;
const TIME_BETWEEN_EXPLANATIONS_MS = 7000;
const TIME_BEFORE_EXPLANATION_MS = 3000;
const TIME_BETWEEN_SHOTS_MS = 200;
/**
 * The player was busy shooting when the alien came. To not take something by
 * accident, shots only count once the player stopped for that long...
 */
const SAFE_PAUSE_MS = 350;
/** ... or after that time, for those who never stop. */
const MAX_SAFE_TIME_MS = 3000;
/**
 * How many times the usual improvement is given, depending on how many times the player
 * waited. It has to be more than what he would have by taking it at each visit.
 */
const FACTORS = [1, 2.2];
/** How much health is given, with the same rule. */
const HEALINGS = [40, 50, 60];
/** What is said of what comes after waiting once, then twice. */
const PROMISES = [
  { emoji: "❓", effect: "something better" },
  { emoji: "🔮", effect: "something incredible" },
];

/**
 * What can be improved until the end of the game.
 *   - `share`: what is added each time, as a share of the initial value. Negative
 *     when lower is better
 *   - `max`: how many times, for those which are useless or too powerful past some
 *     point
 */
export const UPGRADES = {
  // Without limit: there is always something to offer
  DAMAGE: { emoji: "🔨", share: 0.3, effect: "damage", max: Infinity },
  PIERCE: {
    emoji: "🏹",
    share: 0.3,
    effect: "of shots go through an alien",
    max: 3,
  },
  BOUNCE: {
    emoji: "🏀",
    share: 0.3,
    effect: "of shots bounce to another alien",
    max: 3,
  },
  FIRE_RATE: { emoji: "⏩", share: 0.12, effect: "fire rate", max: 4 },
  STEADY: {
    emoji: "🧘",
    share: 0.25,
    effect: "fire rate when not moving",
    max: 3,
  },
  SHOT_SIZE: { emoji: "🎳", share: 0.25, effect: "shot size", max: 4 },
  EXPLOSION: { emoji: "🧨", share: 0.1, effect: "of shots explode", max: 4 },
  COMBO: {
    emoji: "🎯",
    share: 0.25,
    effect: "bonus bar fills up faster",
    max: 4,
  },
  COW_SPEED: { emoji: "🐌", share: -0.1, effect: "cow speed", max: 3 },
};

/**
 * For those who waited. Those also in `UPGRADES` replace it: what was for some of the
 * shots is now for all of them.
 */
export const POWERS = {
  EXPLOSION: { emoji: "🧨", effect: "all your shots explode" },
  BOUNCE: { emoji: "🏀", effect: "all your shots bounce" },
  PIERCE: { emoji: "🏹", effect: "all your shots go through aliens" },
  TRAITOR: {
    emoji: "🕵️",
    effect: "at each wave, an alien changes sides",
  },
  REGENERATION: { emoji: "🩹", effect: "slowly heals 30 at each wave" },
};

/**
 * Proposed next to a power: even better, but with a `catch`, which should have nothing to
 * do with the effect.
 */
export const RISKY_POWERS = {
  VOLCANO: {
    emoji: "🌋",
    effect: "all your shots make huge explosions",
    catch: "but no more bonuses",
  },
  NO_SHELTER: {
    emoji: "🏚️",
    effect: "you shoot 3 times faster",
    catch: "but no more shelters",
  },
  LEAK: {
    emoji: "🩸",
    effect: "twice the health, full at each wave",
    catch: "but it leaks",
  },
  COWS: {
    emoji: "🐄",
    effect: "cows that touch you fly back at aliens",
    catch: "but the dead come back to haunt you",
  },
  SLOWNESS: {
    emoji: "🐢",
    effect: "cows, comets and bombs are twice as slow",
    catch: "but aliens wear two helmets",
  },
};

/** How many times the usual damage is given when there is no power left. */
const LAST_RESORTS = { TAKE: 5, DARE: 10 };

/** With that many of them, e.g. "+30%". */
export function getUpgradeAmount(id, nb) {
  const { share } = UPGRADES[id];
  return (share > 0 ? "+" : "-") + toPercents(Math.abs(share * nb));
}

function toPercents(share) {
  return Math.round(share * 100) + "%";
}

const LINES = {
  firstVisit: ["I want my wars to be fair, puny human, so here's a deal"],
  // Said in that order during the first visit, until something is shot
  howTo: [
    "Shoot what you want. You only get one of those.",
    "Left or right. Then bang. Then it's yours.",
    "If you wait, I'll come back with something better.",
    "But you have to be alive. I don't deal with the dead.",
    "I said SHOOT. It's what you do all day.",
  ],
  greeting: [
    "The next one is big. I thought you should know.",
    "My boss is coming. Act natural.",
    "Hi, even I am not sure why I'm doing this",
    "Hey!!!! Aren't we basically just friends now?",
    "You, uh, are relentless aren't you?",
    "Do you think cows mind being sent back and forth like that?",
    "Do you think one day we'll at last fight each other?",
    "Do you also have Elvis impersonators on Earth?",
    "Did you watch the game last night?",
    "I told my wife about you.",
    "You killed my accountant, by the way.",
  ],
  greetingAfterWait: [
    "You're alive! I owe you something better then.",
    "I kept it for you. I almost sold it.",
    "Oh. You made it. My friends lost a bet.",
    "You waited, so here's the good stuff.",
  ],
  greetingWithPower: [
    "OK, you've earned it. Don't tell anyone.",
    "Nobody ever waited that long. Take it.",
    "I'm going to lose my job for this.",
  ],
  complaint: [
    "Take your time. I only have a war.",
    "I'm not leaving until you choose.",
    "My friends are waiting to shoot you.",
    "It's only two choices, not that hard.",
    "Did you notice that cows have no upper front teeth?",
    "Would you say humans are team Edward or team Jacob?",
    "Do you need to call someone?",
  ],
  waited: [
    "Greedy. I like that.",
    "I'll keep it warm. Try to not die.",
    "See you before the next boss. Or not.",
    "Brave. Or stupid. I can't tell with humans.",
  ],
  dared: [
    "Nobody ever came back to complain.",
    "No refunds. Obviously.",
    "Oh. I didn't think you'd pick that one.",
  ],
  took: [
    "Please don't mention where you got that.",
    "My colleagues are going to hate this.",
    "Good choice.",
    "That's a choice I suppose.",
    "You'll LOVE it.",
    "It's yours. Forever. Or until you die.",
    "You want it? It's yours, my friend.",
  ],
};

/**
 * @param {Object} options
 * @param {HTMLElement} options.parent
 * @param {Object} options.STYLE
 * @param {Function} options.onHeal - Called with how much health to give
 * @param {Function} options.onUpgrade - Called with the key of `UPGRADES` to give, and
 *   how many times.
 * @param {Function} options.onPower - Same thing with the key of `POWERS` to give
 * @param {Function} options.onWait - Called when the player takes nothing
 * @param {Function} options.onLeave - Called once the alien is gone
 */
export function createShop({
  parent,
  STYLE,
  onHeal,
  onUpgrade,
  onPower,
  onWait,
  onLeave,
}) {
  /** `null` while there is no alien */
  let visit = null;
  let nbWaits = 0;
  let lastUpgrade = null;

  return {
    open,
    close,
    reset,
    update,
    requestShot,
    isOpen: () => visit !== null,
  };

  /**
   * @param {Object} options
   * @param {boolean} options.isFirst
   * @param {Function} options.getNbOwned - For a key of `UPGRADES`
   * @param {Function} options.hasPower - For a key of `POWERS`
   * @param {number} options.width
   * @param {number} options.height
   * @param {number} options.fontSize
   * @param {number} options.shotSize
   */
  function open(options) {
    close();
    const { width, height, fontSize, isFirst } = options;
    const element = document.createElement("div");
    Object.assign(element.style, {
      position: "absolute",
      inset: "0",
      color: STYLE.windowActiveHeaderText,
      fontSize: fontSize + "px",
      textAlign: "center",
      pointerEvents: "none",
      userSelect: "none",
      // Above the texts at the top, what is said matters more
      zIndex: "1001",
    });
    parent.appendChild(element);

    visit = {
      ...options,
      element,
      time: 0,
      lastShotTs: -Infinity,
      lastFiringTs: 0,
      areShotsAllowed: false,
      takenAt: null,
      timeBeforeLeaving: TIME_BEFORE_LEAVING_MS,
      isLeaving: false,
      isShotRequested: false,
      lastSpeechTs: 0,
      needsExplanation: isFirst,
      alreadySaid: new Set(),
      shots: [],
      offers: [],
    };
    const saucerSize = Math.min(width * 0.1, height * 0.12);
    const saucerY = height * 0.14;
    addSaucer(saucerSize, saucerY);
    const top = saucerY + saucerSize * 1.6;
    const offers = createOffers();
    offers.forEach((offer, i) => addOffer(i, offers.length, top, offer));

    element.animate(
      [{ translate: `0 ${-height * 0.7}px` }, { translate: "0 0" }],
      { duration: ARRIVAL_MS, easing: "cubic-bezier(.2, .9, .3, 1.1)" },
    );
    say(
      isFirst
        ? "firstVisit"
        : nbWaits === 0
          ? "greeting"
          : nbWaits < FACTORS.length
            ? "greetingAfterWait"
            : "greetingWithPower",
    );
  }

  /** For a new game. */
  function reset() {
    close();
    nbWaits = 0;
    lastUpgrade = null;
  }

  function createOffers() {
    if (nbWaits === FACTORS.length) {
      return createPowerOffers();
    }
    return [
      createOffer("TAKE", createUpgradeDeal(FACTORS[nbWaits])),
      {
        title: "WAIT",
        ...PROMISES[nbWaits],
        amount: "",
        when: "next time",
        isLater: true,
        take() {
          say("waited");
          nbWaits++;
          onWait();
        },
      },
    ];
  }

  /** There are always two of them, and the first one never has a catch. */
  function createPowerOffers() {
    const [power, otherPower] = shuffle(getMissingPowers(POWERS));
    const [riskyPower] = shuffle(getMissingPowers(RISKY_POWERS));
    const offer = createOffer(
      "TAKE",
      power
        ? createPowerDeal(POWERS[power], power)
        : createUpgradeDeal(LAST_RESORTS.TAKE, "DAMAGE"),
    );
    if (riskyPower) {
      const deal = createPowerDeal(RISKY_POWERS[riskyPower], riskyPower);
      return [offer, createOffer("DARE", deal)];
    }
    if (otherPower) {
      const deal = createPowerDeal(POWERS[otherPower], otherPower);
      return [offer, createOffer("TAKE", deal)];
    }
    const deal = createUpgradeDeal(LAST_RESORTS.DARE, "DAMAGE");
    return [offer, createOffer("DARE", deal, 0)];
  }

  function createOffer(title, deal, healing = HEALINGS[nbWaits]) {
    return {
      title,
      ...deal,
      healing,
      take() {
        say(title === "DARE" ? "dared" : "took");
        nbWaits = 0;
        onHeal(healing);
        deal.give();
      },
    };
  }

  function createUpgradeDeal(factor, id = pickUpgrade(factor)) {
    const { emoji, effect } = UPGRADES[id];
    return {
      emoji,
      amount: getUpgradeAmount(id, factor),
      effect,
      give: () => onUpgrade(id, factor),
    };
  }

  function createPowerDeal(power, id) {
    return {
      ...power,
      amount: "",
      give: () => onPower(id),
    };
  }

  function getMissingPowers(powers) {
    return Object.keys(powers).filter((id) => !visit.hasPower(id));
  }

  function close() {
    visit?.element.remove();
    visit = null;
  }

  /** Shoot as soon as possible, even if the key was already released. */
  function requestShot() {
    if (visit) {
      visit.isShotRequested = true;
    }
  }

  /**
   * To call at each frame.
   * @param {number} elapsed - In milliseconds
   * @param {Object} player - Its position
   * @param {boolean} isFiring
   */
  function update(elapsed, player, isFiring) {
    visit.time += elapsed;
    if (visit.takenAt !== null) {
      updateDeparture();
      return;
    }
    if (visit.time < ARRIVAL_MS) {
      return;
    }
    const wantsToShoot = visit.isShotRequested || isFiring;
    visit.isShotRequested = false;
    if (!visit.areShotsAllowed) {
      visit.areShotsAllowed =
        visit.time > MAX_SAFE_TIME_MS ||
        (!wantsToShoot && visit.time - visit.lastFiringTs > SAFE_PAUSE_MS);
    } else if (
      wantsToShoot &&
      visit.time - visit.lastShotTs > TIME_BETWEEN_SHOTS_MS
    ) {
      shoot(player);
    }
    if (wantsToShoot) {
      visit.lastFiringTs = visit.time;
    }
    highlightOffers(player);
    updateShots();
    if (visit.takenAt === null) {
      breakSilence();
    }
  }

  function updateDeparture() {
    const time = visit.time - visit.takenAt;
    if (!visit.isLeaving && time > visit.timeBeforeLeaving) {
      visit.isLeaving = true;
      visit.element.animate(
        [
          { translate: "0 0" },
          { translate: `0 ${visit.height * 0.02}px`, offset: 0.3 },
          { translate: `0 ${-visit.height}px` },
        ],
        { duration: DEPARTURE_MS, easing: "ease-in", fill: "forwards" },
      );
    }
    if (time > visit.timeBeforeLeaving + DEPARTURE_MS) {
      close();
      onLeave();
    }
  }

  function breakSilence() {
    const silence = visit.time - visit.lastSpeechTs;
    if (silence > MESSAGE_MS) {
      visit.bubble.style.opacity = "0";
    }
    const explanations = getUnsaidLines("howTo");
    if (!visit.needsExplanation || explanations.length === 0) {
      if (
        silence > TIME_BETWEEN_COMPLAINTS_MS &&
        getUnsaidLines("complaint").length > 0
      ) {
        say("complaint");
      }
      return;
    }
    const delay =
      explanations.length === LINES.howTo.length
        ? TIME_BEFORE_EXPLANATION_MS
        : TIME_BETWEEN_EXPLANATIONS_MS;
    if (silence > delay) {
      sayText(explanations[0]);
    }
  }

  function shoot(player) {
    const size = visit.shotSize;
    const centerX = player.x + player.width / 2;
    const shot = {
      offer: visit.offers.find((offer) => isUnder(offer, centerX)),
      y: player.y - size,
    };
    shot.element = addText("", {
      position: "absolute",
      left: centerX - size / 2 + "px",
      top: shot.y + "px",
      width: size + "px",
      height: size + "px",
      borderRadius: "50%",
      backgroundColor: STYLE.windowActiveHeaderText,
    });
    visit.shots.push(shot);
    visit.lastShotTs = visit.time;
    visit.needsExplanation = false;
  }

  function updateShots() {
    for (const shot of visit.shots.slice()) {
      shot.y -= visit.height * 0.015;
      shot.element.style.top = shot.y + "px";
      if (shot.offer && shot.y < shot.offer.hitY) {
        take(shot.offer);
        return;
      }
      if (shot.y < -visit.shotSize) {
        shot.element.remove();
        visit.shots.splice(visit.shots.indexOf(shot), 1);
      }
    }
  }

  function take(offer) {
    visit.takenAt = visit.time;
    visit.shots.forEach((shot) => shot.element.remove());
    visit.shots = [];
    offer.take();
    offer.element.style.opacity = "1";
    offer.textElements.forEach((text) => (text.style.visibility = "hidden"));
    if (offer.isLater) {
      offer.emojiElement.style.visibility = "hidden";
      return;
    }
    // What was taken falls to the player
    const { emojiElement } = offer;
    emojiElement
      .animate(
        [
          { translate: "0 0", scale: 1 },
          { translate: "0 -15px", scale: 1.8, offset: 0.3 },
          { translate: `0 ${visit.height * 0.5}px`, scale: 1 },
        ],
        { duration: 500, easing: "ease-in", fill: "forwards" },
      )
      .finished.then(
        () => (emojiElement.style.visibility = "hidden"),
        () => {}, // the shop was closed before
      );
  }

  function say(subject) {
    sayText(pickRandom(getUnsaidLines(subject)));
  }

  /** Nothing is said twice during a visit. */
  function getUnsaidLines(subject) {
    return LINES[subject].filter((line) => !visit.alreadySaid.has(line));
  }

  function sayText(text) {
    visit.alreadySaid.add(text);
    visit.lastSpeechTs = visit.time;
    visit.bubbleText.textContent = text;
    visit.bubble.style.opacity = "1";
    visit.bubble.animate([{ scale: 0.8 }, { scale: 1.05 }, { scale: 1 }], 180);
  }

  /**
   * Never the same one twice in a row.
   * @param {number} factor - How many times it may be given
   */
  function pickUpgrade(factor) {
    const available = Object.keys(UPGRADES).filter(
      (id) =>
        !visit.hasPower(id) &&
        visit.getNbOwned(id) + factor <= UPGRADES[id].max,
    );
    const others = available.filter((id) => id !== lastUpgrade);
    lastUpgrade = pickRandom(others.length > 0 ? others : available);
    return lastUpgrade;
  }

  /** The alien and what he says, on the left so there is enough room for it. */
  function addSaucer(size, y) {
    const x = visit.width * 0.18;
    const animation = "upDown 1.5s ease-in-out infinite alternate";
    addText("🛸", {
      position: "absolute",
      left: x + "px",
      top: y + "px",
      width: size + "px",
      fontSize: size + "px",
      lineHeight: "1",
      animation,
    });
    const bubbleX = x + size * 1.25;
    visit.bubble = addText("", {
      position: "absolute",
      left: bubbleX + "px",
      // Centered on the saucer, however long the text is
      top: y + size / 2 + "px",
      translate: "0 -50%",
      transformOrigin: "0 50%",
      animation,
      transition: "opacity 0.3s",
      maxWidth: visit.width * 0.92 - bubbleX + "px",
      boxSizing: "border-box",
      padding: "0.4em 0.7em",
      borderRadius: "1em",
      textAlign: "left",
      fontWeight: "bold",
      color: STYLE.windowActiveHeader,
      backgroundColor: STYLE.windowActiveHeaderText,
      zIndex: "1",
    });
    visit.bubbleText = document.createElement("span");
    const bubbleTail = document.createElement("div");
    Object.assign(bubbleTail.style, {
      position: "absolute",
      right: "100%",
      top: "calc(50% - 0.4em)",
      border: "0.4em solid transparent",
      borderRight: `0.7em solid ${STYLE.windowActiveHeaderText}`,
      borderLeft: "0",
    });
    visit.bubble.append(bubbleTail, visit.bubbleText);
  }

  /**
   * @param {number} index - 0 for the one on the left
   * @param {number} nbOffers
   */
  function addOffer(index, nbOffers, top, offer) {
    const { title, emoji, amount, effect, healing, when } = offer;
    const areaWidth = (visit.width * 0.84) / nbOffers;
    const x = visit.width * 0.08 + index * areaWidth;
    const element = addText("", {
      position: "absolute",
      left: x + "px",
      top: top + "px",
      width: areaWidth + "px",
      boxSizing: "border-box",
      padding: "0 4%",
      transition: "opacity 0.15s",
    });
    const titleElement = createLine(title, {
      letterSpacing: "0.2em",
      marginRight: "-0.2em", // what comes after the last letter isn't centered
      marginBottom: "1.2em",
      textDecoration: "underline",
      textUnderlineOffset: "0.35em",
    });
    const amountElement = createLine("", {
      display: "flex",
      justifyContent: "center",
      gap: amount === "" ? "0" : "0.4em",
      fontSize: "1.6em",
      fontWeight: "bold",
    });
    const emojiElement = createLine(emoji, {});
    const numberElement = createLine(amount, {});
    amountElement.append(emojiElement, numberElement);
    const effectElement = createLine(effect, {});
    const lastElement = createLine(when ?? `❤️ +${healing}`, {
      marginTop: "0.8em",
      fontWeight: when ? "normal" : "bold",
      opacity: when ? "0.75" : "1",
    });
    const catchElement = createLine(offer.catch ?? "", { marginTop: "0.8em" });
    element.append(
      titleElement,
      amountElement,
      effectElement,
      lastElement,
      catchElement,
    );
    visit.offers.push({
      ...offer,
      x,
      width: areaWidth,
      element,
      emojiElement,
      textElements: [
        titleElement,
        numberElement,
        effectElement,
        lastElement,
        catchElement,
      ],
      hitY: top + element.offsetHeight,
    });
  }

  function createLine(text, style) {
    const element = document.createElement("div");
    element.textContent = text;
    Object.assign(element.style, style);
    return element;
  }

  function isUnder({ x, width }, centerX) {
    return centerX > x && centerX < x + width;
  }

  /** Show which one the player is under. */
  function highlightOffers(player) {
    const centerX = player.x + player.width / 2;
    for (const offer of visit.offers) {
      offer.element.style.opacity = isUnder(offer, centerX) ? "1" : "0.6";
    }
  }

  function addText(text, style) {
    const element = createLine(text, style);
    visit.element.appendChild(element);
    return element;
  }
}

function shuffle(array) {
  return array
    .map((value) => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}
